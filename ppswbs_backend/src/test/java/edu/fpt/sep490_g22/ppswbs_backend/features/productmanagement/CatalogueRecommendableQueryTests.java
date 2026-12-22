package edu.fpt.sep490_g22.ppswbs_backend.features.productmanagement;

import edu.fpt.sep490_g22.ppswbs_backend.features.productmanagement.facade.CatalogueSalesException;
import edu.fpt.sep490_g22.ppswbs_backend.features.productmanagement.facade.CatalogueSalesException.Reason;
import edu.fpt.sep490_g22.ppswbs_backend.features.productmanagement.facade.RecommendableQuery;
import edu.fpt.sep490_g22.ppswbs_backend.features.productmanagement.facade.RecommendableQuery.Ordering;
import org.assertj.core.api.ThrowableAssert;
import org.junit.jupiter.api.Test;

import java.util.ArrayList;
import java.util.Arrays;
import java.util.List;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;

/** 015 T007 (unit): bounds and defaults of the FE-15 query of {@code CatalogueSalesFacade#listRecommendable}. */
class CatalogueRecommendableQueryTests {

    @Test
    void limitMustBeFromOneToFifty() {
        assertThat(new RecommendableQuery(List.of(), List.of(), Ordering.NEWEST, 1).limit()).isEqualTo(1);
        assertThat(new RecommendableQuery(List.of(), List.of(), Ordering.NEWEST, 50).limit()).isEqualTo(50);
        assertInvalid(() -> new RecommendableQuery(List.of(), List.of(), Ordering.NEWEST, 0));
        assertInvalid(() -> new RecommendableQuery(List.of(), List.of(), Ordering.NEWEST, 51));
        assertInvalid(() -> new RecommendableQuery(List.of(), List.of(), Ordering.NEWEST, -1));
    }

    @Test
    void orderingIsRequiredAndIdsMustNotBeNull() {
        assertInvalid(() -> new RecommendableQuery(List.of(), List.of(), null, 8));
        assertInvalid(() -> new RecommendableQuery(Arrays.asList(1L, null), List.of(), Ordering.NEWEST, 8));
        assertInvalid(() -> new RecommendableQuery(List.of(), Arrays.asList(null, 2L), Ordering.NEWEST, 8));
    }

    @Test
    void nullCollectionsMeanEmptyAndInputIsCopied() {
        RecommendableQuery any = new RecommendableQuery(null, null, Ordering.NEWEST, 8);
        assertThat(any.categoryIds()).isEmpty();
        assertThat(any.excludeProductIds()).isEmpty();

        List<Long> categories = new ArrayList<>(List.of(3L, 3L, 4L));
        RecommendableQuery query = new RecommendableQuery(categories, List.of(9L), Ordering.NEWEST, 8);
        categories.add(5L);
        assertThat(query.categoryIds()).containsExactlyInAnyOrder(3L, 4L);
        assertThat(query.excludeProductIds()).containsExactly(9L);
    }

    private static void assertInvalid(ThrowableAssert.ThrowingCallable call) {
        assertThatThrownBy(call).isInstanceOfSatisfying(CatalogueSalesException.class,
                error -> assertThat(error.reason()).isEqualTo(Reason.INVALID_REQUEST));
    }
}
