package edu.fpt.sep490_g22.ppswbs_backend.features.readyringsales.service;

import edu.fpt.sep490_g22.ppswbs_backend.features.readyringsales.dao.RetailCartRepository;
import edu.fpt.sep490_g22.ppswbs_backend.features.readyringsales.dto.CartDtos;
import edu.fpt.sep490_g22.ppswbs_backend.features.readyringsales.entity.CartLine;
import edu.fpt.sep490_g22.ppswbs_backend.features.readyringsales.entity.RetailCart;
import edu.fpt.sep490_g22.ppswbs_backend.features.readyringsales.facade.RetailCataloguePort;
import lombok.RequiredArgsConstructor;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.util.List;
import java.math.BigInteger;

@Service
@RequiredArgsConstructor
public class CartService {

    private static final int MAX_CART_LINES = 50;
    private static final int MAX_VARIANT_QUANTITY = 99;

    private final RetailCartRepository cartRepository;
    private final RetailCataloguePort cataloguePort;

    @Transactional(readOnly = true)
    public CartDtos.RetailCartView getCart(Long memberAccountId) {
        return cartRepository.findByMemberAccountId(memberAccountId)
            .map(this::toView)
            .orElseGet(() -> new CartDtos.RetailCartView(0L, List.of()));
    }

    @Transactional
    public CartDtos.RetailCartView addLine(Long memberAccountId, CartDtos.AddCartLineRequest request) {
        ensureEligible(request.variantId(), request.locationId());
        RetailCart cart = cartRepository.findByMemberAccountId(memberAccountId)
            .orElseGet(() -> new RetailCart(memberAccountId));

        CartLine existingLine = cart.getLines().stream()
            .filter(line -> line.getVariantId().equals(request.variantId()) && line.getLocationId().equals(request.locationId()))
            .findFirst()
            .orElse(null);

        // FR-08-002: 1..99 per variant across all lines (every branch); availability below stays per branch.
        if (totalForVariant(cart, request.variantId()) + request.quantity() > MAX_VARIANT_QUANTITY) {
            throw new RetailConflictException("Variant quantity cannot exceed 99 across the cart");
        }
        int alreadyInCart = totalForVariantAtLocation(cart, request.variantId(), request.locationId());
        int requestedTotal = alreadyInCart + request.quantity();
        ensureAvailable(request.variantId(), request.locationId(), requestedTotal, alreadyInCart);

        if (existingLine == null) {
            if (cart.getLines().size() >= MAX_CART_LINES) {
                throw new RetailConflictException("Cart cannot contain more than 50 lines");
            }
            cart.addLine(request.variantId(), request.locationId(), request.quantity());
        } else {
            existingLine.changeQuantity(existingLine.getQuantity() + request.quantity());
            cart.touch();
        }
        return toView(cartRepository.save(cart));
    }

    @Transactional
    public CartDtos.RetailCartView updateLine(Long memberAccountId, String lineId, CartDtos.UpdateCartLineRequest request) {
        RetailCart cart = requireCart(memberAccountId);
        CartLine line = findOwnedLine(cart, lineId);
        int totalAfterUpdate = totalForVariantAtLocation(cart, line.getVariantId(), line.getLocationId())
            - line.getQuantity() + request.quantity();
        if (totalForVariant(cart, line.getVariantId()) - line.getQuantity() + request.quantity() > MAX_VARIANT_QUANTITY) {
            throw new RetailConflictException("Variant quantity cannot exceed 99 across the cart");
        }
        ensureAvailable(line.getVariantId(), line.getLocationId(), totalAfterUpdate,
            totalAfterUpdate - request.quantity());
        line.changeQuantity(request.quantity());
        cart.touch();
        return toView(cartRepository.save(cart));
    }

    @Transactional
    public void removeLine(Long memberAccountId, String lineId) {
        RetailCart cart = requireCart(memberAccountId);
        cart.removeLine(findOwnedLine(cart, lineId));
        cartRepository.save(cart);
    }

    private RetailCart requireCart(Long memberAccountId) {
        return cartRepository.findByMemberAccountId(memberAccountId)
            .orElseThrow(() -> new RetailNotFoundException("Retail cart does not exist"));
    }

    private CartLine findOwnedLine(RetailCart cart, String lineId) {
        return cart.getLines().stream()
            .filter(line -> line.getId().equals(lineId))
            .findFirst()
            .orElseThrow(() -> new RetailNotFoundException("Cart line does not exist"));
    }

    private int totalForVariant(RetailCart cart, Long variantId) {
        return cart.getLines().stream()
            .filter(line -> line.getVariantId().equals(variantId))
            .mapToInt(CartLine::getQuantity)
            .sum();
    }

    private int totalForVariantAtLocation(RetailCart cart, Long variantId, Long locationId) {
        return cart.getLines().stream()
            .filter(line -> line.getVariantId().equals(variantId) && line.getLocationId().equals(locationId))
            .mapToInt(CartLine::getQuantity)
            .sum();
    }

    private void ensureEligible(Long variantId, Long locationId) {
        if (!cataloguePort.isEligibleForCart(variantId, locationId)) {
            throw new RetailConflictException("Variant is not eligible for the selected location");
        }
    }

    private void ensureAvailable(Long variantId, Long locationId, int totalQuantity, int alreadyInCart) {
        var fact = cataloguePort.readCartProduct(variantId, locationId);
        if (fact == null) {
            throw new RetailIntegrationUnavailableException("Catalogue returned no variant facts");
        }
        if (!fact.saleEligible()) {
            throw new RetailConflictException("Variant is no longer available for sale");
        }
        try {
            if (fact.availableQuantity() == null) {
                throw new RetailIntegrationUnavailableException("Catalogue quantity is unavailable");
            }
            BigInteger available = new BigInteger(fact.availableQuantity());
            if (available.signum() < 0) {
                throw new RetailIntegrationUnavailableException("Catalogue quantity is invalid");
            }
            if (BigInteger.valueOf(totalQuantity).compareTo(available) > 0) {
                // A specific code when the cart already holds some: "Mua Ngay" then opens checkout with that line.
                throw alreadyInCart > 0
                    ? new RetailConflictException("RETAIL_CART_QUANTITY_LIMIT", availabilityMessage(available, alreadyInCart))
                    : new RetailConflictException(availabilityMessage(available, alreadyInCart));
            }
        } catch (NumberFormatException exception) {
            throw new RetailIntegrationUnavailableException("Catalogue quantity is invalid");
        }
    }

    /** Tells the Member why the quantity was refused, counting what is already in the cart at that branch. */
    static String availabilityMessage(BigInteger available, int alreadyInCart) {
        if (alreadyInCart <= 0) {
            return "Chi nhánh chỉ còn " + available + " sản phẩm này.";
        }
        return "Bạn đã có " + alreadyInCart + " sản phẩm này trong giỏ hàng. Không thể thêm số lượng đã chọn vào "
            + "giỏ hàng vì sẽ vượt quá số lượng còn tại chi nhánh (" + available + ").";
    }

    private CartDtos.RetailCartView toView(RetailCart cart) {
        var facts = new java.util.HashMap<VariantLocationKey, RetailCataloguePort.CartProductFact>();
        // Thinh, 2026-12-22: the newest line first, so its branch comes first too (the page groups by the first line of
        // each branch). A line added in this request has no creation time until the insert, so null sorts first.
        List<CartDtos.CartLineView> lines = cart.getLines().stream()
            .sorted(java.util.Comparator.comparing(CartLine::getCreatedAt,
                java.util.Comparator.nullsFirst(java.util.Comparator.<java.time.Instant>reverseOrder())))
            .map(line -> {
                var key = new VariantLocationKey(line.getVariantId(), line.getLocationId());
                var fact = facts.computeIfAbsent(key, selected -> cataloguePort.readCartProduct(selected.variantId(), selected.locationId()));
                if (fact == null) {
                    throw new RetailIntegrationUnavailableException("Catalogue returned no variant facts");
                }
                return new CartDtos.CartLineView(line.getId(), line.getVariantId(), line.getLocationId(), line.getQuantity(),
                    fact.productName(), fact.sku(), fact.size(), fact.indicativePrice(), fact.currency(),
                    fact.availableQuantity(), fact.saleEligible(), fact.productId());
            })
            .toList();
        return new CartDtos.RetailCartView(cart.getVersion() == null ? 0L : cart.getVersion(), lines);
    }

    private record VariantLocationKey(Long variantId, Long locationId) {}
}
