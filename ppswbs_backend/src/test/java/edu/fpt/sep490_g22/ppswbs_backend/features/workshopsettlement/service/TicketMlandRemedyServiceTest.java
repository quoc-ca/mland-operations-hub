package edu.fpt.sep490_g22.ppswbs_backend.features.workshopsettlement.service;

import edu.fpt.sep490_g22.ppswbs_backend.features.accountmanagement.facade.ActorRole;
import edu.fpt.sep490_g22.ppswbs_backend.features.accountmanagement.facade.ActorStatus;
import edu.fpt.sep490_g22.ppswbs_backend.features.accountmanagement.facade.CurrentAccountActor;
import edu.fpt.sep490_g22.ppswbs_backend.features.loyaltypromotion.facade.*;
import edu.fpt.sep490_g22.ppswbs_backend.features.workshopbooking.facade.*;
import edu.fpt.sep490_g22.ppswbs_backend.features.workshopoperations.facade.*;
import edu.fpt.sep490_g22.ppswbs_backend.features.workshopsettlement.dao.*;
import edu.fpt.sep490_g22.ppswbs_backend.features.workshopsettlement.dto.TicketRemedyDtos.*;
import edu.fpt.sep490_g22.ppswbs_backend.features.workshopsettlement.entity.*;
import edu.fpt.sep490_g22.ppswbs_backend.features.workshopsettlement.facade.WorkshopBookingSettlementAdapter;
import edu.fpt.sep490_g22.ppswbs_backend.features.workshopsettlement.facade.WorkshopOperationsSettlementAdapter;
import edu.fpt.sep490_g22.ppswbs_backend.features.workshopsettlement.service.*;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.DisplayName;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.params.ParameterizedTest;
import org.junit.jupiter.params.provider.EnumSource;
import org.junit.jupiter.api.extension.ExtendWith;
import org.mockito.ArgumentCaptor;
import org.mockito.Mock;
import org.mockito.junit.jupiter.MockitoExtension;

import java.time.Instant;
import java.time.temporal.ChronoUnit;
import java.util.*;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;
import static org.mockito.ArgumentMatchers.*;
import static org.mockito.Mockito.*;

@ExtendWith(MockitoExtension.class)
class TicketMlandRemedyServiceTest {

    @Mock
    private SettlementTicketMlandRemedyRepository remedyRepository;
    @Mock
    private SettlementFinalBillRepository bills;
    @Mock
    private SettlementFolioCollectionRepository collections;
    @Mock
    private SettlementEvidenceConclusionRepository evidence;
    @Mock
    private SettlementBusinessAuditRepository audits;
    @Mock
    private WorkshopBookingSettlementAdapter booking;
    @Mock
    private WorkshopOperationsSettlementAdapter operations;
    @Mock
    private BankRefundService bankRefunds;
    @Mock
    private edu.fpt.sep490_g22.ppswbs_backend.features.workshopsettlement.dao.SettlementRefundRequestRepository refundRequests;
    @Mock
    private LoyaltyFacade loyalty;
    @Mock
    private SettlementCustomerNotifier notifier;
    @Mock
    private SettlementIdempotencyService idempotency;
    @Mock
    private CancellationHandoffCompletionService handoffCompletion;
    @Mock
    private TicketChangeNotifier changeNotifier;

    private TicketMlandRemedyService service;

    private static final String GROUP_CODE = "GRP-MLAND-01";
    private static final String TICKET_CODE = "TK-MLAND-001";
    private static final UUID OPS_TICKET_REF = UUID.randomUUID();
    private static final Long BUYER_ACCOUNT_ID = 200L;
    private static final String IDEMPOTENCY_KEY = "idempotency-key-mland-remedy-123";
    private static final String OFFERED_SESSION = "11111111-1111-4111-8111-111111111111";

    @BeforeEach
    void setUp() {
        service = new TicketMlandRemedyService(
                remedyRepository,
                bills,
                collections,
                evidence,
                audits,
                booking,
                operations,
                bankRefunds,
                loyalty,
                notifier,
                idempotency,
                new WorkshopSettlementAuthorizationService(
                        mock(edu.fpt.sep490_g22.ppswbs_backend.features.accountmanagement.facade.AccountFacade.class),
                        audits, operations),
                handoffCompletion,
                new MlandCancelledFolioCloser(remedyRepository,
                        refundRequests, collections, bills, audits),
                changeNotifier
        );
        lenient().when(idempotency.findOutcomeReference(anyString(), anyString())).thenReturn(Optional.empty());
        lenient().when(idempotency.execute(anyString(), anyString(), any())).thenAnswer(invocation -> {
            java.util.function.Supplier<String> supplier = invocation.getArgument(2);
            return new SettlementIdempotencyResult(false, supplier.get());
        });
    }

    private TicketFolioContext createContext(String ticketCode, UUID opsRef, long pointsUsed, String partRef) {
        return new TicketFolioContext(
                ticketCode,
                GROUP_CODE,
                "LINE-1",
                "PKG-01",
                1L,
                List.of(UUID.randomUUID().toString()),
                BUYER_ACCOUNT_ID,
                opsRef != null ? opsRef.toString() : null,
                Instant.now().plus(48, ChronoUnit.HOURS),
                pointsUsed,
                partRef
        );
    }

    private SettlementFinalBill createBill(String ticketCode, long depositAmount) {
        return SettlementFinalBill.builder()
                .billReference("BILL-" + ticketCode)
                .bookingReference(ticketCode)
                .lifecycleStatus(SettlementFinalBillLifecycleStatus.OPEN.name())
                .postPromotionAmountVnd(depositAmount)
                .acceptedDepositAmountVnd(depositAmount)
                .remainingAmountVnd(0L)
                .currencyCode("VND")
                .build();
    }

    private SettlementTicketMlandRemedy createPendingRemedy(String ticketCode, Instant replacementStartAt) {
        Instant deadline = replacementStartAt.minus(24, ChronoUnit.HOURS);
        return SettlementTicketMlandRemedy.builder()
                .id(1L)
                .remedyReference("MREMEDY-" + UUID.randomUUID())
                .ticketCode(ticketCode)
                .groupCode(GROUP_CODE)
                .cancelledSessionReference(UUID.randomUUID().toString())
                .replacementSessionReferences(OFFERED_SESSION)
                .replacementStartAt(replacementStartAt)
                .answerDeadlineAt(deadline)
                .outcome("PENDING_ANSWER")
                .createdAt(Instant.now().minus(2, ChronoUnit.HOURS))
                .updatedAt(Instant.now().minus(2, ChronoUnit.HOURS))
                .build();
    }

    @Test
    @DisplayName("createOffer: creates remedy offer with answer deadline 24h before replacement start and notifies buyer")
    void createOffer_success() {
        TicketFolioContext ctx = createContext(TICKET_CODE, OPS_TICKET_REF, 500L, "L1-T1");
        when(booking.getTicketFolioContext(TICKET_CODE)).thenReturn(Optional.of(ctx));
        lenient().when(bills.findByBookingReference(TICKET_CODE)).thenReturn(Optional.of(createBill(TICKET_CODE, 100_000L)));
        when(remedyRepository.findByTicketCodeAndOutcome(TICKET_CODE, "PENDING_ANSWER")).thenReturn(Optional.empty());
        when(remedyRepository.save(any(SettlementTicketMlandRemedy.class))).thenAnswer(i -> i.getArgument(0));

        Instant replacementStart = Instant.now().plus(72, ChronoUnit.HOURS);
        String cancelledSession = UUID.randomUUID().toString();
        List<String> replacementSessions = List.of(UUID.randomUUID().toString());

        SettlementTicketMlandRemedy result = service.createOffer(
                TICKET_CODE,
                cancelledSession,
                replacementSessions,
                replacementStart,
                "CORR-01"
        );

        assertThat(result).isNotNull();
        assertThat(result.getTicketCode()).isEqualTo(TICKET_CODE);
        assertThat(result.getGroupCode()).isEqualTo(GROUP_CODE);
        assertThat(result.getOutcome()).isEqualTo("PENDING_ANSWER");
        assertThat(result.getAnswerDeadlineAt()).isEqualTo(replacementStart.minus(24, ChronoUnit.HOURS));

        verify(notifier).notifyMlandRemedyOffer(eq(TICKET_CODE), eq(cancelledSession), anyString(), eq(result.getAnswerDeadlineAt()), eq("CORR-01"));
        verify(audits).save(argThat(a -> "MLAND_REMEDY_OFFER_CREATED".equals(a.getActionCode())));
        verify(notifier).notifyMlandRemedyRecipientOf(TICKET_CODE, result.getAnswerDeadlineAt(), "CORR-01");
    }

    @Test
    @DisplayName("createOffer: throws NOT_FOUND when ticket unknown")
    void createOffer_ticketNotFound() {
        when(booking.getTicketFolioContext("UNKNOWN")).thenReturn(Optional.empty());

        assertThatThrownBy(() -> service.createOffer("UNKNOWN", "S1", List.of("S2"), Instant.now().plus(48, ChronoUnit.HOURS), "CORR"))
                .isInstanceOf(WorkshopSettlementNotFoundException.class);
    }

    @Test
    @DisplayName("createOffer: throws CONFLICT when the final bill is CLOSED")
    void createOffer_billNotOpen() {
        TicketFolioContext ctx = createContext(TICKET_CODE, OPS_TICKET_REF, 0L, "L1-T1");
        when(booking.getTicketFolioContext(TICKET_CODE)).thenReturn(Optional.of(ctx));
        SettlementFinalBill bill = createBill(TICKET_CODE, 100_000L);
        bill.setLifecycleStatus("CLOSED");
        lenient().when(bills.findByBookingReference(TICKET_CODE)).thenReturn(Optional.of(bill));

        assertThatThrownBy(() -> service.createOffer(TICKET_CODE, "S1", List.of("S2"), Instant.now().plus(48, ChronoUnit.HOURS), "CORR"))
                .isInstanceOf(WorkshopSettlementConflictException.class)
                .hasMessageContaining("FINAL_BILL_NOT_OPEN");
    }

    @Test
    @DisplayName("FR-043: a FINALIZED or OPEN folio gets a remedy, a CLOSED one does not")
    void canOpenRemedy_includesFinalizedFolio() {
        SettlementFinalBill bill = createBill(TICKET_CODE, 100_000L);
        lenient().when(bills.findByBookingReference(TICKET_CODE)).thenReturn(Optional.of(bill));

        bill.setLifecycleStatus("FINALIZED");
        assertThat(service.canOpenRemedy(TICKET_CODE, "S1")).isTrue();
        bill.setLifecycleStatus("OPEN");
        assertThat(service.canOpenRemedy(TICKET_CODE, "S1")).isTrue();
        bill.setLifecycleStatus("CLOSED");
        assertThat(service.canOpenRemedy(TICKET_CODE, "S1")).isFalse();
    }

    @Test
    @DisplayName("answerOffer: Member buyer accepts replacement before deadline -> sessions replaced in 003.2, outcome MOVED")
    void answerOffer_memberAcceptReplacement_success() {
        TicketFolioContext ctx = createContext(TICKET_CODE, OPS_TICKET_REF, 500L, "L1-T1");
        when(booking.getTicketFolioContext(TICKET_CODE)).thenReturn(Optional.of(ctx));

        Instant replacementStart = Instant.now().plus(48, ChronoUnit.HOURS);
        SettlementTicketMlandRemedy offer = createPendingRemedy(TICKET_CODE, replacementStart);
        when(remedyRepository.findByTicketCodeAndOutcome(TICKET_CODE, "PENDING_ANSWER")).thenReturn(Optional.of(offer));
        when(booking.consumeBuyerProof(any())).thenReturn(ConsumeBuyerProofResult.accepted());
        when(operations.replaceTicketSessions(any())).thenReturn(TicketSessionReplacementOutcome.accepted());
        when(remedyRepository.save(any())).thenAnswer(i -> i.getArgument(0));

        CurrentAccountActor memberActor = new CurrentAccountActor(BUYER_ACCOUNT_ID, ActorRole.MEMBER, ActorStatus.ACTIVE, true, List.of());
        TicketRemedyAnswerRequestDto request = new TicketRemedyAnswerRequestDto(TicketRemedyAnswer.ACCEPT_REPLACEMENT, null, OFFERED_SESSION);

        TicketRemedyAnswerResponseDto response = service.answerOffer(
                TICKET_CODE,
                request,
                IDEMPOTENCY_KEY,
                "CORR-01",
                memberActor
        );

        assertThat(response).isNotNull();
        assertThat(response.answer()).isEqualTo(TicketRemedyAnswer.ACCEPT_REPLACEMENT);
        assertThat(response.outcome()).isEqualTo("MOVED");
        assertThat(response.refundRequestReference()).isNull();
        assertThat(response.pointsReturned()).isZero();
        assertThat(response.voucherRestored()).isFalse();

        verify(operations).replaceTicketSessions(argThat(cmd ->
                cmd.type() == TicketReplacementType.MLAND
                        && cmd.lines().getFirst().ticketReference().equals(OPS_TICKET_REF)
                        && cmd.lines().getFirst().targetSessionReferences().equals(List.of(UUID.fromString(OFFERED_SESSION)))
        ));
        assertThat(response.selectedReplacementSessionReference()).isEqualTo(OFFERED_SESSION);
        verifyNoInteractions(bankRefunds);
        verify(audits).save(argThat(a -> "MLAND_REMEDY_ACCEPTED_REPLACEMENT".equals(a.getActionCode())));
        verify(changeNotifier).mlandMoved(TICKET_CODE, ctx, List.of(UUID.fromString(OFFERED_SESSION)),
                offer.getRemedyReference(), "CORR-01");
        verify(notifier, never()).notifyMlandRemedyTicketCancelledRecipient(any(), any(), any());
    }

    @Test
    @DisplayName("answerOffer: Member buyer chooses refund -> 100% bank refund, cancel seats, return points, restore voucher once, close folio")
    void answerOffer_memberChooseRefund_success() {
        TicketFolioContext ctx = createContext(TICKET_CODE, OPS_TICKET_REF, 300L, "L1-T1");
        when(booking.getTicketFolioContext(TICKET_CODE)).thenReturn(Optional.of(ctx));

        Instant replacementStart = Instant.now().plus(48, ChronoUnit.HOURS);
        SettlementTicketMlandRemedy offer = createPendingRemedy(TICKET_CODE, replacementStart);
        when(remedyRepository.findByTicketCodeAndOutcome(TICKET_CODE, "PENDING_ANSWER")).thenReturn(Optional.of(offer));
        when(booking.consumeBuyerProof(any())).thenReturn(ConsumeBuyerProofResult.accepted());

        // Collections: 50,000 deposit + 20,000 counter confirmed = 70,000 VND
        lenient().when(bills.findByBookingReference(TICKET_CODE)).thenReturn(Optional.of(createBill(TICKET_CODE, 50_000L)));
        lenient().when(bills.findByBookingReferenceForUpdate(TICKET_CODE)).thenReturn(Optional.of(createBill(TICKET_CODE, 50_000L)));
        lenient().when(collections.findByBookingReferenceOrderByIdAsc(TICKET_CODE)).thenReturn(List.of(
                SettlementFolioCollection.builder().amountVnd(20_000L).status(FolioCollectionStatus.CONFIRMED).build()
        ));
        lenient().when(evidence.findByBookingReferenceAndConclusion(eq(TICKET_CODE), anyString())).thenReturn(List.of());

        SettlementRefundRequest refundReq = SettlementRefundRequest.builder()
                .requestReference("REFUND-M-01")
                .amountVnd(70_000L)
                .status(RefundRequestStatus.PENDING_ACCOUNT)
                .build();
        when(bankRefunds.openRemainder(eq(TICKET_CODE), eq(GROUP_CODE), eq(RefundReason.MLAND_CANCELLATION), anyString(), anyString()))
                .thenReturn(new BankRefundService.OpenedRefund(refundReq, "token-123"));

        when(operations.cancelTicket(eq(OPS_TICKET_REF), anyString(), anyString(), anyString()))
                .thenReturn(TicketCancellationOutcome.accepted(OPS_TICKET_REF, List.of()));

        // Loyalty: returns points + restores voucher
        BookingGroupLoyaltyOutcomeSource loyaltySource = new BookingGroupLoyaltyOutcomeSource(
                true, "SNAP-1", 1, Instant.now().plus(7, ChronoUnit.DAYS), List.of()
        );
        when(booking.groupLoyaltyOutcomeSource(GROUP_CODE)).thenReturn(loyaltySource);
        when(loyalty.restoreVoucherForCancelledTicket(any())).thenReturn(VoucherRestorationOutcome.RESTORED);
        when(remedyRepository.save(any())).thenAnswer(i -> i.getArgument(0));

        CurrentAccountActor memberActor = new CurrentAccountActor(BUYER_ACCOUNT_ID, ActorRole.MEMBER, ActorStatus.ACTIVE, true, List.of());
        TicketRemedyAnswerRequestDto request = new TicketRemedyAnswerRequestDto(TicketRemedyAnswer.REFUND, null);

        TicketRemedyAnswerResponseDto response = service.answerOffer(
                TICKET_CODE,
                request,
                IDEMPOTENCY_KEY,
                "CORR-02",
                memberActor
        );

        assertThat(response).isNotNull();
        assertThat(response.answer()).isEqualTo(TicketRemedyAnswer.REFUND);
        assertThat(response.outcome()).isEqualTo("REFUND");
        assertThat(response.refundRequestReference()).isEqualTo("REFUND-M-01");
        assertThat(response.pointsReturned()).isEqualTo(300L);
        assertThat(response.voucherRestored()).isTrue();

        verify(bankRefunds).openRemainder(eq(TICKET_CODE), eq(GROUP_CODE), eq(RefundReason.MLAND_CANCELLATION), anyString(), anyString());
        verify(operations).cancelTicket(eq(OPS_TICKET_REF), anyString(), anyString(), anyString());
        verify(loyalty).restoreVoucherForCancelledTicket(new RestoreVoucherCommand(GROUP_CODE, TICKET_CODE, "L1-T1",
                TicketCancellationKind.MLAND_CANCELLED));
        assertThat(response.voucherRestoration()).isEqualTo(new VoucherRestorationDto(true, null));
        verify(handoffCompletion).completeIfResolved(eq(offer.getCancelledSessionReference()), any());
        // T113: money goes back, so the folio stays open until the bank refund is REFUNDED.
        verify(bills, never()).save(argThat(b -> SettlementFinalBillLifecycleStatus.CLOSED.name().equals(b.getLifecycleStatus())));
        verify(audits).save(argThat(a -> "MLAND_REMEDY_CHOSEN_REFUND".equals(a.getActionCode())));
        verifyNoInteractions(changeNotifier);
        verify(notifier).notifyMlandRemedyTicketCancelledRecipient(eq(TICKET_CODE), anyString(), anyString());
    }

    @Test
    @DisplayName("answerOffer: Guest buyer with valid buyerVerificationReference chooses refund -> succeeds")
    void answerOffer_guestBuyer_success() {
        TicketFolioContext ctx = createContext(TICKET_CODE, OPS_TICKET_REF, 0L, "L1-T1");
        when(booking.getTicketFolioContext(TICKET_CODE)).thenReturn(Optional.of(ctx));

        Instant replacementStart = Instant.now().plus(48, ChronoUnit.HOURS);
        SettlementTicketMlandRemedy offer = createPendingRemedy(TICKET_CODE, replacementStart);
        when(remedyRepository.findByTicketCodeAndOutcome(TICKET_CODE, "PENDING_ANSWER")).thenReturn(Optional.of(offer));
        when(booking.consumeBuyerProof(any())).thenReturn(ConsumeBuyerProofResult.accepted());

        lenient().when(bills.findByBookingReference(TICKET_CODE)).thenReturn(Optional.of(createBill(TICKET_CODE, 50_000L)));
        lenient().when(bills.findByBookingReferenceForUpdate(TICKET_CODE)).thenReturn(Optional.of(createBill(TICKET_CODE, 50_000L)));
        lenient().when(collections.findByBookingReferenceOrderByIdAsc(TICKET_CODE)).thenReturn(List.of());
        lenient().when(evidence.findByBookingReferenceAndConclusion(eq(TICKET_CODE), anyString())).thenReturn(List.of());

        SettlementRefundRequest refundReq = SettlementRefundRequest.builder()
                .requestReference("REFUND-G-01")
                .amountVnd(50_000L)
                .status(RefundRequestStatus.PENDING_ACCOUNT)
                .build();
        when(bankRefunds.openRemainder(eq(TICKET_CODE), eq(GROUP_CODE), eq(RefundReason.MLAND_CANCELLATION), anyString(), anyString()))
                .thenReturn(new BankRefundService.OpenedRefund(refundReq, "token-456"));

        when(operations.cancelTicket(eq(OPS_TICKET_REF), anyString(), anyString(), anyString()))
                .thenReturn(TicketCancellationOutcome.accepted(OPS_TICKET_REF, List.of()));
        when(remedyRepository.save(any())).thenAnswer(i -> i.getArgument(0));

        String bvr = "bvr-" + "a".repeat(20);
        TicketRemedyAnswerRequestDto request = new TicketRemedyAnswerRequestDto(TicketRemedyAnswer.REFUND, bvr);

        TicketRemedyAnswerResponseDto response = service.answerOffer(
                TICKET_CODE,
                request,
                IDEMPOTENCY_KEY,
                "CORR-03",
                null // Guest unauthenticated
        );

        assertThat(response).isNotNull();
        assertThat(response.outcome()).isEqualTo("REFUND");
        assertThat(response.refundRequestReference()).isEqualTo("REFUND-G-01");
        verify(booking).consumeBuyerProof(argThat(cmd -> bvr.equals(cmd.buyerVerificationReference())));
    }

    @Test
    @DisplayName("answerOffer: counter Staff with buyerVerificationReference chooses refund -> succeeds")
    void answerOffer_counterStaff_success() {
        TicketFolioContext ctx = createContext(TICKET_CODE, OPS_TICKET_REF, 0L, "L1-T1");
        when(booking.getTicketFolioContext(TICKET_CODE)).thenReturn(Optional.of(ctx));

        Instant replacementStart = Instant.now().plus(48, ChronoUnit.HOURS);
        SettlementTicketMlandRemedy offer = createPendingRemedy(TICKET_CODE, replacementStart);
        when(remedyRepository.findByTicketCodeAndOutcome(TICKET_CODE, "PENDING_ANSWER")).thenReturn(Optional.of(offer));
        when(booking.consumeBuyerProof(any())).thenReturn(ConsumeBuyerProofResult.accepted());

        lenient().when(bills.findByBookingReference(TICKET_CODE)).thenReturn(Optional.of(createBill(TICKET_CODE, 50_000L)));
        lenient().when(bills.findByBookingReferenceForUpdate(TICKET_CODE)).thenReturn(Optional.of(createBill(TICKET_CODE, 50_000L)));
        lenient().when(collections.findByBookingReferenceOrderByIdAsc(TICKET_CODE)).thenReturn(List.of());
        lenient().when(evidence.findByBookingReferenceAndConclusion(eq(TICKET_CODE), anyString())).thenReturn(List.of());

        SettlementRefundRequest refundReq = SettlementRefundRequest.builder()
                .requestReference("REFUND-S-01")
                .amountVnd(50_000L)
                .status(RefundRequestStatus.PENDING_ACCOUNT)
                .build();
        when(bankRefunds.openRemainder(eq(TICKET_CODE), eq(GROUP_CODE), eq(RefundReason.MLAND_CANCELLATION), anyString(), anyString()))
                .thenReturn(new BankRefundService.OpenedRefund(refundReq, "token-789"));

        when(operations.cancelTicket(eq(OPS_TICKET_REF), anyString(), anyString(), anyString()))
                .thenReturn(TicketCancellationOutcome.accepted(OPS_TICKET_REF, List.of()));
        when(remedyRepository.save(any())).thenAnswer(i -> i.getArgument(0));

        String bvr = "bvr-" + "b".repeat(20);
        CurrentAccountActor staffActor = new CurrentAccountActor(888L, ActorRole.STAFF, ActorStatus.ACTIVE, true, List.of(1L));
        when(operations.staffAssignedToBooking(888L, "LINE-1")).thenReturn(true);
        TicketRemedyAnswerRequestDto request = new TicketRemedyAnswerRequestDto(TicketRemedyAnswer.REFUND, bvr);

        TicketRemedyAnswerResponseDto response = service.answerOffer(
                TICKET_CODE,
                request,
                IDEMPOTENCY_KEY,
                "CORR-04",
                staffActor
        );

        assertThat(response).isNotNull();
        assertThat(response.outcome()).isEqualTo("REFUND");
        verify(booking).consumeBuyerProof(argThat(cmd -> bvr.equals(cmd.buyerVerificationReference())));
    }

    @Test
    @DisplayName("answerOffer: non-owner Member (or companion recipient) refused with 403 NOT_GROUP_OWNER")
    void answerOffer_nonOwnerMember_throws403() {
        TicketFolioContext ctx = createContext(TICKET_CODE, OPS_TICKET_REF, 0L, "L1-T1");
        when(booking.getTicketFolioContext(TICKET_CODE)).thenReturn(Optional.of(ctx));

        Instant replacementStart = Instant.now().plus(48, ChronoUnit.HOURS);
        SettlementTicketMlandRemedy offer = createPendingRemedy(TICKET_CODE, replacementStart);
        when(remedyRepository.findByTicketCodeAndOutcome(TICKET_CODE, "PENDING_ANSWER")).thenReturn(Optional.of(offer));

        CurrentAccountActor strangerMember = new CurrentAccountActor(999L, ActorRole.MEMBER, ActorStatus.ACTIVE, true, List.of());
        TicketRemedyAnswerRequestDto request = new TicketRemedyAnswerRequestDto(TicketRemedyAnswer.REFUND, null);

        assertThatThrownBy(() -> service.answerOffer(TICKET_CODE, request, IDEMPOTENCY_KEY, "CORR", strangerMember))
                .isInstanceOf(WorkshopSettlementAuthorizationException.class)
                .hasMessageContaining("NOT_GROUP_OWNER");
    }

    @ParameterizedTest
    @EnumSource(value = ActorRole.class, names = {"ADMIN"})
    @DisplayName("Admin may neither read nor answer a remedy offer, even with a buyer proof")
    void adminIsRefusedForReadAndAnswer(ActorRole role) {
        TicketFolioContext ctx = createContext(TICKET_CODE, OPS_TICKET_REF, 0L, "L1-T1");
        when(booking.getTicketFolioContext(TICKET_CODE)).thenReturn(Optional.of(ctx));
        SettlementTicketMlandRemedy offer = createPendingRemedy(TICKET_CODE, Instant.now().plus(48, ChronoUnit.HOURS));
        when(remedyRepository.findByTicketCodeAndOutcome(TICKET_CODE, "PENDING_ANSWER")).thenReturn(Optional.of(offer));
        CurrentAccountActor admin = new CurrentAccountActor(77L, role, ActorStatus.ACTIVE, false, List.of());
        TicketRemedyAnswerRequestDto request = new TicketRemedyAnswerRequestDto(TicketRemedyAnswer.REFUND, "bvr-" + "a".repeat(20));

        assertThatThrownBy(() -> service.getOffer(TICKET_CODE, admin))
                .isInstanceOf(WorkshopSettlementAuthorizationException.class);
        assertThatThrownBy(() -> service.answerOffer(TICKET_CODE, request, IDEMPOTENCY_KEY, "CORR", admin))
                .isInstanceOf(WorkshopSettlementAuthorizationException.class)
                .hasMessageContaining("STAFF_OR_MANAGER_REQUIRED");
    }

    @Test
    @DisplayName("T116: answerOffer by Staff outside the ticket's location, or suspended, is refused before the proof")
    void answerOffer_staffOutOfScopeOrInactive_isRefused() {
        TicketFolioContext ctx = createContext(TICKET_CODE, OPS_TICKET_REF, 0L, "L1-T1");
        when(booking.getTicketFolioContext(TICKET_CODE)).thenReturn(Optional.of(ctx));
        SettlementTicketMlandRemedy offer = createPendingRemedy(TICKET_CODE, Instant.now().plus(48, ChronoUnit.HOURS));
        when(remedyRepository.findByTicketCodeAndOutcome(TICKET_CODE, "PENDING_ANSWER")).thenReturn(Optional.of(offer));
        TicketRemedyAnswerRequestDto request = new TicketRemedyAnswerRequestDto(TicketRemedyAnswer.REFUND, "bvr-" + "c".repeat(20));

        CurrentAccountActor otherBranch = new CurrentAccountActor(888L, ActorRole.STAFF, ActorStatus.ACTIVE, true, List.of(5L));
        assertThatThrownBy(() -> service.answerOffer(TICKET_CODE, request, IDEMPOTENCY_KEY, "CORR", otherBranch))
                .isInstanceOf(WorkshopSettlementAuthorizationException.class);
        CurrentAccountActor suspended = new CurrentAccountActor(888L, ActorRole.STAFF, ActorStatus.SUSPENDED, true, List.of(1L));
        assertThatThrownBy(() -> service.answerOffer(TICKET_CODE, request, IDEMPOTENCY_KEY, "CORR", suspended))
                .isInstanceOf(WorkshopSettlementAuthorizationException.class);

        verify(booking, never()).consumeBuyerProof(any());
        verify(bankRefunds, never()).openRemainder(any(), any(), any(), any(), any());
    }

    @Test
    @DisplayName("FR-043: Staff in the ticket's location but not assigned to a session of the booking may neither read nor answer")
    void staffInScopeButNotAssigned_isRefusedForReadAndAnswer() {
        TicketFolioContext ctx = createContext(TICKET_CODE, OPS_TICKET_REF, 0L, "L1-T1");
        when(booking.getTicketFolioContext(TICKET_CODE)).thenReturn(Optional.of(ctx));
        SettlementTicketMlandRemedy offer = createPendingRemedy(TICKET_CODE, Instant.now().plus(48, ChronoUnit.HOURS));
        lenient().when(remedyRepository.findByTicketCodeAndOutcome(TICKET_CODE, "PENDING_ANSWER")).thenReturn(Optional.of(offer));
        when(operations.staffAssignedToBooking(888L, "LINE-1")).thenReturn(false);
        CurrentAccountActor unassigned = new CurrentAccountActor(888L, ActorRole.STAFF, ActorStatus.ACTIVE, true, List.of(1L));
        TicketRemedyAnswerRequestDto request = new TicketRemedyAnswerRequestDto(TicketRemedyAnswer.REFUND, "bvr-" + "d".repeat(20));

        assertThatThrownBy(() -> service.getOffer(TICKET_CODE, unassigned))
                .isInstanceOf(WorkshopSettlementAuthorizationException.class)
                .hasMessageContaining("SESSION_ASSIGNMENT_REQUIRED");
        assertThatThrownBy(() -> service.answerOffer(TICKET_CODE, request, IDEMPOTENCY_KEY, "CORR", unassigned))
                .isInstanceOf(WorkshopSettlementAuthorizationException.class)
                .hasMessageContaining("SESSION_ASSIGNMENT_REQUIRED");

        verify(booking, never()).consumeBuyerProof(any());
        verify(bankRefunds, never()).openRemainder(any(), any(), any(), any(), any());
    }

    @Test
    @DisplayName("answerOffer: Guest without buyerVerificationReference refused with 403 BUYER_VERIFICATION_REQUIRED")
    void answerOffer_guestWithoutProof_throws403() {
        TicketFolioContext ctx = createContext(TICKET_CODE, OPS_TICKET_REF, 0L, "L1-T1");
        when(booking.getTicketFolioContext(TICKET_CODE)).thenReturn(Optional.of(ctx));

        Instant replacementStart = Instant.now().plus(48, ChronoUnit.HOURS);
        SettlementTicketMlandRemedy offer = createPendingRemedy(TICKET_CODE, replacementStart);
        when(remedyRepository.findByTicketCodeAndOutcome(TICKET_CODE, "PENDING_ANSWER")).thenReturn(Optional.of(offer));

        TicketRemedyAnswerRequestDto request = new TicketRemedyAnswerRequestDto(TicketRemedyAnswer.REFUND, null);

        assertThatThrownBy(() -> service.answerOffer(TICKET_CODE, request, IDEMPOTENCY_KEY, "CORR", null))
                .isInstanceOf(WorkshopSettlementAuthorizationException.class)
                .hasMessageContaining("BUYER_VERIFICATION_REQUIRED");
    }

    @Test
    @DisplayName("answerOffer: expired buyerVerificationReference refused with 409 BUYER_VERIFICATION_EXPIRED")
    void answerOffer_expiredProof_throws409() {
        TicketFolioContext ctx = createContext(TICKET_CODE, OPS_TICKET_REF, 0L, "L1-T1");
        when(booking.getTicketFolioContext(TICKET_CODE)).thenReturn(Optional.of(ctx));

        Instant replacementStart = Instant.now().plus(48, ChronoUnit.HOURS);
        SettlementTicketMlandRemedy offer = createPendingRemedy(TICKET_CODE, replacementStart);
        when(remedyRepository.findByTicketCodeAndOutcome(TICKET_CODE, "PENDING_ANSWER")).thenReturn(Optional.of(offer));
        when(booking.consumeBuyerProof(any())).thenReturn(ConsumeBuyerProofResult.refused(ConsumeBuyerProofResult.CODE_EXPIRED));

        String bvr = "bvr-" + "c".repeat(20);
        TicketRemedyAnswerRequestDto request = new TicketRemedyAnswerRequestDto(TicketRemedyAnswer.REFUND, bvr);

        assertThatThrownBy(() -> service.answerOffer(TICKET_CODE, request, IDEMPOTENCY_KEY, "CORR", null))
                .isInstanceOf(WorkshopSettlementConflictException.class)
                .hasMessageContaining("BUYER_VERIFICATION_EXPIRED");
    }

    @Test
    @DisplayName("answerOffer: accepting replacement after 24h deadline before replacement starts -> throws 409 ANSWER_DEADLINE_EXPIRED")
    void answerOffer_acceptAfterDeadline_throws409() {
        TicketFolioContext ctx = createContext(TICKET_CODE, OPS_TICKET_REF, 0L, "L1-T1");
        when(booking.getTicketFolioContext(TICKET_CODE)).thenReturn(Optional.of(ctx));

        // Replacement starts in 10 hours, so answer deadline was 14 hours ago
        Instant replacementStart = Instant.now().plus(10, ChronoUnit.HOURS);
        SettlementTicketMlandRemedy offer = createPendingRemedy(TICKET_CODE, replacementStart);
        when(remedyRepository.findByTicketCodeAndOutcome(TICKET_CODE, "PENDING_ANSWER")).thenReturn(Optional.of(offer));

        CurrentAccountActor memberActor = new CurrentAccountActor(BUYER_ACCOUNT_ID, ActorRole.MEMBER, ActorStatus.ACTIVE, true, List.of());
        TicketRemedyAnswerRequestDto request = new TicketRemedyAnswerRequestDto(TicketRemedyAnswer.ACCEPT_REPLACEMENT, null, OFFERED_SESSION);

        assertThatThrownBy(() -> service.answerOffer(TICKET_CODE, request, IDEMPOTENCY_KEY, "CORR", memberActor))
                .isInstanceOf(WorkshopSettlementConflictException.class)
                .hasMessageContaining("ANSWER_DEADLINE_EXPIRED");
        verify(booking, never()).consumeBuyerProof(any());
    }

    @Test
    @DisplayName("processUnansweredRemedies: default to refund when deadline passed without answer")
    void processUnansweredRemedies_defaultsToRefund() {
        TicketFolioContext ctx = createContext(TICKET_CODE, OPS_TICKET_REF, 200L, "L1-T1");
        when(booking.getTicketFolioContext(TICKET_CODE)).thenReturn(Optional.of(ctx));

        // Expired remedy: replacement was in 12 hours, deadline was 12 hours ago
        Instant replacementStart = Instant.now().plus(12, ChronoUnit.HOURS);
        SettlementTicketMlandRemedy offer = createPendingRemedy(TICKET_CODE, replacementStart);
        when(remedyRepository.findByOutcomeAndAnswerDeadlineAtLessThanEqual(eq("PENDING_ANSWER"), any(Instant.class)))
                .thenReturn(List.of(offer));

        lenient().when(bills.findByBookingReference(TICKET_CODE)).thenReturn(Optional.of(createBill(TICKET_CODE, 100_000L)));
        lenient().when(bills.findByBookingReferenceForUpdate(TICKET_CODE)).thenReturn(Optional.of(createBill(TICKET_CODE, 100_000L)));
        lenient().when(collections.findByBookingReferenceOrderByIdAsc(TICKET_CODE)).thenReturn(List.of());
        lenient().when(evidence.findByBookingReferenceAndConclusion(eq(TICKET_CODE), anyString())).thenReturn(List.of());

        SettlementRefundRequest refundReq = SettlementRefundRequest.builder()
                .requestReference("REFUND-AUTO-01")
                .amountVnd(100_000L)
                .status(RefundRequestStatus.PENDING_ACCOUNT)
                .build();
        when(bankRefunds.openRemainder(eq(TICKET_CODE), eq(GROUP_CODE), eq(RefundReason.MLAND_CANCELLATION), anyString(), anyString()))
                .thenReturn(new BankRefundService.OpenedRefund(refundReq, "token-auto"));

        when(operations.cancelTicket(eq(OPS_TICKET_REF), anyString(), anyString(), anyString()))
                .thenReturn(TicketCancellationOutcome.accepted(OPS_TICKET_REF, List.of()));

        BookingGroupLoyaltyOutcomeSource loyaltySource = new BookingGroupLoyaltyOutcomeSource(
                true, "SNAP-AUTO", 1, Instant.now().plus(7, ChronoUnit.DAYS), List.of()
        );
        when(booking.groupLoyaltyOutcomeSource(GROUP_CODE)).thenReturn(loyaltySource);
        when(loyalty.restoreVoucherForCancelledTicket(any())).thenReturn(VoucherRestorationOutcome.RESTORED);
        when(remedyRepository.save(any())).thenAnswer(i -> i.getArgument(0));

        int processed = service.processUnansweredRemedies();

        assertThat(processed).isEqualTo(1);
        assertThat(offer.getOutcome()).isEqualTo("REFUND");
        assertThat(offer.getBuyerAnswer()).isNull(); // defaulted, not chosen
        assertThat(offer.getRefundRequestReference()).isEqualTo("REFUND-AUTO-01");
        assertThat(offer.getPointsReturned()).isEqualTo(200L);
        assertThat(offer.isVoucherRestored()).isTrue();

        verify(bankRefunds).openRemainder(eq(TICKET_CODE), eq(GROUP_CODE), eq(RefundReason.MLAND_CANCELLATION), anyString(), anyString());
        verify(operations).cancelTicket(eq(OPS_TICKET_REF), anyString(), anyString(), anyString());
        verify(loyalty).restoreVoucherForCancelledTicket(new RestoreVoucherCommand(GROUP_CODE, TICKET_CODE, "L1-T1",
                TicketCancellationKind.MLAND_CANCELLED));
        verify(handoffCompletion).completeIfResolved(eq(offer.getCancelledSessionReference()), any());
        // T113: money goes back, so the folio stays open until the bank refund is REFUNDED.
        verify(bills, never()).save(argThat(b -> SettlementFinalBillLifecycleStatus.CLOSED.name().equals(b.getLifecycleStatus())));
        verify(audits).save(argThat(a -> "MLAND_REMEDY_DEFAULTED_TO_REFUND".equals(a.getActionCode())));
        verify(notifier).notifyMlandRemedyTicketCancelledRecipient(eq(TICKET_CODE), anyString(), anyString());
    }

    @Test
    @DisplayName("answerOffer: idempotent replay returns cached response without repeating side effects")
    void answerOffer_idempotentReplay() {
        SettlementTicketMlandRemedy stored = createPendingRemedy(TICKET_CODE, Instant.now().plus(48, ChronoUnit.HOURS));
        stored.setBuyerAnswer("ACCEPT_REPLACEMENT");
        stored.setOutcome("MOVED");
        stored.setAnsweredAt(Instant.now().minus(1, ChronoUnit.HOURS));

        when(booking.getTicketFolioContext(TICKET_CODE)).thenReturn(Optional.of(createContext(TICKET_CODE, OPS_TICKET_REF, 0L, "L1-T1")));
        when(idempotency.findOutcomeReference(anyString(), anyString())).thenReturn(Optional.of(stored.getRemedyReference()));
        when(remedyRepository.findByRemedyReference(stored.getRemedyReference())).thenReturn(Optional.of(stored));

        CurrentAccountActor memberActor = new CurrentAccountActor(BUYER_ACCOUNT_ID, ActorRole.MEMBER, ActorStatus.ACTIVE, true, List.of());
        TicketRemedyAnswerRequestDto request = new TicketRemedyAnswerRequestDto(TicketRemedyAnswer.ACCEPT_REPLACEMENT, null, OFFERED_SESSION);

        TicketRemedyAnswerResponseDto response = service.answerOffer(
                TICKET_CODE,
                request,
                IDEMPOTENCY_KEY,
                "CORR-REPLAY",
                memberActor
        );

        assertThat(response).isNotNull();
        assertThat(response.outcome()).isEqualTo("MOVED");
        verifyNoInteractions(operations);
        verifyNoInteractions(bankRefunds);
        verifyNoInteractions(changeNotifier);
    }

    // ---- T113: the folio closes only when the bank refund is REFUNDED ----

    @Test
    @DisplayName("T113: MlandBankRefundConfirmedEvent closes the remedy's folio once; other refunds change nothing")
    void bankRefundConfirmed_closesTheRemedyFolioOnce() {
        SettlementTicketMlandRemedy remedy = createPendingRemedy(TICKET_CODE, Instant.now().plus(48, ChronoUnit.HOURS));
        remedy.setOutcome("REFUND");
        remedy.setRefundRequestReference("REFUND-M-01");
        when(remedyRepository.findByRemedyReference(remedy.getRemedyReference())).thenReturn(Optional.of(remedy));
        SettlementFinalBill bill = createBill(TICKET_CODE, 50_000L);
        lenient().when(bills.findByBookingReferenceForUpdate(TICKET_CODE)).thenReturn(Optional.of(bill));

        // A confirmation of a different refund request with the same source is ignored.
        service.onBankRefundConfirmed(new edu.fpt.sep490_g22.ppswbs_backend.common.booking.MlandBankRefundConfirmedEvent(
                "REFUND-OTHER", TICKET_CODE, remedy.getRemedyReference(), 50_000L, Instant.now()));
        verify(bills, never()).save(any());

        service.onBankRefundConfirmed(new edu.fpt.sep490_g22.ppswbs_backend.common.booking.MlandBankRefundConfirmedEvent(
                "REFUND-M-01", TICKET_CODE, remedy.getRemedyReference(), 50_000L, Instant.now()));
        assertThat(bill.getLifecycleStatus()).isEqualTo(SettlementFinalBillLifecycleStatus.CLOSED.name());
        verify(audits).save(argThat(a -> "TICKET_FOLIO_CLOSED_MLAND_REMEDY".equals(a.getActionCode())));

        // Replay: already closed, nothing more is written.
        service.onBankRefundConfirmed(new edu.fpt.sep490_g22.ppswbs_backend.common.booking.MlandBankRefundConfirmedEvent(
                "REFUND-M-01", TICKET_CODE, remedy.getRemedyReference(), 50_000L, Instant.now()));
        verify(bills, times(1)).save(any());
    }

    @Test
    @DisplayName("FR-039 / 003.1 FR-050: a REFUNDED Mland remedy refund also marks the ticket REFUNDED and CANCELLED in Booking")
    void bankRefundConfirmed_concludesTheTicketInBooking() {
        SettlementTicketMlandRemedy remedy = createPendingRemedy(TICKET_CODE, Instant.now().plus(48, ChronoUnit.HOURS));
        remedy.setOutcome("REFUND");
        remedy.setRefundRequestReference("REFUND-M-04");
        when(remedyRepository.findByRemedyReference(remedy.getRemedyReference())).thenReturn(Optional.of(remedy));
        SettlementFinalBill bill = createBill(TICKET_CODE, 50_000L);
        lenient().when(bills.findByBookingReferenceForUpdate(TICKET_CODE)).thenReturn(Optional.of(bill));
        when(booking.recordBookingRefundStatus(eq(TICKET_CODE), any(), any(), any(), any()))
                .thenReturn(BookingRefundStatusResult.accepted());
        when(booking.recordBookingServiceOutcome(eq(TICKET_CODE), any(), any(), any(), any()))
                .thenReturn(BookingServiceOutcomeResult.accepted());

        // A confirmation of another request of the same source tells Booking nothing.
        service.onBankRefundConfirmed(new edu.fpt.sep490_g22.ppswbs_backend.common.booking.MlandBankRefundConfirmedEvent(
                "REFUND-OTHER", TICKET_CODE, remedy.getRemedyReference(), 50_000L, Instant.now()));
        verify(booking, never()).recordBookingRefundStatus(any(), any(), any(), any(), any());
        verify(booking, never()).recordBookingServiceOutcome(any(), any(), any(), any(), any());

        service.onBankRefundConfirmed(new edu.fpt.sep490_g22.ppswbs_backend.common.booking.MlandBankRefundConfirmedEvent(
                "REFUND-M-04", TICKET_CODE, remedy.getRemedyReference(), 50_000L, Instant.now()));

        var order = org.mockito.Mockito.inOrder(booking);
        order.verify(booking).recordBookingRefundStatus(eq(TICKET_CODE), eq(BookingRefundStatus.REFUND_PENDING),
                eq(remedy.getRemedyReference()), any(), any());
        order.verify(booking).recordBookingRefundStatus(eq(TICKET_CODE), eq(BookingRefundStatus.REFUNDED),
                eq(remedy.getRemedyReference()), any(), any());
        order.verify(booking).recordBookingServiceOutcome(eq(TICKET_CODE), eq(BookingServiceOutcome.CANCELLED),
                eq(remedy.getRemedyReference()), any(), any());
    }

    @Test
    @DisplayName("A Booking failure while concluding the ticket never undoes the confirmed refund")
    void bankRefundConfirmed_aBookingFailureDoesNotBreakTheConfirmation() {
        SettlementTicketMlandRemedy remedy = createPendingRemedy(TICKET_CODE, Instant.now().plus(48, ChronoUnit.HOURS));
        remedy.setOutcome("REFUND");
        remedy.setRefundRequestReference("REFUND-M-05");
        when(remedyRepository.findByRemedyReference(remedy.getRemedyReference())).thenReturn(Optional.of(remedy));
        SettlementFinalBill bill = createBill(TICKET_CODE, 50_000L);
        lenient().when(bills.findByBookingReferenceForUpdate(TICKET_CODE)).thenReturn(Optional.of(bill));
        when(booking.recordBookingRefundStatus(any(), any(), any(), any(), any())).thenThrow(new IllegalStateException("down"));
        when(booking.recordBookingServiceOutcome(any(), any(), any(), any(), any())).thenThrow(new IllegalStateException("down"));

        service.onBankRefundConfirmed(new edu.fpt.sep490_g22.ppswbs_backend.common.booking.MlandBankRefundConfirmedEvent(
                "REFUND-M-05", TICKET_CODE, remedy.getRemedyReference(), 50_000L, Instant.now()));

        assertThat(bill.getLifecycleStatus()).isEqualTo(SettlementFinalBillLifecycleStatus.CLOSED.name());
    }

    @Test
    @DisplayName("A remedy covered by earlier requests closes the folio only once all of them are REFUNDED")
    void bankRefundConfirmed_ofAnEarlierRequestCoveringTheRemedy_closesWhenAllAreBack() {
        SettlementTicketMlandRemedy remedy = createPendingRemedy(TICKET_CODE, Instant.now().plus(48, ChronoUnit.HOURS));
        remedy.setOutcome("REFUND");
        remedy.setRefundRequestReference("REFUND-OLD-2");
        when(remedyRepository.findByRemedyReference("EVIDENCE-1")).thenReturn(Optional.empty());
        when(remedyRepository.findByTicketCodeOrderByCreatedAtDesc(TICKET_CODE)).thenReturn(List.of(remedy));
        SettlementRefundRequest first = SettlementRefundRequest.builder().requestReference("REFUND-OLD-1")
                .sourceReference("EVIDENCE-1").status(RefundRequestStatus.PENDING_TRANSFER).build();
        SettlementRefundRequest latest = SettlementRefundRequest.builder().requestReference("REFUND-OLD-2")
                .sourceReference("EVIDENCE-2").status(RefundRequestStatus.REFUNDED).build();
        when(refundRequests.findByRequestReference("REFUND-OLD-2")).thenReturn(Optional.of(latest));
        when(refundRequests.findByBookingReferenceOrderByIdAsc(TICKET_CODE)).thenReturn(List.of(first, latest));
        SettlementFinalBill bill = createBill(TICKET_CODE, 50_000L);
        when(bills.findByBookingReferenceForUpdate(TICKET_CODE)).thenReturn(Optional.of(bill));
        var event = new edu.fpt.sep490_g22.ppswbs_backend.common.booking.MlandBankRefundConfirmedEvent(
                "REFUND-OLD-1", TICKET_CODE, "EVIDENCE-1", 20_000L, Instant.now());

        service.onBankRefundConfirmed(event);
        verify(bills, never()).save(any());

        first.setStatus(RefundRequestStatus.REFUNDED);
        service.onBankRefundConfirmed(event);
        assertThat(bill.getLifecycleStatus()).isEqualTo(SettlementFinalBillLifecycleStatus.CLOSED.name());
    }

    @Test
    @DisplayName("T157: a REFUNDED Mland-cancel refund closes a FINALIZED folio")
    void bankRefundConfirmed_closesAFinalizedFolio() {
        SettlementTicketMlandRemedy remedy = createPendingRemedy(TICKET_CODE, Instant.now().plus(48, ChronoUnit.HOURS));
        remedy.setOutcome("REFUND");
        remedy.setRefundRequestReference("REFUND-M-02");
        when(remedyRepository.findByRemedyReference(remedy.getRemedyReference())).thenReturn(Optional.of(remedy));
        SettlementFinalBill bill = createBill(TICKET_CODE, 50_000L);
        bill.setLifecycleStatus(SettlementFinalBillLifecycleStatus.FINALIZED.name());
        lenient().when(bills.findByBookingReferenceForUpdate(TICKET_CODE)).thenReturn(Optional.of(bill));

        service.onBankRefundConfirmed(new edu.fpt.sep490_g22.ppswbs_backend.common.booking.MlandBankRefundConfirmedEvent(
                "REFUND-M-02", TICKET_CODE, remedy.getRemedyReference(), 50_000L, Instant.now()));

        assertThat(bill.getLifecycleStatus()).isEqualTo(SettlementFinalBillLifecycleStatus.CLOSED.name());
    }

    @Test
    @DisplayName("T158: a collection still PENDING_VERIFICATION keeps the folio open after the refund is REFUNDED")
    void bankRefundConfirmed_withAPendingCollection_keepsTheFolioOpen() {
        SettlementTicketMlandRemedy remedy = createPendingRemedy(TICKET_CODE, Instant.now().plus(48, ChronoUnit.HOURS));
        remedy.setOutcome("REFUND");
        remedy.setRefundRequestReference("REFUND-M-03");
        when(remedyRepository.findByRemedyReference(remedy.getRemedyReference())).thenReturn(Optional.of(remedy));
        SettlementFinalBill bill = createBill(TICKET_CODE, 50_000L);
        lenient().when(bills.findByBookingReferenceForUpdate(TICKET_CODE)).thenReturn(Optional.of(bill));
        when(collections.findByBillReferenceAndStatusOrderByIdAsc(bill.getBillReference(),
                edu.fpt.sep490_g22.ppswbs_backend.features.workshopsettlement.entity.FolioCollectionStatus.PENDING_VERIFICATION))
                .thenReturn(List.of(new edu.fpt.sep490_g22.ppswbs_backend.features.workshopsettlement.entity.SettlementFolioCollection()));

        service.onBankRefundConfirmed(new edu.fpt.sep490_g22.ppswbs_backend.common.booking.MlandBankRefundConfirmedEvent(
                "REFUND-M-03", TICKET_CODE, remedy.getRemedyReference(), 50_000L, Instant.now()));

        assertThat(bill.getLifecycleStatus()).isNotEqualTo(SettlementFinalBillLifecycleStatus.CLOSED.name());
        verify(audits).save(argThat(a -> "TICKET_FOLIO_CLOSE_DEFERRED_PENDING_COLLECTION".equals(a.getActionCode())));
    }

    // ---- T112: several sessions offered, the buyer chooses one (decided 2026-11-14) -------------------------

    private static final String SESSION_EARLY = "aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa";
    private static final String SESSION_LATE = "bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb";

    private SettlementTicketMlandRemedy twoSessionOffer(Instant earlyStart, Instant lateStart) {
        SettlementTicketMlandRemedy offer = createPendingRemedy(TICKET_CODE, lateStart);
        offer.setReplacementSessionReferences(SESSION_EARLY + "," + SESSION_LATE);
        offer.setReplacementOptions(SESSION_EARLY + "|" + earlyStart + "|" + earlyStart.plus(2, ChronoUnit.HOURS)
                + ";" + SESSION_LATE + "|" + lateStart + "|");
        return offer;
    }

    @Test
    @DisplayName("createOffer: stores every session, the deadline is 24 h before the LATEST one and the email lists them all")
    void createOffer_manySessions_deadlineFromLatest() {
        TicketFolioContext ctx = createContext(TICKET_CODE, OPS_TICKET_REF, 0L, "L1-T1");
        when(booking.getTicketFolioContext(TICKET_CODE)).thenReturn(Optional.of(ctx));
        lenient().when(bills.findByBookingReference(TICKET_CODE)).thenReturn(Optional.of(createBill(TICKET_CODE, 100_000L)));
        when(remedyRepository.save(any(SettlementTicketMlandRemedy.class))).thenAnswer(i -> i.getArgument(0));

        Instant early = Instant.now().plus(50, ChronoUnit.HOURS).truncatedTo(ChronoUnit.MICROS);
        Instant late = Instant.now().plus(120, ChronoUnit.HOURS).truncatedTo(ChronoUnit.MICROS);
        SettlementTicketMlandRemedy result = service.createOffer(TICKET_CODE, "cancelled-1", List.of(
                new TicketMlandRemedyService.ReplacementOption(SESSION_LATE, late, null),
                new TicketMlandRemedyService.ReplacementOption(SESSION_EARLY, early, early.plus(2, ChronoUnit.HOURS))),
                "CORR-MANY");

        assertThat(result.getAnswerDeadlineAt()).isEqualTo(late.minus(24, ChronoUnit.HOURS));
        assertThat(result.getReplacementSessionReferences()).isEqualTo(SESSION_EARLY + "," + SESSION_LATE);
        ArgumentCaptor<String> listed = ArgumentCaptor.forClass(String.class);
        verify(notifier).notifyMlandRemedyOffer(eq(TICKET_CODE), eq("cancelled-1"), listed.capture(),
                eq(result.getAnswerDeadlineAt()), eq("CORR-MANY"));
        java.time.format.DateTimeFormatter shown = java.time.format.DateTimeFormatter.ofPattern("dd/MM/yyyy HH:mm")
                .withZone(java.time.ZoneId.of("Asia/Ho_Chi_Minh"));
        assertThat(listed.getValue()).contains(shown.format(early)).contains(shown.format(late))
                .doesNotContain(SESSION_EARLY).doesNotContain(SESSION_LATE);
    }

    @Test
    @DisplayName("createOffer: the email leaves out a session that starts within 24 h; the offer still stores it")
    void createOffer_sessionWithin24h_notListedInEmail() {
        TicketFolioContext ctx = createContext(TICKET_CODE, OPS_TICKET_REF, 0L, "L1-T1");
        when(booking.getTicketFolioContext(TICKET_CODE)).thenReturn(Optional.of(ctx));
        lenient().when(bills.findByBookingReference(TICKET_CODE)).thenReturn(Optional.of(createBill(TICKET_CODE, 100_000L)));
        when(remedyRepository.save(any(SettlementTicketMlandRemedy.class))).thenAnswer(i -> i.getArgument(0));

        Instant soon = Instant.now().plus(5, ChronoUnit.HOURS).truncatedTo(ChronoUnit.MICROS);
        Instant late = Instant.now().plus(120, ChronoUnit.HOURS).truncatedTo(ChronoUnit.MICROS);
        SettlementTicketMlandRemedy result = service.createOffer(TICKET_CODE, "cancelled-1", List.of(
                new TicketMlandRemedyService.ReplacementOption(SESSION_EARLY, soon, null),
                new TicketMlandRemedyService.ReplacementOption(SESSION_LATE, late, null)), "CORR-SOON");

        assertThat(result.getReplacementSessionReferences()).isEqualTo(SESSION_EARLY + "," + SESSION_LATE);
        ArgumentCaptor<String> listed = ArgumentCaptor.forClass(String.class);
        verify(notifier).notifyMlandRemedyOffer(eq(TICKET_CODE), eq("cancelled-1"), listed.capture(), any(), eq("CORR-SOON"));
        java.time.format.DateTimeFormatter shown = java.time.format.DateTimeFormatter.ofPattern("dd/MM/yyyy HH:mm")
                .withZone(java.time.ZoneId.of("Asia/Ho_Chi_Minh"));
        assertThat(listed.getValue()).contains(shown.format(late)).doesNotContain(shown.format(soon));
    }

    @Test
    @DisplayName("createOffer: the email names the 10 earliest choosable sessions and counts the rest; the offer keeps all")
    void createOffer_manyChoosableSessions_emailListsTenAndCountsRest() {
        TicketFolioContext ctx = createContext(TICKET_CODE, OPS_TICKET_REF, 0L, "L1-T1");
        when(booking.getTicketFolioContext(TICKET_CODE)).thenReturn(Optional.of(ctx));
        lenient().when(bills.findByBookingReference(TICKET_CODE)).thenReturn(Optional.of(createBill(TICKET_CODE, 100_000L)));
        when(remedyRepository.save(any(SettlementTicketMlandRemedy.class))).thenAnswer(i -> i.getArgument(0));

        Instant base = Instant.now().plus(48, ChronoUnit.HOURS).truncatedTo(ChronoUnit.MINUTES);
        List<TicketMlandRemedyService.ReplacementOption> options = new java.util.ArrayList<>();
        for (int i = 0; i < 13; i++) {
            options.add(new TicketMlandRemedyService.ReplacementOption(UUID.randomUUID().toString(),
                    base.plus(i, ChronoUnit.DAYS), null));
        }
        SettlementTicketMlandRemedy result = service.createOffer(TICKET_CODE, "cancelled-1", options, "CORR-13");

        assertThat(result.getReplacementSessionReferences().split(",")).hasSize(13);
        ArgumentCaptor<String> listed = ArgumentCaptor.forClass(String.class);
        verify(notifier).notifyMlandRemedyOffer(eq(TICKET_CODE), eq("cancelled-1"), listed.capture(), any(), eq("CORR-13"));
        java.time.format.DateTimeFormatter shown = java.time.format.DateTimeFormatter.ofPattern("dd/MM/yyyy HH:mm")
                .withZone(java.time.ZoneId.of("Asia/Ho_Chi_Minh"));
        assertThat(listed.getValue().lines()).hasSize(11);
        assertThat(listed.getValue()).contains(shown.format(base.plus(9, ChronoUnit.DAYS)))
                .doesNotContain(shown.format(base.plus(10, ChronoUnit.DAYS)))
                .endsWith("- và 3 ca khác, xem đầy đủ và chọn tại liên kết bên dưới.");
    }

    @Test
    @DisplayName("createOffer: a replay for the same ticket and cancelled session returns the stored remedy")
    void createOffer_replay_isIdempotent() {
        TicketFolioContext ctx = createContext(TICKET_CODE, OPS_TICKET_REF, 0L, "L1-T1");
        when(booking.getTicketFolioContext(TICKET_CODE)).thenReturn(Optional.of(ctx));
        SettlementTicketMlandRemedy stored = createPendingRemedy(TICKET_CODE, Instant.now().plus(72, ChronoUnit.HOURS));
        when(remedyRepository.findFirstByTicketCodeAndCancelledSessionReferenceOrderByCreatedAtDesc(TICKET_CODE, "cancelled-1"))
                .thenReturn(Optional.of(stored));

        SettlementTicketMlandRemedy result = service.createOffer(TICKET_CODE, "cancelled-1", List.of(
                new TicketMlandRemedyService.ReplacementOption(SESSION_EARLY, Instant.now().plus(72, ChronoUnit.HOURS), null)),
                "CORR");

        assertThat(result).isSameAs(stored);
        verify(remedyRepository, never()).save(any());
        verifyNoInteractions(notifier);
    }

    @Test
    @DisplayName("answerOffer: choosing a session that was not offered -> 409 REPLACEMENT_SESSION_NOT_OFFERED, buyer proof not spent")
    void answerOffer_sessionNotOffered_throws409() {
        TicketFolioContext ctx = createContext(TICKET_CODE, OPS_TICKET_REF, 0L, "L1-T1");
        when(booking.getTicketFolioContext(TICKET_CODE)).thenReturn(Optional.of(ctx));
        SettlementTicketMlandRemedy offer = twoSessionOffer(Instant.now().plus(60, ChronoUnit.HOURS),
                Instant.now().plus(100, ChronoUnit.HOURS));
        when(remedyRepository.findByTicketCodeAndOutcome(TICKET_CODE, "PENDING_ANSWER")).thenReturn(Optional.of(offer));

        CurrentAccountActor memberActor = new CurrentAccountActor(BUYER_ACCOUNT_ID, ActorRole.MEMBER, ActorStatus.ACTIVE, true, List.of());
        TicketRemedyAnswerRequestDto request = new TicketRemedyAnswerRequestDto(TicketRemedyAnswer.ACCEPT_REPLACEMENT, null,
                "cccccccc-cccc-4ccc-8ccc-cccccccccccc");

        assertThatThrownBy(() -> service.answerOffer(TICKET_CODE, request, IDEMPOTENCY_KEY, "CORR", memberActor))
                .isInstanceOf(WorkshopSettlementConflictException.class)
                .hasMessageContaining("REPLACEMENT_SESSION_NOT_OFFERED");
        verify(booking, never()).consumeBuyerProof(any());
        verifyNoInteractions(bankRefunds);
    }

    @Test
    @DisplayName("answerOffer: accepting without naming a session -> validation REPLACEMENT_SESSION_REQUIRED")
    void answerOffer_sessionRequired() {
        TicketFolioContext ctx = createContext(TICKET_CODE, OPS_TICKET_REF, 0L, "L1-T1");
        when(booking.getTicketFolioContext(TICKET_CODE)).thenReturn(Optional.of(ctx));
        SettlementTicketMlandRemedy offer = twoSessionOffer(Instant.now().plus(60, ChronoUnit.HOURS),
                Instant.now().plus(100, ChronoUnit.HOURS));
        when(remedyRepository.findByTicketCodeAndOutcome(TICKET_CODE, "PENDING_ANSWER")).thenReturn(Optional.of(offer));

        CurrentAccountActor memberActor = new CurrentAccountActor(BUYER_ACCOUNT_ID, ActorRole.MEMBER, ActorStatus.ACTIVE, true, List.of());
        assertThatThrownBy(() -> service.answerOffer(TICKET_CODE,
                new TicketRemedyAnswerRequestDto(TicketRemedyAnswer.ACCEPT_REPLACEMENT, null), IDEMPOTENCY_KEY, "CORR", memberActor))
                .isInstanceOf(WorkshopSettlementValidationException.class)
                .hasMessageContaining("REPLACEMENT_SESSION_REQUIRED");
    }

    @Test
    @DisplayName("answerOffer: the early session is within 24 h but the late one is not -> only the late one can be chosen")
    void answerOffer_earlySessionTooSoon_lateOneChosen() {
        TicketFolioContext ctx = createContext(TICKET_CODE, OPS_TICKET_REF, 0L, "L1-T1");
        when(booking.getTicketFolioContext(TICKET_CODE)).thenReturn(Optional.of(ctx));
        SettlementTicketMlandRemedy offer = twoSessionOffer(Instant.now().plus(10, ChronoUnit.HOURS),
                Instant.now().plus(100, ChronoUnit.HOURS));
        when(remedyRepository.findByTicketCodeAndOutcome(TICKET_CODE, "PENDING_ANSWER")).thenReturn(Optional.of(offer));
        CurrentAccountActor memberActor = new CurrentAccountActor(BUYER_ACCOUNT_ID, ActorRole.MEMBER, ActorStatus.ACTIVE, true, List.of());

        assertThatThrownBy(() -> service.answerOffer(TICKET_CODE,
                new TicketRemedyAnswerRequestDto(TicketRemedyAnswer.ACCEPT_REPLACEMENT, null, SESSION_EARLY),
                IDEMPOTENCY_KEY, "CORR", memberActor))
                .isInstanceOf(WorkshopSettlementConflictException.class)
                .hasMessageContaining("ANSWER_DEADLINE_EXPIRED");

        when(booking.consumeBuyerProof(any())).thenReturn(ConsumeBuyerProofResult.accepted());
        when(operations.replaceTicketSessions(any())).thenReturn(TicketSessionReplacementOutcome.accepted());
        when(remedyRepository.save(any())).thenAnswer(i -> i.getArgument(0));
        TicketRemedyAnswerResponseDto response = service.answerOffer(TICKET_CODE,
                new TicketRemedyAnswerRequestDto(TicketRemedyAnswer.ACCEPT_REPLACEMENT, null, SESSION_LATE),
                IDEMPOTENCY_KEY, "CORR", memberActor);

        assertThat(response.outcome()).isEqualTo("MOVED");
        assertThat(response.selectedReplacementSessionReference()).isEqualTo(SESSION_LATE);
    }

    @Test
    @DisplayName("answerOffer: the chosen session filled up -> 409 REPLACEMENT_SESSION_UNAVAILABLE and the offer stays open")
    void answerOffer_chosenSessionFull_throws409() {
        TicketFolioContext ctx = createContext(TICKET_CODE, OPS_TICKET_REF, 0L, "L1-T1");
        when(booking.getTicketFolioContext(TICKET_CODE)).thenReturn(Optional.of(ctx));
        SettlementTicketMlandRemedy offer = twoSessionOffer(Instant.now().plus(60, ChronoUnit.HOURS),
                Instant.now().plus(100, ChronoUnit.HOURS));
        when(remedyRepository.findByTicketCodeAndOutcome(TICKET_CODE, "PENDING_ANSWER")).thenReturn(Optional.of(offer));
        when(booking.consumeBuyerProof(any())).thenReturn(ConsumeBuyerProofResult.accepted());
        when(operations.replaceTicketSessions(any())).thenReturn(
                TicketSessionReplacementOutcome.rejected(RejectionReason.INSUFFICIENT_CAPACITY, List.of(0)));
        CurrentAccountActor memberActor = new CurrentAccountActor(BUYER_ACCOUNT_ID, ActorRole.MEMBER, ActorStatus.ACTIVE, true, List.of());

        assertThatThrownBy(() -> service.answerOffer(TICKET_CODE,
                new TicketRemedyAnswerRequestDto(TicketRemedyAnswer.ACCEPT_REPLACEMENT, null, SESSION_EARLY),
                IDEMPOTENCY_KEY, "CORR", memberActor))
                .isInstanceOf(WorkshopSettlementConflictException.class)
                .hasMessageContaining("REPLACEMENT_SESSION_UNAVAILABLE");
        assertThat(offer.getOutcome()).isEqualTo("PENDING_ANSWER");
        verify(remedyRepository, never()).save(any());
        verifyNoInteractions(changeNotifier);
    }

    @Test
    @DisplayName("answerOffer: a two-session ticket moves only the cancelled session, the other keeps its place")
    void answerOffer_twoSessionTicket_replacesOnlyCancelledSession() {
        String kept = "dddddddd-dddd-4ddd-8ddd-dddddddddddd";
        String cancelled = "eeeeeeee-eeee-4eee-8eee-eeeeeeeeeeee";
        TicketFolioContext ctx = new TicketFolioContext(TICKET_CODE, GROUP_CODE, "LINE-1", "PKG-01", 1L,
                List.of(kept, cancelled), BUYER_ACCOUNT_ID, OPS_TICKET_REF.toString(),
                Instant.now().plus(48, ChronoUnit.HOURS), 0L, "L1-T1");
        when(booking.getTicketFolioContext(TICKET_CODE)).thenReturn(Optional.of(ctx));
        SettlementTicketMlandRemedy offer = twoSessionOffer(Instant.now().plus(60, ChronoUnit.HOURS),
                Instant.now().plus(100, ChronoUnit.HOURS));
        offer.setCancelledSessionReference(cancelled);
        when(remedyRepository.findByTicketCodeAndOutcome(TICKET_CODE, "PENDING_ANSWER")).thenReturn(Optional.of(offer));
        when(booking.consumeBuyerProof(any())).thenReturn(ConsumeBuyerProofResult.accepted());
        when(operations.replaceTicketSessions(any())).thenReturn(TicketSessionReplacementOutcome.accepted());
        when(remedyRepository.save(any())).thenAnswer(i -> i.getArgument(0));
        CurrentAccountActor memberActor = new CurrentAccountActor(BUYER_ACCOUNT_ID, ActorRole.MEMBER, ActorStatus.ACTIVE, true, List.of());

        service.answerOffer(TICKET_CODE,
                new TicketRemedyAnswerRequestDto(TicketRemedyAnswer.ACCEPT_REPLACEMENT, null, SESSION_LATE),
                IDEMPOTENCY_KEY, "CORR", memberActor);

        verify(operations).replaceTicketSessions(argThat(cmd -> cmd.lines().getFirst().targetSessionReferences()
                .equals(List.of(UUID.fromString(kept), UUID.fromString(SESSION_LATE)))));
    }

    @Test
    @DisplayName("openDirectRefund: no equivalent session -> the remedy is created and defaults to the 100% bank refund at once")
    void openDirectRefund_refundsAtOnce() {
        TicketFolioContext ctx = createContext(TICKET_CODE, OPS_TICKET_REF, 0L, "L1-T1");
        when(booking.getTicketFolioContext(TICKET_CODE)).thenReturn(Optional.of(ctx));
        lenient().when(bills.findByBookingReference(TICKET_CODE)).thenReturn(Optional.of(createBill(TICKET_CODE, 80_000L)));
        lenient().when(bills.findByBookingReferenceForUpdate(TICKET_CODE)).thenReturn(Optional.of(createBill(TICKET_CODE, 80_000L)));
        lenient().when(collections.findByBookingReferenceOrderByIdAsc(TICKET_CODE)).thenReturn(List.of());
        lenient().when(evidence.findByBookingReferenceAndConclusion(eq(TICKET_CODE), anyString())).thenReturn(List.of());
        when(remedyRepository.save(any(SettlementTicketMlandRemedy.class))).thenAnswer(i -> i.getArgument(0));
        SettlementRefundRequest refundReq = SettlementRefundRequest.builder().requestReference("REFUND-DIRECT-01")
                .amountVnd(80_000L).status(RefundRequestStatus.PENDING_ACCOUNT).build();
        when(bankRefunds.openRemainder(eq(TICKET_CODE), eq(GROUP_CODE), eq(RefundReason.MLAND_CANCELLATION), anyString(), anyString()))
                .thenReturn(new BankRefundService.OpenedRefund(refundReq, "token-direct"));
        when(operations.cancelTicket(eq(OPS_TICKET_REF), anyString(), anyString(), anyString()))
                .thenReturn(TicketCancellationOutcome.accepted(OPS_TICKET_REF, List.of()));
        when(booking.groupLoyaltyOutcomeSource(GROUP_CODE)).thenReturn(BookingGroupLoyaltyOutcomeSource.none());

        SettlementTicketMlandRemedy result = service.openDirectRefund(TICKET_CODE, "cancelled-1", "CORR-DIRECT");

        assertThat(result.getOutcome()).isEqualTo("REFUND");
        assertThat(result.getRefundRequestReference()).isEqualTo("REFUND-DIRECT-01");
        verify(notifier).notifyMlandDirectRefund(TICKET_CODE, "cancelled-1", "CORR-DIRECT");
        verify(notifier, never()).notifyMlandRemedyOffer(any(), any(), any(), any(), any());
        verify(audits).save(argThat(a -> "MLAND_REMEDY_DIRECT_REFUND_OPENED".equals(a.getActionCode())));
        verify(notifier).notifyMlandRemedyTicketCancelledRecipient(eq(TICKET_CODE), anyString(), anyString());
        verify(notifier, never()).notifyMlandRemedyRecipientOf(any(), any(), any());
    }

    @Test
    @DisplayName("getOffer: an offer answered REFUND says whether the money is back")
    void getOffer_refundState() {
        when(booking.getTicketFolioContext(TICKET_CODE))
                .thenReturn(Optional.of(createContext(TICKET_CODE, OPS_TICKET_REF, 0L, "L1-T1")));
        SettlementTicketMlandRemedy remedy = createPendingRemedy(TICKET_CODE, Instant.now().plus(48, ChronoUnit.HOURS));
        when(remedyRepository.findByTicketCodeAndOutcome(TICKET_CODE, "PENDING_ANSWER")).thenReturn(Optional.empty());
        when(remedyRepository.findByTicketCodeOrderByCreatedAtDesc(TICKET_CODE)).thenReturn(List.of(remedy));

        remedy.setOutcome("MOVED");
        assertThat(service.getOffer(TICKET_CODE, null).refundState()).isNull();

        remedy.setOutcome("REFUND");
        assertThat(service.getOffer(TICKET_CODE, null).refundState()).isEqualTo(RemedyRefundState.NOT_REQUIRED);

        remedy.setRefundRequestReference("REFUND-1");
        SettlementRefundRequest request = SettlementRefundRequest.builder().requestReference("REFUND-1")
                .sourceReference(remedy.getRemedyReference()).status(RefundRequestStatus.PENDING_TRANSFER).build();
        when(refundRequests.findByRequestReference("REFUND-1")).thenReturn(Optional.of(request));
        assertThat(service.getOffer(TICKET_CODE, null).refundState()).isEqualTo(RemedyRefundState.IN_PROGRESS);

        request.setStatus(RefundRequestStatus.REFUNDED);
        assertThat(service.getOffer(TICKET_CODE, null).refundState()).isEqualTo(RemedyRefundState.REFUNDED);
    }

    @Test
    @DisplayName("getOffer: lists every session; one inside 24 h or no longer free is not selectable")
    void getOffer_marksSelectableSessions() {
        TicketFolioContext ctx = createContext(TICKET_CODE, OPS_TICKET_REF, 0L, "L1-T1");
        when(booking.getTicketFolioContext(TICKET_CODE)).thenReturn(Optional.of(ctx));
        SettlementTicketMlandRemedy offer = twoSessionOffer(Instant.now().plus(10, ChronoUnit.HOURS),
                Instant.now().plus(100, ChronoUnit.HOURS));
        when(remedyRepository.findByTicketCodeAndOutcome(TICKET_CODE, "PENDING_ANSWER")).thenReturn(Optional.of(offer));
        when(operations.equivalentReplacementSessions(eq(OPS_TICKET_REF), any())).thenReturn(
                new EquivalentReplacementSessions(List.of(new EquivalentReplacementSessions.Candidate(
                        UUID.fromString(SESSION_LATE), Instant.now().plus(100, ChronoUnit.HOURS), null))));
        CurrentAccountActor memberActor = new CurrentAccountActor(BUYER_ACCOUNT_ID, ActorRole.MEMBER, ActorStatus.ACTIVE, true, List.of());

        TicketRemedyOfferDto dto = service.getOffer(TICKET_CODE, memberActor);

        assertThat(dto.offeredSessions()).extracting(OfferedSessionDto::sessionReference)
                .containsExactly(SESSION_EARLY, SESSION_LATE);
        assertThat(dto.offeredSessions()).extracting(OfferedSessionDto::selectable).containsExactly(false, true);
    }

    // ---- T142 / T155 (FR-042, FR-043): the Mland-cancellation voucher goes through the shared facade -----------------

    private SettlementTicketMlandRemedy arrangeRefundAnswer(String ticketCode, UUID opsRef, long deposit,
                                                            VoucherRestorationOutcome facadeOutcome) {
        TicketFolioContext ctx = createContext(ticketCode, opsRef, 300L, "L1-" + ticketCode);
        when(booking.getTicketFolioContext(ticketCode)).thenReturn(Optional.of(ctx));
        SettlementTicketMlandRemedy offer = createPendingRemedy(ticketCode, Instant.now().plus(48, ChronoUnit.HOURS));
        when(remedyRepository.findByTicketCodeAndOutcome(ticketCode, "PENDING_ANSWER")).thenReturn(Optional.of(offer));
        when(booking.consumeBuyerProof(any())).thenReturn(ConsumeBuyerProofResult.accepted());
        lenient().when(bills.findByBookingReference(ticketCode)).thenReturn(Optional.of(createBill(ticketCode, deposit)));
        lenient().when(bills.findByBookingReferenceForUpdate(ticketCode)).thenReturn(Optional.of(createBill(ticketCode, deposit)));
        lenient().when(collections.findByBookingReferenceOrderByIdAsc(ticketCode)).thenReturn(List.of());
        lenient().when(evidence.findByBookingReferenceAndConclusion(eq(ticketCode), anyString())).thenReturn(List.of());
        if (deposit > 0) {
            SettlementRefundRequest refundReq = SettlementRefundRequest.builder()
                    .requestReference("REFUND-" + ticketCode).amountVnd(deposit).status(RefundRequestStatus.PENDING_ACCOUNT).build();
            when(bankRefunds.openRemainder(eq(ticketCode), eq(GROUP_CODE), eq(RefundReason.MLAND_CANCELLATION), anyString(), anyString()))
                    .thenReturn(new BankRefundService.OpenedRefund(refundReq, "token-" + ticketCode));
        }
        when(operations.cancelTicket(eq(opsRef), anyString(), anyString(), anyString()))
                .thenReturn(TicketCancellationOutcome.accepted(opsRef, List.of()));
        when(booking.groupLoyaltyOutcomeSource(GROUP_CODE)).thenReturn(new BookingGroupLoyaltyOutcomeSource(
                true, "SNAP-1", 1, Instant.now().plus(7, ChronoUnit.DAYS), List.of()));
        when(loyalty.restoreVoucherForCancelledTicket(new RestoreVoucherCommand(GROUP_CODE, ticketCode, "L1-" + ticketCode,
                TicketCancellationKind.MLAND_CANCELLED))).thenReturn(facadeOutcome);
        when(remedyRepository.save(any())).thenAnswer(i -> i.getArgument(0));
        return offer;
    }

    private TicketRemedyAnswerResponseDto answerRefund(String ticketCode) {
        return service.answerOffer(ticketCode, new TicketRemedyAnswerRequestDto(TicketRemedyAnswer.REFUND, null),
                IDEMPOTENCY_KEY, "CORR-T155",
                new CurrentAccountActor(BUYER_ACCOUNT_ID, ActorRole.MEMBER, ActorStatus.ACTIVE, true, List.of()));
    }

    @Test
    @DisplayName("T155: an EXPIRED voucher is not restored (reason EXPIRED), the bank refund is still opened in full")
    void refund_expiredVoucher_reasonExpired_refundUnaffected() {
        SettlementTicketMlandRemedy offer = arrangeRefundAnswer(TICKET_CODE, OPS_TICKET_REF, 80_000L, VoucherRestorationOutcome.EXPIRED);

        TicketRemedyAnswerResponseDto response = answerRefund(TICKET_CODE);

        assertThat(response.refundRequestReference()).isEqualTo("REFUND-" + TICKET_CODE);
        assertThat(response.voucherRestored()).isFalse();
        assertThat(response.voucherRestoration()).isEqualTo(new VoucherRestorationDto(false, "EXPIRED"));
        assertThat(offer.getVoucherRestorationOutcome()).isEqualTo("EXPIRED");
        verify(bankRefunds).openRemainder(eq(TICKET_CODE), eq(GROUP_CODE), eq(RefundReason.MLAND_CANCELLATION), anyString(), anyString());
    }

    @Test
    @DisplayName("T155: ALREADY_RESTORED maps to restored=false with no reason; a second ticket of the group still gets its refund")
    void refund_secondTicketOfGroup_alreadyRestored() {
        SettlementTicketMlandRemedy first = arrangeRefundAnswer("TK-A", UUID.randomUUID(), 50_000L, VoucherRestorationOutcome.RESTORED);
        assertThat(answerRefund("TK-A").voucherRestoration()).isEqualTo(new VoucherRestorationDto(true, null));
        assertThat(first.getVoucherRestorationOutcome()).isEqualTo("RESTORED");

        // Whatever the other tickets did (cancelled late, no-show), the group voucher was already given back once.
        SettlementTicketMlandRemedy second = arrangeRefundAnswer("TK-B", UUID.randomUUID(), 60_000L, VoucherRestorationOutcome.ALREADY_RESTORED);
        TicketRemedyAnswerResponseDto response = answerRefund("TK-B");

        assertThat(response.voucherRestoration()).isEqualTo(new VoucherRestorationDto(false, null));
        assertThat(response.refundRequestReference()).isEqualTo("REFUND-TK-B");
        assertThat(second.getVoucherRestorationOutcome()).isEqualTo("ALREADY_RESTORED");
        verify(loyalty).restoreVoucherForCancelledTicket(new RestoreVoucherCommand(GROUP_CODE, "TK-A", "L1-TK-A", TicketCancellationKind.MLAND_CANCELLED));
        verify(loyalty).restoreVoucherForCancelledTicket(new RestoreVoucherCommand(GROUP_CODE, "TK-B", "L1-TK-B", TicketCancellationKind.MLAND_CANCELLED));
        verify(loyalty, never()).restoreCancelledWorkshopBenefits(any());
    }

    @Test
    @DisplayName("T142/R06: a FREE (nothing collected) Mland-cancelled ticket restores the voucher once when its answer is recorded, with no refund request")
    void freeTicket_answerRecorded_restoresVoucherWithoutRefundRequest() {
        SettlementTicketMlandRemedy offer = arrangeRefundAnswer("TK-FREE", UUID.randomUUID(), 0L, VoucherRestorationOutcome.RESTORED);

        TicketRemedyAnswerResponseDto response = answerRefund("TK-FREE");

        verify(bankRefunds).openRemainder(any(), any(), any(), any(), any()); // nothing collected: the remainder is null and no request exists
        assertThat(response.refundRequestReference()).isNull();
        assertThat(response.voucherRestoration()).isEqualTo(new VoucherRestorationDto(true, null));
        verify(loyalty, times(1)).restoreVoucherForCancelledTicket(any());
        // The folio closes at once (nothing to refund) and the resolution is reported to 003.2 (T167).
        verify(bills).save(argThat(b -> SettlementFinalBillLifecycleStatus.CLOSED.name().equals(b.getLifecycleStatus())));
        verify(handoffCompletion).completeIfResolved(eq(offer.getCancelledSessionReference()), any());
    }

    @Test
    @DisplayName("T142: a Mland-cancelled ticket the buyer MOVES to a replacement session triggers no restoration; the move is reported to 003.2")
    void movedTicket_noRestoration() {
        TicketFolioContext ctx = createContext(TICKET_CODE, OPS_TICKET_REF, 300L, "L1-T1");
        when(booking.getTicketFolioContext(TICKET_CODE)).thenReturn(Optional.of(ctx));
        SettlementTicketMlandRemedy offer = createPendingRemedy(TICKET_CODE, Instant.now().plus(72, ChronoUnit.HOURS));
        offer.setReplacementOptions(OFFERED_SESSION + "|" + Instant.now().plus(72, ChronoUnit.HOURS) + "|");
        when(remedyRepository.findByTicketCodeAndOutcome(TICKET_CODE, "PENDING_ANSWER")).thenReturn(Optional.of(offer));
        when(booking.consumeBuyerProof(any())).thenReturn(ConsumeBuyerProofResult.accepted());
        when(operations.replaceTicketSessions(any())).thenReturn(TicketSessionReplacementOutcome.accepted());
        when(remedyRepository.save(any())).thenAnswer(i -> i.getArgument(0));

        TicketRemedyAnswerResponseDto response = service.answerOffer(TICKET_CODE,
                new TicketRemedyAnswerRequestDto(TicketRemedyAnswer.ACCEPT_REPLACEMENT, null, OFFERED_SESSION),
                IDEMPOTENCY_KEY, "CORR-T142",
                new CurrentAccountActor(BUYER_ACCOUNT_ID, ActorRole.MEMBER, ActorStatus.ACTIVE, true, List.of()));

        assertThat(response.outcome()).isEqualTo("MOVED");
        assertThat(response.voucherRestoration()).isNull();
        verifyNoInteractions(loyalty);
        verifyNoInteractions(bankRefunds);
        verify(handoffCompletion).completeIfResolved(eq(offer.getCancelledSessionReference()), any());
    }

    // ---- T188 (FR-061): candidates at any location, each with its name -------------------------------------------

    @Test
    @DisplayName("T188: createOffer keeps the location of every candidate, getOffer shows it and the email names it")
    void createOffer_candidatesAtTwoLocations_keepNames() {
        TicketFolioContext ctx = createContext(TICKET_CODE, OPS_TICKET_REF, 0L, "L1-T1");
        when(booking.getTicketFolioContext(TICKET_CODE)).thenReturn(Optional.of(ctx));
        lenient().when(bills.findByBookingReference(TICKET_CODE)).thenReturn(Optional.of(createBill(TICKET_CODE, 100_000L)));
        when(remedyRepository.save(any(SettlementTicketMlandRemedy.class))).thenAnswer(i -> i.getArgument(0));
        Instant early = Instant.now().plus(50, ChronoUnit.HOURS).truncatedTo(ChronoUnit.MICROS);
        Instant late = Instant.now().plus(120, ChronoUnit.HOURS).truncatedTo(ChronoUnit.MICROS);

        SettlementTicketMlandRemedy offer = service.createOffer(TICKET_CODE, "cancelled-1", List.of(
                new TicketMlandRemedyService.ReplacementOption(SESSION_EARLY, early, early.plus(2, ChronoUnit.HOURS),
                        10L, "Hà Nội"),
                new TicketMlandRemedyService.ReplacementOption(SESSION_LATE, late, null, 20L, "Đà Nẵng; Sơn|Trà")),
                "CORR-LOC");

        ArgumentCaptor<String> listed = ArgumentCaptor.forClass(String.class);
        verify(notifier).notifyMlandRemedyOffer(eq(TICKET_CODE), eq("cancelled-1"), listed.capture(), any(), eq("CORR-LOC"));
        assertThat(listed.getValue()).contains("(Hà Nội)").contains("(Đà Nẵng; Sơn|Trà)");

        when(remedyRepository.findByTicketCodeAndOutcome(TICKET_CODE, "PENDING_ANSWER")).thenReturn(Optional.of(offer));
        CurrentAccountActor memberActor = new CurrentAccountActor(BUYER_ACCOUNT_ID, ActorRole.MEMBER, ActorStatus.ACTIVE, true, List.of());
        TicketRemedyOfferDto dto = service.getOffer(TICKET_CODE, memberActor);
        assertThat(dto.offeredSessions()).extracting(OfferedSessionDto::locationReference).containsExactly(10L, 20L);
        assertThat(dto.offeredSessions()).extracting(OfferedSessionDto::locationName)
                .containsExactly("Hà Nội", "Đà Nẵng, Sơn/Trà");
    }

    @Test
    @DisplayName("T188: an offer saved before names existed still reads, with no location")
    void getOffer_offerWithoutLocation_hasNullLocation() {
        TicketFolioContext ctx = createContext(TICKET_CODE, OPS_TICKET_REF, 0L, "L1-T1");
        when(booking.getTicketFolioContext(TICKET_CODE)).thenReturn(Optional.of(ctx));
        SettlementTicketMlandRemedy offer = twoSessionOffer(Instant.now().plus(60, ChronoUnit.HOURS),
                Instant.now().plus(100, ChronoUnit.HOURS));
        when(remedyRepository.findByTicketCodeAndOutcome(TICKET_CODE, "PENDING_ANSWER")).thenReturn(Optional.of(offer));
        CurrentAccountActor memberActor = new CurrentAccountActor(BUYER_ACCOUNT_ID, ActorRole.MEMBER, ActorStatus.ACTIVE, true, List.of());

        TicketRemedyOfferDto dto = service.getOffer(TICKET_CODE, memberActor);

        assertThat(dto.offeredSessions()).extracting(OfferedSessionDto::locationName).containsOnlyNulls();
    }

    @Test
    @DisplayName("T188: a candidate whose location turned INACTIVE is refused like a full one; the offer stays open")
    void answerOffer_candidateLocationInactive_throws409() {
        TicketFolioContext ctx = createContext(TICKET_CODE, OPS_TICKET_REF, 0L, "L1-T1");
        when(booking.getTicketFolioContext(TICKET_CODE)).thenReturn(Optional.of(ctx));
        SettlementTicketMlandRemedy offer = twoSessionOffer(Instant.now().plus(60, ChronoUnit.HOURS),
                Instant.now().plus(100, ChronoUnit.HOURS));
        when(remedyRepository.findByTicketCodeAndOutcome(TICKET_CODE, "PENDING_ANSWER")).thenReturn(Optional.of(offer));
        when(booking.consumeBuyerProof(any())).thenReturn(ConsumeBuyerProofResult.accepted());
        when(operations.replaceTicketSessions(any())).thenReturn(
                TicketSessionReplacementOutcome.rejected(RejectionReason.PACKAGE_NOT_AVAILABLE_AT_LOCATION, List.of(0)));
        CurrentAccountActor memberActor = new CurrentAccountActor(BUYER_ACCOUNT_ID, ActorRole.MEMBER, ActorStatus.ACTIVE, true, List.of());

        assertThatThrownBy(() -> service.answerOffer(TICKET_CODE,
                new TicketRemedyAnswerRequestDto(TicketRemedyAnswer.ACCEPT_REPLACEMENT, null, SESSION_EARLY),
                IDEMPOTENCY_KEY, "CORR", memberActor))
                .isInstanceOf(WorkshopSettlementConflictException.class)
                .hasMessageContaining("REPLACEMENT_SESSION_UNAVAILABLE");
        assertThat(offer.getOutcome()).isEqualTo("PENDING_ANSWER");
        verify(remedyRepository, never()).save(any());
    }
}
