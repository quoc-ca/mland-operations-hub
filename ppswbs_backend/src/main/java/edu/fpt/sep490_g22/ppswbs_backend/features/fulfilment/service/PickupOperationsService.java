package edu.fpt.sep490_g22.ppswbs_backend.features.fulfilment.service;

import edu.fpt.sep490_g22.ppswbs_backend.features.accountmanagement.facade.ActorRole;
import edu.fpt.sep490_g22.ppswbs_backend.features.accountmanagement.facade.ActorStatus;
import edu.fpt.sep490_g22.ppswbs_backend.features.accountmanagement.facade.CurrentAccountActor;
import edu.fpt.sep490_g22.ppswbs_backend.features.fulfilment.dao.PickupEvidenceRepository;
import edu.fpt.sep490_g22.ppswbs_backend.features.fulfilment.entity.PickupEvidence;
import edu.fpt.sep490_g22.ppswbs_backend.features.readyringsales.facade.RetailCounterCashFacade;
import edu.fpt.sep490_g22.ppswbs_backend.features.readyringsales.facade.RetailPickupException;
import edu.fpt.sep490_g22.ppswbs_backend.features.readyringsales.facade.RetailPickupOrderFacade;
import java.time.Instant;
import java.time.temporal.ChronoUnit;
import lombok.RequiredArgsConstructor;
import org.springframework.http.HttpStatus;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Isolation;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.server.ResponseStatusException;

@Service
@RequiredArgsConstructor
public class PickupOperationsService {
    private final RetailPickupOrderFacade orders;
    private final PickupEvidenceRepository evidence;
    private final RetailCounterCashFacade counterCash;

    public record Result(String orderId, String fulfilmentState, String milestone, Instant recordedAt) { }

    @Transactional(isolation = Isolation.READ_COMMITTED)
    public Result prepare(CurrentAccountActor actor, String orderId) {
        // C2 (Thinh, 2026-11-26): a Manager of the branch may pack a pickup order too, like a GHTK parcel; the handover
        // and the counter cash stay with Staff.
        requireStaffOrManager(actor);
        return perform(actor, orderId, "PREPARED");
    }

    @Transactional(isolation = Isolation.READ_COMMITTED)
    public Result handOver(CurrentAccountActor actor, String orderId) {
        requireStaff(actor);
        return perform(actor, orderId, "HANDED_OVER");
    }

    /**
     * Cash at the counter in one step (Session 2026-11-20): the customer pays the exact amount, Staff presses
     * "Xác nhận đã thu" and the order is paid, prepared and handed over in ONE transaction, so it goes straight to
     * "Hoàn thành". If anything fails nothing is recorded and Staff simply presses again; a retry with the same key
     * is a no-op once it has succeeded.
     */
    @Transactional(isolation = Isolation.READ_COMMITTED)
    public Result collectCashAndHandOver(CurrentAccountActor actor, String orderId, String idempotencyKey) {
        requireStaff(actor);
        try {
            counterCash.collectExactAmount(actor, orderId, idempotencyKey);
        } catch (RetailCounterCashFacade.Refused ex) {
            throw new ResponseStatusException(HttpStatus.valueOf(ex.status()), ex.getMessage());
        }
        perform(actor, orderId, "PREPARED");
        return perform(actor, orderId, "HANDED_OVER");
    }

    private static void requireStaff(CurrentAccountActor actor) {
        if (actor == null || actor.accountId() == null) throw new ResponseStatusException(HttpStatus.UNAUTHORIZED, "Authentication is required");
        if (actor.status() != ActorStatus.ACTIVE || actor.role() != ActorRole.STAFF) throw new ResponseStatusException(HttpStatus.FORBIDDEN, "Active Staff access is required");
    }

    private static void requireStaffOrManager(CurrentAccountActor actor) {
        if (actor == null || actor.accountId() == null) throw new ResponseStatusException(HttpStatus.UNAUTHORIZED, "Authentication is required");
        if (actor.status() != ActorStatus.ACTIVE || (actor.role() != ActorRole.STAFF && actor.role() != ActorRole.MANAGER)) {
            throw new ResponseStatusException(HttpStatus.FORBIDDEN, "Active Staff or Manager access is required");
        }
    }

    /** Records one milestone; the caller has already checked the role. The branch check applies to every role. */
    private Result perform(CurrentAccountActor actor, String orderId, String milestone) {
        try {
            var order = orders.lock(orderId);
            if (actor.activeLocationIds() == null || !actor.activeLocationIds().contains(order.locationId())) {
                throw new ResponseStatusException(HttpStatus.FORBIDDEN, "Order is outside the assigned location");
            }
            var previous = evidence.findByOrderIdAndMilestone(orderId, milestone);
            if (previous.isPresent()) return new Result(orderId, order.fulfilmentState(), milestone, previous.get().getOccurredAt());
            // FR-08-068: a packed delivery order switched to pickup is ready at once without a PREPARED record, so the
            // order's own readiness also allows the handover (2026-12-14, ST_RO_10).
            if ("HANDED_OVER".equals(milestone) && !order.readyConfirmed()
                && evidence.findByOrderIdAndMilestone(orderId, "PREPARED").isEmpty()) {
                throw new ResponseStatusException(HttpStatus.CONFLICT, "Order must be prepared before handover");
            }
            var updated = "PREPARED".equals(milestone) ? orders.markPrepared(orderId) : orders.markHandedOver(orderId);
            var saved = evidence.saveAndFlush(new PickupEvidence(orderId, order.locationId(), actor.accountId(), milestone,
                Instant.now().truncatedTo(ChronoUnit.MICROS)));
            return new Result(orderId, updated.fulfilmentState(), milestone, saved.getOccurredAt());
        } catch (RetailPickupException ex) {
            throw new ResponseStatusException(ex.reason() == RetailPickupException.Reason.NOT_FOUND ? HttpStatus.NOT_FOUND : HttpStatus.CONFLICT,
                "Pickup order is unavailable or in an invalid state");
        }
    }
}
