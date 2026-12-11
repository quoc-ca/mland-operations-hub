package edu.fpt.sep490_g22.ppswbs_backend.features.readyringsales.service;

import edu.fpt.sep490_g22.ppswbs_backend.features.accountmanagement.facade.StaffContactFacade;
import edu.fpt.sep490_g22.ppswbs_backend.features.readyringsales.dao.RetailOrderRepository;
import edu.fpt.sep490_g22.ppswbs_backend.features.readyringsales.dao.RetailRefundRequestRepository;
import edu.fpt.sep490_g22.ppswbs_backend.features.readyringsales.entity.GroupedCheckout;
import edu.fpt.sep490_g22.ppswbs_backend.features.readyringsales.entity.PaymentState;
import edu.fpt.sep490_g22.ppswbs_backend.features.readyringsales.entity.RetailOrder;
import edu.fpt.sep490_g22.ppswbs_backend.features.readyringsales.entity.RetailRefundCause;
import edu.fpt.sep490_g22.ppswbs_backend.features.readyringsales.entity.RetailRefundRequest;
import edu.fpt.sep490_g22.ppswbs_backend.features.readyringsales.facade.RetailPickupException;
import org.junit.jupiter.api.Test;
import org.mockito.ArgumentCaptor;
import org.springframework.test.util.ReflectionTestUtils;

import java.math.BigDecimal;
import java.time.Clock;
import java.time.Duration;
import java.time.Instant;
import java.time.ZoneOffset;
import java.util.Optional;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.Mockito.*;

/** FR-08-069 (Session 2026-12-09): the 72-hour pickup deadline and the cancellation when it passes. */
class RetailPickupDeadlineTest {
    private static final Instant READY = Instant.parse("2026-12-11T03:00:00Z");
    private static final Instant DUE = READY.plus(Duration.ofHours(72));

    private final RetailOrderRepository orders = mock(RetailOrderRepository.class);
    private final RetailRefundRequestRepository refundRows = mock(RetailRefundRequestRepository.class);
    private final RetailStockReturnService stock = mock(RetailStockReturnService.class);

    private static RetailOrder paidPickup() {
        var checkout = new GroupedCheckout(1L, "key", 0, BigDecimal.valueOf(500_000), BigDecimal.ZERO, BigDecimal.valueOf(50_000));
        var order = new RetailOrder(checkout, 5L, "PICKUP", BigDecimal.valueOf(500_000), BigDecimal.ZERO, BigDecimal.valueOf(50_000));
        ReflectionTestUtils.setField(order, "id", "pickup-1");
        checkout.addOrder(order);
        checkout.markPaid();
        return order;
    }

    private RetailPickupDeadlineService service(Instant now) {
        when(refundRows.save(any(RetailRefundRequest.class))).thenAnswer(call -> call.getArgument(0));
        return new RetailPickupDeadlineService(orders, new RetailRefundService(refundRows, mock(StaffContactFacade.class)),
            stock, Clock.fixed(now, ZoneOffset.UTC));
    }

    @Test
    void aPaidPickupGetsItsDeadlineOnceWhenReadyButACashOrUnpaidOneNever() {
        var order = paidPickup();
        assertThat(order.startPickupDeadline(READY)).isTrue();
        assertThat(order.getPickupDeadline()).isEqualTo(DUE);
        assertThat(order.startPickupDeadline(READY.plusSeconds(60))).isFalse();
        assertThat(order.getPickupDeadline()).isEqualTo(DUE);

        var cash = paidPickup();
        cash.getGroupedCheckout().useCounterCash(READY.plus(Duration.ofDays(3)));
        assertThat(cash.startPickupDeadline(READY)).isFalse();
        var checkout = new GroupedCheckout(1L, "key", 0, BigDecimal.TEN, BigDecimal.ZERO, BigDecimal.ZERO);
        var unpaid = new RetailOrder(checkout, 5L, "PICKUP", BigDecimal.TEN, BigDecimal.ZERO, BigDecimal.ZERO);
        assertThat(unpaid.startPickupDeadline(READY)).isFalse();
        assertThat(unpaid.getPickupDeadline()).isNull();
    }

    @Test
    void atTheDeadlineTheOrderIsCancelledItsGoodsGoBackAndTheGoodsPaidAreToBeRefunded() {
        var order = paidPickup();
        order.markPickupReady();
        order.startPickupDeadline(READY);
        when(orders.lockOrder("pickup-1")).thenReturn(Optional.of(order));

        assertThat(service(DUE).expire("pickup-1")).isTrue();

        assertThat(order.getPaymentState()).isEqualTo(PaymentState.PAID);
        assertThat(order.getCancellationCause()).isEqualTo("PICKUP_NOT_COLLECTED");
        assertThat(order.getCancelledAt()).isEqualTo(DUE);
        verify(stock).returnStock(order);
        ArgumentCaptor<RetailRefundRequest> saved = ArgumentCaptor.forClass(RetailRefundRequest.class);
        verify(refundRows).save(saved.capture());
        assertThat(saved.getValue().getCause()).isEqualTo(RetailRefundCause.PICKUP_NOT_COLLECTED);
        assertThat(saved.getValue().getAmount()).isEqualByComparingTo("450000");

        // A second run finds it already cancelled and changes nothing.
        assertThat(service(DUE.plusSeconds(60)).expire("pickup-1")).isFalse();
        verify(stock, times(1)).returnStock(any());
    }

    @Test
    void anOrderBeforeItsDeadlineHandedOverOrWithoutDeadlineIsLeftAlone() {
        var early = paidPickup();
        early.startPickupDeadline(READY);
        var collected = paidPickup();
        collected.startPickupDeadline(READY);
        collected.markPickedUp();
        var legacy = paidPickup();
        when(orders.lockOrder("early")).thenReturn(Optional.of(early));
        when(orders.lockOrder("collected")).thenReturn(Optional.of(collected));
        when(orders.lockOrder("legacy")).thenReturn(Optional.of(legacy));

        var service = service(DUE.minusSeconds(1));
        assertThat(service.expire("early")).isFalse();
        assertThat(service(DUE).expire("collected")).isFalse();
        assertThat(service(DUE).expire("legacy")).isFalse();
        assertThat(service(DUE).expire("missing")).isFalse();
        verifyNoInteractions(stock);
        verify(refundRows, never()).save(any());
    }

    @Test
    void preparingSetsTheDeadlineAndACancelledOrderIsNeitherPreparedNorHandedOver() {
        var order = paidPickup();
        when(orders.lockOrder("pickup-1")).thenReturn(Optional.of(order));
        var facade = new RetailPickupOrderFacadeImpl(orders);
        Instant before = Instant.now();

        facade.markPrepared("pickup-1");

        assertThat(order.getPickupDeadline()).isBetween(before.plus(RetailOrder.PICKUP_WINDOW), Instant.now().plus(RetailOrder.PICKUP_WINDOW));
        order.cancelAfterPayment(RetailRefundCause.PICKUP_NOT_COLLECTED, DUE);
        assertThatThrownBy(() -> facade.markHandedOver("pickup-1")).isInstanceOf(RetailPickupException.class);

        var other = paidPickup();
        other.cancelAfterPayment(RetailRefundCause.PICKUP_NOT_COLLECTED, DUE);
        when(orders.lockOrder("other")).thenReturn(Optional.of(other));
        assertThatThrownBy(() -> facade.markPrepared("other")).isInstanceOf(RetailPickupException.class);
    }
}
