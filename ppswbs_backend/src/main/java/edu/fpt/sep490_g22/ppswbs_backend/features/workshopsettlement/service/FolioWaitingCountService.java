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

import edu.fpt.sep490_g22.ppswbs_backend.features.workshopsettlement.dto.WaitingFolioDtos.LocationOption;
import edu.fpt.sep490_g22.ppswbs_backend.features.workshopsettlement.dto.WaitingFolioDtos.WaitingFolioPage;
import edu.fpt.sep490_g22.ppswbs_backend.features.workshopsettlement.dto.WaitingFolioDtos.WaitingFolioRow;
import edu.fpt.sep490_g22.ppswbs_backend.features.workshopsettlement.dto.WaitingFolioDtos.WaitingWork;

import java.util.ArrayList;
import java.util.Comparator;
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

    /** Rows of one page of the list (FR-066a). */
    public static final int PAGE_SIZE = 20;

    @Transactional(readOnly = true)
    public long countWaiting(CurrentAccountActor actor) {
        return waiting(actor).size();
    }

    /**
     * FR-066a: the folios {@link #countWaiting} counts, filtered by work ({@code ALL}, {@code COLLECT} or
     * {@code FINALIZE}) and location, oldest first session first, then ticket code, {@value #PAGE_SIZE} per page.
     */
    @Transactional(readOnly = true)
    public WaitingFolioPage listWaiting(CurrentAccountActor actor, String work, Long locationId, int page) {
        String filter = work == null || work.isBlank() ? "ALL" : work.trim().toUpperCase(java.util.Locale.ROOT);
        if (!List.of("ALL", "COLLECT", "FINALIZE").contains(filter)) {
            throw new WorkshopSettlementValidationException("INVALID_WORK_FILTER");
        }
        if (page < 0) {
            throw new WorkshopSettlementValidationException("INVALID_PAGE");
        }
        List<Waiting> rows = waiting(actor).stream()
                .filter(row -> "ALL".equals(filter) || row.work().name().equals(filter))
                .filter(row -> locationId == null || locationId.equals(row.context().locationReference()))
                .sorted(Comparator.comparing((Waiting row) -> row.context().firstSessionStart(),
                                Comparator.nullsLast(Comparator.naturalOrder()))
                        .thenComparing(row -> row.folio().getBookingReference()))
                .toList();
        Map<Long, String> names = new HashMap<>();
        List<WaitingFolioRow> items = rows.stream().skip((long) page * PAGE_SIZE).limit(PAGE_SIZE)
                .map(row -> new WaitingFolioRow(row.folio().getBookingReference(), row.context().firstSessionStart(),
                        row.context().locationReference(),
                        names.computeIfAbsent(row.context().locationReference(), operations::locationName),
                        row.work(), row.work() == WaitingWork.COLLECT ? row.balance().unassignedVnd() : 0L))
                .toList();
        List<LocationOption> locations = actor.role() == ActorRole.MANAGER
                ? operations.activeLocations().stream().map(l -> new LocationOption(l.id(), l.displayName())).toList()
                : List.of();
        return new WaitingFolioPage(items, page, PAGE_SIZE, rows.size(), locations);
    }

    private record Waiting(SettlementFinalBill folio, TicketFolioContext context, FolioBalanceService.FolioBalance balance,
                           WaitingWork work) { }

    private List<Waiting> waiting(CurrentAccountActor actor) {
        boolean manager = actor.role() == ActorRole.MANAGER;
        // Tickets of one booking line share the started check and the Staff assignment, so each is read once.
        Map<String, Boolean> started = new HashMap<>();
        Map<String, Boolean> assigned = new HashMap<>();
        List<Waiting> waiting = new ArrayList<>();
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
            // FR-067: nothing can be done on the folio until the customer is checked in, so it is nobody's work yet.
            if (!operations.ticketCheckedIn(ctx.operationsTicketReference())) continue;
            FolioBalanceService.FolioBalance balance = balances.balanceOf(folio);
            if (needsOperator(balance)) {
                waiting.add(new Waiting(folio, ctx, balance,
                        balance.unassignedVnd() > 0 ? WaitingWork.COLLECT : WaitingWork.FINALIZE));
            }
        }
        return waiting;
    }

    /** Money left that no collection covers yet, or a zero balance with nothing pending (ready to finalize). */
    static boolean needsOperator(FolioBalanceService.FolioBalance balance) {
        return balance.unassignedVnd() > 0 || balance.balanceDue() == 0 && !balance.hasPendingPart();
    }
}
