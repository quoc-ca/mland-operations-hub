package edu.fpt.sep490_g22.ppswbs_backend.features.readyringsales.service;

import edu.fpt.sep490_g22.ppswbs_backend.features.readyringsales.dao.RetailOrderRepository;
import edu.fpt.sep490_g22.ppswbs_backend.features.readyringsales.dao.RetailRefundRequestRepository;
import edu.fpt.sep490_g22.ppswbs_backend.features.readyringsales.dao.RetailShipmentRepository;
import edu.fpt.sep490_g22.ppswbs_backend.features.readyringsales.dto.MemberAfterSaleFacts;
import edu.fpt.sep490_g22.ppswbs_backend.features.readyringsales.dto.MemberDeliveryFacts;
import edu.fpt.sep490_g22.ppswbs_backend.features.readyringsales.entity.GroupedCheckout;
import edu.fpt.sep490_g22.ppswbs_backend.features.readyringsales.entity.OrderItem;
import edu.fpt.sep490_g22.ppswbs_backend.features.readyringsales.entity.RetailDeliveryFailureReason;
import edu.fpt.sep490_g22.ppswbs_backend.features.readyringsales.entity.RetailDeliverySlot;
import edu.fpt.sep490_g22.ppswbs_backend.features.readyringsales.entity.RetailOrder;
import edu.fpt.sep490_g22.ppswbs_backend.features.readyringsales.entity.RetailRefundCause;
import edu.fpt.sep490_g22.ppswbs_backend.features.readyringsales.entity.RetailRefundRequest;
import edu.fpt.sep490_g22.ppswbs_backend.features.readyringsales.entity.RetailShipment;
import edu.fpt.sep490_g22.ppswbs_backend.features.readyringsales.facade.RetailCataloguePort;
import java.math.BigDecimal;
import java.time.Instant;
import java.time.LocalDate;
import java.util.List;
import java.util.Optional;
import org.junit.jupiter.api.Test;
import static org.assertj.core.api.Assertions.assertThat;
import static org.mockito.Mockito.*;

class RetailOrderQueryServiceTest {
    private static final RetailRefundRequestRepository refunds = mock(RetailRefundRequestRepository.class);

    @Test void deletedCatalogueItemStillShowsSavedPurchaseFacts() {
        var repository = mock(RetailOrderRepository.class);
        var catalogue = mock(RetailCataloguePort.class);
        var checkout = new GroupedCheckout(1L, "key", 0, BigDecimal.valueOf(200), BigDecimal.ZERO, BigDecimal.ZERO);
        var order = new RetailOrder(checkout, 5L, "PICKUP", BigDecimal.valueOf(200), BigDecimal.ZERO, BigDecimal.ZERO);
        order.addItem(new OrderItem(order, 100L, 2, BigDecimal.valueOf(100)));
        when(repository.findOwnedOrder(1L, "order")).thenReturn(Optional.of(order));
        when(catalogue.readCartProduct(100L, 5L)).thenReturn(new RetailCataloguePort.CartProductFact(null, null, null, null, null, null, false));
        var result = new RetailOrderQueryService(repository, catalogue, mock(RetailShipmentRepository.class), refunds).find(1L, "order");
        assertThat(result.items()).singleElement().satisfies(item -> {
            assertThat(item.productName()).isNull();
            assertThat(item.lineTotal()).isEqualTo("200");
        });
    }

    @Test void catalogueFailureStillShowsStoredPurchaseFacts() {
        var repository = mock(RetailOrderRepository.class);
        var catalogue = mock(RetailCataloguePort.class);
        var checkout = new GroupedCheckout(1L, "key", 0, BigDecimal.valueOf(200), BigDecimal.ZERO, BigDecimal.ZERO);
        var order = new RetailOrder(checkout, 5L, "PICKUP", BigDecimal.valueOf(200), BigDecimal.ZERO, BigDecimal.ZERO);
        order.addItem(new OrderItem(order, 100L, 2, BigDecimal.valueOf(100)));
        when(repository.findOwnedOrder(1L, "order")).thenReturn(Optional.of(order));
        when(catalogue.readCartProduct(100L, 5L)).thenThrow(new RetailIntegrationUnavailableException("down"));
        var result = new RetailOrderQueryService(repository, catalogue, mock(RetailShipmentRepository.class), refunds).find(1L, "order");
        assertThat(result.payableAmount()).isEqualTo("200");
        assertThat(result.items()).singleElement().satisfies(item -> {
            assertThat(item.productName()).isNull();
            assertThat(item.variantId()).isEqualTo(100L);
            assertThat(item.quantity()).isEqualTo(2);
            assertThat(item.unitPrice()).isEqualTo("100");
        });
    }

    @Test void branchOrderShowsItsDiscountShareAndHowManyBranchOrdersWerePlacedTogether() {
        var repository = mock(RetailOrderRepository.class);
        var catalogue = mock(RetailCataloguePort.class);
        var checkout = new GroupedCheckout(1L, "key", 0, BigDecimal.valueOf(1040000), BigDecimal.ZERO, BigDecimal.valueOf(150000));
        var order = new RetailOrder(checkout, 5L, "PICKUP", BigDecimal.valueOf(890000), BigDecimal.ZERO, BigDecimal.ZERO);
        order.applyDiscount(BigDecimal.valueOf(128366));
        when(repository.findOwnedOrder(1L, "order")).thenReturn(Optional.of(order));
        when(repository.countByCheckout(any())).thenReturn(2L);
        var result = new RetailOrderQueryService(repository, catalogue, mock(RetailShipmentRepository.class), refunds).find(1L, "order");
        assertThat(result.subtotal()).isEqualTo("890000");
        assertThat(result.discountAmount()).isEqualTo("128366");
        assertThat(result.payableAmount()).isEqualTo("761634");
        assertThat(result.checkoutOrderCount()).isEqualTo(2);
    }

    // FR-08-075, Session 2026-12-10: the delivery facts of the Member's own order.

    private static RetailOrder deliveryOrder(String method) {
        var checkout = new GroupedCheckout(1L, "key", 0, BigDecimal.valueOf(2_000_000), BigDecimal.valueOf(30_000), BigDecimal.ZERO);
        var order = new RetailOrder(checkout, 5L, method, BigDecimal.valueOf(2_000_000), BigDecimal.valueOf(30_000), BigDecimal.ZERO);
        if ("SHOP_DELIVERY".equals(method)) order.useDeliveryWindow("OFFICE_HOURS");
        return order;
    }

    private static MemberDeliveryFacts deliveryOf(RetailOrder order, RetailShipment shipment) {
        var repository = mock(RetailOrderRepository.class);
        var shipments = mock(RetailShipmentRepository.class);
        when(repository.findOwnedOrder(1L, "order")).thenReturn(Optional.of(order));
        when(shipments.findWithHistoryByBranchOrderId(any())).thenReturn(Optional.ofNullable(shipment));
        return new RetailOrderQueryService(repository, mock(RetailCataloguePort.class), shipments, refunds).find(1L, "order").delivery();
    }

    @Test void pickupOrderHasNoDeliveryFacts() {
        assertThat(deliveryOf(deliveryOrder("PICKUP"), null)).isNull();
    }

    @Test void ghtkOrderShowsOnlyItsMethodAndFee() {
        var delivery = deliveryOf(deliveryOrder("GHTK"), null);
        assertThat(delivery.method()).isEqualTo("GHTK");
        assertThat(delivery.fee()).isEqualTo("30000");
        assertThat(delivery.deliveryWindow()).isNull();
        assertThat(delivery.shipperName()).isNull();
        assertThat(delivery.attempt()).isNull();
        assertThat(delivery.failures()).isEmpty();
        assertThat(delivery.ghtkStatusCode()).isNull();
        assertThat(delivery.ghtkStatusAt()).isNull();
    }

    // Session 2026-12-19: the Member sees what GHTK reports now, even when the order status stays the same.
    @Test void liveGhtkOrderShowsItsLabelAndTheLatestGhtkStatus() {
        var order = deliveryOrder("GHTK");
        var shipment = new RetailShipment(order.getGroupedCheckout(), order, "S900000001", "Người nhận", "0900000000",
            "12 Lý Thường Kiệt", "Thành phố Hà Nội", null, "Phường Cửa Nam");
        shipment.ghtkCreated("S1.A1.100", BigDecimal.valueOf(20_000), "Sáng 2026-12-19", "Chiều 2026-12-20", 2,
            Instant.parse("2026-12-19T01:00:00Z"), 21L, "STAFF#21");
        shipment.ghtkReported(9, "135", Instant.parse("2026-12-19T08:00:00Z"), Instant.parse("2026-12-19T08:01:00Z"));

        var delivery = deliveryOf(order, shipment);

        assertThat(delivery.trackingNumber()).isEqualTo("S1.A1.100");
        assertThat(delivery.estimatedDelivery()).isEqualTo("Chiều 2026-12-20");
        assertThat(delivery.ghtkStatusCode()).isEqualTo(9);
        assertThat(delivery.ghtkStatusAt()).isEqualTo(Instant.parse("2026-12-19T08:00:00Z"));
    }

    @Test void shopDeliveryBeforeItsShipmentShowsTheWindowOnly() {
        var delivery = deliveryOf(deliveryOrder("SHOP_DELIVERY"), null);
        assertThat(delivery.method()).isEqualTo("SHOP_DELIVERY");
        assertThat(delivery.deliveryWindow()).isEqualTo("OFFICE_HOURS");
        assertThat(delivery.shipperName()).isNull();
        assertThat(delivery.attempt()).isNull();
        assertThat(delivery.customerReschedules()).isZero();
    }

    @Test void shopDeliveryShowsTheStaffInChargeTheAppointmentTheAttemptAndEachFailure() {
        var order = deliveryOrder("SHOP_DELIVERY");
        var shipment = new RetailShipment(order.getGroupedCheckout(), order, "S900000001", "Người nhận", "0900000000",
            "12 Lý Thường Kiệt", "Thành phố Hà Nội", null, "Phường Cửa Nam");
        shipment.pack(21L, "STAFF#21", null);
        shipment.take(21L, "Nhân viên A", "0911000001", "STAFF#21");
        shipment.schedule(LocalDate.of(2026, 12, 11), RetailDeliverySlot.MORNING, 21L, "STAFF#21", null);
        shipment.depart(22L, "STAFF#22", "ghi chú nội bộ");
        shipment.fail(RetailDeliveryFailureReason.CUSTOMER_ABSENT, 22L, "STAFF#22", "ghi chú nội bộ");
        shipment.schedule(LocalDate.of(2026, 12, 12), RetailDeliverySlot.AFTERNOON, 21L, "STAFF#21", null);
        shipment.reschedule(true, null, LocalDate.of(2026, 12, 14), RetailDeliverySlot.MORNING, 21L, "STAFF#21", null);

        var delivery = deliveryOf(order, shipment);

        assertThat(delivery.shipperName()).isEqualTo("Nhân viên A");
        assertThat(delivery.shipperPhone()).isEqualTo("0911000001");
        assertThat(delivery.appointmentDate()).isEqualTo(LocalDate.of(2026, 12, 14));
        assertThat(delivery.appointmentSlot()).isEqualTo("MORNING");
        assertThat(delivery.attempt()).isEqualTo(2);
        assertThat(delivery.customerReschedules()).isEqualTo(1);
        assertThat(delivery.failures()).singleElement().satisfies(failure -> {
            assertThat(failure.attempt()).isEqualTo(1);
            assertThat(failure.reason()).isEqualTo("CUSTOMER_ABSENT");
        });
        // The Member view has no field for a Staff account id or an internal note.
        assertThat(MemberDeliveryFacts.class.getRecordComponents()).extracting("name")
            .doesNotContain("shipperAccountId", "actorId", "note");
    }

    // FR-08-095, Session 2026-12-20: the order journey comes with the order, from one read of the shipment.
    @Test void theOrderCarriesItsJourneyAndReadsItsShipmentOnce() {
        var order = deliveryOrder("SHOP_DELIVERY");
        org.springframework.test.util.ReflectionTestUtils.setField(order.getGroupedCheckout(), "createdAt", Instant.parse("2026-12-20T01:00:00Z"));
        order.markPaid();
        var shipment = new RetailShipment(order.getGroupedCheckout(), order, "S900000001", "Người nhận", "0900000000",
            "12 Lý Thường Kiệt", "Thành phố Hà Nội", null, "Phường Cửa Nam");
        var repository = mock(RetailOrderRepository.class);
        var shipments = mock(RetailShipmentRepository.class);
        when(repository.findOwnedOrder(1L, "order")).thenReturn(Optional.of(order));
        when(shipments.findWithHistoryByBranchOrderId(any())).thenReturn(Optional.of(shipment));

        var view = new RetailOrderQueryService(repository, mock(RetailCataloguePort.class), shipments, refunds).find(1L, "order");

        assertThat(view.journey()).extracting("kind").containsExactly("PAID", "ORDERED");
        verify(shipments, times(1)).findWithHistoryByBranchOrderId(any());
    }

    @Test void aPickupOrderReadsNoShipmentForItsJourney() {
        var shipments = mock(RetailShipmentRepository.class);
        var repository = mock(RetailOrderRepository.class);
        when(repository.findOwnedOrder(1L, "order")).thenReturn(Optional.of(deliveryOrder("PICKUP")));
        new RetailOrderQueryService(repository, mock(RetailCataloguePort.class), shipments, refunds).find(1L, "order");
        verifyNoInteractions(shipments);
    }

    // FR-08-071/075, Session 2026-12-10: what happened after payment, without the Manager who refunded.

    private static MemberAfterSaleFacts afterSaleOf(RetailOrder order, RetailRefundRequestRepository refundRows) {
        var repository = mock(RetailOrderRepository.class);
        when(repository.findOwnedOrder(1L, "order")).thenReturn(Optional.of(order));
        return new RetailOrderQueryService(repository, mock(RetailCataloguePort.class), mock(RetailShipmentRepository.class), refundRows)
            .find(1L, "order").afterSale();
    }

    @Test void orderWithNothingAfterPaymentHasNoAfterSaleFactsAndReadsNoRefunds() {
        var refundRows = mock(RetailRefundRequestRepository.class);
        var order = deliveryOrder("SHOP_DELIVERY");
        order.markPaid();
        assertThat(afterSaleOf(order, refundRows)).isNull();
        verifyNoInteractions(refundRows);
    }

    @Test void cancelledPaidOrderShowsTheCauseAndEachRefundWithItsCode() {
        var order = deliveryOrder("SHOP_DELIVERY");
        order.markPaid();
        var at = Instant.parse("2026-12-11T03:00:00Z");
        order.cancelAfterPayment(RetailRefundCause.DELIVERY_FAILED, at);
        var refund = new RetailRefundRequest(order, RetailRefundCause.DELIVERY_FAILED, at);
        refund.markRefunded("DEMO-0001", 77L, "Quản lý A", at.plusSeconds(3600));
        var refundRows = mock(RetailRefundRequestRepository.class);
        when(refundRows.findAllByBranchOrder_IdOrderByCreatedAtAsc(any())).thenReturn(List.of(refund));

        var facts = afterSaleOf(order, refundRows);

        assertThat(facts.cancellationCause()).isEqualTo("DELIVERY_FAILED");
        assertThat(facts.cancelledAt()).isEqualTo(at);
        assertThat(facts.refunds()).singleElement().isEqualTo(
            new MemberAfterSaleFacts.Refund("DELIVERY_FAILED", "2000000", "REFUNDED", "DEMO-0001", at.plusSeconds(3600)));
        assertThat(MemberAfterSaleFacts.Refund.class.getRecordComponents()).extracting("name")
            .doesNotContain("refundedByName", "refundedByAccountId", "originalTransactionReference");
    }
}
