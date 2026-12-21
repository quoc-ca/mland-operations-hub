package edu.fpt.sep490_g22.ppswbs_backend.features.readyringsales;

import edu.fpt.sep490_g22.ppswbs_backend.features.accountmanagement.facade.AccountFacade;
import edu.fpt.sep490_g22.ppswbs_backend.features.accountmanagement.facade.CommuneType;
import edu.fpt.sep490_g22.ppswbs_backend.features.accountmanagement.facade.MemberAddressSnapshot;
import edu.fpt.sep490_g22.ppswbs_backend.features.loyaltypromotion.facade.*;
import edu.fpt.sep490_g22.ppswbs_backend.features.productmanagement.facade.*;
import edu.fpt.sep490_g22.ppswbs_backend.features.readyringsales.dao.*;
import edu.fpt.sep490_g22.ppswbs_backend.features.readyringsales.dto.CheckoutDtos;
import edu.fpt.sep490_g22.ppswbs_backend.features.readyringsales.entity.*;
import edu.fpt.sep490_g22.ppswbs_backend.features.readyringsales.facade.RetailCheckoutPorts;
import edu.fpt.sep490_g22.ppswbs_backend.features.readyringsales.facade.RetailShippingQuotePort;
import edu.fpt.sep490_g22.ppswbs_backend.features.readyringsales.service.*;
import org.junit.jupiter.api.Test;
import org.springframework.test.util.ReflectionTestUtils;

import java.math.BigDecimal;
import java.math.BigInteger;
import java.time.Instant;
import java.util.List;
import java.util.Optional;

import static org.assertj.core.api.Assertions.*;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.ArgumentMatchers.eq;
import static org.mockito.Mockito.*;

/** Session 2026-12-09 checkout rules: FR-08-053 (who delivers), 056 (flat fee), 057 (GHTK limit), 058 (window). */
class RetailDeliveryCheckoutTest {
    private static final long BRANCH = 10L;
    private final RetailCartRepository carts = mock(RetailCartRepository.class);
    private final RetailCheckoutQuoteRepository quotes = mock(RetailCheckoutQuoteRepository.class);
    private final CatalogueSalesFacade catalogue = mock(CatalogueSalesFacade.class);
    private final LoyaltyFacade loyalty = mock(LoyaltyFacade.class);
    private final RetailShippingQuotePort shippingQuotes = mock(RetailShippingQuotePort.class);
    private final AccountFacade accounts = mock(AccountFacade.class);
    private final RetailDeliveryZoneService zones = mock(RetailDeliveryZoneService.class);
    private final RetailDeliveryPolicy policy = new RetailDeliveryPolicy(accounts, zones, 30000);
    private final RetailCheckoutQuotePreviewService service =
        new RetailCheckoutQuotePreviewService(carts, quotes, catalogue, loyalty, shippingQuotes, policy);

    // --- preview -------------------------------------------------------------------------------------------------

    @Test
    void innerCityAddressBecomesShopDeliveryWithFlatFeeDefaultWindowAndNoGhtkCall() {
        catalogue(100, 2);
        innerCity(true);
        benefits(200);

        var result = service.preview(1L, preview(delivery(null, null)));

        assertThat(result.shippingTotal()).isEqualTo("30000");
        assertThat(result.payableAmount()).isEqualTo("30200");
        var branch = savedQuote().getBranches().getFirst();
        assertThat(branch.getFulfilmentMethod()).isEqualTo("SHOP_DELIVERY");
        assertThat(branch.getShippingQuoteId()).isNull();
        assertThat(branch.getShippingCharge()).isEqualTo(BigInteger.valueOf(30000));
        assertThat(branch.getDeliveryWindow()).isEqualTo("ANY_TIME");
        assertThat(branch.getRecipientAddressId()).isEqualTo(7L);
        assertThat(branch.getRecipientProvinceCode()).isEqualTo("HN");
        assertThat(branch.getRecipientCommuneCode()).isEqualTo("00001");
        verifyNoInteractions(shippingQuotes);
        // The fee is outside the discount base, as the GHTK fee (FR-08-056, FR-08-035).
        var context = org.mockito.ArgumentCaptor.forClass(TrustedSourceContext.class);
        verify(loyalty).previewBenefits(context.capture(), any());
        assertThat(context.getValue().shippingAmount()).isEqualTo(BigInteger.valueOf(30000));
    }

    @Test
    void shopDeliveryKeepsTheChosenOfficeHoursWindow() {
        catalogue(100, 2);
        innerCity(true);
        benefits(200);
        service.preview(1L, preview(delivery(null, "OFFICE_HOURS")));
        assertThat(savedQuote().getBranches().getFirst().getDeliveryWindow()).isEqualTo("OFFICE_HOURS");
    }

    @Test
    void unknownWindowIsRefused() {
        catalogue(100, 2);
        innerCity(true);
        assertThatThrownBy(() -> service.preview(1L, preview(delivery(null, "NIGHT"))))
            .isInstanceOf(RetailConflictException.class).hasMessageContaining("Khung giờ giao");
        verifyNoInteractions(quotes, loyalty);
    }

    @Test
    void ghtkQuoteIdForAnInnerCityAddressMeansTheZoneChanged() {
        catalogue(100, 2);
        innerCity(true);
        assertThatThrownBy(() -> service.preview(1L, preview(delivery("ghtk-1", null))))
            .isInstanceOfSatisfying(RetailConflictException.class,
                exception -> assertThat(exception.code()).isEqualTo("RETAIL_DELIVERY_METHOD_CHANGED"));
        verifyNoInteractions(quotes, loyalty, shippingQuotes);
    }

    @Test
    void outOfZoneAddressUsesTheGhtkQuoteAndHasNoWindow() {
        catalogue(100, 2);
        innerCity(false);
        benefits(200);
        ghtkQuote("ghtk-1", 42000);

        var result = service.preview(1L, preview(delivery("ghtk-1", "OFFICE_HOURS")));

        assertThat(result.shippingTotal()).isEqualTo("42000");
        var branch = savedQuote().getBranches().getFirst();
        assertThat(branch.getFulfilmentMethod()).isEqualTo("GHTK");
        assertThat(branch.getShippingQuoteId()).isEqualTo("ghtk-1");
        assertThat(branch.getDeliveryWindow()).isNull();
    }

    @Test
    void outOfZoneWithoutGhtkQuoteIsRefused() {
        catalogue(100, 2);
        innerCity(false);
        assertThatThrownBy(() -> service.preview(1L, preview(delivery(null, null))))
            .isInstanceOf(RetailConflictException.class).hasMessageContaining("Chưa có phí giao hàng GHTK");
    }

    @Test
    void shopDeliveryWindowForAnOutOfZoneAddressMeansTheZoneChanged() {
        catalogue(100, 2);
        innerCity(false);
        assertThatThrownBy(() -> service.preview(1L, preview(delivery(null, "ANY_TIME"))))
            .isInstanceOfSatisfying(RetailConflictException.class,
                exception -> assertThat(exception.code()).isEqualTo("RETAIL_DELIVERY_METHOD_CHANGED"));
        verifyNoInteractions(quotes, loyalty, shippingQuotes);
    }

    @Test
    void outOfZoneGoodsOverTwentyMillionArePickupOnly() {
        catalogue(10_000_001, 2);
        innerCity(false);
        assertThatThrownBy(() -> service.preview(1L, preview(delivery("ghtk-1", null))))
            .isInstanceOfSatisfying(RetailConflictException.class,
                exception -> assertThat(exception.code()).isEqualTo("RETAIL_DELIVERY_PICKUP_ONLY"));
        verifyNoInteractions(shippingQuotes, quotes, loyalty);
    }

    @Test
    void outOfZoneGoodsOfExactlyTwentyMillionMayUseGhtk() {
        catalogue(10_000_000, 2);
        innerCity(false);
        benefits(20_000_000);
        ghtkQuote("ghtk-1", 42000);
        service.preview(1L, preview(delivery("ghtk-1", null)));
        assertThat(savedQuote().getBranches().getFirst().getFulfilmentMethod()).isEqualTo("GHTK");
    }

    @Test
    void innerCityHasNoValueLimit() {
        catalogue(50_000_000, 1);
        innerCity(true);
        benefits(50_000_000);
        service.preview(1L, preview(delivery(null, null)));
        assertThat(savedQuote().getBranches().getFirst().getFulfilmentMethod()).isEqualTo("SHOP_DELIVERY");
    }

    @Test
    void deliveryCannotBePaidInCashAtTheCounter() {
        when(carts.findByMemberAccountId(1L)).thenReturn(Optional.of(cart(2)));
        var request = new CheckoutDtos.BenefitPreviewRequest(new CheckoutDtos.BenefitSelection("NONE", null, "0"),
            List.of(delivery(null, null)), null, "CASH_AT_COUNTER");
        assertThatThrownBy(() -> service.preview(1L, request))
            .isInstanceOf(RetailConflictException.class).hasMessageContaining("store pickup");
    }

    @Test
    void recipientWithoutSavedAddressIsRefused() {
        catalogue(100, 2);
        var noId = new CheckoutDtos.RecipientAddressInput("12 Ly Thuong Kiet", "Ha Noi", null, "Cua Nam",
            "Nguyen Van A", "0901234567", null);
        assertThatThrownBy(() -> service.preview(1L, preview(new CheckoutDtos.BranchOrderCheckoutInput(
            BRANCH, "DELIVERY", null, noId, null))))
            .isInstanceOfSatisfying(RetailConflictException.class,
                exception -> assertThat(exception.code()).isEqualTo("RETAIL_ADDRESS_REQUIRED"));
    }

    @Test
    void recipientThatDiffersFromTheSavedAddressIsRefused() {
        catalogue(100, 2);
        savedAddress();
        var edited = new CheckoutDtos.RecipientAddressInput("12 Ly Thuong Kiet", "Ha Noi", null, "Phuong Khac",
            "Nguyen Van A", "0901234567", 7L);
        assertThatThrownBy(() -> service.preview(1L, preview(new CheckoutDtos.BranchOrderCheckoutInput(
            BRANCH, "DELIVERY", null, edited, null))))
            .isInstanceOfSatisfying(RetailConflictException.class,
                exception -> assertThat(exception.code()).isEqualTo("RETAIL_ADDRESS_CHANGED"));
        verify(zones, never()).isInnerCity(any(), any(), any());
    }

    @Test
    void addressNoLongerInTheAddressBookIsRefused() {
        catalogue(100, 2);
        when(accounts.findShippingAddressById(any(), eq(7L))).thenReturn(Optional.empty());
        assertThatThrownBy(() -> service.preview(1L, preview(delivery(null, null))))
            .isInstanceOfSatisfying(RetailConflictException.class,
                exception -> assertThat(exception.code()).isEqualTo("RETAIL_ADDRESS_CHANGED"));
    }

    // --- shipping quote ------------------------------------------------------------------------------------------

    @Test
    void shippingQuoteForInnerCityAnswersShopDeliveryWithoutCallingGhtk() {
        catalogue(100, 2);
        innerCity(true);
        var view = service.quoteShipping(1L, new CheckoutDtos.ShippingQuoteRequest(BRANCH, recipient(), null));
        assertThat(view.method()).isEqualTo("SHOP_DELIVERY");
        assertThat(view.deliveryFee()).isEqualTo("30000");
        assertThat(view.quoteId()).isNull();
        assertThat(view.deliveryAvailable()).isTrue();
        verifyNoInteractions(shippingQuotes);
    }

    @Test
    void shippingQuoteOverTheLimitAnswersPickupOnlyWithoutCallingGhtk() {
        catalogue(20_000_001, 1);
        innerCity(false);
        var view = service.quoteShipping(1L, new CheckoutDtos.ShippingQuoteRequest(BRANCH, recipient(), null));
        assertThat(view.method()).isEqualTo("PICKUP_ONLY");
        assertThat(view.reason()).isEqualTo("GOODS_VALUE_OVER_GHTK_LIMIT");
        assertThat(view.deliveryAvailable()).isFalse();
        verifyNoInteractions(shippingQuotes);
    }

    @Test
    void shippingQuoteOutOfZoneAsksGhtk() {
        catalogue(100, 2);
        innerCity(false);
        when(shippingQuotes.quote(any(), any(), any(), any())).thenReturn(new RetailCheckoutPorts.ShippingQuote(
            "ghtk-1", BRANCH, new BigDecimal("42000"), Instant.now().plusSeconds(600)));
        var view = service.quoteShipping(1L, new CheckoutDtos.ShippingQuoteRequest(BRANCH, recipient(), null));
        assertThat(view.method()).isEqualTo("GHTK");
        assertThat(view.quoteId()).isEqualTo("ghtk-1");
        assertThat(view.reason()).isNull();
    }

    @Test
    void shippingQuoteWhenGhtkCannotDeliverAnswersPickupOnly() {
        catalogue(100, 2);
        innerCity(false);
        when(shippingQuotes.quote(any(), any(), any(), any())).thenReturn(new RetailCheckoutPorts.ShippingQuote(
            null, BRANCH, BigDecimal.ZERO, Instant.now().plusSeconds(600), false, "GHTK does not deliver here"));
        var view = service.quoteShipping(1L, new CheckoutDtos.ShippingQuoteRequest(BRANCH, recipient(), null));
        assertThat(view.method()).isEqualTo("PICKUP_ONLY");
        assertThat(view.reason()).isEqualTo("GHTK_UNAVAILABLE");
    }

    // --- acceptance ----------------------------------------------------------------------------------------------

    @Test
    void acceptanceRefusesWhenTheZoneChangedSincePreview() {
        var quote = deliveryQuote("SHOP_DELIVERY", null, "ANY_TIME", 200);
        innerCity(false);
        assertThatThrownBy(() -> policy.requireSameMethodsAtAcceptance(quote))
            .isInstanceOfSatisfying(RetailConflictException.class,
                exception -> assertThat(exception.code()).isEqualTo("RETAIL_DELIVERY_METHOD_CHANGED"));
    }

    @Test
    void acceptanceKeepsAnUnchangedMethodAndIgnoresPickup() {
        var shop = deliveryQuote("SHOP_DELIVERY", null, "ANY_TIME", 200);
        innerCity(true);
        assertThatCode(() -> policy.requireSameMethodsAtAcceptance(shop)).doesNotThrowAnyException();
        var ghtk = deliveryQuote("GHTK", "ghtk-1", null, 20_000_000);
        innerCity(false);
        assertThatCode(() -> policy.requireSameMethodsAtAcceptance(ghtk)).doesNotThrowAnyException();
    }

    // FR-08-096, Session 2026-12-21: the branch's own inner-city fee.
    @Test
    void theBranchFeeSetByItsManagerIsQuotedAndCharged() {
        catalogue(100, 2);
        innerCity(true);
        benefits(200);
        when(zones.storedShopDeliveryFee(BRANCH)).thenReturn(Optional.of(0L));

        assertThat(service.quoteShipping(1L, new CheckoutDtos.ShippingQuoteRequest(BRANCH, recipient(), null)).deliveryFee())
            .isEqualTo("0");
        var result = service.preview(1L, preview(delivery(null, null)));

        assertThat(result.shippingTotal()).isEqualTo("0");
        assertThat(savedQuote().getBranches().getFirst().getShippingCharge()).isEqualTo(BigInteger.ZERO);
        // Custom orders keep the system fee (Session 2026-12-21).
        assertThat(policy.shopDeliveryFee()).isEqualTo(BigInteger.valueOf(30000));
    }

    @Test
    void acceptanceRefusesWhenTheBranchFeeChangedSincePreview() {
        var quote = deliveryQuote("SHOP_DELIVERY", null, "ANY_TIME", 200);
        innerCity(true);
        when(zones.storedShopDeliveryFee(BRANCH)).thenReturn(Optional.of(45_000L));
        assertThatThrownBy(() -> policy.requireSameMethodsAtAcceptance(quote))
            .isInstanceOfSatisfying(RetailConflictException.class,
                exception -> assertThat(exception.code()).isEqualTo("RETAIL_DELIVERY_FEE_CHANGED"));
        when(zones.storedShopDeliveryFee(BRANCH)).thenReturn(Optional.of(30_000L));
        assertThatCode(() -> policy.requireSameMethodsAtAcceptance(quote)).doesNotThrowAnyException();
    }

    @Test
    void acceptanceRefusesAGhtkBranchOverTheLimit() {
        var quote = deliveryQuote("GHTK", "ghtk-1", null, 20_000_001);
        innerCity(false);
        assertThatThrownBy(() -> policy.requireSameMethodsAtAcceptance(quote))
            .isInstanceOfSatisfying(RetailConflictException.class,
                exception -> assertThat(exception.code()).isEqualTo("RETAIL_DELIVERY_PICKUP_ONLY"));
    }

    @Test
    void choiceMatchesOnlyTheSameMethodAddressAndWindow() {
        var branch = deliveryQuote("SHOP_DELIVERY", null, "OFFICE_HOURS", 200).getBranches().getFirst();
        assertThat(RetailCheckoutQuoteValidator.choiceMatchesBranch(delivery(null, "OFFICE_HOURS"), branch)).isTrue();
        // The earlier GHTK value is read as delivery.
        assertThat(RetailCheckoutQuoteValidator.choiceMatchesBranch(new CheckoutDtos.BranchOrderCheckoutInput(
            BRANCH, "GHTK", null, recipient(), "OFFICE_HOURS"), branch)).isTrue();
        assertThat(RetailCheckoutQuoteValidator.choiceMatchesBranch(delivery(null, "ANY_TIME"), branch)).isFalse();
        assertThat(RetailCheckoutQuoteValidator.choiceMatchesBranch(delivery(null, null), branch)).isFalse();
        assertThat(RetailCheckoutQuoteValidator.choiceMatchesBranch(
            new CheckoutDtos.BranchOrderCheckoutInput(BRANCH, "PICKUP", null), branch)).isFalse();
        var otherAddress = new CheckoutDtos.RecipientAddressInput("12 Ly Thuong Kiet", "Ha Noi", null, "Cua Nam",
            "Nguyen Van A", "0901234567", 8L);
        assertThat(RetailCheckoutQuoteValidator.choiceMatchesBranch(new CheckoutDtos.BranchOrderCheckoutInput(
            BRANCH, "DELIVERY", null, otherAddress, "OFFICE_HOURS"), branch)).isFalse();
    }

    @Test
    void deliveryWindowBelongsToShopDeliveryOnly() {
        var checkout = new GroupedCheckout(1L, "key", 1L, BigDecimal.TEN, BigDecimal.ZERO, BigDecimal.ZERO);
        var shop = new RetailOrder(checkout, BRANCH, "SHOP_DELIVERY", BigDecimal.TEN, new BigDecimal("30000"), BigDecimal.ZERO);
        assertThatThrownBy(() -> shop.useDeliveryWindow(null)).isInstanceOf(IllegalArgumentException.class);
        shop.useDeliveryWindow("ANY_TIME");
        assertThat(shop.getDeliveryWindow()).isEqualTo("ANY_TIME");
        assertThat(shop.getFulfilmentState()).isEqualTo("SHIPMENT_PENDING");
        var ghtk = new RetailOrder(checkout, BRANCH, "GHTK", BigDecimal.TEN, BigDecimal.ONE, BigDecimal.ZERO);
        assertThatThrownBy(() -> ghtk.useDeliveryWindow("ANY_TIME")).isInstanceOf(IllegalArgumentException.class);
        assertThatCode(() -> ghtk.useDeliveryWindow(null)).doesNotThrowAnyException();
    }

    @Test
    void buyNowQuotesTheChosenQuantityNotTheCartQuantity() {
        // The cart already holds 3; "Mua ngay" 1 is priced, checked against stock and quoted as 1 (FR-08-097).
        catalogue(100, 3);
        var cart = cart(3);
        ReflectionTestUtils.setField(cart.getLines().getFirst(), "id", "line-1");
        when(carts.findByMemberAccountId(1L)).thenReturn(Optional.of(cart));
        benefits(100);

        var result = service.preview(1L, new CheckoutDtos.BenefitPreviewRequest(new CheckoutDtos.BenefitSelection("NONE", null, "0"),
            List.of(new CheckoutDtos.BranchOrderCheckoutInput(BRANCH, "PICKUP", null)), List.of("line-1"), null, null, 1));

        assertThat(result.merchandiseSubtotal()).isEqualTo("100");
        assertThat(savedQuote().getBranches().getFirst().getItems()).singleElement()
            .satisfies(item -> assertThat(item.getQuantity()).isEqualTo(1));
        assertThat(cart.getLines().getFirst().getQuantity()).isEqualTo(3);
    }

    @Test
    void buyNowOverTheBranchStockIsRefused() {
        // The cart holds 1; "Mua ngay" 11 is more than the branch has (10).
        catalogue(100, 1);
        var cart = cart(1);
        ReflectionTestUtils.setField(cart.getLines().getFirst(), "id", "line-1");
        when(carts.findByMemberAccountId(1L)).thenReturn(Optional.of(cart));

        assertThatThrownBy(() -> service.preview(1L, new CheckoutDtos.BenefitPreviewRequest(new CheckoutDtos.BenefitSelection("NONE", null, "0"),
            List.of(new CheckoutDtos.BranchOrderCheckoutInput(BRANCH, "PICKUP", null)), List.of("line-1"), null, null, 11)))
            .isInstanceOf(RetailConflictException.class);
    }

    // --- fixtures ------------------------------------------------------------------------------------------------

    private RetailCheckoutQuote deliveryQuote(String method, String quoteId, String window, long subtotal) {
        Instant now = Instant.now();
        var quote = new RetailCheckoutQuote(1L, "cart-1", 1L, "NONE", null, BigInteger.ZERO, "digest", "VND",
            BigInteger.valueOf(subtotal), BigInteger.valueOf(30000), BigInteger.ZERO, BigInteger.ZERO,
            BigInteger.valueOf(subtotal + 30000), now, now.plusSeconds(900));
        var branch = new RetailCheckoutQuoteBranch(quote, BRANCH, method, quoteId, BigInteger.valueOf(30000),
            BigInteger.valueOf(subtotal));
        var recipient = recipient();
        branch.setRecipientSnapshot(recipient.recipientName(), recipient.recipientPhone(), recipient.address(),
            recipient.province(), recipient.district(), recipient.ward());
        branch.setDeliverySource(7L, "HN", "00001", window);
        quote.addBranch(branch);
        return quote;
    }

    private CheckoutDtos.RecipientAddressInput recipient() {
        return new CheckoutDtos.RecipientAddressInput("12 Ly Thuong Kiet", "Ha Noi", null, "Cua Nam",
            "Nguyen Van A", "0901234567", 7L);
    }

    private CheckoutDtos.BranchOrderCheckoutInput delivery(String quoteId, String window) {
        return new CheckoutDtos.BranchOrderCheckoutInput(BRANCH, "DELIVERY", quoteId, recipient(), window);
    }

    private CheckoutDtos.BenefitPreviewRequest preview(CheckoutDtos.BranchOrderCheckoutInput choice) {
        return new CheckoutDtos.BenefitPreviewRequest(new CheckoutDtos.BenefitSelection("NONE", null, "0"), List.of(choice));
    }

    private void savedAddress() {
        when(accounts.findShippingAddressById(any(), eq(7L))).thenReturn(Optional.of(new MemberAddressSnapshot(7L,
            "Nguyen Van A", "0901234567", "HN", "Ha Noi", "00001", "Cua Nam", CommuneType.WARD,
            "12 Ly Thuong Kiet", "VN-2026-V1", null, 1L)));
    }

    private void innerCity(boolean inside) {
        savedAddress();
        when(zones.isInnerCity(BRANCH, "HN", "00001")).thenReturn(inside);
    }

    private void catalogue(long unitPrice, int quantity) {
        when(carts.findByMemberAccountId(1L)).thenReturn(Optional.of(cart(quantity)));
        when(catalogue.readBranchSaleFacts(List.of(new BranchVariant(101L, BRANCH)))).thenReturn(List.of(
            new BranchCartSaleFact(101L, BRANCH, 5L, "Ring", "SKU", 10, BigInteger.valueOf(unitPrice), "VND", true,
                BigInteger.TEN, true)));
    }

    private void ghtkQuote(String id, long fee) {
        when(shippingQuotes.requireValidQuote(any(), any(), eq(id), any(), any())).thenReturn(new RetailCheckoutPorts.ShippingQuote(
            id, BRANCH, new BigDecimal(fee), Instant.now().plusSeconds(600)));
    }

    private void benefits(long gross) {
        BigInteger amount = BigInteger.valueOf(gross);
        when(loyalty.previewBenefits(any(), any())).thenReturn(new BenefitPreview(amount, amount, BigInteger.ZERO, amount,
            BigInteger.ZERO, BigInteger.ZERO, BigInteger.ZERO, BigInteger.ZERO, BigInteger.ZERO, amount, amount,
            null, null, null, 1L, true, List.of(), "digest"));
        when(quotes.saveAndFlush(any())).thenAnswer(invocation -> invocation.getArgument(0));
    }

    private RetailCheckoutQuote savedQuote() {
        var captor = org.mockito.ArgumentCaptor.forClass(RetailCheckoutQuote.class);
        verify(quotes).saveAndFlush(captor.capture());
        return captor.getValue();
    }

    private RetailCart cart(int quantity) {
        RetailCart cart = new RetailCart(1L);
        ReflectionTestUtils.setField(cart, "id", "cart-1");
        ReflectionTestUtils.setField(cart, "version", 1L);
        cart.addLine(101L, BRANCH, quantity);
        return cart;
    }
}
