package edu.fpt.sep490_g22.ppswbs_backend.features.workshopsettlement.service;

import edu.fpt.sep490_g22.ppswbs_backend.features.workshopbooking.facade.BookingOutcomeStatus;
import edu.fpt.sep490_g22.ppswbs_backend.features.workshopbooking.facade.BookingRejectionReason;
import edu.fpt.sep490_g22.ppswbs_backend.features.workshopbooking.facade.FinalBalanceResolutionOutcome;
import edu.fpt.sep490_g22.ppswbs_backend.features.workshopsettlement.dao.SettlementBusinessAuditRepository;
import edu.fpt.sep490_g22.ppswbs_backend.features.workshopsettlement.dao.SettlementFinalBillRepository;
import edu.fpt.sep490_g22.ppswbs_backend.features.workshopsettlement.entity.SettlementBusinessAudit;
import edu.fpt.sep490_g22.ppswbs_backend.features.workshopsettlement.entity.SettlementFinalBill;
import edu.fpt.sep490_g22.ppswbs_backend.features.workshopsettlement.entity.SettlementFinalBillLifecycleStatus;
import edu.fpt.sep490_g22.ppswbs_backend.features.workshopsettlement.facade.WorkshopBookingSettlementAdapter;
import edu.fpt.sep490_g22.ppswbs_backend.features.workshopsettlement.facade.WorkshopOperationsSettlementAdapter;
import lombok.RequiredArgsConstructor;
import lombok.extern.slf4j.Slf4j;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.time.Instant;
import java.util.UUID;

/**
 * Finalization, handover and debt of one folio (003.3 T095, FR-035).
 *
 * <p>A folio is {@code FINALIZED} only when its balance is zero and no collection is pending, which is what
 * makes "Chờ xác minh thanh toán" resolve itself: Staff records the customer's transfer reference, the
 * customer leaves without the product, and the folio finalizes by itself the moment that part is confirmed.
 *
 * <p>Handing the product over before verification is an exception only a Manager may approve, with a reason,
 * and recording a real debt or closing it is Manager-only too. Both are audited and neither finalizes the
 * folio: the money is still owed, so nothing pretends otherwise.
 */
@Service
@RequiredArgsConstructor
@Slf4j
public class FolioFinalizationService {

    private final SettlementFinalBillRepository bills;
    private final SettlementBusinessAuditRepository audits;
    private final FolioBalanceService balances;
    private final WorkshopBookingSettlementAdapter booking;
    private final WorkshopOperationsSettlementAdapter operations;

    /** Finalizes the folio when nothing is owed and nothing is unproven; otherwise leaves it OPEN. */
    @Transactional
    public SettlementFinalBill finalizeIfSettled(SettlementFinalBill folio, String correlationReference) {
        if (!SettlementFinalBillLifecycleStatus.OPEN.name().equals(folio.getLifecycleStatus())) {
            return folio;
        }
        FolioBalanceService.FolioBalance balance = balances.balanceOf(folio);
        if (balance.balanceDue() != 0 || balance.hasPendingPart() || !serviceStarted(folio.getBookingReference())
                || !checkedIn(folio.getBookingReference())) {
            return folio;
        }
        folio.setLifecycleStatus(SettlementFinalBillLifecycleStatus.FINALIZED.name());
        SettlementFinalBill saved = bills.saveAndFlush(folio);
        audit(saved, "FOLIO_FINALIZED", null, null, correlationReference);
        log.info("Folio {} finalized: balance cleared and no collection pending", saved.getBookingReference());
        concludeTicketSettled(saved, correlationReference);
        return saved;
    }

    /**
     * FR-035: a ticket folio is finalized only once its session has started, so money paid early never locks the folio
     * against add-ons and attendance corrections. A folio that is not a ticket's has no session to wait for.
     */
    @Transactional(readOnly = true)
    public boolean serviceStarted(String bookingReference) {
        return booking.getTicketFolioContext(bookingReference)
                .map(context -> operations.serviceStarted(context.lineReference()))
                .orElse(true);
    }

    /**
     * FR-067: the counter works on a ticket folio only once the customer is checked in to at least one session.
     * A folio that is not a ticket's has no attendance to wait for.
     */
    @Transactional(readOnly = true)
    public boolean checkedIn(String bookingReference) {
        return booking.getTicketFolioContext(bookingReference)
                .map(context -> operations.ticketCheckedIn(context.operationsTicketReference()))
                .orElse(true);
    }

    /** Refuses counter work (collect, add a charge, finalize) on a ticket that is not checked in (FR-067). */
    @Transactional(readOnly = true)
    public void requireCheckedIn(String bookingReference) {
        if (!checkedIn(bookingReference)) {
            throw new WorkshopSettlementConflictException("TICKET_NOT_CHECKED_IN");
        }
    }

    /**
     * FR-008 per ticket (BE-DESIGN-0006, decided 2026-11-14 by Hồ Hoàng Quốc): once a ticket folio is
     * {@code FINALIZED} — zero balance, nothing awaiting verification, and nothing can change it afterwards —
     * 003.1 is told the ticket is settled, in the same transaction. Called from every path that finalizes.
     *
     * <p>A folio that is not a ticket's (an older booking-wide bill) is unknown to 003.1 and is skipped. A ticket
     * 003.1 refuses keeps its finalized folio: the money is verified and Settlement's fact stands; the refusal is
     * audited for a Manager to follow up.
     */
    @Transactional
    public void concludeTicketSettled(SettlementFinalBill folio, String correlationReference) {
        if (!SettlementFinalBillLifecycleStatus.FINALIZED.name().equals(folio.getLifecycleStatus())) {
            return;
        }
        String correlation = correlationReference == null || correlationReference.isBlank()
                ? "CORR-" + UUID.randomUUID() : correlationReference;
        FinalBalanceResolutionOutcome outcome = booking.recordTicketFinalBalanceResolved(
                folio.getBookingReference(), folio.getBillReference(),
                "TICKET-SETTLED:" + folio.getBillReference(), correlation);
        if (outcome != null && outcome.status() == BookingOutcomeStatus.ACCEPTED) {
            return;
        }
        BookingRejectionReason reason = outcome == null ? null : outcome.reason();
        if (reason == BookingRejectionReason.BOOKING_NOT_FOUND) {
            log.debug("Folio {} is not a ticket folio; no per-ticket conclusion sent", folio.getBookingReference());
            return;
        }
        log.warn("003.1 refused the settled conclusion of ticket folio {}: {}", folio.getBookingReference(), reason);
        audit(folio, "TICKET_BALANCE_CONCLUSION_REJECTED", null,
                reason == null ? "UNKNOWN" : reason.name(), correlation);
    }

    // Owner decision 2026-12-01 (Hồ Hoàng Quốc): no handover before the money is proven; the product leaves only
    // with a FINALIZED folio. The Manager handover exception (FR-035) and its endpoint were removed.

    private SettlementFinalBill lock(String bookingReference) {
        if (bookingReference == null || bookingReference.isBlank()) {
            throw new WorkshopSettlementValidationException("BOOKING_REFERENCE_REQUIRED");
        }
        return bills.findByBookingReferenceForUpdate(bookingReference.trim())
                .orElseThrow(WorkshopSettlementNotFoundException::new);
    }

    private void audit(SettlementFinalBill folio, String action, Long actorAccountId, String reason,
                       String correlationReference) {
        audits.save(SettlementBusinessAudit.builder()
                .auditReference("AUDIT-" + UUID.randomUUID())
                .aggregateType("SETTLEMENT_FINAL_BILL")
                .aggregateReference(folio.getBookingReference())
                .actionCode(action)
                .actorReference(actorAccountId == null ? "SYSTEM" : "account:" + actorAccountId)
                .correlationReference(correlationReference == null || correlationReference.isBlank()
                        ? "CORR-" + UUID.randomUUID() : correlationReference)
                .reasonReference(reason)
                .createdAt(Instant.now())
                .build());
    }
}
