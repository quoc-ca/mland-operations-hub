package edu.fpt.sep490_g22.ppswbs_backend.features.readyringsales.service;

import edu.fpt.sep490_g22.ppswbs_backend.features.readyringsales.dao.RetailOrderRepository;
import edu.fpt.sep490_g22.ppswbs_backend.features.readyringsales.dao.RetailRefundRequestRepository;
import edu.fpt.sep490_g22.ppswbs_backend.features.readyringsales.dao.RetailShipmentProofPhotoRepository;
import edu.fpt.sep490_g22.ppswbs_backend.features.readyringsales.dao.RetailShipmentRepository;
import edu.fpt.sep490_g22.ppswbs_backend.features.readyringsales.dto.MemberAfterSaleFacts;
import edu.fpt.sep490_g22.ppswbs_backend.features.readyringsales.dto.MemberDeliveryFacts;
import edu.fpt.sep490_g22.ppswbs_backend.features.readyringsales.dto.RetailOrderHistoryView;
import edu.fpt.sep490_g22.ppswbs_backend.features.readyringsales.entity.RetailOrder;
import edu.fpt.sep490_g22.ppswbs_backend.features.readyringsales.entity.RetailRefundRequest;
import edu.fpt.sep490_g22.ppswbs_backend.features.readyringsales.entity.RetailShipment;
import edu.fpt.sep490_g22.ppswbs_backend.features.readyringsales.entity.RetailShipmentStatusHistory;
import edu.fpt.sep490_g22.ppswbs_backend.features.readyringsales.facade.RetailCataloguePort;
import java.math.BigDecimal;
import java.util.Comparator;
import java.util.HashMap;
import java.util.List;
import java.util.Map;
import org.springframework.stereotype.Service;

@Service
public class RetailOrderQueryService {
    private static final int MAX_ATTEMPTS = 3;

    private final RetailOrderRepository orders;
    private final RetailCataloguePort catalogue;
    private final RetailShipmentRepository shipments;
    private final RetailRefundRequestRepository refunds;
    private final RetailShipmentProofPhotoRepository proofPhotos;

    @org.springframework.beans.factory.annotation.Autowired
    public RetailOrderQueryService(RetailOrderRepository orders, RetailCataloguePort catalogue, RetailShipmentRepository shipments,
                                   RetailRefundRequestRepository refunds, RetailShipmentProofPhotoRepository proofPhotos) {
        this.orders = orders;
        this.catalogue = catalogue;
        this.shipments = shipments;
        this.refunds = refunds;
        this.proofPhotos = proofPhotos;
    }

    /** Tests without proof photos (Session 2026-12-19). */
    RetailOrderQueryService(RetailOrderRepository orders, RetailCataloguePort catalogue, RetailShipmentRepository shipments,
                            RetailRefundRequestRepository refunds) {
        this(orders, catalogue, shipments, refunds, null);
    }


    public List<RetailOrderHistoryView> list(Long memberId) {
        Map<VariantLocationKey, RetailCataloguePort.CartProductFact> facts = new HashMap<>();
        return orders.findOwnedOrders(memberId).stream().map(order -> view(order, facts)).toList();
    }

    public RetailOrderHistoryView find(Long memberId, String orderId) {
        return view(orders.findOwnedOrder(memberId, orderId)
            .orElseThrow(() -> new RetailNotFoundException("Retail order does not exist")), new HashMap<>());
    }

    /** Member-safe view reused by the Staff pickup desk, which adds its own operational facts. */
    RetailOrderHistoryView view(RetailOrder order) { return view(order, new HashMap<>()); }

    private RetailOrderHistoryView view(RetailOrder order,
                                        Map<VariantLocationKey, RetailCataloguePort.CartProductFact> facts) {
        var items = order.getItems().stream().map(item -> {
            var current = facts.computeIfAbsent(new VariantLocationKey(item.getVariantId(), order.getLocationId()), this::currentProduct);
            return new RetailOrderHistoryView.Item(item.getVariantId(), current.productName(), current.sku(), current.size(),
                item.getQuantity(), money(item.getUnitPrice()), money(item.getLineTotal()), current.productId());
        }).toList();
        // Current checkout creation assigns READY_FOR_PICKUP without a Staff handover; it is not evidence of readiness.
        String fulfilment = "READY_FOR_PICKUP".equals(order.getFulfilmentState()) && !order.isPickupReadyConfirmed()
            ? null : order.getFulfilmentState();
        var checkout = order.getGroupedCheckout();
        BigDecimal discount = order.getDiscountAmount().max(BigDecimal.ZERO);
        int together = (int) Math.max(1L, orders.countByCheckout(checkout.getId()));
        // One read of the shipment and its history serves the delivery facts and the journey (FR-08-095).
        RetailShipment shipment = isDelivery(order) ? shipments.findWithHistoryByBranchOrderId(order.getId()).orElse(null) : null;
        // Refund rows exist only for a cancelled or switched order, so others skip the query.
        List<RetailRefundRequest> refundRows = order.getCancelledAt() != null || order.getSwitchedToPickupAt() != null
            ? refunds.findAllByBranchOrder_IdOrderByCreatedAtAsc(order.getId()) : List.of();
        return new RetailOrderHistoryView(order.getId(), order.getLocationId(), order.getFulfilmentMethod(),
            order.getPaymentState().name(), fulfilment, money(order.getSubtotal()),
            money(order.getShippingCharge()), money(order.getPayableAmount()), checkout.getCreatedAt(), items,
            checkout.getId(), checkout.getPaymentMethod(), checkout.getCounterPaymentDeadline(),
            RetailOrderCodes.of(order.getId(), checkout.getCreatedAt()), money(discount), together, paymentDeadline(checkout),
            order.getPaidAt(), order.getCompletedAt(), delivery(order, shipment), afterSale(order, refundRows),
            MemberOrderJourney.of(order, shipment, refundRows));
    }

    private static boolean isDelivery(RetailOrder order) {
        return "SHOP_DELIVERY".equals(order.getFulfilmentMethod()) || "GHTK".equals(order.getFulfilmentMethod());
    }

    /**
     * FR-08-075 (Session 2026-12-10): the method and fee of a delivery order; a shop delivery adds its window and, once
     * its shipment exists, the Staff in charge, the current appointment, the attempt n of "Lần giao n/3" (counted
     * failures + 1, at most 3), each counted failure and the customer reschedules. Null for a pickup order.
     */
    private MemberDeliveryFacts delivery(RetailOrder order, RetailShipment shipment) {
        String method = order.getFulfilmentMethod();
        if (!isDelivery(order)) return null;
        String fee = money(order.getShippingCharge());
        if ("GHTK".equals(method)) {
            // FR-08-085: a live GHTK order shows its GHTK label, GHTK's estimated delivery and its latest GHTK status.
            var live = java.util.Optional.ofNullable(shipment).filter(found -> found.getGhtkLabel() != null);
            return new MemberDeliveryFacts(method, fee, null, null, null, null, null, null, List.of(), 0,
                live.map(RetailShipment::getGhtkLabel).orElse(null), live.map(RetailShipment::getGhtkEstimatedDelivery).orElse(null),
                live.map(RetailShipment::getGhtkStatusCode).orElse(null), live.map(RetailShipment::getGhtkStatusAt).orElse(null));
        }
        if (shipment == null) {
            return new MemberDeliveryFacts(method, fee, order.getDeliveryWindow(), null, null, null, null, null, List.of(), 0);
        }
        var failures = shipment.getHistory().stream()
            .filter(entry -> "FAIL".equals(entry.getAction()) && entry.getAttemptNumber() != null)
            .sorted(Comparator.comparing(RetailShipmentStatusHistory::getAttemptNumber))
            .map(entry -> new MemberDeliveryFacts.Failure(entry.getAttemptNumber(), entry.getReason(), entry.getCreatedAt()))
            .toList();
        return new MemberDeliveryFacts(method, fee, order.getDeliveryWindow(), shipment.getShipperName(),
            shipment.getShipperPhone(), shipment.getAppointmentDate(),
            shipment.getAppointmentSlot() == null ? null : shipment.getAppointmentSlot().name(),
            Math.min(shipment.getFailedAttempts() + 1, MAX_ATTEMPTS), failures, shipment.getCustomerReschedules(),
            null, null, null, null, proofPhotos == null ? 0 : (int) proofPhotos.countByShipmentId(shipment.getId()));
    }

    /**
     * FR-08-068/069/075: the cancellation after payment, the switch to pickup, the pickup deadline and the refunds; null
     * when none of them happened.
     */
    private MemberAfterSaleFacts afterSale(RetailOrder order, List<RetailRefundRequest> refundRows) {
        boolean refundable = order.getCancelledAt() != null || order.getSwitchedToPickupAt() != null;
        if (!refundable && order.getPickupDeadline() == null) return null;
        List<MemberAfterSaleFacts.Refund> lines = refundRows.stream()
                .map(refund -> new MemberAfterSaleFacts.Refund(refund.getCause().name(), money(refund.getAmount()),
                    refund.getState().name(), refund.getRefundTransactionCode(), refund.getRefundedAt()))
                .toList();
        return new MemberAfterSaleFacts(order.getCancellationCause(), order.getCancelledAt(), order.getSwitchedToPickupAt(),
            order.getPickupDeadline(), lines);
    }

    private RetailCataloguePort.CartProductFact currentProduct(VariantLocationKey key) {
        try { return catalogue.readCartProduct(key.variantId(), key.locationId()); }
        catch (RetailIntegrationUnavailableException ex) {
            return new RetailCataloguePort.CartProductFact(null, null, null, null, null, null, false);
        }
    }

    private static String money(BigDecimal amount) { return amount.stripTrailingZeros().toPlainString(); }

    /**
     * Until when an unpaid VNPay checkout is held: its VNPay link expiry when the Member opened VNPay, else the
     * 10-minute hold from when it was placed (Session 2026-11-22). Null when paid, cancelled, expired or cash.
     */
    private static java.time.Instant paymentDeadline(edu.fpt.sep490_g22.ppswbs_backend.features.readyringsales.entity.GroupedCheckout checkout) {
        var state = checkout.getPaymentState();
        if (checkout.isCounterCash() || (state != edu.fpt.sep490_g22.ppswbs_backend.features.readyringsales.entity.PaymentState.ACCEPTED_UNPAID
            && state != edu.fpt.sep490_g22.ppswbs_backend.features.readyringsales.entity.PaymentState.PAYMENT_INITIATED)) return null;
        if (checkout.getPaymentUrlExpiresAt() != null) return checkout.getPaymentUrlExpiresAt();
        return checkout.getCreatedAt() == null ? null : checkout.getCreatedAt().plus(RetailPaymentMethods.VNPAY_HOLD);
    }

    private record VariantLocationKey(Long variantId, Long locationId) {}
}
