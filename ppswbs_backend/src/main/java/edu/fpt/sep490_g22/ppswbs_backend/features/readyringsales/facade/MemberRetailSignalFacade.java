package edu.fpt.sep490_g22.ppswbs_backend.features.readyringsales.facade;

import java.time.Instant;
import java.util.List;
import java.util.Objects;

/**
 * Read-only retail signals of FE-08 for FE-15 personalized recommendations (015 contracts/facade-extensions.md).
 * Every method runs in a read-only transaction of FE-08 (or joins the caller's) and returns only variant IDs, times
 * and quantities: no order, cart, payment, address or member detail. "Paid" means a branch order whose payment state
 * is {@code PAID} (the same paid filter as FE-10 reporting), counted from its {@code paidAt}.
 */
public interface MemberRetailSignalFacade {

    /**
     * One line per order item of the Member's paid branch orders with {@code paidAt >= since}, oldest first
     * (then by variant ID). The quantity of the item is not reported.
     */
    List<PurchasedLine> paidLinesSince(long memberAccountId, Instant since);

    /**
     * Distinct variant IDs of every order item of the Member's paid branch orders, with no time bound, ascending. An
     * order cancelled after payment is no purchase (same filter as {@link #paidLinesSince}). FE-15 uses it only to
     * leave already-bought products out of the strip (015 FR-003, thinh 2026-12-14).
     */
    List<Long> purchasedVariantIds(long memberAccountId);

    /** The lines of the Member's current cart with the time each was added, oldest first (then by variant ID). */
    List<CartLineSignal> currentCartLines(long memberAccountId);

    /**
     * Sizes with the highest quantity sold in paid branch orders with {@code paidAt >= since}, over all Members,
     * quantity descending then variant ID ascending, at most {@code limit} ({@code limit >= 1}).
     */
    List<VariantSales> bestSellingVariants(Instant since, int limit);

    record PurchasedLine(long variantId, Instant paidAt) {
        public PurchasedLine {
            Objects.requireNonNull(paidAt, "paidAt");
        }
    }

    record CartLineSignal(long variantId, Instant addedAt) {
        public CartLineSignal {
            Objects.requireNonNull(addedAt, "addedAt");
        }
    }

    record VariantSales(long variantId, long quantity) {
    }
}
