package edu.fpt.sep490_g22.ppswbs_backend.features.workshopbooking.service;

import edu.fpt.sep490_g22.ppswbs_backend.features.accountmanagement.facade.AccountFacade;
import edu.fpt.sep490_g22.ppswbs_backend.features.accountmanagement.facade.AccountSummary;
import edu.fpt.sep490_g22.ppswbs_backend.features.accountmanagement.facade.ActorRole;
import edu.fpt.sep490_g22.ppswbs_backend.features.accountmanagement.facade.ActorStatus;
import edu.fpt.sep490_g22.ppswbs_backend.features.accountmanagement.facade.CurrentAccountActor;
import edu.fpt.sep490_g22.ppswbs_backend.features.workshopbooking.dao.BookingAuditEvidenceRepository;
import edu.fpt.sep490_g22.ppswbs_backend.features.workshopbooking.service.WorkshopBookingAuthorizationService;
import edu.fpt.sep490_g22.ppswbs_backend.features.workshopbooking.service.WorkshopBookingForbiddenException;
import edu.fpt.sep490_g22.ppswbs_backend.features.workshopbooking.service.WorkshopBookingProblemException;
import org.junit.jupiter.api.AfterEach;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.extension.ExtendWith;
import org.mockito.Mock;
import org.mockito.junit.jupiter.MockitoExtension;
import org.springframework.http.HttpStatus;
import org.springframework.security.authentication.UsernamePasswordAuthenticationToken;
import org.springframework.security.core.context.SecurityContextHolder;
import org.springframework.test.util.ReflectionTestUtils;

import java.time.Instant;
import java.util.List;
import java.util.Optional;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;
import static org.mockito.Mockito.never;
import static org.mockito.Mockito.verify;
import static org.mockito.Mockito.when;

@ExtendWith(MockitoExtension.class)
class WorkshopBookingAuthorizationServiceTest {

    @Mock private AccountFacade accounts;
    @Mock private BookingAuditEvidenceRepository auditEvidence;

    private WorkshopBookingAuthorizationService authorization;

    @BeforeEach
    void setUp() {
        authorization = new WorkshopBookingAuthorizationService(accounts, auditEvidence);
        ReflectionTestUtils.setField(authorization, "allowTestTokens", true);
    }

    @AfterEach
    void tearDown() {
        SecurityContextHolder.clearContext();
    }

    @Test
    void anyActiveManagerCanHandleMagicLinkIncidentsGlobally() {
        when(accounts.resolveAccount("manager")).thenReturn(Optional.of(actor(1L, ActorRole.MANAGER)));
        AccountSummary manager = authorization.requireMagicLinkIncidentAuthority(
                token("manager"), 987654L);
        AccountSummary resendManager = authorization.requireConfirmationResendAuthority(
                token("manager"), 987654L);

        assertThat(manager.accountId()).isEqualTo(1L);
        assertThat(manager.role()).isEqualTo(ActorRole.MANAGER);
        assertThat(resendManager.accountId()).isEqualTo(1L);
        verify(accounts, never()).getLocationScope(1L);
    }

    @Test
    void staffAndAdminCannotHandleMagicLinkIncidents() {
        when(accounts.resolveAccount("staff")).thenReturn(Optional.of(actor(2L, ActorRole.STAFF)));
        when(accounts.resolveAccount("admin")).thenReturn(Optional.of(actor(3L, ActorRole.ADMIN)));
        when(accounts.getLocationScope(2L)).thenReturn(java.util.List.of(10L));

        assertThat(authorization.requireConfirmationResendAuthority(token("staff"), 10L).accountId()).isEqualTo(2L);
        assertThatThrownBy(() -> authorization.requireConfirmationResendAuthority(token("staff"), 11L))
                .isInstanceOf(edu.fpt.sep490_g22.ppswbs_backend.features.workshopbooking.service.WorkshopBookingLocationScopeException.class);
        assertThatThrownBy(() -> authorization.requireConfirmationResendAuthority(token("admin"), 10L))
                .isInstanceOf(WorkshopBookingForbiddenException.class);
        assertThatThrownBy(() -> authorization.requireMagicLinkIncidentAuthority(token("staff"), 10L))
                .isInstanceOf(WorkshopBookingForbiddenException.class);
        assertThatThrownBy(() -> authorization.requireMagicLinkIncidentAuthority(token("admin"), 10L))
                .isInstanceOf(WorkshopBookingForbiddenException.class);
    }

    @Test
    void unverifiedMemberIsRejectedWithEmailNotVerifiedOnBookingAndPayment() {
        when(accounts.resolveAccount("member-unverified")).thenReturn(Optional.of(actor(10L, ActorRole.MEMBER)));

        // Direct token unverified check (unit / non-filter path)
        assertThatThrownBy(() -> authorization.requireVerifiedMemberOwnership(token("member-unverified:unverified"), null))
                .isInstanceOfSatisfying(WorkshopBookingProblemException.class, ex -> {
                    assertThat(ex.getStatus()).isEqualTo(HttpStatus.FORBIDDEN);
                    assertThat(ex.getCode()).isEqualTo("EMAIL_NOT_VERIFIED");
                });
        assertThatThrownBy(() -> authorization.authenticateVerifiedMemberForPayment(token("member-unverified:unverified")))
                .isInstanceOfSatisfying(WorkshopBookingProblemException.class, ex -> {
                    assertThat(ex.getStatus()).isEqualTo(HttpStatus.FORBIDDEN);
                    assertThat(ex.getCode()).isEqualTo("EMAIL_NOT_VERIFIED");
                });

        // ActorContext unverified check (filter path)
        SecurityContextHolder.getContext().setAuthentication(
                new UsernamePasswordAuthenticationToken(
                        new CurrentAccountActor(10L, ActorRole.MEMBER, ActorStatus.ACTIVE, false, List.of()),
                        null,
                        List.of()));
        assertThatThrownBy(() -> authorization.requireVerifiedMemberOwnership(token("member-unverified"), null))
                .isInstanceOfSatisfying(WorkshopBookingProblemException.class, ex -> {
                    assertThat(ex.getStatus()).isEqualTo(HttpStatus.FORBIDDEN);
                    assertThat(ex.getCode()).isEqualTo("EMAIL_NOT_VERIFIED");
                });
        assertThatThrownBy(() -> authorization.authenticateVerifiedMemberForPayment(token("member-unverified")))
                .isInstanceOfSatisfying(WorkshopBookingProblemException.class, ex -> {
                    assertThat(ex.getStatus()).isEqualTo(HttpStatus.FORBIDDEN);
                    assertThat(ex.getCode()).isEqualTo("EMAIL_NOT_VERIFIED");
                });

        // Read ownership stays open for unverified Member
        assertThat(authorization.requireMemberOwnership(token("member-unverified"), 10L).accountId()).isEqualTo(10L);
    }

    @Test
    void verifiedMemberPassesBookingAndPaymentGate() {
        when(accounts.resolveAccount("member-verified")).thenReturn(Optional.of(actor(11L, ActorRole.MEMBER)));
        SecurityContextHolder.getContext().setAuthentication(
                new UsernamePasswordAuthenticationToken(
                        new CurrentAccountActor(11L, ActorRole.MEMBER, ActorStatus.ACTIVE, true, List.of()),
                        null,
                        List.of()));

        assertThat(authorization.requireVerifiedMemberOwnership(token("member-verified"), null).accountId()).isEqualTo(11L);
        assertThat(authorization.authenticateVerifiedMemberForPayment(token("member-verified")).accountId()).isEqualTo(11L);
    }

    private static String token(String uid) {
        return "Bearer test-uid:" + uid;
    }

    private static AccountSummary actor(Long id, ActorRole role) {
        return new AccountSummary(id, role, ActorStatus.ACTIVE, "test@example.invalid", Instant.EPOCH, Instant.EPOCH);
    }
}
