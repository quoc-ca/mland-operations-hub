package edu.fpt.sep490_g22.ppswbs_backend.features.readyringsales.service;

import edu.fpt.sep490_g22.ppswbs_backend.features.productmanagement.facade.BranchVariant;
import edu.fpt.sep490_g22.ppswbs_backend.features.readyringsales.entity.CartLine;
import edu.fpt.sep490_g22.ppswbs_backend.features.readyringsales.entity.RetailCart;

import java.util.HashMap;
import java.util.HashSet;
import java.util.List;
import java.util.Map;
import java.util.Set;

/**
 * Resolves the cart lines a Member ticked for checkout. Only the selected lines are priced,
 * held and ordered; unselected lines stay in the cart untouched.
 */
final class RetailCartSelection {
    static final int MAX_SELECTED_LINES = 50;
    /** Same bound as one cart line (AddCartLineRequest). */
    static final int MAX_BUY_NOW_QUANTITY = 99;

    private RetailCartSelection() { }

    /**
     * @param cartLineIds null keeps the legacy whole-cart checkout; otherwise every id must be a
     *                    distinct line of this cart and at least one id is required.
     */
    static List<CartLine> select(RetailCart cart, List<String> cartLineIds) {
        if (cartLineIds == null) return List.copyOf(cart.getLines());
        if (cartLineIds.isEmpty()) throw new RetailConflictException("Select at least one cart line to check out");
        if (cartLineIds.size() > MAX_SELECTED_LINES) throw new RetailConflictException("Too many cart lines selected");
        Set<String> requested = new HashSet<>();
        for (String id : cartLineIds) {
            if (id == null || id.isBlank() || !requested.add(id)) throw new RetailConflictException("Selected cart lines are invalid");
        }
        List<CartLine> selected = cart.getLines().stream().filter(line -> requested.contains(line.getId())).toList();
        if (selected.size() != requested.size()) {
            throw new RetailConflictException("Selected cart lines changed; reload the cart");
        }
        return selected;
    }

    /**
     * "Mua ngay" (FR-08-097, Session 2026-12-21): with {@code buyNowQuantity} exactly one cart line is checked out
     * with that quantity, whatever the cart holds for it; without it, the selected lines as they are in the cart.
     */
    static List<CartLine> select(RetailCart cart, List<String> cartLineIds, Integer buyNowQuantity) {
        if (buyNowQuantity == null) return select(cart, cartLineIds);
        if (cartLineIds == null || cartLineIds.size() != 1) throw new RetailConflictException("Selected cart lines are invalid");
        requireBuyNowQuantity(buyNowQuantity);
        return List.of(select(cart, cartLineIds).get(0).forBuyNow(buyNowQuantity));
    }

    static void requireBuyNowQuantity(int buyNowQuantity) {
        if (buyNowQuantity < 1 || buyNowQuantity > MAX_BUY_NOW_QUANTITY) {
            throw new RetailConflictException("Selected cart lines are invalid");
        }
    }

    /**
     * After an accepted checkout, takes the bought quantity off each checked-out line (by id); a line with nothing left
     * is removed. A whole-line checkout therefore removes the line, a "Mua ngay" of fewer than the cart holds leaves the
     * rest in the cart.
     */
    static void removeCheckedOut(RetailCart cart, List<CartLine> checkedOut) {
        Map<String, Integer> bought = new HashMap<>();
        checkedOut.forEach(line -> bought.merge(line.getId(), line.getQuantity(), Integer::sum));
        takeOff(cart, line -> bought.get(line.getId()));
    }

    /** The same, for an accepted quote whose items are keyed by variant and branch (one cart line per pair). */
    static void removeBought(RetailCart cart, Map<BranchVariant, Integer> bought) {
        takeOff(cart, line -> bought.get(new BranchVariant(line.getVariantId(), line.getLocationId())));
    }

    private static void takeOff(RetailCart cart, java.util.function.Function<CartLine, Integer> boughtOf) {
        cart.getLines().removeIf(line -> {
            Integer bought = boughtOf.apply(line);
            if (bought == null) return false;
            int left = line.getQuantity() - bought;
            if (left <= 0) return true;
            line.changeQuantity(left);
            return false;
        });
        cart.touch();
    }
}
