package edu.fpt.sep490_g22.ppswbs_backend.features.workshopsettlement.controller;

import edu.fpt.sep490_g22.ppswbs_backend.features.accountmanagement.facade.ActorRole;
import edu.fpt.sep490_g22.ppswbs_backend.features.accountmanagement.facade.ActorStatus;
import edu.fpt.sep490_g22.ppswbs_backend.features.accountmanagement.facade.CurrentAccountActor;
import edu.fpt.sep490_g22.ppswbs_backend.features.workshopsettlement.entity.RefundReason;
import edu.fpt.sep490_g22.ppswbs_backend.features.workshopsettlement.entity.RefundRequestStatus;
import edu.fpt.sep490_g22.ppswbs_backend.features.workshopsettlement.entity.SettlementRefundRequest;
import edu.fpt.sep490_g22.ppswbs_backend.features.workshopsettlement.service.BankRefundService;
import edu.fpt.sep490_g22.ppswbs_backend.features.workshopsettlement.service.RefundCounterEntryAuthorizer;
import edu.fpt.sep490_g22.ppswbs_backend.features.workshopsettlement.service.SettlementIdempotencyResult;
import edu.fpt.sep490_g22.ppswbs_backend.features.workshopsettlement.service.SettlementIdempotencyService;
import edu.fpt.sep490_g22.ppswbs_backend.features.workshopsettlement.service.WorkshopSettlementAuthorizationException;
import edu.fpt.sep490_g22.ppswbs_backend.features.workshopsettlement.service.WorkshopSettlementAuthorizationService;
import edu.fpt.sep490_g22.ppswbs_backend.features.workshopsettlement.service.WorkshopSettlementValidationException;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.springframework.http.HttpHeaders;
import org.springframework.security.authentication.UsernamePasswordAuthenticationToken;
import org.springframework.security.core.Authentication;

import java.util.List;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.ArgumentMatchers.anyBoolean;
import static org.mockito.ArgumentMatchers.anyString;
import static org.mockito.ArgumentMatchers.eq;
import static org.mockito.Mockito.*;

/**
 * 003.3 T097 HTTP routes, FR-039/FR-040: the refund transitions and the waiting list are Manager-only, assigned Staff read their own tickets' refunds, the
 * counter entry of an account is open to Staff, the full account number is read through one audited route, and
 * a group-level refund (a late payment never re-confirmed) reports no ticket code.
 */
class RefundRequestControllerTest {

    private final BankRefundService bankRefunds = mock(BankRefundService.class);
    private final WorkshopSettlementAuthorizationService authorization =
            mock(WorkshopSettlementAuthorizationService.class);
    private final SettlementIdempotencyService idempotency = mock(SettlementIdempotencyService.class);
    private final RefundCounterEntryAuthorizer counterEntry = mock(RefundCounterEntryAuthorizer.class);
    private final edu.fpt.sep490_g22.ppswbs_backend.features.workshopsettlement.service.RefundReceiptImageService receiptImages =
            mock(edu.fpt.sep490_g22.ppswbs_backend.features.workshopsettlement.service.RefundReceiptImageService.class);
    private final RefundRequestController controller = new RefundRequestController(bankRefunds, authorization, idempotency, counterEntry, receiptImages);

    private static final CurrentAccountActor MANAGER =
            new CurrentAccountActor(22L, ActorRole.MANAGER, ActorStatus.ACTIVE, true, List.of(1L));
    private static final CurrentAccountActor STAFF =
            new CurrentAccountActor(11L, ActorRole.STAFF, ActorStatus.ACTIVE, true, List.of(1L));

    @BeforeEach
    void setUp() {
        when(counterEntry.requireCounterEntry(eq(STAFF), anyString())).thenReturn(STAFF);
        when(idempotency.execute(any(), any(), any())).thenAnswer(invocation -> {
            java.util.function.Supplier<String> supplier = invocation.getArgument(2);
            String ref = supplier != null ? supplier.get() : null;
            return new SettlementIdempotencyResult(false, ref);
        });
    }

    @Test
    void listsOnlyForAManagerAndFiltersByStatus() {
        when(authorization.requireManagerOrAnyStaff(MANAGER)).thenReturn(MANAGER);
        when(bankRefunds.list(RefundRequestStatus.PENDING_TRANSFER))
                .thenReturn(List.of(ticketRefund(RefundRequestStatus.PENDING_TRANSFER)));

        var rows = controller.list(RefundRequestStatus.PENDING_TRANSFER, auth(MANAGER));

        assertThat(rows).singleElement().satisfies(row -> {
            assertThat(row.ticketCode()).isEqualTo("GRP-TEST0001-L0-T1");
            assertThat(row.groupCode()).isEqualTo("GRP-TEST0001");
            assertThat(row.source()).isEqualTo("MLAND_CANCELLATION");
            assertThat(row.status()).isEqualTo("PENDING_TRANSFER");
            assertThat(row.accountNumberMasked()).isEqualTo("****1234");
            assertThat(row.createdAt()).isEqualTo(java.time.Instant.parse("2026-12-01T03:00:00Z"));
        });
        verify(authorization).requireManagerOrAnyStaff(MANAGER);
        verify(bankRefunds).list(RefundRequestStatus.PENDING_TRANSFER);
    }

    @Test
    void aLatePaymentRefundOfAWholeGroupReportsNoTicketCode() {
        when(authorization.requireManagerOrAnyStaff(MANAGER)).thenReturn(MANAGER);
        when(bankRefunds.list(null)).thenReturn(List.of(groupRefund()));

        var rows = controller.list(null, auth(MANAGER));

        assertThat(rows).singleElement().satisfies(row -> {
            assertThat(row.ticketCode()).isNull();
            assertThat(row.groupCode()).isEqualTo("GRP-TEST0002");
            assertThat(row.source()).isEqualTo("LATE_PAYMENT_NOT_RECONFIRMED");
        });
    }

    @Test
    void staffListsOnlyTheRefundsOfAssignedTickets() {
        var operations = mock(edu.fpt.sep490_g22.ppswbs_backend.features.workshopsettlement.facade.WorkshopOperationsSettlementAdapter.class);
        var booking = mock(edu.fpt.sep490_g22.ppswbs_backend.features.workshopsettlement.facade.WorkshopBookingSettlementAdapter.class);
        var scoped = new RefundRequestController(bankRefunds, authorization, idempotency, counterEntry, receiptImages,
                operations, booking);
        when(authorization.requireManagerOrAnyStaff(STAFF)).thenReturn(STAFF);
        when(bankRefunds.list(null)).thenReturn(List.of(ticketRefund(RefundRequestStatus.PENDING_ACCOUNT), groupRefund()));
        when(booking.getTicketFolioContext("GRP-TEST0001-L0-T1")).thenReturn(java.util.Optional.of(
                new edu.fpt.sep490_g22.ppswbs_backend.features.workshopbooking.facade.TicketFolioContext(
                        "GRP-TEST0001-L0-T1", "GRP-TEST0001", "LINE-1", "PKG-1", 1L, List.of("SES-1"), 30L)));

        assertThat(scoped.list(null, auth(STAFF))).isEmpty();

        when(operations.staffAssignedToBooking(11L, "LINE-1")).thenReturn(true);
        assertThat(scoped.list(null, auth(STAFF))).singleElement()
                .satisfies(row -> assertThat(row.ticketCode()).isEqualTo("GRP-TEST0001-L0-T1"));
    }

    @Test
    void staffCannotReadTheWaitingListOrTransition() {
        when(authorization.requireManager(STAFF))
                .thenThrow(new WorkshopSettlementAuthorizationException("MANAGER_REQUIRED"));

        assertThatThrownBy(() -> controller.listWaiting(null, auth(STAFF)))
                .isInstanceOf(WorkshopSettlementAuthorizationException.class);
        assertThatThrownBy(() -> controller.applyTransition("REFUND-1", "corr",
                new RefundRequestController.TransitionRequest(
                        RefundRequestController.RefundTransition.APPROVE, null, null, "Approved"), auth(STAFF)))
                .isInstanceOf(WorkshopSettlementAuthorizationException.class);
        verifyNoInteractions(bankRefunds);
    }

    @Test
    void approveAndConfirmGoThroughTheLifecycleWithTheManagerAsActor() {
        when(authorization.requireManager(MANAGER)).thenReturn(MANAGER);
        when(bankRefunds.approve(eq("REFUND-1"), eq(22L), eq("Approved"), anyString()))
                .thenReturn(ticketRefund(RefundRequestStatus.PENDING_TRANSFER));
        when(bankRefunds.confirmRefunded(eq("REFUND-1"), eq(22L), anyString()))
                .thenReturn(ticketRefund(RefundRequestStatus.REFUNDED));

        assertThat(controller.applyTransition("REFUND-1", "corr-1",
                new RefundRequestController.TransitionRequest(
                        RefundRequestController.RefundTransition.APPROVE, null, null, "Approved"), auth(MANAGER))
                .status()).isEqualTo("PENDING_TRANSFER");
        assertThat(controller.applyTransition("REFUND-1", "corr-1",
                new RefundRequestController.TransitionRequest(
                        RefundRequestController.RefundTransition.CONFIRM_REFUNDED, null, null, null), auth(MANAGER))
                .status()).isEqualTo("REFUNDED");
    }

    @Test
    void recordingTheTransferNeedsOnlyTheBankReference() {
        when(authorization.requireManager(MANAGER)).thenReturn(MANAGER);

        // FR-039 (fix A08): no bank reference is the named 422; the proof note and the image are optional.
        assertThatThrownBy(() -> controller.applyTransition("REFUND-1", "corr-1",
                new RefundRequestController.TransitionRequest(
                        RefundRequestController.RefundTransition.RECORD_TRANSFER, " ", "proof-9", null),
                auth(MANAGER)))
                .isInstanceOf(WorkshopSettlementValidationException.class)
                .hasMessage("BANK_TRANSACTION_REFERENCE_REQUIRED");
        verify(bankRefunds, never()).recordTransfer(anyString(), any(), anyString(), any(), anyString());

        when(bankRefunds.recordTransfer(eq("REFUND-1"), eq(22L), eq("BANK-9"), isNull(), anyString()))
                .thenReturn(ticketRefund(RefundRequestStatus.PENDING_RECONCILIATION));
        assertThat(controller.applyTransition("REFUND-1", "corr-1",
                new RefundRequestController.TransitionRequest(
                        RefundRequestController.RefundTransition.RECORD_TRANSFER, "BANK-9", null, null),
                auth(MANAGER)).status()).isEqualTo("PENDING_RECONCILIATION");
        verifyNoInteractions(receiptImages);
    }

    @Test
    void recordingTheTransferWithAnImageAttachesItInTheSameCall() {
        when(authorization.requireManager(MANAGER)).thenReturn(MANAGER);
        when(receiptImages.recordTransferWithImage(eq("REFUND-1"), eq(22L), eq("BANK-9"), isNull(), eq("IMG-1"),
                anyString())).thenReturn(ticketRefund(RefundRequestStatus.PENDING_RECONCILIATION));

        controller.applyTransition("REFUND-1", "corr-1",
                new RefundRequestController.TransitionRequest(
                        RefundRequestController.RefundTransition.RECORD_TRANSFER, "BANK-9", null, null, "IMG-1"),
                auth(MANAGER));

        verify(bankRefunds, never()).recordTransfer(any(), any(), any(), any(), any());
    }

    @Test
    void returnToPendingAccountIsManagerOnlyAndCarriesTheReason() {
        when(authorization.requireManager(MANAGER)).thenReturn(MANAGER);
        when(bankRefunds.returnToPendingAccount(eq("REFUND-1"), eq(22L), eq("Ngan hang tra lai"), anyString()))
                .thenReturn(new BankRefundService.OpenedRefund(ticketRefund(RefundRequestStatus.PENDING_ACCOUNT), "tok"));

        var response = controller.applyTransition("REFUND-1", "corr-1", new RefundRequestController.TransitionRequest(
                RefundRequestController.RefundTransition.RETURN_TO_PENDING_ACCOUNT, null, null, "Ngan hang tra lai"),
                auth(MANAGER));

        assertThat(response.status()).isEqualTo("PENDING_ACCOUNT");
        // The new link never appears in the response.
        assertThat(response.toString()).doesNotContain("tok");

        when(authorization.requireManager(STAFF)).thenThrow(new WorkshopSettlementAuthorizationException("MANAGER_REQUIRED"));
        assertThatThrownBy(() -> controller.applyTransition("REFUND-1", "corr-1", new RefundRequestController.TransitionRequest(
                RefundRequestController.RefundTransition.RETURN_TO_PENDING_ACCOUNT, null, null, "x"), auth(STAFF)))
                .isInstanceOf(WorkshopSettlementAuthorizationException.class);
    }

    @Test
    void theCounterEntryIsAuthorizedPerRequestBeforeAnythingIsWritten() {
        when(counterEntry.requireCounterEntry(eq(STAFF), eq("REFUND-9")))
                .thenThrow(new WorkshopSettlementAuthorizationException("SESSION_ASSIGNMENT_REQUIRED"));

        assertThatThrownBy(() -> controller.recordAccountAtCounter("REFUND-9", "idemp-key-12345678", "corr-1",
                new RefundRequestController.CounterAccountRequest("VCB", "0123456789", "NGUYEN VAN A", true), auth(STAFF)))
                .isInstanceOf(WorkshopSettlementAuthorizationException.class)
                .hasMessage("SESSION_ASSIGNMENT_REQUIRED");
        verify(bankRefunds, never()).submitAccountAtCounter(any(), any(), any(), any(), anyBoolean(), any(), any());
    }

    @Test
    void staffMayEnterTheAccountAtTheCounterAndResendTheLink() {
        when(authorization.requireManagerOrAnyStaff(STAFF)).thenReturn(STAFF);
        when(bankRefunds.submitAccountAtCounter(eq("REFUND-1"), eq("VCB"), eq("0123456789"), eq("NGUYEN VAN A"),
                eq(true), eq(11L), anyString())).thenReturn(ticketRefund(RefundRequestStatus.PENDING_APPROVAL));
        when(bankRefunds.require("REFUND-1")).thenReturn(ticketRefund(RefundRequestStatus.PENDING_APPROVAL));

        var response = controller.recordAccountAtCounter("REFUND-1", "idemp-key-12345678", "corr-1",
                new RefundRequestController.CounterAccountRequest("VCB", "0123456789", "NGUYEN VAN A", true), auth(STAFF));

        assertThat(response.status()).isEqualTo("PENDING_APPROVAL");
        // The response carries the mask only, never what was just entered.
        assertThat(response.accountNumberMasked()).isEqualTo("****1234");

        assertThat(controller.resendAccountLink("REFUND-1", "idemp-key-12345678", "corr-1", auth(STAFF)).getStatusCode().value())
                .isEqualTo(204);
        verify(bankRefunds).resendAccountLink(eq("REFUND-1"), eq(11L), anyString());
    }

    @Test
    void recordAccountAndResendLinkRequireValidIdempotencyKey() {
        when(authorization.requireManagerOrAnyStaff(STAFF)).thenReturn(STAFF);
        var body = new RefundRequestController.CounterAccountRequest("VCB", "0123456789", "NGUYEN VAN A", true);

        assertThatThrownBy(() -> controller.recordAccountAtCounter("REFUND-1", null, "corr-1", body, auth(STAFF)))
                .isInstanceOf(WorkshopSettlementValidationException.class)
                .hasMessage("IDEMPOTENCY_KEY_REQUIRED");
        assertThatThrownBy(() -> controller.recordAccountAtCounter("REFUND-1", "short-key", "corr-1", body, auth(STAFF)))
                .isInstanceOf(WorkshopSettlementValidationException.class)
                .hasMessage("IDEMPOTENCY_KEY_REQUIRED");

        assertThatThrownBy(() -> controller.resendAccountLink("REFUND-1", null, "corr-1", auth(STAFF)))
                .isInstanceOf(WorkshopSettlementValidationException.class)
                .hasMessage("IDEMPOTENCY_KEY_REQUIRED");
        assertThatThrownBy(() -> controller.resendAccountLink("REFUND-1", "short-key", "corr-1", auth(STAFF)))
                .isInstanceOf(WorkshopSettlementValidationException.class)
                .hasMessage("IDEMPOTENCY_KEY_REQUIRED");
    }

    @Test
    void replayingAccountAtCounterReturnsStoredResultWithoutSubmittingTwice() {
        when(authorization.requireManagerOrAnyStaff(STAFF)).thenReturn(STAFF);
        when(bankRefunds.require("REFUND-1")).thenReturn(ticketRefund(RefundRequestStatus.PENDING_APPROVAL));
        doReturn(new SettlementIdempotencyResult(true, "REFUND-1")).when(idempotency).execute(any(), any(), any());

        var response = controller.recordAccountAtCounter("REFUND-1", "idemp-key-12345678", "corr-1",
                new RefundRequestController.CounterAccountRequest("VCB", "0123456789", "NGUYEN VAN A", true), auth(STAFF));

        assertThat(response.status()).isEqualTo("PENDING_APPROVAL");
        verify(bankRefunds, never()).submitAccountAtCounter(any(), any(), any(), any(), anyBoolean(), any(), any());
    }

    @Test
    void replayingResendAccountLinkReturns204WithoutResendingTwice() {
        when(authorization.requireManagerOrAnyStaff(STAFF)).thenReturn(STAFF);
        doReturn(new SettlementIdempotencyResult(true, "REFUND-1")).when(idempotency).execute(any(), any(), any());

        var response = controller.resendAccountLink("REFUND-1", "idemp-key-12345678", "corr-1", auth(STAFF));

        assertThat(response.getStatusCode().value()).isEqualTo(204);
        verify(bankRefunds, never()).resendAccountLink(any(), any(), any());
    }

    @Test
    void theFullAccountNumberIsManagerOnlyAndNotCached() {
        when(authorization.requireManager(MANAGER)).thenReturn(MANAGER);
        when(bankRefunds.revealAccountNumber(eq("REFUND-1"), eq(22L), anyString())).thenReturn("0123451234");
        when(bankRefunds.require("REFUND-1")).thenReturn(ticketRefund(RefundRequestStatus.PENDING_TRANSFER));

        var response = controller.revealAccountNumber("REFUND-1", "corr-1", auth(MANAGER));

        assertThat(response.getBody()).isNotNull();
        assertThat(response.getBody().accountNumber()).isEqualTo("0123451234");
        assertThat(response.getHeaders().getFirst(HttpHeaders.CACHE_CONTROL)).isEqualTo("no-store");
        // The audited read runs with the Manager as the actor.
        verify(bankRefunds).revealAccountNumber(eq("REFUND-1"), eq(22L), anyString());
    }

    @Test
    void aRequestWithoutAResolvedActorIsRefusedBeforeAnyServiceCall() {
        assertThatThrownBy(() -> controller.list(null, null))
                .isInstanceOf(WorkshopSettlementAuthorizationException.class);
        verifyNoInteractions(bankRefunds, authorization);
    }

    private static Authentication auth(CurrentAccountActor actor) {
        return new UsernamePasswordAuthenticationToken(actor, null, List.of());
    }

    private static SettlementRefundRequest ticketRefund(RefundRequestStatus status) {
        return SettlementRefundRequest.builder()
                .createdAt(java.time.Instant.parse("2026-12-01T03:00:00Z"))
                .requestReference("REFUND-1")
                .bookingReference("GRP-TEST0001-L0-T1")
                .groupReference("GRP-TEST0001")
                .reason(RefundReason.MLAND_CANCELLATION)
                .sourceReference("case-1")
                .amountVnd(200_000)
                .currencyCode("VND")
                .status(status)
                .recipientAccountMasked("****1234")
                .recipientBankCode("VCB")
                .recipientHolderName("NGUYEN VAN A")
                .build();
    }

    /** A late payment that was never re-confirmed: the refund belongs to the group, no ticket was confirmed. */
    private static SettlementRefundRequest groupRefund() {
        return SettlementRefundRequest.builder()
                .requestReference("REFUND-2")
                .bookingReference("GRP-TEST0002")
                .groupReference("GRP-TEST0002")
                .reason(RefundReason.LATE_PAYMENT_NOT_RECONFIRMED)
                .sourceReference("REVIEW-1")
                .amountVnd(500_000)
                .currencyCode("VND")
                .status(RefundRequestStatus.PENDING_ACCOUNT)
                .build();
    }
}
