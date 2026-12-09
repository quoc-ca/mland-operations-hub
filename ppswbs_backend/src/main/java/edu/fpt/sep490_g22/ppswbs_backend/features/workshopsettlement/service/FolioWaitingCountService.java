package edu.fpt.sep490_g22.ppswbs_backend.features.workshopsettlement.service;

import edu.fpt.sep490_g22.ppswbs_backend.features.accountmanagement.facade.ActorRole;
import edu.fpt.sep490_g22.ppswbs_backend.features.accountmanagement.facade.CurrentAccountActor;
import edu.fpt.sep490_g22.ppswbs_backend.features.workshopbooking.facade.TicketFolioContext;
import edu.fpt.sep490_g22.ppswbs_backend.features.workshopsettlement.dao.SettlementFinalBillRepository;
import edu.fpt.sep490_g22.ppswbs_backend.features.workshopsettlement.entity.SettlementFinalBill;
import edu.fpt.sep490_g22.ppswbs_backend.features.workshopsettlement.entity.SettlementFinalBillLifecycleStatus;
import edu.fpt.sep490_g22.ppswbs_backend.features.workshopsettlement.facade.WorkshopBookingSettlementAdapter;
import edu.fpt.sep490_g22.ppswbs_backend.features.workshopsettlement.facade.WorkshopOperationsSettlementAdapter;
import lombok.RequiredArgsConstructor;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.util.HashMap;
import java.util.List;
import java.util.Map;

/**
 * 003.3 FR-066 (decided 2026-12-09): how many ticket folios wait for an operator, for the rail badge of the ticket
 * bill tab. A folio waits when it is OPEN, the service of its ticket has started (the finalization check of FR-035,
 * no date limit) and the operator still has something to do: money no collection covers yet, or a zero balance with
 * nothing pending, ready to finalize. A part waiting for verification (a VNPay payment in progress) is not the
 * operator's work. A Manager counts every location; a Staff member only the folios {@code GET /folio} lets them open.
 * The caller has already checked that the actor is an active Staff member or Manager. Read-only, no audit.
 */
@Service
@RequiredArgsConstructor
public class FolioWaitingCountService {

    private final SettlementFinalBillRepository bills;
    private final WorkshopBookingSettlementAdapter booking;
    private final WorkshopOperationsSettlementAdapter operations;
    private final FolioBalanceService balances;
    private final WorkshopSettlementAuthorizationService authorization;

    @Transactional(readOnly = true)
    public long countWaiting(CurrentAccountActor actor) {
        boolean manager = actor.role() == ActorRole.MANAGER;
        // Tickets of one booking line share the started check and the Staff assignment, so each is read once.
        Map<String, Boolean> started = new HashMap<>();
        Map<String, Boolean> assigned = new HashMap<>();
        long waiting = 0;
        List<SettlementFinalBill> open = bills.findByLifecycleStatusInOrderByIdAsc(
                List.of(SettlementFinalBillLifecycleStatus.OPEN.name()));
        for (SettlementFinalBill folio : open) {
            TicketFolioContext ctx = booking.getTicketFolioContext(folio.getBookingReference()).orElse(null);
            if (ctx == null || ctx.lineReference() == null) continue;
            String line = ctx.lineReference();
            if (!manager) {
                if (!actor.activeLocationIds().contains(ctx.locationReference())) continue;
                if (!assigned.computeIfAbsent(line,
                        key -> authorization.staffMayOpenFolio(actor, ctx.locationReference(), key))) continue;
            }
            if (!started.computeIfAbsent(line, operations::serviceStarted)) continue;
            if (needsOperator(balances.balanceOf(folio))) waiting++;
        }
        return waiting;
    }

    /** Money left that no collection covers yet, or a zero balance with nothing pending (ready to finalize). */
    static boolean needsOperator(FolioBalanceService.FolioBalance balance) {
        return balance.unassignedVnd() > 0 || balance.balanceDue() == 0 && !balance.hasPendingPart();
    }
}
