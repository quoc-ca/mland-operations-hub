package edu.fpt.sep490_g22.ppswbs_backend.features.readyringsales.service;

import edu.fpt.sep490_g22.ppswbs_backend.features.loyaltypromotion.facade.AuthoritativeOutcome;
import edu.fpt.sep490_g22.ppswbs_backend.features.loyaltypromotion.facade.BenefitPartRef;
import edu.fpt.sep490_g22.ppswbs_backend.features.loyaltypromotion.facade.BenefitResult;
import edu.fpt.sep490_g22.ppswbs_backend.features.loyaltypromotion.facade.ComponentState;
import edu.fpt.sep490_g22.ppswbs_backend.features.loyaltypromotion.facade.EarnState;
import edu.fpt.sep490_g22.ppswbs_backend.features.loyaltypromotion.facade.LoyaltyErrorCode;
import edu.fpt.sep490_g22.ppswbs_backend.features.loyaltypromotion.facade.LoyaltyException;
import edu.fpt.sep490_g22.ppswbs_backend.features.loyaltypromotion.facade.LoyaltyFacade;
import edu.fpt.sep490_g22.ppswbs_backend.features.loyaltypromotion.facade.OutcomeKind;
import edu.fpt.sep490_g22.ppswbs_backend.features.loyaltypromotion.facade.SourceKind;
import edu.fpt.sep490_g22.ppswbs_backend.features.readyringsales.dao.RetailOrderRepository;
import edu.fpt.sep490_g22.ppswbs_backend.features.readyringsales.dao.RetailVariantHoldRepository;
import edu.fpt.sep490_g22.ppswbs_backend.features.readyringsales.entity.GroupedCheckout;
import edu.fpt.sep490_g22.ppswbs_backend.features.readyringsales.entity.RetailOrder;
import edu.fpt.sep490_g22.ppswbs_backend.features.readyringsales.entity.RetailRefundCause;
import edu.fpt.sep490_g22.ppswbs_backend.features.readyringsales.entity.RetailShipmentStatus;
import edu.fpt.sep490_g22.ppswbs_backend.features.readyringsales.entity.RetailVariantHold;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.mockito.ArgumentCaptor;
import org.springframework.test.util.ReflectionTestUtils;

import java.math.BigDecimal;
import java.math.BigInteger;
import java.time.Instant;
import java.util.List;
import java.util.Optional;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.Mockito.mock;
import static org.mockito.Mockito.never;
import static org.mockito.Mockito.verify;
import static org.mockito.Mockito.when;

/**
 * FR-08-074, T109 (FE-06 D-016): a paid branch order earns when handed over and gets its benefits back when cancelled
 * after payment, after the change has committed; older checkouts without parts follow the FE-06 rules for them.
 */
class RetailBenefitOutcomeServiceTest {
    private final RetailOrderRepository orders = mock(RetailOrderRepository.class);
    private final RetailVariantHoldRepository holds = mock(RetailVariantHoldRepository.class);
    private final LoyaltyFacade loyalty = mock(LoyaltyFacade.class);
    private final RetailBenefitOutcomeService service = new RetailBenefitOutcomeService(orders, holds, loyalty);

    private GroupedCheckout checkout;
    private RetailOrder first;
    private RetailOrder second;

    @BeforeEach
    void paidCheckoutWithTwoBranchOrders() {
        checkout = new GroupedCheckout(7L, "quote-1", 0, BigDecimal.valueOf(3_000_000), BigDecimal.ZERO, BigDecimal.ZERO);
        ReflectionTestUtils.setField(checkout, "id", "chk-1");
        ReflectionTestUtils.setField(checkout, "version", 4L);
        first = order("ord-a", 1L, "PICKUP");
        second = order("ord-b", 2L, "SHOP_DELIVERY");
        checkout.markPaidWithProof("VNPAY-1");
        when(orders.lockOrder("ord-a")).thenReturn(Optional.of(first));
        when(orders.lockOrder("ord-b")).thenReturn(Optional.of(second));
        when(holds.findByGroupedCheckoutId("chk-1")).thenReturn(List.of(mock(RetailVariantHold.class)));
    }

    private RetailOrder order(String id, long location, String method) {
        RetailOrder order = new RetailOrder(checkout, location, method, BigDecimal.valueOf(1_500_000), BigDecimal.ZERO, BigDecimal.ZERO);
        ReflectionTestUtils.setField(order, "id", id);
        checkout.addOrder(order);
        return order;
    }

    private void withParts(String... partRefs) {
        List<BenefitPartRef> parts = java.util.Arrays.stream(partRefs).map(ref -> new BenefitPartRef(ref, BigInteger.TEN,
            BigInteger.ZERO, BigInteger.ZERO, BigInteger.ZERO, BigInteger.TEN, BigInteger.ONE, ComponentState.CONSUMED,
            EarnState.PENDING, null)).toList();
        when(loyalty.findBenefitResult(SourceKind.RETAIL, "chk-1")).thenReturn(new BenefitResult(SourceKind.RETAIL, "chk-1",
            ComponentState.CONSUMED, ComponentState.NONE, EarnState.PENDING, Instant.now(), parts));
    }

    private AuthoritativeOutcome sentEarn() {
        ArgumentCaptor<AuthoritativeOutcome> sent = ArgumentCaptor.forClass(AuthoritativeOutcome.class);
        verify(loyalty).grantEarnedPoints(sent.capture());
        return sent.getValue();
    }

    private AuthoritativeOutcome sentRestoration() {
        ArgumentCaptor<AuthoritativeOutcome> sent = ArgumentCaptor.forClass(AuthoritativeOutcome.class);
        verify(loyalty).restoreCancelledRetailBenefits(sent.capture());
        return sent.getValue();
    }

    @Test
    void aSinglePaymentEarnsNowOnlyWithoutParts() {
        assertThat(RetailBenefitOutcomeService.earnsAtPayment(null)).isTrue();
        assertThat(RetailBenefitOutcomeService.earnsAtPayment(new BenefitResult(SourceKind.RETAIL, "chk-1",
            ComponentState.CONSUMED, ComponentState.NONE, EarnState.PENDING, Instant.now()))).isTrue();
        withParts("ord-a", "ord-b");
        assertThat(RetailBenefitOutcomeService.earnsAtPayment(loyalty.findBenefitResult(SourceKind.RETAIL, "chk-1"))).isFalse();
    }

    @Test
    void aPickedUpOrderEarnsItsOwnPartOnce() {
        withParts("ord-a", "ord-b");
        first.markPickedUp();
        assertThat(first.getBenefitEarnState()).isEqualTo("PENDING");

        assertThat(service.process("ord-a")).isTrue();
        assertThat(service.process("ord-a")).as("nothing left to send").isTrue();

        AuthoritativeOutcome earn = sentEarn();
        assertThat(earn.outcome()).isEqualTo(OutcomeKind.RETAIL_BRANCH_COMPLETED);
        assertThat(earn.partRef()).isEqualTo("ord-a");
        assertThat(earn.sourceRef()).isEqualTo("chk-1");
        assertThat(earn.sourceOutcomeKey()).isEqualTo("complete-ord-a");
        assertThat(earn.ownerModule()).isEqualTo("readyringsales");
        assertThat(first.getBenefitEarnState()).isEqualTo("DONE");
        assertThat(second.getBenefitEarnState()).as("the other branch order is not done yet").isNull();
    }

    @Test
    void aDeliveredOrderEarnsToo() {
        withParts("ord-a", "ord-b");
        second.syncShipmentFulfilmentState(RetailShipmentStatus.DELIVERED);
        assertThat(service.process("ord-b")).isTrue();
        assertThat(sentEarn().partRef()).isEqualTo("ord-b");
        assertThat(second.getBenefitEarnState()).isEqualTo("DONE");
    }

    @Test
    void anOrderCancelledAfterPaymentGetsItsPartBack() {
        withParts("ord-a", "ord-b");
        second.cancelAfterPayment(RetailRefundCause.DELIVERY_FAILED, Instant.now());

        assertThat(service.process("ord-b")).isTrue();

        AuthoritativeOutcome restore = sentRestoration();
        assertThat(restore.outcome()).isEqualTo(OutcomeKind.RETAIL_BRANCH_CANCELLED_AFTER_PAYMENT);
        assertThat(restore.partRef()).isEqualTo("ord-b");
        assertThat(restore.sourceOutcomeKey()).isEqualTo("cancel-paid-ord-b");
        assertThat(second.getBenefitRestorationState()).isEqualTo("DONE");
        verify(loyalty, never()).grantEarnedPoints(any());
    }

    @Test
    void anFe06FailureLeavesTheOrderPendingForTheJob() {
        withParts("ord-a", "ord-b");
        second.cancelAfterPayment(RetailRefundCause.CARRIER_RETURNED, Instant.now());
        when(loyalty.restoreCancelledRetailBenefits(any()))
            .thenThrow(new LoyaltyException(LoyaltyErrorCode.RETRYABLE_CONTENTION, "busy"));

        assertThatThrownBy(() -> service.process("ord-b")).isInstanceOf(LoyaltyException.class);
        assertThat(second.getBenefitRestorationState()).isEqualTo("PENDING");
    }

    @Test
    void anOlderCheckoutEarnedAtPaymentSoAHandoverSendsNothing() {
        withParts();
        first.markPickedUp();
        assertThat(service.process("ord-a")).isTrue();
        verify(loyalty, never()).grantEarnedPoints(any());
        assertThat(first.getBenefitEarnState()).isEqualTo("NOT_NEEDED");
    }

    @Test
    void anOlderCheckoutWithSeveralBranchOrdersStaysPendingOnCancellation() {
        withParts();
        second.cancelAfterPayment(RetailRefundCause.DELIVERY_FAILED, Instant.now());
        assertThat(service.process("ord-b")).isFalse();
        verify(loyalty, never()).restoreCancelledRetailBenefits(any());
        assertThat(second.getBenefitRestorationState()).isEqualTo("PENDING");
    }

    @Test
    void anOlderCheckoutWithOneBranchOrderIsGivenBackAsAWhole() {
        checkout.getOrders().remove(first);
        withParts();
        second.cancelAfterPayment(RetailRefundCause.DELIVERY_FAILED, Instant.now());
        assertThat(service.process("ord-b")).isTrue();
        AuthoritativeOutcome restore = sentRestoration();
        assertThat(restore.outcome()).isEqualTo(OutcomeKind.RETAIL_CANCELLED_AFTER_PAYMENT);
        assertThat(restore.partRef()).isNull();
        assertThat(second.getBenefitRestorationState()).isEqualTo("DONE");
    }

    @Test
    void aCheckoutWithoutFe06ReservationNeedsNothing() {
        when(holds.findByGroupedCheckoutId("chk-1")).thenReturn(List.of());
        first.markPickedUp();
        second.cancelAfterPayment(RetailRefundCause.DELIVERY_FAILED, Instant.now());
        assertThat(service.process("ord-a")).isTrue();
        assertThat(service.process("ord-b")).isTrue();
        assertThat(first.getBenefitEarnState()).isEqualTo("NOT_NEEDED");
        assertThat(second.getBenefitRestorationState()).isEqualTo("NOT_NEEDED");
        verify(loyalty, never()).findBenefitResult(any(), any());
    }

    @Test
    void anUnpaidOrderNeverWaitsForAnEarn() {
        GroupedCheckout unpaid = new GroupedCheckout(7L, "quote-2", 0, BigDecimal.TEN, BigDecimal.ZERO, BigDecimal.ZERO);
        RetailOrder order = new RetailOrder(unpaid, 1L, "PICKUP", BigDecimal.TEN, BigDecimal.ZERO, BigDecimal.ZERO);
        order.markPickedUp();
        assertThat(order.getBenefitEarnState()).isNull();
    }
}
