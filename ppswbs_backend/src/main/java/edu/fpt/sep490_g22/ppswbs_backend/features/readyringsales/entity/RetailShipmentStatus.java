package edu.fpt.sep490_g22.ppswbs_backend.features.readyringsales.entity;

import java.util.Map;
import java.util.Set;

/**
 * Lifecycle of a branch order shipment. A {@code GHTK} shipment is the simulated GHTK flow: Staff packs, the
 * partner portal records the pickup and the delivery. A {@code SHOP_DELIVERY} shipment (Session 2026-12-09,
 * FR-08-059) is delivered by the Staff of the branch with appointments and up to three attempts.
 *
 * <p>The first five constants keep their order: stored rows and tests rely on it. New states are appended.
 */
public enum RetailShipmentStatus {
    /** Paid; the branch is packing the order (Staff "Đang chuẩn bị hàng", GHTK "Đã tiếp nhận"). */
    PREPARING,
    /** Packed and waiting for the courier (Session 2026-11-18: Staff "Chờ ĐVVC lấy hàng", GHTK "Đang lấy hàng"). */
    READY_FOR_CARRIER,
    /** The courier took it (Staff "Đã bàn giao cho ĐVVC", GHTK and Member "Đang giao hàng"). */
    HANDED_TO_CARRIER,
    /** Kept for shipments moved before Session 2026-11-18; new shipments go from HANDED_TO_CARRIER to DELIVERED. */
    IN_TRANSIT,
    DELIVERED,
    /** Shop delivery: packed, no shipper yet ("Chờ nhận giao"). */
    AWAITING_SHIPPER,
    /** Shop delivery: a shipper took it and must agree an appointment ("Chờ hẹn giao"). */
    SCHEDULING,
    /** Shop delivery: an appointment (date and slot) is agreed ("Đã hẹn giao"). */
    SCHEDULED,
    /** Shop delivery: the shipper left for attempt n ("Đang giao"). */
    OUT_FOR_DELIVERY,
    /** The goods come back to the branch ("Chờ nhận lại hàng"). */
    RETURNING,
    /** The branch received the goods back. */
    RETURNED,
    /** The Member switched the order to store pickup (FR-08-068). */
    SWITCHED_TO_PICKUP;

    private static final Map<RetailShipmentStatus, Set<RetailShipmentStatus>> GHTK_NEXT = Map.of(
        // The Member may switch to store pickup until the courier collects the parcel (FR-08-068).
        PREPARING, Set.of(READY_FOR_CARRIER, SWITCHED_TO_PICKUP),
        READY_FOR_CARRIER, Set.of(HANDED_TO_CARRIER, SWITCHED_TO_PICKUP),
        // "Hoàn về shop" or "Đồng kiểm không đạt" by the GHTK partner (FR-08-070).
        HANDED_TO_CARRIER, Set.of(DELIVERED, IN_TRANSIT, RETURNING),
        IN_TRANSIT, Set.of(DELIVERED),
        // Goods back in the shop after a GHTK return or a failed inspection (FR-08-070, FR-08-073).
        RETURNING, Set.of(RETURNED)
    );

    /**
     * FR-08-059. SCHEDULED to SCHEDULED is a reschedule; SCHEDULING, SCHEDULED or OUT_FOR_DELIVERY back to
     * SCHEDULING is a first or second counted failure, to RETURNING the third.
     */
    private static final Map<RetailShipmentStatus, Set<RetailShipmentStatus>> SHOP_NEXT = Map.of(
        PREPARING, Set.of(AWAITING_SHIPPER, SWITCHED_TO_PICKUP),
        AWAITING_SHIPPER, Set.of(SCHEDULING, SWITCHED_TO_PICKUP),
        SCHEDULING, Set.of(SCHEDULED, SCHEDULING, RETURNING, SWITCHED_TO_PICKUP),
        SCHEDULED, Set.of(SCHEDULED, OUT_FOR_DELIVERY, SCHEDULING, RETURNING, SWITCHED_TO_PICKUP),
        OUT_FOR_DELIVERY, Set.of(DELIVERED, SCHEDULING, RETURNING),
        RETURNING, Set.of(RETURNED)
    );

    /** GHTK moves, kept for the callers written before shop delivery existed. */
    public boolean canAdvanceTo(RetailShipmentStatus next) {
        return canAdvanceTo("GHTK", next);
    }

    public boolean canAdvanceTo(String fulfilmentMethod, RetailShipmentStatus next) {
        var moves = "SHOP_DELIVERY".equalsIgnoreCase(fulfilmentMethod) ? SHOP_NEXT : GHTK_NEXT;
        return moves.getOrDefault(this, Set.of()).contains(next);
    }

    public boolean isTerminal() {
        return this == DELIVERED || this == RETURNED || this == SWITCHED_TO_PICKUP;
    }
}
