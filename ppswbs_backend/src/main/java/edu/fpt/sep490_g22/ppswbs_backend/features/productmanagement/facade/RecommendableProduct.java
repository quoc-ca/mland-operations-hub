package edu.fpt.sep490_g22.ppswbs_backend.features.productmanagement.facade;

import java.time.Instant;
import java.util.Objects;

/**
 * A product that is publicly eligible and can be bought at one or more branches right now (the public
 * {@code canBuy = true} rule), with the public card FE-15 shows (contracts/facade-extensions.md of 015).
 */
public record RecommendableProduct(long productId, long categoryId, Instant createdAt, PublicProductCard card) {

    public RecommendableProduct {
        Objects.requireNonNull(createdAt, "createdAt");
        Objects.requireNonNull(card, "card");
    }
}
