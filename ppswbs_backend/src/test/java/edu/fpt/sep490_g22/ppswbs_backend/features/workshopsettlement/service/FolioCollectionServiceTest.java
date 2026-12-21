package edu.fpt.sep490_g22.ppswbs_backend.features.workshopsettlement.service;

import edu.fpt.sep490_g22.ppswbs_backend.common.payment.PaymentGatewayCheckoutPort;
import edu.fpt.sep490_g22.ppswbs_backend.common.payment.PaymentOwnerRegistrationPort;
import edu.fpt.sep490_g22.ppswbs_backend.features.workshopbooking.facade.BookingRejectionReason;
import edu.fpt.sep490_g22.ppswbs_backend.features.workshopbooking.facade.FinalBalanceResolutionOutcome;
import edu.fpt.sep490_g22.ppswbs_backend.features.workshopsettlement.dao.*;
import edu.fpt.sep490_g22.ppswbs_backend.features.workshopsettlement.entity.*;
import edu.fpt.sep490_g22.ppswbs_backend.features.workshopsettlement.facade.WorkshopBookingSettlementAdapter;
import edu.fpt.sep490_g22.ppswbs_backend.features.workshopsettlement.service.*;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.mockito.ArgumentCaptor;

import java.time.Duration;
import java.time.Instant;
import java.util.ArrayList;
import java.util.List;
import java.util.Optional;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.ArgumentMatchers.anyLong;
import static org.mockito.ArgumentMatchers.anyString;
import static org.mockito.Mockito.*;

/**
 * 003.3 T094/T095: collecting a folio balance in several parts and mixed methods, verifying each part, and
 * finalizing only when nothing is owed and nothing is unproven.
 */
class FolioCollectionServiceTest {

    private static final String TICKET = "GRP-TEST0001-L0-T1";
    private static final String BILL = "SETTLE-BILL-1";
    private static final Long BRANCH = 5L;
    private static final Long STAFF = 11L;
    private static final Long MANAGER = 22L;

    private SettlementFinalBillRepository bills;
    private SettlementFolioCollectionRepository collections;
    private SettlementChargeRepository charges;
    private SettlementEvidenceConclusionRepository evidence;
    private FolioCollectionService service;
    private FolioFinalizationService finalization;
    private BankRefundService bankRefunds;
    private edu.fpt.sep490_g22.ppswbs_backend.features.workshopsettlement.dao.SettlementTicketMlandRemedyRepository mlandRemedies;
    private PaymentOwnerRegistrationPort paymentOwners;
    private PaymentGatewayCheckoutPort checkout;
    private SettlementBusinessAuditRepository audits;
    private WorkshopBookingSettlementAdapter booking;
    private edu.fpt.sep490_g22.ppswbs_backend.features.workshopsettlement.facade.WorkshopOperationsSettlementAdapter operations;
    private SettlementFinalBill folio;
    private final List<SettlementFolioCollection> rows = new ArrayList<>();

    @BeforeEach
    void setUp() {
        bills = mock(SettlementFinalBillRepository.class);
        collections = mock(SettlementFolioCollectionRepository.class);
        charges = mock(SettlementChargeRepository.class);
        evidence = mock(SettlementEvidenceConclusionRepository.class);
        audits = mock(SettlementBusinessAuditRepository.class);
        booking = mock(WorkshopBookingSettlementAdapter.class);
        when(booking.recordTicketFinalBalanceResolved(anyString(), anyString(), anyString(), anyString()))
                .thenReturn(FinalBalanceResolutionOutcome.accepted());
        bankRefunds = mock(BankRefundService.class);
        mlandRemedies = mock(edu.fpt.sep490_g22.ppswbs_backend.features.workshopsettlement.dao.SettlementTicketMlandRemedyRepository.class);
        paymentOwners = mock(PaymentOwnerRegistrationPort.class);

        folio = SettlementFinalBill.builder().billReference(BILL).bookingReference(TICKET)
                .postPromotionAmountVnd(500_000L).acceptedDepositAmountVnd(200_000L).remainingAmountVnd(300_000L)
                .currencyCode("VND").lifecycleStatus(SettlementFinalBillLifecycleStatus.OPEN.name()).build();
        when(bills.findByBookingReferenceForUpdate(TICKET)).thenReturn(Optional.of(folio));
        when(bills.saveAndFlush(any())).thenAnswer(invocation -> invocation.getArgument(0));
        when(charges.findByBillReferenceAndLifecycleStatusOrderByIdAsc(BILL, "CONFIRMED")).thenReturn(List.of());
        when(evidence.findByBookingReferenceAndConclusion(TICKET, "FINAL_PAYMENT_VERIFIED")).thenReturn(List.of());
        when(collections.findByBillReferenceOrderByIdAsc(BILL)).thenReturn(rows);
        when(collections.findByBillReferenceAndStatusOrderByIdAsc(anyString(), any())).thenAnswer(invocation ->
                rows.stream().filter(row -> row.getStatus() == invocation.getArgument(1)).toList());
        when(collections.findByMethodAndExternalReference(any(), anyString())).thenAnswer(invocation ->
                rows.stream().filter(row -> row.getMethod() == invocation.getArgument(0)
                        && invocation.getArgument(1).equals(row.getExternalReference())).findFirst());
        when(collections.saveAndFlush(any())).thenAnswer(invocation -> {
            SettlementFolioCollection row = invocation.getArgument(0);
            if (!rows.contains(row)) {
                rows.add(row);
            }
            return row;
        });
        when(collections.findByCollectionReference(anyString())).thenAnswer(invocation ->
                rows.stream().filter(row -> invocation.getArgument(0).equals(row.getCollectionReference()))
                        .findFirst());

        FolioBalanceService balances = new FolioBalanceService(charges, evidence, collections, mock(edu.fpt.sep490_g22.ppswbs_backend.features.workshopsettlement.dao.SettlementCashReversalRepository.class));
        operations = mock(edu.fpt.sep490_g22.ppswbs_backend.features.workshopsettlement.facade.WorkshopOperationsSettlementAdapter.class);
        finalization = new FolioFinalizationService(bills, audits, balances, booking, operations);
        checkout = mock(PaymentGatewayCheckoutPort.class);
        when(checkout.createFinalPaymentUrl(anyString(), anyString(), anyLong(), any(), any(), anyString()))
                .thenAnswer(invocation -> "https://pay.example/" + invocation.getArgument(0));
        service = new FolioCollectionService(bills, collections, audits, balances, finalization,
                bankRefunds, paymentOwners, checkout, booking,
                new MlandCancelledFolioCloser(mlandRemedies,
                        mock(edu.fpt.sep490_g22.ppswbs_backend.features.workshopsettlement.dao.SettlementRefundRequestRepository.class),
                        collections, bills, audits));
    }

    private SettlementFolioCollection row(String collectionReference) {
        return rows.stream().filter(row -> collectionReference.equals(row.getCollectionReference())).findFirst()
                .orElseThrow();
    }

    // ---- FR-008 per ticket: 003.1 hears the ticket is settled when its folio finalizes (BE-DESIGN-0006) ----

    @Test
    void finalizingATicketFolioTellsBookingTheTicketIsSettledOnce() {
        service.collectCash(TICKET, 300_000, 300_000, "RECEIPT-1", null, BRANCH, STAFF, "corr-final");

        assertThat(folio.getLifecycleStatus()).isEqualTo(SettlementFinalBillLifecycleStatus.FINALIZED.name());
        verify(booking, times(1)).recordTicketFinalBalanceResolved(TICKET, BILL, "TICKET-SETTLED:" + BILL, "corr-final");
    }

    @Test
    void aFolioThatIsNotSettledSendsNothing() {
        service.collectCash(TICKET, 100_000, 100_000, "RECEIPT-1", null, BRANCH, STAFF, "corr");

        assertThat(folio.getLifecycleStatus()).isEqualTo(SettlementFinalBillLifecycleStatus.OPEN.name());
        verify(booking, never()).recordTicketFinalBalanceResolved(anyString(), anyString(), anyString(), anyString());
    }

    @Test
    void aRefusalByBookingKeepsTheFinalizedFolioAndIsAudited() {
        when(booking.recordTicketFinalBalanceResolved(anyString(), anyString(), anyString(), anyString()))
                .thenReturn(FinalBalanceResolutionOutcome.rejected(BookingRejectionReason.INVALID_STATE));

        service.collectCash(TICKET, 300_000, 300_000, "RECEIPT-1", null, BRANCH, STAFF, "corr");

        assertThat(folio.getLifecycleStatus()).isEqualTo(SettlementFinalBillLifecycleStatus.FINALIZED.name());
        ArgumentCaptor<SettlementBusinessAudit> saved = ArgumentCaptor.forClass(SettlementBusinessAudit.class);
        verify(audits, atLeastOnce()).save(saved.capture());
        assertThat(saved.getAllValues()).anySatisfy(audit -> {
            assertThat(audit.getActionCode()).isEqualTo("TICKET_BALANCE_CONCLUSION_REJECTED");
            assertThat(audit.getReasonReference()).isEqualTo("INVALID_STATE");
        });
    }

    @Test
    void aFolioBookingDoesNotKnowAsATicketIsSkippedWithoutARefusalAudit() {
        when(booking.recordTicketFinalBalanceResolved(anyString(), anyString(), anyString(), anyString()))
                .thenReturn(FinalBalanceResolutionOutcome.rejected(BookingRejectionReason.BOOKING_NOT_FOUND));

        service.collectCash(TICKET, 300_000, 300_000, "RECEIPT-1", null, BRANCH, STAFF, "corr");

        ArgumentCaptor<SettlementBusinessAudit> saved = ArgumentCaptor.forClass(SettlementBusinessAudit.class);
        verify(audits, atLeastOnce()).save(saved.capture());
        assertThat(saved.getAllValues())
                .noneMatch(audit -> "TICKET_BALANCE_CONCLUSION_REJECTED".equals(audit.getActionCode()));
    }

    // ---- cash ----

    @Test
    void cashIsConfirmedOnTheSpotAndOnlyTheAppliedAmountReachesTheFolio() {
        var outcome = service.collectCash(TICKET, 300_000, 500_000, "RECEIPT-1", "Khach A", BRANCH, STAFF, "corr");

        assertThat(outcome.status()).isEqualTo(FolioCollectionStatus.CONFIRMED);
        assertThat(outcome.amountVnd()).isEqualTo(300_000);
        assertThat(outcome.balanceDue()).isZero();
        assertThat(rows.get(0).getCashReceivedVnd()).isEqualTo(500_000);
        assertThat(rows.get(0).getCashChangeVnd()).isEqualTo(200_000);
        // FR-035: the balance is clear and nothing is pending, so the folio finalizes itself.
        assertThat(outcome.folioStatus()).isEqualTo(SettlementFinalBillLifecycleStatus.FINALIZED.name());
    }

    @Test
    void noCashIsTakenForATicketMlandCancelled() {
        when(mlandRemedies.findByTicketCodeOrderByCreatedAtDesc(TICKET)).thenReturn(List.of(
                edu.fpt.sep490_g22.ppswbs_backend.features.workshopsettlement.entity.SettlementTicketMlandRemedy.builder()
                        .ticketCode(TICKET).outcome("REFUND").build()));

        assertThatThrownBy(() -> service.collectCash(TICKET, 100_000, 100_000, "RECEIPT-1", null, BRANCH,
                STAFF, "corr")).hasMessageContaining("TICKET_MLAND_CANCELLED");
        assertThat(rows).isEmpty();
    }

    // ---- FR-067: counter work waits for the check-in ----

    private void ticket(boolean checkedIn) {
        when(booking.getTicketFolioContext(TICKET)).thenReturn(Optional.of(
                new edu.fpt.sep490_g22.ppswbs_backend.features.workshopbooking.facade.TicketFolioContext(TICKET, "GRP-1",
                        "LINE-1", "PKG-1", BRANCH, List.of("SES-1"), null, "OPS-1", null, 0L, null, 0L)));
        when(operations.serviceStarted("LINE-1")).thenReturn(true);
        when(operations.ticketCheckedIn("OPS-1")).thenReturn(checkedIn);
    }

    @Test
    void nothingIsCollectedBeforeTheTicketIsCheckedIn() {
        ticket(false);

        assertThatThrownBy(() -> service.collectCash(TICKET, 300_000, 300_000, "RECEIPT-1", null, BRANCH, STAFF, "corr"))
                .isInstanceOf(WorkshopSettlementConflictException.class).hasMessageContaining("TICKET_NOT_CHECKED_IN");
        assertThatThrownBy(() -> service.recordGatewayAttempt(TICKET, 300_000, "127.0.0.1", STAFF, "corr"))
                .isInstanceOf(WorkshopSettlementConflictException.class).hasMessageContaining("TICKET_NOT_CHECKED_IN");
        assertThat(rows).isEmpty();

        ticket(true);
        service.collectCash(TICKET, 300_000, 300_000, "RECEIPT-1", null, BRANCH, STAFF, "corr");
        assertThat(folio.getLifecycleStatus()).isEqualTo(SettlementFinalBillLifecycleStatus.FINALIZED.name());
    }

    @Test
    void aVnpayPartPaidAfterTheCheckInWasTakenBackIsKeptButDoesNotFinalizeTheFolio() {
        ticket(true);
        service.recordGatewayAttempt(TICKET, 300_000, "127.0.0.1", STAFF, "corr");
        ticket(false);

        service.confirmGatewayCollection(rows.getFirst().getExternalReference(), 300_000, "corr");

        assertThat(rows.getFirst().getStatus()).isEqualTo(FolioCollectionStatus.CONFIRMED);
        assertThat(folio.getLifecycleStatus()).isEqualTo(SettlementFinalBillLifecycleStatus.OPEN.name());
    }

    @Test
    void cashBelowTheAppliedAmountIsRefused() {
        assertThatThrownBy(() -> service.collectCash(TICKET, 300_000, 200_000, "R", null, BRANCH, STAFF, "corr"))
                .isInstanceOf(WorkshopSettlementValidationException.class);
    }

    @Test
    void anOddCashAmountIsRefusedBecauseCashIsTakenInWholeThousandsOnly() {
        assertThatThrownBy(() -> service.collectCash(TICKET, 300_666, 301_000, "R", null, BRANCH, STAFF, "corr"))
                .isInstanceOf(WorkshopSettlementValidationException.class)
                .hasMessageContaining("CASH_AMOUNT_NOT_ROUND");
    }

    // ---- T243 (2026-12-09): the last odd balance under 5,000 is taken as cash rounded up to the next thousand ----

    private void owe(long remainingVnd) {
        folio = SettlementFinalBill.builder().billReference(BILL).bookingReference(TICKET)
                .postPromotionAmountVnd(200_000L + remainingVnd).acceptedDepositAmountVnd(200_000L)
                .remainingAmountVnd(remainingVnd).currencyCode("VND")
                .lifecycleStatus(SettlementFinalBillLifecycleStatus.OPEN.name()).build();
        when(bills.findByBookingReferenceForUpdate(TICKET)).thenReturn(Optional.of(folio));
    }

    @Test
    void theWholeOddBalanceUnderFiveThousandIsTakenAsCashRoundedUpAndTheRoundingIsKept() {
        owe(3_333);

        var outcome = service.collectCash(TICKET, 3_333, 5_000, "R", null, BRANCH, STAFF, "corr");

        assertThat(outcome.amountVnd()).isEqualTo(3_333);
        assertThat(outcome.excessVnd()).isZero();
        assertThat(outcome.balanceDue()).isZero();
        assertThat(rows.get(0).getRoundingVnd()).isEqualTo(667);
        assertThat(rows.get(0).getCashReceivedVnd()).isEqualTo(5_000);
        assertThat(rows.get(0).getCashChangeVnd()).isEqualTo(1_000);
        assertThat(outcome.folioStatus()).isEqualTo(SettlementFinalBillLifecycleStatus.FINALIZED.name());
        verifyNoInteractions(bankRefunds);
        assertThat(FolioCollectionService.cashToHandOver(3_333)).isEqualTo(4_000);
        assertThat(FolioCollectionService.cashToHandOver(4_000)).isEqualTo(4_000);
    }

    @Test
    void anOddCashAmountUnderFiveThousandThatIsNotTheWholeBalanceIsStillRefused() {
        assertThatThrownBy(() -> service.collectCash(TICKET, 3_333, 4_000, "R", null, BRANCH, STAFF, "corr"))
                .hasMessageContaining("CASH_AMOUNT_NOT_ROUND");
        assertThat(rows).isEmpty();
    }

    @Test
    void roundedCashBelowTheNextThousandIsRefused() {
        owe(3_333);

        assertThatThrownBy(() -> service.collectCash(TICKET, 3_333, 3_500, "R", null, BRANCH, STAFF, "corr"))
                .hasMessageContaining("CASH_RECEIVED_BELOW_APPLIED_AMOUNT");
        assertThat(rows).isEmpty();
    }

    @Test
    void cashNeedsABranchBecauseItMustLandInThatBranchesCashBook() {
        assertThatThrownBy(() -> service.collectCash(TICKET, 300_000, 300_000, "R", null, null, STAFF, "corr"))
                .isInstanceOf(WorkshopSettlementValidationException.class);
    }

    @Test
    void aBalanceUnderTheVnpayFloorIsStillCollectableInCash() {
        folio.setRemainingAmountVnd(3_000L);

        var outcome = service.collectCash(TICKET, 3_000, 5_000, "RECEIPT-2", null, BRANCH, STAFF, "corr");

        assertThat(outcome.balanceDue()).isZero();
        assertThat(rows.get(0).getCashChangeVnd()).isEqualTo(2_000);
    }

    @Test
    void aCollectionThatWouldLeaveAnUncollectableRemainderIsRefused() {
        folio.setRemainingAmountVnd(300_666L);

        // 300,666 - 299,000 = 1,666: under 5,000 (no VNPay) and not a whole thousand (no cash).
        assertThatThrownBy(() -> service.collectCash(TICKET, 299_000, 299_000, "R-A", null, BRANCH, STAFF, "corr"))
                .isInstanceOf(WorkshopSettlementValidationException.class)
                .hasMessageContaining("COLLECTION_LEAVES_UNCOLLECTABLE_REMAINDER");
        // 300,666 - 300,000 = 666: same.
        assertThatThrownBy(() -> service.collectCash(TICKET, 300_000, 300_000, "R-B", null, BRANCH, STAFF, "corr"))
                .isInstanceOf(WorkshopSettlementValidationException.class)
                .hasMessageContaining("COLLECTION_LEAVES_UNCOLLECTABLE_REMAINDER");
        // The same rule holds for a VNPay part: 300,666 - 298,000 = 2,666.
        assertThatThrownBy(() -> service.recordGatewayAttempt(TICKET, 298_000, "127.0.0.1", STAFF, "corr"))
                .isInstanceOf(WorkshopSettlementValidationException.class)
                .hasMessageContaining("COLLECTION_LEAVES_UNCOLLECTABLE_REMAINDER");
        assertThat(rows).isEmpty();
    }

    @Test
    void aRemainderTheCounterCanStillCollectIsAllowed() {
        folio.setRemainingAmountVnd(300_666L);

        // 300,666 - 295,000 = 5,666: VNPay takes it (at least 5,000, odd is fine).
        service.collectCash(TICKET, 295_000, 295_000, "R-C", null, BRANCH, STAFF, "corr");
        assertThat(rows).hasSize(1);
    }

    @Test
    void aWholeThousandRemainderUnderTheVnpayFloorIsAllowedBecauseCashTakesIt() {
        folio.setRemainingAmountVnd(300_000L);

        // 300,000 - 297,000 = 3,000: whole thousand, collectable in cash.
        service.collectCash(TICKET, 297_000, 297_000, "R-D", null, BRANCH, STAFF, "corr");
        assertThat(rows).hasSize(1);
    }

    @Test
    void theSameCashReceiptCannotBeRecordedTwice() {
        folio.setRemainingAmountVnd(400_000L);
        service.collectCash(TICKET, 100_000, 100_000, "RECEIPT-9", null, BRANCH, STAFF, "corr");

        assertThatThrownBy(() -> service.collectCash(TICKET, 100_000, 100_000, "RECEIPT-9", null, BRANCH, STAFF, "c"))
                .isInstanceOf(WorkshopSettlementConflictException.class);
    }

    @Test
    void cashAboveTheBalanceIsKeptInFullAndFlaggedAsOwedBack() {
        var outcome = service.collectCash(TICKET, 350_000, 350_000, "RECEIPT-4", null, BRANCH, STAFF, "corr");

        assertThat(outcome.amountVnd()).isEqualTo(350_000);
        assertThat(outcome.excessVnd()).isEqualTo(50_000);
        assertThat(outcome.balanceDue()).isZero();
        verify(bankRefunds).open(eq(TICKET), any(), eq(RefundReason.EXCESS_OR_DUPLICATE_MONEY),
                eq(outcome.collectionReference()), eq(50_000L), eq("corr"));
    }

    // ---- several parts and mixed methods ----

    @Test
    void aBalanceMayBeCollectedInSeveralPartsAndMixedMethods() {
        service.collectCash(TICKET, 100_000, 100_000, "RECEIPT-5", null, BRANCH, STAFF, "corr");
        var vnpay = service.recordGatewayAttempt(TICKET, 200_000, null, STAFF, "corr");

        assertThat(vnpay.status()).isEqualTo(FolioCollectionStatus.PENDING_VERIFICATION);
        // FR-032: a pending part never reduces the balance.
        assertThat(vnpay.balanceDue()).isEqualTo(200_000);
        assertThat(vnpay.pendingVnd()).isEqualTo(200_000);
        assertThat(vnpay.folioStatus()).isEqualTo(SettlementFinalBillLifecycleStatus.OPEN.name());

        var confirmed = service.confirmGatewayCollection(
                row(vnpay.collectionReference()).getExternalReference(), 200_000, "corr");

        assertThat(confirmed.balanceDue()).isZero();
        assertThat(confirmed.pendingVnd()).isZero();
        assertThat(confirmed.folioStatus()).isEqualTo(SettlementFinalBillLifecycleStatus.FINALIZED.name());
    }

    @Test
    void aPartConfirmedAfterTheFolioClosedIsRecordedInFullAndOwedBackAsExcess() {
        // T158 / FR-034: the Mland cancellation did not wait for the pending part; confirming it later never throws
        // and never reduces a balance, the whole amount goes to the excess refund.
        var vnpay = service.recordGatewayAttempt(TICKET, 200_000, null, STAFF, "corr");
        folio.setLifecycleStatus(SettlementFinalBillLifecycleStatus.CLOSED.name());

        var confirmed = service.confirmGatewayCollection(
                row(vnpay.collectionReference()).getExternalReference(), 200_000, "corr");

        assertThat(confirmed.status()).isEqualTo(FolioCollectionStatus.CONFIRMED);
        assertThat(confirmed.excessVnd()).isEqualTo(200_000);
        assertThat(folio.getLifecycleStatus()).isEqualTo(SettlementFinalBillLifecycleStatus.CLOSED.name());
        verify(bankRefunds).open(eq(TICKET), any(), eq(RefundReason.EXCESS_OR_DUPLICATE_MONEY),
                eq(vnpay.collectionReference()), eq(200_000L), eq("corr"));
    }

    @Test
    void thesSameBalanceIsNeverAssignedTwice() {
        service.recordGatewayAttempt(TICKET, 300_000, null, STAFF, "corr");

        assertThatThrownBy(() -> service.recordGatewayAttempt(TICKET, 5_000, null, STAFF, "corr"))
                .isInstanceOf(WorkshopSettlementConflictException.class);
    }

    // ---- gateway parts ----

    @Test
    void aGatewayPartUnderFiveThousandIsRefusedInsteadOfRounded() {
        assertThatThrownBy(() -> service.recordGatewayAttempt(TICKET, 4_999, "10.0.0.1", STAFF, "corr"))
                .isInstanceOf(WorkshopSettlementValidationException.class);
        verifyNoInteractions(checkout, paymentOwners);
    }

    // ---- T108: the server creates the merchant reference and the VNPay checkout ----

    @Test
    void theServerCreatesTheMerchantReferenceAndATenMinuteCheckoutForAVnpayPart() {
        Instant before = Instant.now();

        var attempt = service.recordGatewayAttempt(TICKET, 300_000, "10.0.0.1", STAFF, "corr");

        SettlementFolioCollection part = row(attempt.collectionReference());
        String merchant = part.getExternalReference();
        assertThat(merchant).matches("FOL[0-9A-F]{32}");
        assertThat(part.getPaymentUrlSnapshot()).isEqualTo("https://pay.example/" + merchant);
        assertThat(part.getPaymentExpiresAt()).isBetween(before.plus(Duration.ofMinutes(10)),
                Instant.now().plus(Duration.ofMinutes(10)));
        assertThat(part.getProviderCreateDate()).matches("[0-9]{14}");
        assertThat(part.getStatus()).isEqualTo(FolioCollectionStatus.PENDING_VERIFICATION);
        ArgumentCaptor<Instant> created = ArgumentCaptor.forClass(Instant.class);
        verify(checkout).createFinalPaymentUrl(eq(merchant), eq(TICKET), eq(300_000L), created.capture(),
                eq(part.getPaymentExpiresAt()), eq("10.0.0.1"));
        assertThat(Duration.between(created.getValue(), part.getPaymentExpiresAt())).isEqualTo(Duration.ofMinutes(10));
        verify(paymentOwners).registerOwner(merchant, TICKET, "FINAL_PAYMENT", 300_000L, "VND",
                part.getProviderCreateDate());
    }

    @Test
    void twoVnpayPartsNeverShareAMerchantReference() {
        var first = service.recordGatewayAttempt(TICKET, 100_000, null, STAFF, "corr");
        service.markPendingFailed(first.collectionReference(), MANAGER, "Khach doi phuong thuc", "corr");
        var second = service.recordGatewayAttempt(TICKET, 100_000, null, STAFF, "corr");

        assertThat(row(first.collectionReference()).getExternalReference())
                .isNotEqualTo(row(second.collectionReference()).getExternalReference());
        verify(checkout, times(2)).createFinalPaymentUrl(anyString(), eq(TICKET), eq(100_000L), any(), any(),
                eq("127.0.0.1"));
    }

    // ---- T109: a stuck pending part is failed by a Manager with a reason, or by VNPay's own answer ----

    @Test
    void anotherMethodWaitsUntilAPendingGatewayPartIsReconciled() {
        var attempt = service.recordGatewayAttempt(TICKET, 300_000, null, STAFF, "corr");

        assertThatThrownBy(() -> service.collectCash(TICKET, 300_000, 300_000, "RECEIPT-6", null, BRANCH, STAFF, "c"))
                .isInstanceOf(WorkshopSettlementConflictException.class)
                .hasMessageContaining("PENDING_GATEWAY_PART_MUST_BE_RECONCILED");

        // Reconciled as not paid, and only then is the balance free again.
        var failed = service.markPendingFailed(attempt.collectionReference(), MANAGER, "Khach khong thanh toan", "corr");
        assertThat(failed.status()).isEqualTo(FolioCollectionStatus.FAILED);
        assertThat(row(attempt.collectionReference()).getPaymentUrlSnapshot()).isNull();
        ArgumentCaptor<SettlementBusinessAudit> saved = ArgumentCaptor.forClass(SettlementBusinessAudit.class);
        verify(audits, atLeastOnce()).save(saved.capture());
        assertThat(saved.getAllValues()).anySatisfy(audit -> {
            assertThat(audit.getActionCode()).isEqualTo("FOLIO_COLLECTION_FAILED");
            assertThat(audit.getActorReference()).isEqualTo("account:" + MANAGER);
            assertThat(audit.getReasonReference()).isEqualTo("Khach khong thanh toan");
        });
        var cash = service.collectCash(TICKET, 300_000, 300_000, "RECEIPT-7", null, BRANCH, STAFF, "corr");
        assertThat(cash.balanceDue()).isZero();
    }

    @Test
    void aFailedPartCannotBeFailedAgain() {
        var vnpay = service.recordGatewayAttempt(TICKET, 300_000, null, STAFF, "corr");

        service.markPendingFailed(vnpay.collectionReference(), MANAGER, "Khong thay tien ve", "corr");

        assertThat(row(vnpay.collectionReference()).getStatus()).isEqualTo(FolioCollectionStatus.FAILED);
        assertThatThrownBy(() -> service.markPendingFailed(vnpay.collectionReference(), MANAGER, "Lan hai", "c"))
                .isInstanceOf(WorkshopSettlementConflictException.class)
                .hasMessageContaining("COLLECTION_NOT_PENDING");
    }

    @Test
    void theAutomaticFailureAfter24HoursIsAuditedAsSystemAndOnlyFailsAPendingPart() {
        var attempt = service.recordGatewayAttempt(TICKET, 300_000, null, STAFF, "corr");
        String merchant = row(attempt.collectionReference()).getExternalReference();

        assertThat(service.autoFailGatewayCollection(merchant, "VNPAY_QUERYDR_NO_PAYMENT_AFTER_24H", "FQDR-1"))
                .isTrue();
        assertThat(service.autoFailGatewayCollection(merchant, "VNPAY_QUERYDR_NO_PAYMENT_AFTER_24H", "FQDR-2"))
                .isFalse();

        assertThat(row(attempt.collectionReference()).getStatus()).isEqualTo(FolioCollectionStatus.FAILED);
        ArgumentCaptor<SettlementBusinessAudit> saved = ArgumentCaptor.forClass(SettlementBusinessAudit.class);
        verify(audits, atLeastOnce()).save(saved.capture());
        assertThat(saved.getAllValues()).filteredOn(a -> "FOLIO_GATEWAY_COLLECTION_AUTO_FAILED".equals(a.getActionCode()))
                .singleElement().satisfies(audit -> {
                    assertThat(audit.getActorReference()).isEqualTo("SYSTEM");
                    assertThat(audit.getReasonReference()).isEqualTo("VNPAY_QUERYDR_NO_PAYMENT_AFTER_24H");
                });
    }

    @Test
    void failingAPartNeedsAReason() {
        var attempt = service.recordGatewayAttempt(TICKET, 300_000, null, STAFF, "corr");

        assertThatThrownBy(() -> service.markPendingFailed(attempt.collectionReference(), MANAGER, "  ", "corr"))
                .isInstanceOf(WorkshopSettlementValidationException.class);
        assertThat(row(attempt.collectionReference()).getStatus()).isEqualTo(FolioCollectionStatus.PENDING_VERIFICATION);
    }

    @Test
    void vnpaysOwnFailureFailsOnlyAPendingPartAsTheSystem() {
        var attempt = service.recordGatewayAttempt(TICKET, 300_000, null, STAFF, "corr");
        String merchant = row(attempt.collectionReference()).getExternalReference();

        assertThat(service.failGatewayCollectionFromProvider(merchant, "VNPAY_IPN_TRANSACTION_STATUS_02", "IPN-1"))
                .isTrue();
        assertThat(service.failGatewayCollectionFromProvider(merchant, "VNPAY_IPN_TRANSACTION_STATUS_02", "IPN-1"))
                .isFalse();
        assertThat(service.failGatewayCollectionFromProvider("UNKNOWN-REF", "x", "c")).isFalse();

        assertThat(row(attempt.collectionReference()).getStatus()).isEqualTo(FolioCollectionStatus.FAILED);
        ArgumentCaptor<SettlementBusinessAudit> saved = ArgumentCaptor.forClass(SettlementBusinessAudit.class);
        verify(audits, atLeastOnce()).save(saved.capture());
        assertThat(saved.getAllValues()).filteredOn(a -> "FOLIO_GATEWAY_COLLECTION_FAILED".equals(a.getActionCode()))
                .singleElement().satisfies(audit -> {
                    assertThat(audit.getActorReference()).isEqualTo("SYSTEM");
                    assertThat(audit.getReasonReference()).isEqualTo("VNPAY_IPN_TRANSACTION_STATUS_02");
                });
    }

    @Test
    void signedGatewayEvidenceConfirmsItsOwnPartAndIsSafeToReplay() {
        var attempt = service.recordGatewayAttempt(TICKET, 300_000, null, STAFF, "corr");
        String merchant = row(attempt.collectionReference()).getExternalReference();

        var first = service.confirmGatewayCollection(merchant, 300_000, "corr");
        var second = service.confirmGatewayCollection(merchant, 300_000, "corr");

        assertThat(attempt.collectionReference()).isEqualTo(first.collectionReference());
        assertThat(first.balanceDue()).isZero();
        assertThat(second.status()).isEqualTo(FolioCollectionStatus.CONFIRMED);
        assertThat(row(attempt.collectionReference()).getPaymentUrlSnapshot()).isNull();
        verify(bills, atLeastOnce()).saveAndFlush(any());
    }

    @Test
    void gatewayEvidenceForAnotherAmountIsRefused() {
        var attempt = service.recordGatewayAttempt(TICKET, 300_000, null, STAFF, "corr");
        String merchant = row(attempt.collectionReference()).getExternalReference();

        assertThatThrownBy(() -> service.confirmGatewayCollection(merchant, 299_000, "corr"))
                .isInstanceOf(WorkshopSettlementConflictException.class);
    }

    // ---- T110: verified money that settles no part is owed back in full ----

    @Test
    void unappliedGatewayMoneyOpensAnExcessBankRefundForTheWholeAmountWithAnAudit() {
        folio.setGroupReference("GRP-TEST0001");

        service.routeUnappliedGatewayMoney(folio, "FOL-REF", "VNPAY-999", 300_000, "FOLIO_NOT_OPEN", "corr");

        verify(bankRefunds).open(TICKET, "GRP-TEST0001", RefundReason.EXCESS_OR_DUPLICATE_MONEY, "VNPAY-999",
                300_000, "corr");
        ArgumentCaptor<SettlementBusinessAudit> saved = ArgumentCaptor.forClass(SettlementBusinessAudit.class);
        verify(audits).save(saved.capture());
        assertThat(saved.getValue().getActionCode()).isEqualTo("FOLIO_GATEWAY_MONEY_EXCESS_OWED");
        assertThat(saved.getValue().getReasonReference()).isEqualTo("FOLIO_NOT_OPEN");
        assertThat(saved.getValue().getEvidenceReference()).isEqualTo("FOL-REF");
    }

    // ---- folio state ----

    @Test
    void aFinalizedFolioTakesNoFurtherCollection() {
        service.collectCash(TICKET, 300_000, 300_000, "RECEIPT-8", null, BRANCH, STAFF, "corr");

        assertThatThrownBy(() -> service.collectCash(TICKET, 1_000, 1_000, "RECEIPT-10", null, BRANCH, STAFF, "c"))
                .isInstanceOf(WorkshopSettlementConflictException.class);
    }

    @Test
    void aFolioWithNothingOwedTakesNoCollection() {
        folio.setRemainingAmountVnd(0L);

        assertThatThrownBy(() -> service.collectCash(TICKET, 1_000, 1_000, "RECEIPT-11", null, BRANCH, STAFF, "c"))
                .isInstanceOf(WorkshopSettlementConflictException.class)
                .hasMessageContaining("FOLIO_HAS_NO_BALANCE");
    }

    @Test
    void addOnChargesRaiseTheBalanceThatMayBeCollected() {
        when(charges.findByBillReferenceAndLifecycleStatusOrderByIdAsc(BILL, "CONFIRMED")).thenReturn(List.of(
                SettlementCharge.builder().billReference(BILL).amountVnd(50_000L).lifecycleStatus("CONFIRMED").build()));

        var outcome = service.collectCash(TICKET, 350_000, 350_000, "RECEIPT-12", null, BRANCH, STAFF, "corr");

        assertThat(outcome.excessVnd()).isZero();
        assertThat(outcome.balanceDue()).isZero();
    }

    // ---- finalization and handover (T095) ----

    @Test
    void anUnprovenPartKeepsTheFolioOpenUntilItIsConfirmed() {
        service.recordGatewayAttempt(TICKET, 300_000, null, STAFF, "corr");

        SettlementFinalBill afterRecord = finalization.finalizeIfSettled(folio, "corr");

        assertThat(afterRecord.getLifecycleStatus()).isEqualTo(SettlementFinalBillLifecycleStatus.OPEN.name());
    }

}
