package edu.fpt.sep490_g22.ppswbs_backend.features.readyringsales.service;

import edu.fpt.sep490_g22.ppswbs_backend.features.readyringsales.dto.MemberJourneyStep;
import edu.fpt.sep490_g22.ppswbs_backend.features.readyringsales.entity.GroupedCheckout;
import edu.fpt.sep490_g22.ppswbs_backend.features.readyringsales.entity.RetailDeliveryFailureReason;
import edu.fpt.sep490_g22.ppswbs_backend.features.readyringsales.entity.RetailDeliverySlot;
import edu.fpt.sep490_g22.ppswbs_backend.features.readyringsales.entity.RetailInspectionFailureReason;
import edu.fpt.sep490_g22.ppswbs_backend.features.readyringsales.entity.RetailOrder;
import edu.fpt.sep490_g22.ppswbs_backend.features.readyringsales.entity.RetailRefundCause;
import edu.fpt.sep490_g22.ppswbs_backend.features.readyringsales.entity.RetailRefundRequest;
import edu.fpt.sep490_g22.ppswbs_backend.features.readyringsales.entity.RetailShipment;
import edu.fpt.sep490_g22.ppswbs_backend.features.readyringsales.entity.RetailShipmentStatus;
import edu.fpt.sep490_g22.ppswbs_backend.features.readyringsales.entity.RetailShipmentStatusHistory;
import java.math.BigDecimal;
import java.time.Instant;
import java.time.LocalDate;
import java.util.List;
import org.junit.jupiter.api.Test;
import org.springframework.test.util.ReflectionTestUtils;

import static org.assertj.core.api.Assertions.assertThat;

/** FR-08-095, Session 2026-12-20: the Member's order journey, newest first, for every kind of retail order. */
class MemberOrderJourneyTest {
    private static final Instant T0 = Instant.parse("2026-12-20T01:00:00Z");

    private static RetailOrder order(String method) {
        var checkout = new GroupedCheckout(1L, "key", 0, BigDecimal.valueOf(2_000_000), BigDecimal.valueOf(30_000), BigDecimal.ZERO);
        ReflectionTestUtils.setField(checkout, "createdAt", T0);
        var order = new RetailOrder(checkout, 5L, method, BigDecimal.valueOf(2_000_000), BigDecimal.valueOf(30_000), BigDecimal.ZERO);
        if ("SHOP_DELIVERY".equals(method)) order.useDeliveryWindow("ANY_TIME");
        return order;
    }

    private static RetailOrder paid(String method) {
        var order = order(method);
        order.markPaid();
        ReflectionTestUtils.setField(order, "paidAt", at(1));
        return order;
    }

    /** A shipment as RetailShipmentCreationService makes it after payment, with its first PREPARING row. */
    private static RetailShipment shipment(RetailOrder order) {
        var shipment = new RetailShipment(order.getGroupedCheckout(), order, "S900000001", "Người nhận", "0900000000",
            "12 Lý Thường Kiệt", "Thành phố Hà Nội", null, "Phường Cửa Nam");
        shipment.getHistory().add(new RetailShipmentStatusHistory(shipment, RetailShipmentStatus.PREPARING, null, "SYSTEM",
            "Created simulated shipment after verified payment"));
        return shipment;
    }

    private static Instant at(int minutes) { return T0.plusSeconds(60L * minutes); }

    /** Stamps the recorded rows one minute apart from minute {@code from}, as the database would on insert. */
    private static void stamp(RetailShipment shipment, int from) {
        int minute = from;
        for (RetailShipmentStatusHistory entry : shipment.getHistory()) {
            if (entry.getCreatedAt() == null) ReflectionTestUtils.setField(entry, "createdAt", at(minute++));
        }
    }

    private static List<String> kinds(List<MemberJourneyStep> steps) {
        return steps.stream().map(MemberJourneyStep::kind).toList();
    }

    @Test void aShopDeliveryShowsEachStepNewestFirstWithTheFailureAndTheAppointment() {
        var order = paid("SHOP_DELIVERY");
        var shipment = shipment(order);
        stamp(shipment, 2);
        shipment.pack(21L, "STAFF#21", "ghi chú nội bộ");
        shipment.take(21L, "Nhân viên A", "0911000001", "STAFF#21");
        shipment.schedule(LocalDate.of(2026, 12, 21), RetailDeliverySlot.MORNING, 21L, "STAFF#21", null);
        shipment.depart(21L, "STAFF#21", null);
        shipment.fail(RetailDeliveryFailureReason.CUSTOMER_ABSENT, 21L, "STAFF#21", "ghi chú nội bộ");
        shipment.schedule(LocalDate.of(2026, 12, 22), RetailDeliverySlot.AFTERNOON, 21L, "STAFF#21", null);
        shipment.reschedule(true, null, LocalDate.of(2026, 12, 23), RetailDeliverySlot.EVENING, 21L, "STAFF#21", null);
        shipment.depart(21L, "STAFF#21", null);
        shipment.deliver(null, 21L, "STAFF#21", null);
        stamp(shipment, 3);

        var steps = MemberOrderJourney.of(order, shipment, List.of());

        assertThat(kinds(steps)).containsExactly("DELIVERED", "OUT_FOR_DELIVERY", "RESCHEDULED", "SCHEDULED",
            "DELIVERY_FAILED", "OUT_FOR_DELIVERY", "SCHEDULED", "SCHEDULING", "AWAITING_SHIPPER", "PREPARING", "PAID", "ORDERED");
        assertThat(steps.get(0).at()).isEqualTo(at(11));
        assertThat(steps.get(1).attempt()).isEqualTo(2);
        assertThat(steps.get(2).appointmentDate()).isEqualTo(LocalDate.of(2026, 12, 23));
        assertThat(steps.get(2).appointmentSlot()).isEqualTo("EVENING");
        assertThat(steps.get(4).reason()).isEqualTo("CUSTOMER_ABSENT");
        assertThat(steps.get(4).attempt()).isEqualTo(1);
        // Never a Staff account, a Staff name or an internal note.
        assertThat(MemberJourneyStep.class.getRecordComponents()).extracting("name")
            .doesNotContain("actorId", "actorLabel", "note", "staffName", "shipperName");
    }

    @Test void aFailedInspectionThatSendsTheGoodsBackEndsWithTheCancellationAndTheRefund() {
        var order = paid("SHOP_DELIVERY");
        var shipment = shipment(order);
        shipment.pack(21L, "STAFF#21", null);
        shipment.take(21L, "Nhân viên A", "0911000001", "STAFF#21");
        shipment.schedule(LocalDate.of(2026, 12, 21), RetailDeliverySlot.MORNING, 21L, "STAFF#21", null);
        shipment.depart(21L, "STAFF#21", null);
        shipment.failInspection(RetailInspectionFailureReason.WRONG_SIZE, 21L, "STAFF#21", null);
        stamp(shipment, 2);
        order.cancelAfterPayment(RetailRefundCause.INSPECTION_FAILED, at(7));
        var refund = new RetailRefundRequest(order, RetailRefundCause.INSPECTION_FAILED, at(7));
        refund.markRefunded("DEMO-0001", 77L, "Quản lý A", at(30));

        var steps = MemberOrderJourney.of(order, shipment, List.of(refund));

        assertThat(kinds(steps).subList(0, 4)).containsExactly("REFUNDED", "REFUND_REQUESTED", "CANCELLED", "INSPECTION_FAILED");
        assertThat(steps.get(0).amount()).isEqualTo("2030000");
        assertThat(steps.get(0).reason()).isEqualTo("INSPECTION_FAILED");
        assertThat(steps.get(2).reason()).isEqualTo("INSPECTION_FAILED");
        assertThat(steps.get(3).reason()).isEqualTo("WRONG_SIZE");
    }

    @Test void aGhtkOrderShowsTheStepsGhtkMovedItThroughOnly() {
        var order = paid("GHTK");
        var shipment = shipment(order);
        shipment.ghtkCreated("S1.A1.100", BigDecimal.valueOf(20_000), "Sáng", "Chiều", 2, at(3), 21L, "STAFF#21");
        shipment.ghtkMove(RetailShipmentStatus.HANDED_TO_CARRIER, 3, null);
        // A new GHTK code within the same step changes nothing in the journey.
        shipment.ghtkReported(4, null, at(6), at(6));
        shipment.ghtkMove(RetailShipmentStatus.DELIVERED, 5, null);
        stamp(shipment, 2);

        var steps = MemberOrderJourney.of(order, shipment, List.of());

        assertThat(kinds(steps)).containsExactly("DELIVERED", "HANDED_TO_CARRIER", "READY_FOR_CARRIER", "PREPARING", "PAID", "ORDERED");
        assertThat(steps).allSatisfy(step -> assertThat(step.reason()).isNull());
    }

    @Test void aPickupOrderIsReadyOnlyOnceStaffSayIt() {
        var order = paid("PICKUP");
        assertThat(kinds(MemberOrderJourney.of(order, null, List.of()))).containsExactly("PAID", "ORDERED");

        order.markPickupReady(at(5));
        order.markPickupReady(at(9)); // the first ready time stays
        order.markPickedUp();
        ReflectionTestUtils.setField(order, "completedAt", at(20));

        var steps = MemberOrderJourney.of(order, null, List.of());
        assertThat(kinds(steps)).containsExactly("PICKED_UP", "READY_FOR_PICKUP", "PAID", "ORDERED");
        assertThat(steps.get(1).at()).isEqualTo(at(5));
    }

    @Test void aSwitchToPickupShowsOnceAndAPackedParcelIsReadyAtOnce() {
        var order = paid("SHOP_DELIVERY");
        var shipment = shipment(order);
        shipment.pack(21L, "STAFF#21", null);
        shipment.switchToPickup(1L, "MEMBER#1");
        stamp(shipment, 2);
        order.switchToPickup(at(10), true);

        var steps = MemberOrderJourney.of(order, shipment, List.of());

        assertThat(kinds(steps)).containsExactly("READY_FOR_PICKUP", "SWITCHED_TO_PICKUP", "AWAITING_SHIPPER", "PREPARING", "PAID", "ORDERED");
    }

    @Test void anUnpaidOrderEndsWhenItsHoldRunsOut() {
        var order = order("PICKUP");
        order.expireUnpaid();
        ReflectionTestUtils.setField(order.getGroupedCheckout(), "updatedAt", at(10));

        assertThat(kinds(MemberOrderJourney.of(order, null, List.of()))).containsExactly("PAYMENT_EXPIRED", "ORDERED");
    }
}
