package edu.fpt.sep490_g22.ppswbs_backend.features.productmanagement.facade;

import java.time.Instant;
import java.util.List;
import java.util.Objects;

/**
 * Boundary copy of the public catalogue product (OpenAPI {@code PublicProduct} of FE-02): same field names and
 * nesting, so it serializes to the same JSON as {@code GET /api/v1/products/{id}}. Only public facts: IDs and
 * amounts are decimal strings, no holds, proposals or reviews. {@code availableQuantity} is display only.
 */
public record PublicProductCard(String id, String name, String description, Category category, List<Image> images,
                                List<Variant> variants, PriceRange priceRange, boolean canBuy, Instant createdAt) {

    public PublicProductCard {
        Objects.requireNonNull(id, "id");
        Objects.requireNonNull(name, "name");
        Objects.requireNonNull(category, "category");
        images = images == null ? List.of() : List.copyOf(images);
        variants = variants == null ? List.of() : List.copyOf(variants);
    }

    public record Category(String id, String name) {
    }

    /** {@code url} is the same-origin media endpoint. */
    public record Image(String id, String url, String altText, int position) {
    }

    public record Variant(String id, int size, String sku, String appliedPrice, String currency, boolean saleEnabled,
                          boolean canBuy, boolean assignedToBranches, List<VariantBranch> branches,
                          String availableQuantity) {

        public Variant {
            branches = branches == null ? List.of() : List.copyOf(branches);
        }
    }

    public record VariantBranch(String locationId, boolean canBuy, String availableQuantity) {
    }

    public record PriceRange(String minimum, String maximum, String currency) {
    }
}
