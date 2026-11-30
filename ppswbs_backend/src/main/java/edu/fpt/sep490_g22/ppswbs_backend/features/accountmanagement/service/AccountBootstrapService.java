package edu.fpt.sep490_g22.ppswbs_backend.features.accountmanagement.service;

import edu.fpt.sep490_g22.ppswbs_backend.features.accountmanagement.dao.AccountLocationAssignmentRepository;
import edu.fpt.sep490_g22.ppswbs_backend.features.accountmanagement.dao.AccountProfileRepository;
import edu.fpt.sep490_g22.ppswbs_backend.features.accountmanagement.dao.AccountRepository;
import edu.fpt.sep490_g22.ppswbs_backend.features.accountmanagement.dao.InternalAccountProvisioningRepository;
import edu.fpt.sep490_g22.ppswbs_backend.features.accountmanagement.entity.Account;
import edu.fpt.sep490_g22.ppswbs_backend.features.accountmanagement.entity.AccountProfile;
import edu.fpt.sep490_g22.ppswbs_backend.features.accountmanagement.entity.AuditOutcome;
import edu.fpt.sep490_g22.ppswbs_backend.features.accountmanagement.entity.InternalAccountProvisioning;
import edu.fpt.sep490_g22.ppswbs_backend.features.accountmanagement.entity.enums.AccountRole;
import edu.fpt.sep490_g22.ppswbs_backend.features.accountmanagement.entity.enums.AccountStatus;
import edu.fpt.sep490_g22.ppswbs_backend.features.accountmanagement.entity.enums.InternalProvisioningStatus;
import edu.fpt.sep490_g22.ppswbs_backend.features.accountmanagement.facade.VerifiedIdentity;
import lombok.RequiredArgsConstructor;
import lombok.extern.slf4j.Slf4j;
import org.springframework.dao.DataIntegrityViolationException;
import org.springframework.stereotype.Service;
import org.springframework.transaction.PlatformTransactionManager;
import org.springframework.transaction.TransactionDefinition;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.transaction.support.TransactionTemplate;

import java.time.Instant;
import java.util.Map;
import java.util.Optional;

@Service
@RequiredArgsConstructor
@Slf4j
public class AccountBootstrapService {

    private final AccountRepository accountRepository;
    private final AccountProfileRepository profileRepository;
    private final InternalAccountProvisioningRepository provisioningRepository;
    private final AccountLocationAssignmentRepository locationAssignmentRepository;
    private final AuditService auditService;
    private final PlatformTransactionManager transactionManager;

    @Transactional
    public Account bootstrapAccount(VerifiedIdentity identity, String correlationId) {
        String uid = identity.uid();

        Optional<Account> existingOpt = accountRepository.findByFirebaseUid(uid);
        if (existingOpt.isPresent()) {
            Account account = existingOpt.get();

            if (account.getStatus() == AccountStatus.SUSPENDED) {
                throw new AccountSuspendedException("Account is SUSPENDED for UID: " + uid);
            }

            // T029 Activation Path for PENDING_SETUP internal accounts
            if (account.getStatus() == AccountStatus.PENDING_SETUP) {
                Optional<InternalAccountProvisioning> provOpt = provisioningRepository.findByAccountId(account.getId());
                if (provOpt.isPresent()) {
                    InternalAccountProvisioning prov = provOpt.get();
                    if (identity.emailVerified()) {
                        // Check location scope is still active for internal roles
                        boolean hasActiveLocation = !locationAssignmentRepository
                            .findByAccountIdAndActiveTrue(account.getId()).isEmpty();

                        if (account.getRole() == AccountRole.STAFF || account.getRole() == AccountRole.MANAGER) {
                            if (!hasActiveLocation) {
                                throw new LocationValidationException("No active location assignment found for internal account");
                            }
                        }

                        AccountStatus prevStatus = account.getStatus();
                        account.setStatus(AccountStatus.ACTIVE);
                        if (identity.email() != null) {
                            account.setLoginEmail(identity.email());
                        }
                        prov.setStatus(InternalProvisioningStatus.SETUP_COMPLETE);
                        provisioningRepository.save(prov);
                        account = accountRepository.save(account);

                        auditService.recordEvent(
                            account.getId(),
                            account.getId(),
                            "ACCOUNT_ACTIVATED",
                            AuditOutcome.SUCCESS,
                            correlationId,
                            Map.of("previous_status", prevStatus.name(), "new_status", AccountStatus.ACTIVE.name())
                        );
                    }
                }
            }

            // Ensure profile exists for existing account if it was missing
            if (profileRepository.findByAccountId(account.getId()).isEmpty() && account.getLoginEmail() != null && account.getLoginEmail().contains("@")) {
                String localPart = account.getLoginEmail().substring(0, account.getLoginEmail().indexOf('@')).trim();
                profileRepository.save(AccountProfile.builder()
                    .accountId(account.getId())
                    .fullName(localPart.isEmpty() ? "Member" : localPart)
                    .phone(null)
                    .build());
            }

            return account;
        }

        // FR-001: The system MUST NOT create an Account record if the identity provider presents no valid email claim.
        if (identity.email() == null || identity.email().isBlank() || !identity.email().contains("@")) {
            throw new InvalidTokenException("Identity must have a valid email claim to bootstrap an account");
        }

        // Direct /login or /register for a reserved pending email is denied with neutral invitation guidance before Member bootstrap
        String normalizedEmail = identity.email().trim().toLowerCase();
        Optional<Account> reservedPendingAccount = accountRepository.findByLoginEmail(normalizedEmail);
        if (reservedPendingAccount.isPresent() && reservedPendingAccount.get().getStatus() == AccountStatus.PENDING_SETUP) {
            throw new RoleAssignmentForbiddenException("Tài khoản đang chờ hoàn tất thiết lập qua thư mời. Vui lòng mở liên kết trong thư mời email.");
        }

        // Create new Member account (idempotent bootstrap) in an isolated REQUIRES_NEW transaction
        // so a concurrent duplicate insert never dirties the caller's Hibernate Session.
        try {
            TransactionTemplate insertTx = new TransactionTemplate(transactionManager);
            insertTx.setPropagationBehavior(TransactionDefinition.PROPAGATION_REQUIRES_NEW);
            return insertTx.execute(status -> createMemberAccountInNewTx(identity, uid, correlationId));
        } catch (DataIntegrityViolationException ex) {
            // Concurrent insert race condition: read committed row in a fresh REQUIRES_NEW snapshot
            log.info("Concurrent insert conflict on firebaseUid={}, retrieving created account", uid);
            TransactionTemplate readTx = new TransactionTemplate(transactionManager);
            readTx.setPropagationBehavior(TransactionDefinition.PROPAGATION_REQUIRES_NEW);
            return readTx.execute(status -> recoverExistingAccountAfterConflict(uid, ex));
        }
    }

    private Account createMemberAccountInNewTx(VerifiedIdentity identity, String uid, String correlationId) {
        String email = identity.email().trim();
        Account newAccount = Account.builder()
            .firebaseUid(uid)
            .loginEmail(email)
            .emailVerifiedAt(identity.emailVerified() ? Instant.now() : null)
            .role(AccountRole.MEMBER)
            .status(AccountStatus.ACTIVE)
            .version(0L)
            .build();

        newAccount = accountRepository.saveAndFlush(newAccount);

        // FR-007: Atomically create initial AccountProfile with full_name = email local part
        String localPart = email.substring(0, email.indexOf('@')).trim();
        AccountProfile profile = AccountProfile.builder()
            .accountId(newAccount.getId())
            .fullName(localPart.isEmpty() ? "Member" : localPart)
            .phone(null)
            .build();
        profileRepository.save(profile);

        auditService.recordEvent(
            newAccount.getId(),
            newAccount.getId(),
            "ACCOUNT_CREATED",
            AuditOutcome.SUCCESS,
            correlationId,
            Map.of("new_role", AccountRole.MEMBER.name(), "new_status", AccountStatus.ACTIVE.name())
        );

        return newAccount;
    }

    private Account recoverExistingAccountAfterConflict(String uid, DataIntegrityViolationException ex) {
        Account existing = accountRepository.findByFirebaseUid(uid)
            .orElseThrow(() -> new IllegalStateException("Account should exist after conflict", ex));

        if (profileRepository.findByAccountId(existing.getId()).isEmpty()
                && existing.getLoginEmail() != null
                && existing.getLoginEmail().contains("@")) {
            String localPart = existing.getLoginEmail().substring(0, existing.getLoginEmail().indexOf('@')).trim();
            profileRepository.save(AccountProfile.builder()
                .accountId(existing.getId())
                .fullName(localPart.isEmpty() ? "Member" : localPart)
                .phone(null)
                .build());
        }
        return existing;
    }
}
