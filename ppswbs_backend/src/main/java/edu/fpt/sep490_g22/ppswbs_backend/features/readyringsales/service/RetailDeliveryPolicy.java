package edu.fpt.sep490_g22.ppswbs_backend.features.readyringsales.service;

import edu.fpt.sep490_g22.ppswbs_backend.features.accountmanagement.facade.AccountFacade;
import edu.fpt.sep490_g22.ppswbs_backend.features.accountmanagement.facade.AccountId;
import edu.fpt.sep490_g22.ppswbs_backend.features.accountmanagement.facade.MemberAddressSnapshot;
import edu.fpt.sep490_g22.ppswbs_backend.features.readyringsales.dto.CheckoutDtos;
import edu.fpt.sep490_g22.ppswbs_backend.features.readyringsales.entity.RetailCheckoutQuote;
import edu.fpt.sep490_g22.ppswbs_backend.features.readyringsales.entity.RetailCheckoutQuoteBranch;
import edu.fpt.sep490_g22.ppswbs_backend.features.readyringsales.entity.RetailDeliveryWindow;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.stereotype.Component;

import java.math.BigInteger;
import java.util.Locale;
import java.util.Objects;

/**
 * Delivery rules of Session 2026-12-09 shared by the shipping quote, the checkout preview and acceptance:
 * the Member chooses pickup or delivery, and the server derives who delivers from the selected saved address
 * (FR-08-053), prices a shop delivery at a flat fee (FR-08-056), keeps GHTK under its compensation limit
 * (FR-08-057) and reads the delivery window (FR-08-058).
 */
@Component
public class RetailDeliveryPolicy {
    public static final String PICKUP = "PICKUP";
    /** What the Member asks for; the server turns it into {@link #SHOP_DELIVERY} or {@link #GHTK}. */
    public static final String DELIVERY = "DELIVERY";
    public static final String SHOP_DELIVERY = "SHOP_DELIVERY";
    public static final String GHTK = "GHTK";
    /** Shipping quote answer when delivery is not possible for the branch order. */
    public static final String PICKUP_ONLY = "PICKUP_ONLY";
    public static final String REASON_OVER_GHTK_LIMIT = "GOODS_VALUE_OVER_GHTK_LIMIT";
    public static final String REASON_GHTK_UNAVAILABLE = "GHTK_UNAVAILABLE";
    /** GHTK's maximum compensation; exactly this amount is still allowed (FR-08-057). */
    public static final BigInteger GHTK_GOODS_VALUE_LIMIT = BigInteger.valueOf(20_000_000L);

    private final AccountFacade accounts;
    private final RetailDeliveryZoneService zones;
    private final BigInteger shopDeliveryFee;

    public RetailDeliveryPolicy(AccountFacade accounts, RetailDeliveryZoneService zones,
                                @Value("${retail.shop-delivery.fee:30000}") long shopDeliveryFee) {
        if (shopDeliveryFee <= 0) throw new IllegalStateException("retail.shop-delivery.fee must be positive");
        this.accounts = accounts; this.zones = zones; this.shopDeliveryFee = BigInteger.valueOf(shopDeliveryFee);
    }

    /** The system default fee (FR-08-056); custom orders keep it (Session 2026-12-21). */
    public BigInteger shopDeliveryFee() { return shopDeliveryFee; }

    /** FR-08-096: the fee the branch's Manager set, else the system default. */
    public BigInteger shopDeliveryFee(Long locationId) {
        return zones.storedShopDeliveryFee(locationId).map(BigInteger::valueOf).orElse(shopDeliveryFee);
    }

    /**
     * {@link #PICKUP} or {@link #DELIVERY}; the earlier {@code GHTK} value is read as delivery. Null for anything
     * else, so each caller answers with its own error.
     */
    public static String requestedMethod(String raw) {
        if (raw == null) return null;
        return switch (raw.trim().toUpperCase(Locale.ROOT)) {
            case PICKUP -> PICKUP;
            case DELIVERY, GHTK -> DELIVERY;
            default -> null;
        };
    }

    /** True when the Member's choice is the one a quote branch with this derived method was made for. */
    public static boolean choiceMatches(String requestedRaw, String derivedMethod) {
        String requested = requestedMethod(requestedRaw);
        if (PICKUP.equals(requested)) return PICKUP.equals(derivedMethod);
        return DELIVERY.equals(requested) && (SHOP_DELIVERY.equals(derivedMethod) || GHTK.equals(derivedMethod));
    }

    /** The window of a shop delivery, {@code ANY_TIME} when none was sent; null for an unknown value. */
    public static RetailDeliveryWindow windowOrNull(String raw) {
        if (raw == null || raw.isBlank()) return RetailDeliveryWindow.ANY_TIME;
        try {
            return RetailDeliveryWindow.valueOf(raw.trim().toUpperCase(Locale.ROOT));
        } catch (IllegalArgumentException exception) {
            return null;
        }
    }

    public static RetailDeliveryWindow requireWindow(String raw) {
        RetailDeliveryWindow window = windowOrNull(raw);
        if (window == null) throw new RetailConflictException("Khung giờ giao không hợp lệ. Chọn \"Bất kỳ lúc nào\" hoặc \"Giờ hành chính\".");
        return window;
    }

    /**
     * The Member's saved address that the recipient was taken from. The address must still be in the Member's
     * address book and the recipient sent by the browser must be that address unchanged, so the method is derived
     * from the very address the order is delivered to.
     */
    public MemberAddressSnapshot requireSavedAddress(Long memberId, CheckoutDtos.RecipientAddressInput recipient) {
        if (recipient == null || recipient.addressId() == null || recipient.addressId() <= 0) {
            throw new RetailConflictException("RETAIL_ADDRESS_REQUIRED", "Vui lòng chọn một địa chỉ đã lưu để giao hàng.");
        }
        MemberAddressSnapshot saved = accounts.findShippingAddressById(AccountId.of(memberId), recipient.addressId())
            .orElseThrow(() -> new RetailConflictException("RETAIL_ADDRESS_CHANGED",
                "Địa chỉ nhận hàng không còn trong sổ địa chỉ. Vui lòng chọn lại địa chỉ."));
        if (!same(saved.recipientName(), recipient.recipientName()) || !same(saved.phoneNumber(), recipient.recipientPhone())
            || !same(saved.provinceName(), recipient.province()) || !same(saved.communeName(), recipient.ward())
            || !same(saved.detailAddress(), recipient.address())
            || saved.provinceCode() == null || saved.communeCode() == null) {
            throw new RetailConflictException("RETAIL_ADDRESS_CHANGED",
                "Địa chỉ nhận hàng vừa được sửa trong sổ địa chỉ. Vui lòng chọn lại địa chỉ.");
        }
        return saved;
    }

    /** {@link #SHOP_DELIVERY} inside the branch's inner-city wards, otherwise {@link #GHTK} (FR-08-053). */
    public String deliveryMethod(Long locationId, String provinceCode, String communeCode) {
        return zones.isInnerCity(locationId, provinceCode, communeCode) ? SHOP_DELIVERY : GHTK;
    }

    /**
     * The method is derived again at acceptance from the address codes the quote was made for (FR-08-053): a change of
     * the branch's inner-city wards since the preview sends the Member back to review the fee. A GHTK branch order is
     * also held to the goods-value limit again (FR-08-057). The accepted method is then frozen on the order.
     */
    public void requireSameMethodsAtAcceptance(RetailCheckoutQuote quote) {
        for (RetailCheckoutQuoteBranch branch : quote.getBranches()) {
            String method = branch.getFulfilmentMethod();
            if (PICKUP.equals(method)) continue;
            if (branch.getRecipientProvinceCode() == null || branch.getRecipientCommuneCode() == null
                || !method.equals(deliveryMethod(branch.getLocationId(), branch.getRecipientProvinceCode(),
                    branch.getRecipientCommuneCode()))) {
                throw methodChanged();
            }
            // FR-08-096: the Member pays the fee shown; a Manager change since the preview sends them back to review it.
            if (SHOP_DELIVERY.equals(method) && (branch.getShippingCharge() == null
                || branch.getShippingCharge().compareTo(shopDeliveryFee(branch.getLocationId())) != 0)) {
                throw feeChanged();
            }
            if (GHTK.equals(method) && overGhtkLimit(branch.getSubtotal())) throw pickupOnly();
        }
    }

    public static boolean overGhtkLimit(BigInteger goodsValue) {
        return goodsValue != null && goodsValue.compareTo(GHTK_GOODS_VALUE_LIMIT) > 0;
    }

    public static RetailConflictException pickupOnly() {
        return new RetailConflictException("RETAIL_DELIVERY_PICKUP_ONLY",
            "Đơn của chi nhánh này trên 20.000.000đ và địa chỉ ngoài vùng nội thành nên không giao qua GHTK được. Vui lòng chọn nhận tại cửa hàng.");
    }

    public static RetailConflictException feeChanged() {
        return new RetailConflictException("RETAIL_DELIVERY_FEE_CHANGED",
            "Phí giao nội thành của chi nhánh vừa thay đổi. Xem lại phí giao rồi bấm Đặt hàng.");
    }

    public static RetailConflictException methodChanged() {
        return new RetailConflictException("RETAIL_DELIVERY_METHOD_CHANGED",
            "Cách giao hàng của chi nhánh vừa thay đổi. Xem lại phí giao rồi bấm Đặt hàng.");
    }

    private static boolean same(String saved, String sent) {
        return Objects.equals(saved == null ? null : saved.strip(), sent == null ? null : sent.strip());
    }
}
