package edu.fpt.sep490_g22.ppswbs_backend.features.readyringsales.service;

import edu.fpt.sep490_g22.ppswbs_backend.features.readyringsales.dao.RetailShipmentRepository;
import edu.fpt.sep490_g22.ppswbs_backend.features.readyringsales.dto.RetailOrderHistoryView;
import edu.fpt.sep490_g22.ppswbs_backend.features.readyringsales.entity.RetailOrder;
import edu.fpt.sep490_g22.ppswbs_backend.features.readyringsales.entity.RetailRefundCause;
import edu.fpt.sep490_g22.ppswbs_backend.features.readyringsales.entity.RetailShipment;
import edu.fpt.sep490_g22.ppswbs_backend.features.readyringsales.entity.RetailShipmentStatus;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Isolation;
import org.springframework.transaction.annotation.Transactional;

import java.time.Clock;
import java.time.Instant;
import java.util.Objects;

/**
 * "Chuyển sang nhận tại cửa hàng" (FR-08-068): the owning Member turns a paid delivery branch order into a pickup order
 * while the shop has not left with it (shop delivery) or the courier has not collected it (GHTK). The shipment ends in
 * SWITCHED_TO_PICKUP; the delivery fee is refunded only when no attempt was started (for GHTK always). The shipment row
 * is locked first, like every Staff step, so a switch and a departure never both happen.
 */
@Service
public class RetailPickupSwitchService {
    private final RetailShipmentRepository shipments;
    private final RetailRefundService refunds;
    private final RetailOrderQueryService queries;
    private final GhtkShipmentService ghtk;
    private final Clock clock;

    @Autowired
    public RetailPickupSwitchService(RetailShipmentRepository shipments, RetailRefundService refunds, RetailOrderQueryService queries,
                                     GhtkShipmentService ghtk) {
        this(shipments, refunds, queries, ghtk, Clock.systemUTC());
    }

    /** Tests without live GHTK (Session 2026-12-11). */
    RetailPickupSwitchService(RetailShipmentRepository shipments, RetailRefundService refunds, RetailOrderQueryService queries,
                              Clock clock) {
        this(shipments, refunds, queries, null, clock);
    }

    RetailPickupSwitchService(RetailShipmentRepository shipments, RetailRefundService refunds, RetailOrderQueryService queries,
                              GhtkShipmentService ghtk, Clock clock) {
        this.shipments = shipments;
        this.refunds = refunds;
        this.queries = queries;
        this.ghtk = ghtk;
        this.clock = clock;
    }

    /** Switches the order once; a repeated request returns the order as it is. */
    // Session 2026-12-14: a switch waiting for GHTK to show the cancel keeps its request (FR-08-081).
    @Transactional(isolation = Isolation.READ_COMMITTED, noRollbackFor = RetailSwitchPendingException.class)
    public RetailOrderHistoryView switchToPickup(Long memberId, String orderId) {
        RetailShipment shipment = shipments.lockByBranchOrderId(orderId)
            .filter(found -> Objects.equals(found.getGroupedCheckout().getMemberAccountId(), memberId))
            .orElseThrow(() -> new RetailNotFoundException("Retail order does not exist"));
        RetailOrder order = shipment.getBranchOrder();
        if (order.getSwitchedToPickupAt() == null) {
            Instant now = Instant.now(clock);
            boolean packed = shipment.getStatus() != RetailShipmentStatus.PREPARING;
            boolean attemptStarted = shipment.isShopDelivery() && shipment.getFailedAttempts() > 0;
            // FR-08-081: a live GHTK order is cancelled at GHTK first; GHTK already holding the parcel refuses the switch.
            if (ghtk != null) ghtk.releaseForSwitch(shipment);
            try {
                shipment.switchToPickup(memberId, "MEMBER#" + memberId);
                order.switchToPickup(now, packed);
            } catch (IllegalStateException ex) {
                throw new RetailConflictException("RETAIL_SWITCH_NOT_ALLOWED", ex.getMessage());
            }
            if (!attemptStarted) refunds.request(order, RetailRefundCause.SWITCHED_TO_PICKUP, now);
            shipments.flush();
        }
        return queries.find(memberId, orderId);
    }
}
