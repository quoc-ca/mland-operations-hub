package edu.fpt.sep490_g22.ppswbs_backend.features.readyringsales.service;

import edu.fpt.sep490_g22.ppswbs_backend.features.readyringsales.dto.MemberJourneyStep;
import edu.fpt.sep490_g22.ppswbs_backend.features.readyringsales.entity.PaymentState;
import edu.fpt.sep490_g22.ppswbs_backend.features.readyringsales.entity.RetailOrder;
import edu.fpt.sep490_g22.ppswbs_backend.features.readyringsales.entity.RetailRefundRequest;
import edu.fpt.sep490_g22.ppswbs_backend.features.readyringsales.entity.RetailShipment;
import edu.fpt.sep490_g22.ppswbs_backend.features.readyringsales.entity.RetailShipmentStatus;
import edu.fpt.sep490_g22.ppswbs_backend.features.readyringsales.entity.RetailShipmentStatusHistory;
import java.math.BigDecimal;
import java.time.Instant;
import java.util.ArrayList;
import java.util.Comparator;
import java.util.List;

/**
 * FR-08-095 (Session 2026-12-20): the Member's order journey, newest first, for every retail order. It is read from
 * what is already recorded: the order and checkout times, the shipment status history (shop delivery and GHTK), the
 * pickup ready time (V241) and the refunds. Steps without a time are left out. No Staff account, name or note.
 */
final class MemberOrderJourney {
    private MemberOrderJourney() {}

    static List<MemberJourneyStep> of(RetailOrder order, RetailShipment shipment, List<RetailRefundRequest> refunds) {
        var checkout = order.getGroupedCheckout();
        List<MemberJourneyStep> steps = new ArrayList<>();
        add(steps, MemberJourneyStep.of("ORDERED", checkout.getCreatedAt()));
        add(steps, MemberJourneyStep.of("PAID", order.getPaidAt()));
        // An unpaid order ends when its hold runs out or it is cancelled; nothing changes the checkout afterwards.
        if (order.getPaymentState() == PaymentState.EXPIRED) add(steps, MemberJourneyStep.of("PAYMENT_EXPIRED", checkout.getUpdatedAt()));
        if (order.getPaymentState() == PaymentState.CANCELLED) add(steps, MemberJourneyStep.of("PAYMENT_CANCELLED", checkout.getUpdatedAt()));
        if (shipment != null) {
            for (RetailShipmentStatusHistory entry : shipment.getHistory()) add(steps, shipmentStep(entry));
        }
        add(steps, MemberJourneyStep.of("SWITCHED_TO_PICKUP", order.getSwitchedToPickupAt()));
        if (order.isPickup()) {
            add(steps, MemberJourneyStep.of("READY_FOR_PICKUP", order.isPickupReadyConfirmed() ? order.getPickupReadyAt() : null));
            add(steps, MemberJourneyStep.of("PICKED_UP", order.getCompletedAt()));
        }
        if (order.getCancelledAt() != null) {
            add(steps, new MemberJourneyStep("CANCELLED", order.getCancelledAt(), order.getCancellationCause(), null, null, null, null));
        }
        for (RetailRefundRequest refund : refunds) {
            String amount = money(refund.getAmount());
            add(steps, new MemberJourneyStep("REFUND_REQUESTED", refund.getCreatedAt(), refund.getCause().name(), null, null, null, amount));
            add(steps, new MemberJourneyStep("REFUNDED", refund.getRefundedAt(), refund.getCause().name(), null, null, null, amount));
        }
        // Stable sort: steps recorded at the same instant keep their recorded order, then the whole list is reversed.
        steps.sort(Comparator.comparing(MemberJourneyStep::at));
        return List.copyOf(steps.reversed());
    }

    /**
     * One shipment history row as the Member reads it: the action when it says more than the new status (a failure, an
     * inspection, a reschedule, GHTK cancelling), else the new status. The Member's switch request and the switch row
     * are left out: the switch comes from the order once, whichever way it was made.
     */
    private static MemberJourneyStep shipmentStep(RetailShipmentStatusHistory entry) {
        String action = entry.getAction();
        RetailShipmentStatus status = entry.getStatus();
        if (status == null || status == RetailShipmentStatus.SWITCHED_TO_PICKUP
            || RetailShipment.SWITCH_REQUESTED.equals(action)) return null;
        Instant at = entry.getCreatedAt();
        if (action == null) return MemberJourneyStep.of(status.name(), at);
        return switch (action) {
            case "FAIL" -> new MemberJourneyStep("DELIVERY_FAILED", at, entry.getReason(), entry.getAttemptNumber(), null, null, null);
            case "INSPECTION_FAILED" -> new MemberJourneyStep("INSPECTION_FAILED", at, entry.getReason(), null, null, null, null);
            case "SCHEDULE", "RESCHEDULE_CUSTOMER", "RESCHEDULE_SHOP" -> new MemberJourneyStep(
                action.startsWith("RESCHEDULE") ? "RESCHEDULED" : "SCHEDULED", at, null, null, entry.getAppointmentDate(),
                entry.getAppointmentSlot() == null ? null : entry.getAppointmentSlot().name(), null);
            case "DEPART" -> new MemberJourneyStep("OUT_FOR_DELIVERY", at, null, entry.getAttemptNumber(), null, null, null);
            case "GHTK_CANCELLED" -> MemberJourneyStep.of("CARRIER_CANCELLED", at);
            // GHTK's own reason codes are internal; the Member sees the step only.
            default -> MemberJourneyStep.of(status.name(), at);
        };
    }

    private static void add(List<MemberJourneyStep> steps, MemberJourneyStep step) {
        if (step != null && step.at() != null) steps.add(step);
    }

    private static String money(BigDecimal amount) { return amount == null ? null : amount.stripTrailingZeros().toPlainString(); }
}
