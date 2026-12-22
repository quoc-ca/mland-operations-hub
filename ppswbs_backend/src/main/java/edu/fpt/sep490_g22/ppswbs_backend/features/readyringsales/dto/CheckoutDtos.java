package edu.fpt.sep490_g22.ppswbs_backend.features.readyringsales.dto;

import jakarta.validation.Valid;
import jakarta.validation.constraints.AssertTrue;
import jakarta.validation.constraints.Max;
import jakarta.validation.constraints.Min;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.NotEmpty;
import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.Positive;
import jakarta.validation.constraints.Size;

import java.util.List;

public final class CheckoutDtos {
    private CheckoutDtos() { }

    public record BenefitSelection(@NotBlank String choice, @Size(max = 128) String voucherCode,
                                   @NotBlank String requestedPoints) { }
    /**
     * cartLineIds: the cart lines the Member ticked for this checkout. Null keeps the legacy
     * whole-cart behaviour; an empty list is rejected because nothing was selected.
     */
    /** paymentMethod: VNPAY (default when null) or CASH_AT_COUNTER (store pickup only, FR-08-041). */
    /**
     * buyNowQuantity ("Mua ngay", FR-08-097): with exactly one cart line id, that line is checked out with this
     * quantity instead of the quantity in the cart; null checks the selected lines out as they are.
     */
    public record BenefitPreviewRequest(@NotNull @Valid BenefitSelection selection,
                                        List<@Valid BranchOrderCheckoutInput> branchOrders,
                                        @Size(max = 50) List<@NotBlank @Size(max = 36) String> cartLineIds,
                                        @Size(max = 24) String paymentMethod,
                                        Boolean estimateOnly,
                                        @Min(1) @Max(99) Integer buyNowQuantity) {
        public BenefitPreviewRequest(BenefitSelection selection, List<BranchOrderCheckoutInput> branchOrders,
                                     List<String> cartLineIds, String paymentMethod, Boolean estimateOnly) {
            this(selection, branchOrders, cartLineIds, paymentMethod, estimateOnly, null);
        }
        /** Without {@code estimateOnly}: a preview that can be used to place the order. */
        public BenefitPreviewRequest(BenefitSelection selection, List<BranchOrderCheckoutInput> branchOrders,
                                     List<String> cartLineIds, String paymentMethod) {
            this(selection, branchOrders, cartLineIds, paymentMethod, (Boolean) null);
        }
        /** Cart totals and voucher checks only need the numbers; no order-ready quote is stored for them. */
        public boolean estimate() { return Boolean.TRUE.equals(estimateOnly); }
        public BenefitPreviewRequest(BenefitSelection selection) { this(selection, null, null, null); }
        public BenefitPreviewRequest(BenefitSelection selection, List<BranchOrderCheckoutInput> branchOrders) {
            this(selection, branchOrders, null, null);
        }
        public BenefitPreviewRequest(BenefitSelection selection, List<BranchOrderCheckoutInput> branchOrders,
                                     List<String> cartLineIds) {
            this(selection, branchOrders, cartLineIds, null);
        }
    }
    /**
     * {@code discountAmount} is the whole programme discount (automatic discount plus voucher). Since FE-06 stacks
     * them (Session 2026-11-22), {@code autoDiscountAmount} and {@code voucherDiscountAmount} are its two parts; both
     * are null when FE-06 did not split it. {@code cartLineDiscounts} is FE-06's own share of the programme discount
     * on each discounted cart line ({@code lineDiscounts}, BUG-INT-0002 note), so the cart shows the per-line price the
     * branch order will really get; empty when FE-06 sent no per-line shares or they do not add up.
     */
    /** FE-06's discount on one cart line: the automatic-discount and voucher parts (whole VND, decimal strings). */
    public record CartLineDiscountView(String cartLineId, String autoDiscountAmount, String voucherDiscountAmount) {
    }

    public record BenefitPreviewView(String previewId, String currency, String merchandiseSubtotal,
                                     boolean shippingExcluded, String discountAmount, String pointsDiscountAmount,
                                     String payableAmount, String expiresAt, String shippingTotal,
                                     boolean eligible, List<String> reasons, String maxPoints, String minRedeemPoints,
                                     List<String> eligibleCartLineIds, String appliedVoucherCode,
                                     String autoDiscountAmount, String voucherDiscountAmount, Boolean pointsAllowed,
                                     List<CartLineDiscountView> cartLineDiscounts) {
        public BenefitPreviewView {
            reasons = reasons == null ? List.of() : List.copyOf(reasons);
            eligibleCartLineIds = eligibleCartLineIds == null ? List.of() : List.copyOf(eligibleCartLineIds);
            cartLineDiscounts = cartLineDiscounts == null ? List.of() : List.copyOf(cartLineDiscounts);
        }
        /** View without per-line shares (the cart then spreads the discount itself). */
        public BenefitPreviewView(String previewId, String currency, String merchandiseSubtotal,
                                  boolean shippingExcluded, String discountAmount, String pointsDiscountAmount,
                                  String payableAmount, String expiresAt, String shippingTotal,
                                  boolean eligible, List<String> reasons, String maxPoints, String minRedeemPoints,
                                  List<String> eligibleCartLineIds, String appliedVoucherCode,
                                  String autoDiscountAmount, String voucherDiscountAmount, Boolean pointsAllowed) {
            this(previewId, currency, merchandiseSubtotal, shippingExcluded, discountAmount, pointsDiscountAmount,
                payableAmount, expiresAt, shippingTotal, eligible, reasons, maxPoints, minRedeemPoints,
                eligibleCartLineIds, appliedVoucherCode, autoDiscountAmount, voucherDiscountAmount, pointsAllowed, List.of());
        }
        /** View without saying whether points may be used with the selection (null = not known). */
        public BenefitPreviewView(String previewId, String currency, String merchandiseSubtotal,
                                  boolean shippingExcluded, String discountAmount, String pointsDiscountAmount,
                                  String payableAmount, String expiresAt, String shippingTotal,
                                  boolean eligible, List<String> reasons, String maxPoints, String minRedeemPoints,
                                  List<String> eligibleCartLineIds, String appliedVoucherCode,
                                  String autoDiscountAmount, String voucherDiscountAmount) {
            this(previewId, currency, merchandiseSubtotal, shippingExcluded, discountAmount, pointsDiscountAmount,
                payableAmount, expiresAt, shippingTotal, eligible, reasons, maxPoints, minRedeemPoints,
                eligibleCartLineIds, appliedVoucherCode, autoDiscountAmount, voucherDiscountAmount, null);
        }
        /** View without the two discount parts (before stacking). */
        public BenefitPreviewView(String previewId, String currency, String merchandiseSubtotal,
                                  boolean shippingExcluded, String discountAmount, String pointsDiscountAmount,
                                  String payableAmount, String expiresAt, String shippingTotal,
                                  boolean eligible, List<String> reasons, String maxPoints, String minRedeemPoints,
                                  List<String> eligibleCartLineIds, String appliedVoucherCode) {
            this(previewId, currency, merchandiseSubtotal, shippingExcluded, discountAmount, pointsDiscountAmount,
                payableAmount, expiresAt, shippingTotal, eligible, reasons, maxPoints, minRedeemPoints,
                eligibleCartLineIds, appliedVoucherCode, null, null, null);
        }
        /** View without the discounted cart lines and voucher code (the discount then covers every line). */
        public BenefitPreviewView(String previewId, String currency, String merchandiseSubtotal,
                                  boolean shippingExcluded, String discountAmount, String pointsDiscountAmount,
                                  String payableAmount, String expiresAt, String shippingTotal,
                                  boolean eligible, List<String> reasons, String maxPoints, String minRedeemPoints) {
            this(previewId, currency, merchandiseSubtotal, shippingExcluded, discountAmount, pointsDiscountAmount,
                payableAmount, expiresAt, shippingTotal, eligible, reasons, maxPoints, minRedeemPoints, List.of(), null);
        }
        public BenefitPreviewView(String previewId, String currency, String merchandiseSubtotal,
                                  boolean shippingExcluded, String discountAmount, String pointsDiscountAmount,
                                  String payableAmount, String expiresAt, String shippingTotal) {
            this(previewId, currency, merchandiseSubtotal, shippingExcluded, discountAmount, pointsDiscountAmount,
                payableAmount, expiresAt, shippingTotal, true, List.of(), null, null);
        }
        public BenefitPreviewView(String previewId, String currency, String merchandiseSubtotal,
                                  boolean shippingExcluded, String discountAmount, String pointsDiscountAmount,
                                  String payableAmount, String expiresAt) {
            this(previewId, currency, merchandiseSubtotal, shippingExcluded, discountAmount, pointsDiscountAmount,
                payableAmount, expiresAt, "0");
        }
    }
    /**
     * recipientName/recipientPhone are optional at the request-validation level because a GHTK fee quote
     * only needs the address/province/district/ward; they are required in practice once a GHTK branch
     * order is accepted, so the mock shipment carries a real recipient to show Staff.
     */
    public record RecipientAddressInput(@NotBlank @Size(max = 255) String address,
                                        @NotBlank @Size(max = 128) String province,
                                        // Two-level address after the 2025 merger (Province -> Ward/Commune, FE-001
                                        // V150): district is optional, the ward/commune is required (GHTK fee API).
                                        @Size(max = 128) String district,
                                        @NotBlank @Size(max = 128) String ward,
                                        @Size(max = 255) String recipientName,
                                        @Size(max = 32) String recipientPhone,
                                        // Session 2026-12-09: the saved address the recipient was taken from; the
                                        // server derives SHOP_DELIVERY or GHTK from its province and commune codes.
                                        @Positive Long addressId) {
        public RecipientAddressInput(String address, String province, String district, String ward) {
            this(address, province, district, ward, null, null, null);
        }
        public RecipientAddressInput(String address, String province, String district, String ward,
                                     String recipientName, String recipientPhone) {
            this(address, province, district, ward, recipientName, recipientPhone, null);
        }
    }
    public record ShippingQuoteRequest(@NotNull @Positive Long locationId, @Valid RecipientAddressInput recipient,
                                       @Size(max = 50) List<@NotBlank @Size(max = 36) String> cartLineIds,
                                       @Min(1) @Max(99) Integer buyNowQuantity) {
        public ShippingQuoteRequest(Long locationId) { this(locationId, null, null, null); }
        public ShippingQuoteRequest(Long locationId, RecipientAddressInput recipient) { this(locationId, recipient, null, null); }
        public ShippingQuoteRequest(Long locationId, RecipientAddressInput recipient, List<String> cartLineIds) {
            this(locationId, recipient, cartLineIds, null);
        }
    }
    /**
     * Session 2026-12-09: {@code method} is who would deliver this branch order, derived by the server:
     * SHOP_DELIVERY (flat fee, no quote id, needs a delivery window), GHTK (quoted fee) or PICKUP_ONLY with
     * {@code reason} GOODS_VALUE_OVER_GHTK_LIMIT or GHTK_UNAVAILABLE.
     */
    public record ShippingQuoteView(String quoteId, Long locationId, String currency, String deliveryFee,
                                    String totalCharge, String expiresAt, boolean deliveryAvailable, String message,
                                    String method, String reason) {
        public ShippingQuoteView(String quoteId, Long locationId, String currency, String deliveryFee,
                                 String totalCharge, String expiresAt, boolean deliveryAvailable, String message) {
            this(quoteId, locationId, currency, deliveryFee, totalCharge, expiresAt, deliveryAvailable, message,
                deliveryAvailable ? "GHTK" : "PICKUP_ONLY", deliveryAvailable ? null : "GHTK_UNAVAILABLE");
        }
        public ShippingQuoteView(String quoteId, Long locationId, String currency, String deliveryFee,
                                 String totalCharge, String expiresAt) {
            this(quoteId, locationId, currency, deliveryFee, totalCharge, expiresAt, true, null);
        }
    }
    /**
     * method: PICKUP or DELIVERY (the earlier GHTK is read as DELIVERY); the server decides SHOP_DELIVERY or GHTK
     * (FR-08-053). deliveryWindow: ANY_TIME (default) or OFFICE_HOURS, used only for SHOP_DELIVERY (FR-08-058).
     */
    public record BranchOrderCheckoutInput(@NotNull @Positive Long locationId, @NotBlank String method,
                                           String shippingQuoteId, @Valid RecipientAddressInput recipient,
                                           @Size(max = 16) String deliveryWindow) {
        public BranchOrderCheckoutInput(Long locationId, String method, String shippingQuoteId) {
            this(locationId, method, shippingQuoteId, null, null);
        }
        public BranchOrderCheckoutInput(Long locationId, String method, String shippingQuoteId,
                                        RecipientAddressInput recipient) {
            this(locationId, method, shippingQuoteId, recipient, null);
        }
    }
    public record CreateGroupedCheckoutRequest(@NotEmpty List<@Valid BranchOrderCheckoutInput> branchOrders,
                                               @NotBlank String benefitPreviewId, @NotNull @Valid BenefitSelection benefitSelection,
                                               @AssertTrue Boolean benefitTermsAccepted,
                                               @Size(max = 50) List<@NotBlank @Size(max = 36) String> cartLineIds,
                                               @Size(max = 24) String paymentMethod,
                                               @Min(1) @Max(99) Integer buyNowQuantity) {
        public CreateGroupedCheckoutRequest(List<BranchOrderCheckoutInput> branchOrders, String benefitPreviewId,
                                            BenefitSelection benefitSelection, Boolean benefitTermsAccepted,
                                            List<String> cartLineIds, String paymentMethod) {
            this(branchOrders, benefitPreviewId, benefitSelection, benefitTermsAccepted, cartLineIds, paymentMethod, null);
        }
        public CreateGroupedCheckoutRequest(List<BranchOrderCheckoutInput> branchOrders, String benefitPreviewId,
                                            BenefitSelection benefitSelection, Boolean benefitTermsAccepted) {
            this(branchOrders, benefitPreviewId, benefitSelection, benefitTermsAccepted, null, (String) null);
        }
        public CreateGroupedCheckoutRequest(List<BranchOrderCheckoutInput> branchOrders, String benefitPreviewId,
                                            BenefitSelection benefitSelection, Boolean benefitTermsAccepted,
                                            List<String> cartLineIds) {
            this(branchOrders, benefitPreviewId, benefitSelection, benefitTermsAccepted, cartLineIds, (String) null);
        }
    }
    public record RetailOrderView(String id, Long locationId, String subtotal, String shippingCharge,
                                  String payableAmount, String paymentState, String fulfilmentState) { }
    public record GroupedCheckoutView(String id, List<RetailOrderView> branchOrders, String combinedSubtotal,
                                      String combinedShippingCharge, String combinedPayableAmount, String paymentState,
                                      String paymentInitiatedAt, String paymentMethod, String counterPaymentDeadline) {
        public GroupedCheckoutView(String id, List<RetailOrderView> branchOrders, String combinedSubtotal,
                                   String combinedShippingCharge, String combinedPayableAmount, String paymentState,
                                   String paymentInitiatedAt) {
            this(id, branchOrders, combinedSubtotal, combinedShippingCharge, combinedPayableAmount, paymentState,
                paymentInitiatedAt, "VNPAY", null);
        }
    }
    /** Staff confirmation of an exact counter cash payment (FR-08-045); amounts are VND integer strings. */
    public record CashCollectionRequest(@NotBlank @jakarta.validation.constraints.Pattern(regexp = "^[1-9][0-9]{0,15}$") String amountReceived) { }
    public record CashCollectionView(String collectionId, String orderId, Long locationId, String appliedAmount,
                                     String amountReceived, String changeReturned, Long confirmedBy,
                                     String confirmedAt, String businessDate, String paymentState) { }
    public record DailyCashView(Long locationId, String businessDate, int collectionCount, String totalApplied,
                                List<CashCollectionView> collections) { }
    public record PaymentRedirectView(String checkoutId, String paymentUrl, String expiresAt, String paymentState) { }
    public record CancellationView(GroupedCheckoutView checkout, int unrestoredQuantity, String message) { }
}
