package edu.fpt.sep490_g22.ppswbs_backend.features.readyringsales.service;

import edu.fpt.sep490_g22.ppswbs_backend.features.accountmanagement.facade.StaffContactFacade;
import edu.fpt.sep490_g22.ppswbs_backend.features.readyringsales.dao.RetailOrderRepository;
import edu.fpt.sep490_g22.ppswbs_backend.features.readyringsales.dao.RetailRefundRequestRepository;
import edu.fpt.sep490_g22.ppswbs_backend.features.readyringsales.dao.RetailShipmentRepository;
import edu.fpt.sep490_g22.ppswbs_backend.features.readyringsales.entity.GroupedCheckout;
import edu.fpt.sep490_g22.ppswbs_backend.features.readyringsales.entity.RetailDeliveryFailureReason;
import edu.fpt.sep490_g22.ppswbs_backend.features.readyringsales.entity.RetailDeliverySlot;
import edu.fpt.sep490_g22.ppswbs_backend.features.readyringsales.entity.RetailOrder;
import edu.fpt.sep490_g22.ppswbs_backend.features.readyringsales.entity.RetailRefundCause;
import edu.fpt.sep490_g22.ppswbs_backend.features.readyringsales.entity.RetailRefundRequest;
import edu.fpt.sep490_g22.ppswbs_backend.features.readyringsales.entity.RetailShipment;
import edu.fpt.sep490_g22.ppswbs_backend.features.readyringsales.entity.RetailShipmentStatus;
import org.junit.jupiter.api.Test;
import org.mockito.ArgumentCaptor;
import org.springframework.test.util.ReflectionTestUtils;

import java.math.BigDecimal;
import java.time.Clock;
import java.time.Instant;
import java.time.LocalDate;
import java.time.ZoneOffset;
import java.util.Optional;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.Mockito.*;

/** FR-08-068 (Session 2026-12-09): the Member switch of a paid delivery order to store pickup. */
class RetailPickupSwitchServiceTest {
    private static final long MEMBER = 7L;
    private static final Instant NOW = Instant.parse("2026-12-11T03:00:00Z");

    private final RetailShipmentRepository shipments = mock(RetailShipmentRepository.class);
    private final RetailRefundRequestRepository refundRows = mock(RetailRefundRequestRepository.class);
    private final RetailOrderQueryService queries = mock(RetailOrderQueryService.class);
    private final RetailPickupSwitchService service = new RetailPickupSwitchService(shipments,
        new RetailRefundService(refundRows, mock(StaffContactFacade.class)), queries, Clock.fixed(NOW, ZoneOffset.UTC));
    private RetailOrder order;

    private RetailShipment shipment(String method) {
        var checkout = new GroupedCheckout(MEMBER, "key", 0, BigDecimal.valueOf(2_000_000), BigDecimal.valueOf(30_000), BigDecimal.ZERO);
        order = new RetailOrder(checkout, 5L, method, BigDecimal.valueOf(2_000_000), BigDecimal.valueOf(30_000), BigDecimal.ZERO);
        ReflectionTestUtils.setField(order, "id", "o1");
        if ("SHOP_DELIVERY".equals(method)) order.useDeliveryWindow("ANY_TIME");
        checkout.addOrder(order);
        checkout.markPaid();
        var shipment = new RetailShipment(checkout, order, "S0000000009", "Người nhận", "0900000000", "12 Lý Thường Kiệt",
            "Thành phố Hà Nội", null, "Phường Cửa Nam");
        when(shipments.lockByBranchOrderId("o1")).thenReturn(Optional.of(shipment));
        when(refundRows.save(any(RetailRefundRequest.class))).thenAnswer(call -> call.getArgument(0));
        return shipment;
    }

    private static void scheduled(RetailShipment shipment) {
        shipment.pack(21L, "STAFF#21", null);
        shipment.take(21L, "Nhân viên A", "0911000001", "STAFF#21");
        shipment.schedule(LocalDate.of(2026, 12, 12), RetailDeliverySlot.MORNING, 21L, "STAFF#21", null);
    }

    private RetailRefundRequest refund() {
        ArgumentCaptor<RetailRefundRequest> saved = ArgumentCaptor.forClass(RetailRefundRequest.class);
        verify(refundRows).save(saved.capture());
        return saved.getValue();
    }

    @Test
    void aScheduledShopDeliveryBecomesAReadyPickupAndTheFeeIsRefunded() {
        var shipment = shipment("SHOP_DELIVERY");
        scheduled(shipment);

        service.switchToPickup(MEMBER, "o1");

        assertThat(shipment.getStatus()).isEqualTo(RetailShipmentStatus.SWITCHED_TO_PICKUP);
        assertThat(shipment.getAppointmentDate()).isNull();
        assertThat(shipment.getHistory().get(shipment.getHistory().size() - 1).getAction()).isEqualTo("SWITCH_TO_PICKUP");
        assertThat(order.getFulfilmentMethod()).isEqualTo("SHOP_DELIVERY");
        assertThat(order.getSwitchedToPickupAt()).isEqualTo(NOW);
        assertThat(order.isPickup()).isTrue();
        assertThat(order.isPickupReadyConfirmed()).isTrue();
        assertThat(order.getFulfilmentState()).isEqualTo("READY_FOR_PICKUP");
        assertThat(order.getPickupDeadline()).isEqualTo(NOW.plus(RetailOrder.PICKUP_WINDOW));
        assertThat(refund().getCause()).isEqualTo(RetailRefundCause.SWITCHED_TO_PICKUP);
        assertThat(refund().getAmount()).isEqualByComparingTo("30000");
        verify(queries).find(MEMBER, "o1");
    }

    @Test
    void anUnpackedOrderWaitsForStaffAndARepeatChangesNothing() {
        var shipment = shipment("SHOP_DELIVERY");

        service.switchToPickup(MEMBER, "o1");
        service.switchToPickup(MEMBER, "o1");

        assertThat(shipment.getStatus()).isEqualTo(RetailShipmentStatus.SWITCHED_TO_PICKUP);
        assertThat(order.isPickupReadyConfirmed()).isFalse();
        assertThat(order.getPickupDeadline()).isNull();
        verify(refundRows, times(1)).save(any());
        // Staff then prepare it as a pickup order, which starts the deadline.
        var orders = mock(RetailOrderRepository.class);
        when(orders.lockOrder("o1")).thenReturn(Optional.of(order));
        new RetailPickupOrderFacadeImpl(orders).markPrepared("o1");
        assertThat(order.isPickupReadyConfirmed()).isTrue();
        assertThat(order.getPickupDeadline()).isNotNull();
    }

    @Test
    void afterAStartedAttemptTheFeeIsNotRefunded() {
        var shipment = shipment("SHOP_DELIVERY");
        scheduled(shipment);
        shipment.depart(21L, "STAFF#21", null);
        shipment.fail(RetailDeliveryFailureReason.CUSTOMER_ABSENT, 21L, "STAFF#21", null);

        service.switchToPickup(MEMBER, "o1");

        assertThat(shipment.getStatus()).isEqualTo(RetailShipmentStatus.SWITCHED_TO_PICKUP);
        verify(refundRows, never()).save(any());
    }

    @Test
    void aGhtkParcelSwitchesUntilTheCourierCollectsIt() {
        var waiting = shipment("GHTK");
        waiting.advanceTo(RetailShipmentStatus.READY_FOR_CARRIER, 21L, "STAFF#21", null);
        service.switchToPickup(MEMBER, "o1");
        assertThat(waiting.getStatus()).isEqualTo(RetailShipmentStatus.SWITCHED_TO_PICKUP);
        assertThat(refund().getAmount()).isEqualByComparingTo("30000");

        var collected = shipment("GHTK");
        collected.advanceTo(RetailShipmentStatus.READY_FOR_CARRIER, 21L, "STAFF#21", null);
        collected.advanceTo(RetailShipmentStatus.HANDED_TO_CARRIER, 21L, "STAFF#21", null);
        assertThatThrownBy(() -> service.switchToPickup(MEMBER, "o1"))
            .isInstanceOfSatisfying(RetailConflictException.class, ex -> assertThat(ex.code()).isEqualTo("RETAIL_SWITCH_NOT_ALLOWED"));
        assertThat(order.getSwitchedToPickupAt()).isNull();
    }

    @Test
    void anOrderOnItsWayOrOfAnotherMemberIsRefused() {
        var shipment = shipment("SHOP_DELIVERY");
        scheduled(shipment);
        shipment.depart(21L, "STAFF#21", null);
        assertThatThrownBy(() -> service.switchToPickup(MEMBER, "o1")).isInstanceOf(RetailConflictException.class);
        assertThat(shipment.getStatus()).isEqualTo(RetailShipmentStatus.OUT_FOR_DELIVERY);

        assertThatThrownBy(() -> service.switchToPickup(99L, "o1")).isInstanceOf(RetailNotFoundException.class);
        when(shipments.lockByBranchOrderId("missing")).thenReturn(Optional.empty());
        assertThatThrownBy(() -> service.switchToPickup(MEMBER, "missing")).isInstanceOf(RetailNotFoundException.class);
        verify(refundRows, never()).save(any());
    }
}
