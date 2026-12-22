package edu.fpt.sep490_g22.ppswbs_backend.features.productmanagement.facade;

import java.util.Objects;

/**
 * Category of one product for FE-15 interest scoring (contracts/facade-extensions.md of 015).
 * {@code published} is true when the product is publicly eligible right now (published, not deleted, active
 * category, a READY image and an applied price), that is when the public detail page shows it. A hidden or
 * soft-deleted product is still reported, with {@code published = false}, so past purchases keep their category.
 */
public record ProductCategoryRef(long productId, long categoryId, String productName, boolean published) {

    public ProductCategoryRef {
        Objects.requireNonNull(productName, "productName");
    }
}
