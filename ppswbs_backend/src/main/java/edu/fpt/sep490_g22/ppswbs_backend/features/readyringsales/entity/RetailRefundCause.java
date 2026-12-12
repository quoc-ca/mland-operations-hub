package edu.fpt.sep490_g22.ppswbs_backend.features.readyringsales.entity;

import java.math.BigDecimal;

/** Why a paid branch order is refunded, with the amount rule of FR-08-071 (Session 2026-12-09). */
public enum RetailRefundCause {
    /** Third counted failure of a shop delivery (FR-08-067): goods paid. */
    DELIVERY_FAILED,
    /** GHTK returned the parcel to the shop (FR-08-070): goods paid. */
    CARRIER_RETURNED,
    /** Inspection failed, the shop's fault (FR-08-065, FR-08-070): the full branch payable. */
    INSPECTION_FAILED,
    /** Pickup not collected within 72 hours (FR-08-069): goods paid. */
    PICKUP_NOT_COLLECTED,
    /** Switched to pickup before any attempt (FR-08-068): the delivery fee. */
    SWITCHED_TO_PICKUP;

    /** The refund amount from the frozen branch amounts; goods paid = branch payable - delivery fee, never below 0. */
    public BigDecimal amountOf(RetailOrder order) {
        return switch (this) {
            case INSPECTION_FAILED -> order.getPayableAmount();
            case SWITCHED_TO_PICKUP -> order.getShippingCharge();
            default -> order.getPayableAmount().subtract(order.getShippingCharge()).max(BigDecimal.ZERO);
        };
    }
}
