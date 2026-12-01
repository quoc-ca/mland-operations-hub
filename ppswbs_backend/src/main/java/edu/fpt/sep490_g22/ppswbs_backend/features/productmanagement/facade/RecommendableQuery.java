package edu.fpt.sep490_g22.ppswbs_backend.features.productmanagement.facade;

import java.util.Collection;
import java.util.Objects;
import java.util.Set;

/**
 * Query of {@link CatalogueSalesFacade#listRecommendable} (contracts/facade-extensions.md of 015).
 * An empty {@code categoryIds} means any category; {@code excludeProductIds} are left out of the result.
 * Null collections are read as empty. {@code limit} is 1..50. A null ordering, a null ID or a limit out of range
 * is {@code INVALID_REQUEST}.
 */
public record RecommendableQuery(Collection<Long> categoryIds, Collection<Long> excludeProductIds, Ordering ordering,
                                 int limit) {

    public static final int MIN_LIMIT = 1;
    public static final int MAX_LIMIT = 50;

    public enum Ordering {
        /** Newest product first (creation time descending, then product ID descending), as the public "newest" sort. */
        NEWEST
    }

    public RecommendableQuery {
        categoryIds = copy("categoryIds", categoryIds);
        excludeProductIds = copy("excludeProductIds", excludeProductIds);
        if (ordering == null) {
            throw new CatalogueSalesException(CatalogueSalesException.Reason.INVALID_REQUEST, "An ordering is required.");
        }
        if (limit < MIN_LIMIT || limit > MAX_LIMIT) {
            throw new CatalogueSalesException(CatalogueSalesException.Reason.INVALID_REQUEST,
                    "The limit must be between " + MIN_LIMIT + " and " + MAX_LIMIT + ".");
        }
    }

    private static Set<Long> copy(String name, Collection<Long> values) {
        if (values == null) {
            return Set.of();
        }
        if (values.stream().anyMatch(Objects::isNull)) {
            throw new CatalogueSalesException(CatalogueSalesException.Reason.INVALID_REQUEST,
                    name + " must not contain an empty ID.");
        }
        return Set.copyOf(values);
    }
}
