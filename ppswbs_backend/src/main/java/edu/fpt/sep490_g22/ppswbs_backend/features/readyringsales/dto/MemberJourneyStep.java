package edu.fpt.sep490_g22.ppswbs_backend.features.readyringsales.dto;

import java.time.Instant;
import java.time.LocalDate;

/**
 * One step of the Member's order journey ("Hành trình đơn hàng", FR-08-095, Session 2026-12-20), shown newest first.
 * Like {@link MemberDeliveryFacts} it never carries a Staff account, a Staff name or an internal note.
 *
 * <p>{@code kind} is one of: ORDERED, PAID, PAYMENT_EXPIRED, PAYMENT_CANCELLED; the shipment steps PREPARING,
 * READY_FOR_CARRIER, HANDED_TO_CARRIER, IN_TRANSIT, AWAITING_SHIPPER, SCHEDULING, SCHEDULED, RESCHEDULED,
 * OUT_FOR_DELIVERY, DELIVERY_FAILED, INSPECTION_FAILED, CARRIER_CANCELLED, DELIVERED, RETURNING, RETURNED; and
 * SWITCHED_TO_PICKUP, READY_FOR_PICKUP, PICKED_UP, CANCELLED, REFUND_REQUESTED, REFUNDED.
 *
 * @param reason          the failure or inspection reason, or the cancellation cause; null otherwise
 * @param attempt         the delivery attempt (1 to 3) of OUT_FOR_DELIVERY and DELIVERY_FAILED; null otherwise
 * @param appointmentDate the agreed delivery date of SCHEDULED and RESCHEDULED; null otherwise
 * @param appointmentSlot its slot (MORNING, AFTERNOON, EVENING); null otherwise
 * @param amount          the refund amount of REFUND_REQUESTED and REFUNDED; null otherwise
 */
public record MemberJourneyStep(String kind, Instant at, String reason, Integer attempt, LocalDate appointmentDate,
                                String appointmentSlot, String amount) {
    public static MemberJourneyStep of(String kind, Instant at) {
        return new MemberJourneyStep(kind, at, null, null, null, null, null);
    }
}
