package edu.fpt.sep490_g22.ppswbs_backend.features.readyringsales.entity;

import org.junit.jupiter.api.Test;

import java.math.BigDecimal;
import java.time.Instant;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;

/** FR-08-071/074: a paid branch order cancelled after payment keeps PAID and records the cause. */
class RetailOrderCancelAfterPaymentTest {
    private static final Instant AT = Instant.parse("2026-12-11T03:00:00Z");

    private static RetailOrder order() {
        var checkout = new GroupedCheckout(9L, "key", 0L, BigDecimal.valueOf(500_000), BigDecimal.valueOf(30_000), BigDecimal.ZERO);
        return new RetailOrder(checkout, 5L, "SHOP_DELIVERY", BigDecimal.valueOf(500_000), BigDecimal.valueOf(30_000), BigDecimal.ZERO);
    }

    @Test
    void paidOrderKeepsPaidAndWaitsForBenefitRestoration() {
        var order = order();
        order.markPaid();
        order.cancelAfterPayment(RetailRefundCause.DELIVERY_FAILED, AT);

        assertThat(order.getPaymentState()).isEqualTo(PaymentState.PAID);
        assertThat(order.isCancelledAfterPayment()).isTrue();
        assertThat(order.getCancellationCause()).isEqualTo("DELIVERY_FAILED");
        assertThat(order.getCancelledAt()).isEqualTo(AT);
        assertThat(order.getBenefitRestorationState()).isEqualTo("PENDING");
    }

    @Test
    void unpaidOrderSwitchAndSecondCancellationAreRefused() {
        var unpaid = order();
        assertThatThrownBy(() -> unpaid.cancelAfterPayment(RetailRefundCause.DELIVERY_FAILED, AT)).isInstanceOf(IllegalStateException.class);

        var paid = order();
        paid.markPaid();
        assertThatThrownBy(() -> paid.cancelAfterPayment(RetailRefundCause.SWITCHED_TO_PICKUP, AT)).isInstanceOf(IllegalArgumentException.class);
        paid.cancelAfterPayment(RetailRefundCause.INSPECTION_FAILED, AT);
        assertThatThrownBy(() -> paid.cancelAfterPayment(RetailRefundCause.DELIVERY_FAILED, AT)).isInstanceOf(IllegalStateException.class);
        assertThat(paid.getCancellationCause()).isEqualTo("INSPECTION_FAILED");
    }
}
