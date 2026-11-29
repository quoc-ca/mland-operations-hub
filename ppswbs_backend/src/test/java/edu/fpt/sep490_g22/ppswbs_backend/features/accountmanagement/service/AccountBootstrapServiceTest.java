package edu.fpt.sep490_g22.ppswbs_backend.features.accountmanagement.service;

import edu.fpt.sep490_g22.ppswbs_backend.features.accountmanagement.dao.AccountLocationAssignmentRepository;
import edu.fpt.sep490_g22.ppswbs_backend.features.accountmanagement.dao.AccountProfileRepository;
import edu.fpt.sep490_g22.ppswbs_backend.features.accountmanagement.dao.AccountRepository;
import edu.fpt.sep490_g22.ppswbs_backend.features.accountmanagement.dao.InternalAccountProvisioningRepository;
import edu.fpt.sep490_g22.ppswbs_backend.features.accountmanagement.entity.Account;
import edu.fpt.sep490_g22.ppswbs_backend.features.accountmanagement.entity.AccountProfile;
import edu.fpt.sep490_g22.ppswbs_backend.features.accountmanagement.entity.enums.AccountRole;
import edu.fpt.sep490_g22.ppswbs_backend.features.accountmanagement.entity.enums.AccountStatus;
import edu.fpt.sep490_g22.ppswbs_backend.features.accountmanagement.facade.VerifiedIdentity;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.extension.ExtendWith;
import org.mockito.Mock;
import org.mockito.junit.jupiter.MockitoExtension;
import org.springframework.dao.DataIntegrityViolationException;
import org.springframework.transaction.PlatformTransactionManager;
import org.springframework.transaction.TransactionDefinition;
import org.springframework.transaction.support.SimpleTransactionStatus;

import java.util.Optional;

import static org.assertj.core.api.Assertions.assertThat;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.ArgumentMatchers.argThat;
import static org.mockito.Mockito.*;

@ExtendWith(MockitoExtension.class)
class AccountBootstrapServiceTest {

    @Mock
    private AccountRepository accountRepository;
    @Mock
    private AccountProfileRepository profileRepository;
    @Mock
    private InternalAccountProvisioningRepository provisioningRepository;
    @Mock
    private AccountLocationAssignmentRepository locationAssignmentRepository;
    @Mock
    private AuditService auditService;
    @Mock
    private PlatformTransactionManager transactionManager;

    private AccountBootstrapService service;

    @BeforeEach
    void setUp() {
        when(transactionManager.getTransaction(any())).thenReturn(new SimpleTransactionStatus());
        service = new AccountBootstrapService(
                accountRepository,
                profileRepository,
                provisioningRepository,
                locationAssignmentRepository,
                auditService,
                transactionManager
        );
    }

    @Test
    void bootstrapAccount_ConcurrentInsertConflict_RecoversInSeparateRequiresNewTx() {
        String uid = "z9bWvUDCzPOoBp3ScVG29PZ45ua2";
        String email = "newuser@gmail.com";
        VerifiedIdentity identity = new VerifiedIdentity(uid, email, true, java.time.Instant.now());

        Account existingAccount = Account.builder()
                .id(42L)
                .firebaseUid(uid)
                .loginEmail(email)
                .role(AccountRole.MEMBER)
                .status(AccountStatus.ACTIVE)
                .build();

        when(accountRepository.findByLoginEmail(email)).thenReturn(Optional.empty());
        when(accountRepository.saveAndFlush(any(Account.class)))
                .thenThrow(new DataIntegrityViolationException("Duplicate entry"));
        when(accountRepository.findByFirebaseUid(uid))
                .thenReturn(Optional.empty())
                .thenReturn(Optional.of(existingAccount));
        when(profileRepository.findByAccountId(42L))
                .thenReturn(Optional.of(AccountProfile.builder().accountId(42L).fullName("newuser").build()));

        Account result = service.bootstrapAccount(identity, "corr-1");

        assertThat(result).isNotNull();
        assertThat(result.getId()).isEqualTo(42L);
        assertThat(result.getFirebaseUid()).isEqualTo(uid);

        verify(transactionManager, atLeast(2))
                .getTransaction(argThat(def -> def.getPropagationBehavior() == TransactionDefinition.PROPAGATION_REQUIRES_NEW));
        verify(transactionManager).rollback(any());
        verify(transactionManager).commit(any());
    }
}
