package edu.fpt.sep490_g22.ppswbs_backend.features.readyringsales.service;

import edu.fpt.sep490_g22.ppswbs_backend.features.loyaltypromotion.facade.*;
import edu.fpt.sep490_g22.ppswbs_backend.features.productmanagement.facade.BranchCartSaleFact;
import edu.fpt.sep490_g22.ppswbs_backend.features.productmanagement.facade.BranchVariant;
import edu.fpt.sep490_g22.ppswbs_backend.features.productmanagement.facade.CatalogueSalesException;
import edu.fpt.sep490_g22.ppswbs_backend.features.productmanagement.facade.CatalogueSalesFacade;
import edu.fpt.sep490_g22.ppswbs_backend.features.readyringsales.dao.RetailCartRepository;
import edu.fpt.sep490_g22.ppswbs_backend.features.readyringsales.dao.RetailCheckoutQuoteRepository;
import edu.fpt.sep490_g22.ppswbs_backend.features.readyringsales.dto.CheckoutDtos;
import edu.fpt.sep490_g22.ppswbs_backend.features.readyringsales.entity.*;
import edu.fpt.sep490_g22.ppswbs_backend.features.readyringsales.facade.RetailCheckoutPorts;
import edu.fpt.sep490_g22.ppswbs_backend.features.readyringsales.facade.RetailShippingQuotePort;
import lombok.RequiredArgsConstructor;
import org.springframework.context.annotation.Profile;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.math.BigInteger;
import java.time.Instant;
import java.time.temporal.ChronoUnit;
import java.util.*;
import java.util.stream.Collectors;

/** Creates a durable, server-priced quote without reserving stock or benefits. */
@Service
@Profile("!local")
@RequiredArgsConstructor
public class RetailCheckoutQuotePreviewService {
    private static final java.util.regex.Pattern PHONE = java.util.regex.Pattern.compile("^(?:0|\\+84)\\d{9}$");
    private final RetailCartRepository carts;
    private final RetailCheckoutQuoteRepository quotes;
    private final CatalogueSalesFacade catalogue;
    private final LoyaltyFacade loyalty;
    private final RetailShippingQuotePort shippingQuotes;
    private final RetailDeliveryPolicy delivery;

    @Transactional(readOnly = true)
    public CheckoutDtos.ShippingQuoteView quoteShipping(Long memberId, CheckoutDtos.ShippingQuoteRequest request) {
        var cart = carts.findByMemberAccountId(memberId).orElseThrow(() -> new RetailConflictException("Retail cart is empty"));
        var branch = RetailCartSelection.select(cart, request.cartLineIds(), request.buyNowQuantity()).stream()
            .filter(line -> request.locationId().equals(line.getLocationId())).toList();
        if (branch.isEmpty()) throw new RetailConflictException("Cart has no line for this branch");
        var facts = readBranchFacts(branch.stream().map(this::branchKey).distinct().sorted().toList());
        var lines = branch.stream().map(line -> {
            var fact = facts.get(branchKey(line));
            if (fact == null || !fact.saleEligible() || fact.appliedPrice() == null || !"VND".equals(fact.currency()))
                throw new RetailConflictException("Product terms changed");
            return new RetailCheckoutPorts.PricedLine(line.getVariantId(), line.getLocationId(), line.getQuantity(),
                new java.math.BigDecimal(fact.appliedPrice()));
        }).toList();
        var address = request.recipient();
        // Session 2026-12-09: who delivers follows the saved address (FR-08-053); GHTK is called only out of zone.
        var saved = delivery.requireSavedAddress(memberId, address);
        Long location = request.locationId();
        String expiresAt = Instant.now().plus(GhtkRetailShippingQuoteAdapter.QUOTE_TTL_MINUTES, ChronoUnit.MINUTES).toString();
        if (RetailDeliveryPolicy.SHOP_DELIVERY.equals(delivery.deliveryMethod(location, saved.provinceCode(), saved.communeCode()))) {
            String fee = delivery.shopDeliveryFee(location).toString();
            return new CheckoutDtos.ShippingQuoteView(null, location, "VND", fee, fee, expiresAt, true, null,
                RetailDeliveryPolicy.SHOP_DELIVERY, null);
        }
        if (RetailDeliveryPolicy.overGhtkLimit(goodsValue(lines))) {
            return new CheckoutDtos.ShippingQuoteView(null, location, "VND", "0", "0", expiresAt, false,
                RetailDeliveryPolicy.pickupOnly().getMessage(), RetailDeliveryPolicy.PICKUP_ONLY,
                RetailDeliveryPolicy.REASON_OVER_GHTK_LIMIT);
        }
        var recipient = new RetailCheckoutPorts.RecipientAddress(address.address(), address.province(),
            address.district(), address.ward(), address.recipientName(), address.recipientPhone());
        var fee = shippingQuotes.quote(memberId, location, lines, recipient);
        return new CheckoutDtos.ShippingQuoteView(fee.quoteId(), fee.locationId(), "VND", fee.charge().toPlainString(),
            fee.charge().toPlainString(), fee.expiresAt().toString(), fee.deliveryAvailable(), fee.message());
    }

    /** Goods value of FR-08-057: unit price x quantity before any discount. */
    private static BigInteger goodsValue(List<RetailCheckoutPorts.PricedLine> lines) {
        return lines.stream().map(line -> line.unitPrice().multiply(java.math.BigDecimal.valueOf(line.quantity())))
            .reduce(java.math.BigDecimal.ZERO, java.math.BigDecimal::add).toBigIntegerExact();
    }

    @Transactional
    public CheckoutDtos.BenefitPreviewView preview(Long memberId, CheckoutDtos.BenefitPreviewRequest request) {
        RetailCart cart = carts.findByMemberAccountId(memberId)
            .orElseThrow(() -> new RetailConflictException("Retail cart is empty"));
        if (cart.getLines().isEmpty()) throw new RetailConflictException("Retail cart is empty");
        // Only the lines the Member ticked are quoted; the quote items become the checkout's exact contents.
        List<CartLine> selected = RetailCartSelection.select(cart, request.cartLineIds(), request.buyNowQuantity());
        Map<Long, CheckoutDtos.BranchOrderCheckoutInput> choices = choices(request.branchOrders());
        RetailPaymentMethod paymentMethod = RetailPaymentMethods.parse(request.paymentMethod());
        RetailPaymentMethods.requireAllowed(paymentMethod, choices.values().stream()
            .map(CheckoutDtos.BranchOrderCheckoutInput::method).toList());
        Set<Long> locations = selected.stream().map(CartLine::getLocationId).collect(Collectors.toSet());
        if (!locations.equals(choices.keySet())) throw new RetailConflictException("Fulfilment choices must match cart locations");

        List<BranchVariant> keys = selected.stream().map(this::branchKey).distinct().sorted().toList();
        Map<BranchVariant, BranchCartSaleFact> facts = readBranchFacts(keys);
        Map<BranchVariant, Integer> quantities = new HashMap<>();
        selected.forEach(line -> quantities.merge(branchKey(line), line.getQuantity(), Integer::sum));
        for (BranchVariant key : keys) {
            BranchCartSaleFact fact = facts.get(key);
            if (!fact.saleEligible() || fact.appliedPrice() == null || !"VND".equals(fact.currency())
                || fact.availableQuantity().compareTo(BigInteger.valueOf(quantities.get(key))) < 0) {
                throw new RetailConflictException("Cart contains an unavailable product or quantity");
            }
        }

        BenefitSelection selection = selection(request.selection());
        Instant now = Instant.now().truncatedTo(ChronoUnit.MICROS);
        List<SourceLine> sourceLines = selected.stream().map(line -> {
            BranchCartSaleFact fact = facts.get(branchKey(line));
            // The cart line's branch lets FE-06 match branch-limited product vouchers (006 T088).
            return new SourceLine(fact.productId(), fact.variantId(), line.getQuantity(), fact.appliedPrice(),
                line.getLocationId());
        }).toList();
        BigInteger subtotal = sourceLines.stream().map(SourceLine::lineAmount).reduce(BigInteger.ZERO, BigInteger::add);
        Map<Long, DeliveryChoice> shipping = new HashMap<>();
        BigInteger shippingTotal = BigInteger.ZERO;
        Instant expiresAt = now.plus(15, ChronoUnit.MINUTES);
        for (Long location : locations) {
            var choice = choices.get(location);
            if (!RetailDeliveryPolicy.DELIVERY.equals(RetailDeliveryPolicy.requestedMethod(choice.method()))) continue;
            var lines = selected.stream().filter(line -> location.equals(line.getLocationId()))
                .map(line -> new RetailCheckoutPorts.PricedLine(line.getVariantId(), location, line.getQuantity(),
                    new java.math.BigDecimal(facts.get(branchKey(line)).appliedPrice()))).toList();
            var recipient = choice.recipient();
            var saved = delivery.requireSavedAddress(memberId, recipient);
            String method = delivery.deliveryMethod(location, saved.provinceCode(), saved.communeCode());
            DeliveryChoice derived;
            if (RetailDeliveryPolicy.SHOP_DELIVERY.equals(method)) {
                // Flat fee, no GHTK call (FR-08-056). A GHTK quote id here means the zone changed since the quote.
                if (choice.shippingQuoteId() != null) throw RetailDeliveryPolicy.methodChanged();
                derived = new DeliveryChoice(method, null, delivery.shopDeliveryFee(location),
                    RetailDeliveryPolicy.requireWindow(choice.deliveryWindow()).name(), saved);
            } else {
                if (RetailDeliveryPolicy.overGhtkLimit(goodsValue(lines))) throw RetailDeliveryPolicy.pickupOnly();
                if (choice.shippingQuoteId() == null || choice.shippingQuoteId().isBlank()) {
                    // A shop-delivery window without a GHTK quote means the zone changed since the screen loaded.
                    if (choice.deliveryWindow() != null) throw RetailDeliveryPolicy.methodChanged();
                    throw new RetailConflictException("Chưa có phí giao hàng GHTK cho địa chỉ này. Vui lòng chọn lại địa chỉ hoặc nhận tại cửa hàng.");
                }
                var fee = shippingQuotes.requireValidQuote(memberId, location, choice.shippingQuoteId(), lines,
                    new RetailCheckoutPorts.RecipientAddress(recipient.address(), recipient.province(), recipient.district(),
                        recipient.ward(), recipient.recipientName(), recipient.recipientPhone()));
                if (!fee.deliveryAvailable() || fee.charge() == null || fee.charge().signum() < 0
                    || fee.charge().stripTrailingZeros().scale() > 0 || !now.isBefore(fee.expiresAt())) {
                    throw new RetailConflictException("Shipping quote changed or expired; request a new quote");
                }
                if (fee.expiresAt().isBefore(expiresAt)) expiresAt = fee.expiresAt();
                derived = new DeliveryChoice(method, fee.quoteId(), fee.charge().toBigIntegerExact(), null, saved);
            }
            shipping.put(location, derived);
            shippingTotal = shippingTotal.add(derived.charge());
        }
        BenefitPreview result;
        try {
            result = loyalty.previewBenefits(new TrustedSourceContext(SourceKind.RETAIL, memberId, now,
                sourceLines, null, shippingTotal), selection);
        } catch (LoyaltyException exception) {
            if (exception.code() == LoyaltyErrorCode.DEPENDENCY_UNAVAILABLE || exception.code() == LoyaltyErrorCode.RETRYABLE_CONTENTION) {
                throw new RetailIntegrationUnavailableException("Loyalty integration is unavailable");
            }
            throw new RetailConflictException("Benefit selection is invalid or has changed");
        }
        if (result == null || result.termsDigest() == null || result.termsDigest().isBlank()
            || result.programDiscount() == null || result.pointDiscount() == null
            || result.postPromotionAmount() == null || result.pointsUsed() == null || result.maxPoints() == null
            || result.maxPoints().signum() < 0 || result.minRedeemPoints() == null || result.minRedeemPoints().signum() < 0
            || !subtotal.equals(result.grossAmount())
            || !subtotal.subtract(result.programDiscount()).subtract(result.pointDiscount()).equals(result.postPromotionAmount())) {
            throw new RetailIntegrationUnavailableException("Loyalty returned unverifiable preview facts");
        }
        // Since FE-06 stacks the automatic discount with the voucher (Session 2026-11-22), programId may be the automatic
        // discount: a requested voucher counts only when FE-06 really applied that code.
        boolean voucherApplied = selection.choice() != SelectionChoice.VOUCHER || appliedCode(result, selection.voucherCode());
        boolean eligible = voucherApplied && selection.requestedPoints().equals(result.pointsUsed());
        // The cart lines the programme discount covers (FE-06 line indexes follow the selected cart lines).
        List<String> discountedLineIds = result.eligibleLineIndexes().stream()
            .filter(index -> index >= 0 && index < selected.size()).map(index -> selected.get(index).getId()).toList();
        String voucherCode = selection.choice() == SelectionChoice.VOUCHER && voucherApplied ? result.normalizedCode() : null;
        String[] parts = discountParts(result);
        List<CheckoutDtos.CartLineDiscountView> lineViews = cartLineDiscounts(selected, result);
        if (!eligible) {
            return new CheckoutDtos.BenefitPreviewView(null, "VND", subtotal.toString(), true,
                result.programDiscount().toString(), result.pointDiscount().toString(), result.postPromotionAmount().toString(),
                null, "0", false, result.reasons(), result.maxPoints().toString(), result.minRedeemPoints().toString(),
                discountedLineIds, voucherCode, parts[0], parts[1], result.pointsAllowed(), lineViews);
        }
        if (request.estimate()) {
            // Cart totals and voucher checks: the same FE-06 numbers, but no quote row (no order can be placed from it).
            return new CheckoutDtos.BenefitPreviewView(null, "VND", subtotal.toString(), true,
                result.programDiscount().toString(), result.pointDiscount().toString(),
                result.postPromotionAmount().add(shippingTotal).toString(), expiresAt.toString(), shippingTotal.toString(),
                true, result.reasons(), result.maxPoints().toString(), result.minRedeemPoints().toString(),
                discountedLineIds, voucherCode, parts[0], parts[1], result.pointsAllowed(), lineViews);
        }
        var quote = new RetailCheckoutQuote(memberId, cart.getId(), cart.getVersion(), selection.choice().name(),
            selection.voucherCode(), selection.requestedPoints(), result.termsDigest(), "VND", subtotal,
            shippingTotal, result.programDiscount(), result.pointDiscount(), result.postPromotionAmount().add(shippingTotal), now, expiresAt);
        RetailPaymentMethods.requirePayableForCash(paymentMethod, new java.math.BigDecimal(quote.getPayableTotal()));
        quote.usePaymentMethod(paymentMethod);
        for (Long location : locations.stream().sorted().toList()) {
            var branchLines = selected.stream().filter(line -> line.getLocationId().equals(location)).toList();
            BigInteger branchSubtotal = branchLines.stream().map(line -> facts.get(branchKey(line)).appliedPrice()
                .multiply(BigInteger.valueOf(line.getQuantity()))).reduce(BigInteger.ZERO, BigInteger::add);
            var choice = choices.get(location);
            var fee = shipping.get(location);
            var branch = new RetailCheckoutQuoteBranch(quote, location, fee == null ? RetailDeliveryPolicy.PICKUP : fee.method(),
                fee == null ? null : fee.quoteId(), fee == null ? BigInteger.ZERO : fee.charge(), branchSubtotal);
            if (fee != null) {
                var recipient = choice.recipient();
                branch.setRecipientSnapshot(recipient.recipientName(), recipient.recipientPhone(), recipient.address(),
                    recipient.province(), recipient.district(), recipient.ward());
                branch.setDeliverySource(fee.address().id(), fee.address().provinceCode(), fee.address().communeCode(),
                    fee.window());
            }
            branchLines.forEach(line -> {
                BranchCartSaleFact fact = facts.get(branchKey(line));
                branch.addItem(new RetailCheckoutQuoteItem(branch, fact.productId(), fact.variantId(), line.getQuantity(), fact.appliedPrice()));
            });
            quote.addBranch(branch);
        }
        allocateDiscounts(quote, selected, sourceLines, result);
        quotes.saveAndFlush(quote);
        return new CheckoutDtos.BenefitPreviewView(quote.getId(), "VND", subtotal.toString(), true,
            result.programDiscount().toString(), result.pointDiscount().toString(), quote.getPayableTotal().toString(),
            expiresAt.toString(), shippingTotal.toString(), true, result.reasons(), result.maxPoints().toString(), result.minRedeemPoints().toString(),
            discountedLineIds, voucherCode, parts[0], parts[1], result.pointsAllowed(), lineViews);
    }

    /** True when FE-06 applied exactly the voucher the Member asked for. */
    static boolean appliedCode(BenefitPreview result, String requested) {
        if (requested == null || result.normalizedCode() == null) return false;
        return result.normalizedCode().trim().equalsIgnoreCase(requested.trim());
    }

    /**
     * FE-06's share of the programme discount on each selected cart line ({@code lineDiscounts}, line index = position
     * in the selected lines), for the cart's per-line price. Same checks as {@link #lineShares}: empty when a share is
     * missing, negative, repeated, out of range, or the shares do not add up to the programme discount.
     */
    static List<CheckoutDtos.CartLineDiscountView> cartLineDiscounts(List<CartLine> selected, BenefitPreview result) {
        List<LineDiscount> lines = result.lineDiscounts();
        if (lines == null || lines.isEmpty()) return List.of();
        List<CheckoutDtos.CartLineDiscountView> views = new ArrayList<>();
        Set<Integer> seen = new HashSet<>();
        BigInteger sum = BigInteger.ZERO;
        for (LineDiscount line : lines) {
            if (line == null || line.lineIndex() < 0 || line.lineIndex() >= selected.size() || !seen.add(line.lineIndex())
                || line.autoDiscount() == null || line.voucherDiscount() == null
                || line.autoDiscount().signum() < 0 || line.voucherDiscount().signum() < 0) return List.of();
            sum = sum.add(line.total());
            views.add(new CheckoutDtos.CartLineDiscountView(selected.get(line.lineIndex()).getId(),
                line.autoDiscount().toString(), line.voucherDiscount().toString()));
        }
        return sum.equals(result.programDiscount()) ? views : List.of();
    }

    /**
     * The automatic-discount and voucher parts of the programme discount (Session 2026-11-22), or two nulls when FE-06
     * did not split it (its parts do not add up to the programme discount).
     */
    static String[] discountParts(BenefitPreview result) {
        BigInteger auto = result.autoDiscount();
        BigInteger voucher = result.voucherDiscount();
        if (auto == null || voucher == null || auto.signum() < 0 || voucher.signum() < 0
            || !auto.add(voucher).equals(result.programDiscount())) return new String[] { null, null };
        return new String[] { auto.toString(), voucher.toString() };
    }

    /**
     * Spreads the benefits over branch orders. The programme share of a branch is the sum of FE-06's per-line shares
     * ({@code lineDiscounts}: automatic discount plus voucher, Session 2026-11-22) of the lines it holds, so FE-08 and
     * FE-06 always agree. Without per-line shares (older FE-06 shape) the programme discount is split over the
     * branches holding the lines it discounts, in proportion to their amount. The points share then goes in proportion
     * to each branch's amount after the programme.
     */
    static void allocateDiscounts(RetailCheckoutQuote quote, List<CartLine> selected, List<SourceLine> sourceLines,
                                  BenefitPreview result) {
        List<RetailCheckoutQuoteBranch> branches = quote.getBranches();
        List<BigInteger> fromLines = lineShares(branches, selected, result);
        Set<Integer> eligible = new HashSet<>(result.eligibleLineIndexes());
        List<BigInteger> eligibleAmounts = new ArrayList<>();
        List<BigInteger> subtotals = new ArrayList<>();
        for (RetailCheckoutQuoteBranch branch : branches) {
            BigInteger amount = BigInteger.ZERO;
            for (int index = 0; index < selected.size(); index++) {
                if (eligible.contains(index) && selected.get(index).getLocationId().equals(branch.getLocationId())) {
                    amount = amount.add(sourceLines.get(index).lineAmount());
                }
            }
            eligibleAmounts.add(amount);
            subtotals.add(branch.getSubtotal());
        }
        List<BigInteger> programShares = fromLines != null ? fromLines
            : RetailDiscountAllocation.split(result.programDiscount(), eligibleAmounts, subtotals);
        List<BigInteger> remaining = new ArrayList<>();
        for (int index = 0; index < branches.size(); index++) remaining.add(subtotals.get(index).subtract(programShares.get(index)));
        List<BigInteger> pointShares = RetailDiscountAllocation.split(result.pointDiscount(), remaining, remaining);
        for (int index = 0; index < branches.size(); index++) {
            branches.get(index).allocateDiscount(programShares.get(index).add(pointShares.get(index)));
        }
    }

    /**
     * Each branch's programme share from FE-06's per-line shares, or null when they are missing or do not add up to
     * the programme discount (then the proportional split is used).
     */
    static List<BigInteger> lineShares(List<RetailCheckoutQuoteBranch> branches, List<CartLine> selected, BenefitPreview result) {
        List<LineDiscount> lines = result.lineDiscounts();
        if (lines == null || lines.isEmpty()) return null;
        Map<Long, BigInteger> byLocation = new HashMap<>();
        BigInteger sum = BigInteger.ZERO;
        Set<Integer> seen = new HashSet<>();
        for (LineDiscount line : lines) {
            if (line == null || line.lineIndex() < 0 || line.lineIndex() >= selected.size() || !seen.add(line.lineIndex())
                || line.autoDiscount() == null || line.voucherDiscount() == null
                || line.autoDiscount().signum() < 0 || line.voucherDiscount().signum() < 0) return null;
            BigInteger total = line.total();
            sum = sum.add(total);
            byLocation.merge(selected.get(line.lineIndex()).getLocationId(), total, BigInteger::add);
        }
        if (!sum.equals(result.programDiscount())) return null;
        List<BigInteger> shares = new ArrayList<>();
        for (RetailCheckoutQuoteBranch branch : branches) {
            BigInteger share = byLocation.getOrDefault(branch.getLocationId(), BigInteger.ZERO);
            if (share.compareTo(branch.getSubtotal()) > 0) return null;
            shares.add(share);
        }
        return shares;
    }

    private Map<BranchVariant, BranchCartSaleFact> readBranchFacts(Collection<BranchVariant> keys) {
        List<BranchVariant> requested = keys.stream().distinct().sorted().toList();
        try {
            List<BranchCartSaleFact> returned = catalogue.readBranchSaleFacts(requested);
            if (returned == null) {
                throw new RetailIntegrationUnavailableException("Catalogue returned no branch sale facts");
            }
            Map<BranchVariant, BranchCartSaleFact> facts = new HashMap<>();
            for (BranchCartSaleFact fact : returned) {
                if (fact == null || !requested.contains(fact.key()) || facts.putIfAbsent(fact.key(), fact) != null) {
                    throw new RetailIntegrationUnavailableException("Catalogue returned unverifiable branch sale facts");
                }
            }
            if (facts.size() != requested.size()) {
                throw new RetailIntegrationUnavailableException("Catalogue returned incomplete branch sale facts");
            }
            return facts;
        } catch (CatalogueSalesException exception) {
            if (exception.reason() == CatalogueSalesException.Reason.NOT_FOUND) {
                throw new RetailConflictException("A cart product is no longer available at its selected branch");
            }
            throw new RetailIntegrationUnavailableException("Catalogue integration is unavailable");
        }
    }

    private BranchVariant branchKey(CartLine line) {
        return new BranchVariant(line.getVariantId(), line.getLocationId());
    }

    private Map<Long, CheckoutDtos.BranchOrderCheckoutInput> choices(List<CheckoutDtos.BranchOrderCheckoutInput> inputs) {
        if (inputs == null || inputs.isEmpty()) throw new RetailConflictException("Select fulfilment for each cart location");
        Map<Long, CheckoutDtos.BranchOrderCheckoutInput> result = new HashMap<>();
        for (var input : inputs) {
            if (input == null || input.locationId() == null || input.locationId() <= 0 || input.method() == null
                || result.putIfAbsent(input.locationId(), input) != null) {
                throw new RetailConflictException("Invalid fulfilment choices");
            }
            String requested = RetailDeliveryPolicy.requestedMethod(input.method());
            if (RetailDeliveryPolicy.DELIVERY.equals(requested)) {
                // The quote id is checked once the server knows whether the address is inner city or GHTK.
                String problem = recipientProblem(input.recipient());
                if (problem != null) throw new RetailConflictException(problem);
                continue;
            }
            if (!RetailDeliveryPolicy.PICKUP.equals(requested) || input.shippingQuoteId() != null) {
                throw new RetailConflictException("Invalid pickup fulfilment choice");
            }
        }
        return result;
    }

    /** Optional at quote time; required when the Member accepts a GHTK branch order. */
    /**
     * What is missing from a GHTK recipient, in words the Member can act on, or null when complete. Two-level address
     * (FE-001 V150): province and ward/commune are required, the district is not; a short street address such as
     * "Số 3" is valid.
     */
    private String recipientProblem(CheckoutDtos.RecipientAddressInput recipient) {
        if (recipient == null) return "Vui lòng chọn địa chỉ nhận hàng cho đơn giao hàng.";
        if (recipient.recipientName() == null || !recipient.recipientName().trim().matches("(?s).{1,100}")) {
            return "Địa chỉ nhận hàng thiếu tên người nhận.";
        }
        if (recipient.recipientPhone() == null || !PHONE.matcher(recipient.recipientPhone().replace(" ", "")).matches()) {
            return "Số điện thoại người nhận không hợp lệ (cần 10 số, ví dụ 0901234567).";
        }
        if (recipient.province() == null || recipient.province().isBlank()
            || recipient.ward() == null || recipient.ward().isBlank()) {
            return "Địa chỉ nhận hàng cần có Tỉnh/Thành phố và Phường/Xã.";
        }
        if (recipient.address() == null || !recipient.address().trim().matches("(?s).{1,500}")) {
            return "Địa chỉ nhận hàng thiếu số nhà, tên đường.";
        }
        return null;
    }

    /** Who delivers a delivery branch order, its fee, window (shop only) and the saved address it came from. */
    private record DeliveryChoice(String method, String quoteId, BigInteger charge, String window,
                                  edu.fpt.sep490_g22.ppswbs_backend.features.accountmanagement.facade.MemberAddressSnapshot address) { }

    private BenefitSelection selection(CheckoutDtos.BenefitSelection input) {
        try {
            if (input == null || input.choice() == null || input.requestedPoints() == null
                || !input.requestedPoints().matches("^(0|[1-9][0-9]{0,18})$")) {
                throw new IllegalArgumentException("Invalid benefit selection");
            }
            return new BenefitSelection(SelectionChoice.valueOf(input.choice()), input.voucherCode(),
                new BigInteger(input.requestedPoints()));
        } catch (IllegalArgumentException | LoyaltyException exception) {
            throw new RetailConflictException("Benefit selection is invalid");
        }
    }
}
