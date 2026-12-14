package edu.fpt.sep490_g22.ppswbs_backend.features.productmanagement;

import edu.fpt.sep490_g22.ppswbs_backend.features.productmanagement.dao.ProductCategoryRepository;
import edu.fpt.sep490_g22.ppswbs_backend.features.productmanagement.dao.PublicCatalogueQueryRepository;
import edu.fpt.sep490_g22.ppswbs_backend.features.productmanagement.dao.PublicCatalogueQueryRepository.CandidateRow;
import edu.fpt.sep490_g22.ppswbs_backend.features.productmanagement.service.CatalogueErrorCode;
import edu.fpt.sep490_g22.ppswbs_backend.features.productmanagement.service.CatalogueException;
import edu.fpt.sep490_g22.ppswbs_backend.features.productmanagement.service.PublicCatalogueProjection;
import edu.fpt.sep490_g22.ppswbs_backend.features.productmanagement.service.PublicCatalogueQueryService;
import edu.fpt.sep490_g22.ppswbs_backend.features.productmanagement.service.PublicCatalogueQueryService.Filter;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.mockito.ArgumentCaptor;

import java.math.BigInteger;
import java.time.Instant;
import java.util.List;
import java.util.stream.Collectors;
import java.util.stream.IntStream;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.Mockito.clearInvocations;
import static org.mockito.Mockito.mock;
import static org.mockito.Mockito.verify;
import static org.mockito.Mockito.when;

/**
 * Optional {@code preferredCategoryIds} of the public list (015 "for you" order on /products, thinh 2026-12-01):
 * with the default sort, products of the given categories come first in the given order, each group by name; an
 * explicit sort ignores it; unknown IDs are ignored; bad input is a validation error.
 */
class PublicCataloguePreferredCategoriesTest {

    private static final Instant T = Instant.parse("2026-11-01T00:00:00Z");

    private final PublicCatalogueQueryRepository queries = mock(PublicCatalogueQueryRepository.class);
    private final PublicCatalogueProjection projection = mock(PublicCatalogueProjection.class);
    private final ProductCategoryRepository categories = mock(ProductCategoryRepository.class);
    private PublicCatalogueQueryService service;

    @BeforeEach
    void setUp() {
        service = new PublicCatalogueQueryService(queries, projection, categories);
        // Category 1: "An" (1), "Binh" (2); category 2: "Cuc" (3), "Dao" (4); category 3: "Em" (5).
        when(queries.findCandidates(any())).thenReturn(List.of(
                row(1, "An", 1, 100), row(2, "Binh", 1, 300),
                row(3, "Cuc", 2, 200), row(4, "Dao", 2, 50),
                row(5, "Em", 3, 400)));
        when(projection.load(any())).thenReturn(List.of());
    }

    private static CandidateRow row(long id, String name, long category, long price) {
        return new CandidateRow(id, name, T.plusSeconds(id), category, id * 10, BigInteger.valueOf(price), true,
                BigInteger.ONE);
    }

    @SuppressWarnings("unchecked")
    private List<Long> order(Filter filter) {
        clearInvocations(projection);
        service.list(filter);
        ArgumentCaptor<List<Long>> ids = ArgumentCaptor.forClass(List.class);
        verify(projection).load(ids.capture());
        return ids.getValue();
    }

    private static Filter filter(String sort, String preferred) {
        return new Filter(null, null, null, null, null, sort, null, preferred, null);
    }

    @Test
    void withoutPreferenceTheDefaultIsNameOrder() {
        assertThat(order(filter(null, null))).containsExactly(1L, 2L, 3L, 4L, 5L);
        assertThat(order(new Filter(null, null, null, null, null, null, null))).as("7-argument constructor")
                .containsExactly(1L, 2L, 3L, 4L, 5L);
    }

    @Test
    void preferredCategoriesComeFirstInTheGivenOrderEachByName() {
        assertThat(order(filter(null, "3,2"))).containsExactly(5L, 3L, 4L, 1L, 2L);
    }

    @Test
    void insideAPreferredCategoryListedProductsComeFirstInTheGivenOrderOthersByName() {
        // Best sellers 2 (category 1), 4 (category 2), 5 (category 3, not preferred: stays by name).
        Filter withProducts = new Filter(null, null, null, null, null, null, null, "1,2", "2,4,5");

        assertThat(order(withProducts)).containsExactly(2L, 1L, 4L, 3L, 5L);
    }

    @Test
    void listedProductsAreIgnoredWithoutPreferredCategoriesOrWithAnExplicitSort() {
        assertThat(order(new Filter(null, null, null, null, null, null, null, null, "5,4")))
                .containsExactly(1L, 2L, 3L, 4L, 5L);
        assertThat(order(new Filter(null, null, null, null, null, "price-asc", null, "3", "5")))
                .containsExactly(4L, 1L, 3L, 2L, 5L);
    }

    @Test
    void unknownCategoriesAndDuplicatesAreHarmless() {
        assertThat(order(filter(null, "999, 2,2"))).containsExactly(3L, 4L, 1L, 2L, 5L);
        assertThat(order(filter(null, " "))).containsExactly(1L, 2L, 3L, 4L, 5L);
    }

    @Test
    void anExplicitSortIgnoresThePreference() {
        assertThat(order(filter("price-asc", "3"))).containsExactly(4L, 1L, 3L, 2L, 5L);
    }

    @Test
    void invalidOrTooManyIdsAreValidationErrors() {
        for (String bad : List.of("abc", "1,,2", "-1", "0")) {
            assertThatThrownBy(() -> service.list(filter(null, bad)))
                    .isInstanceOfSatisfying(CatalogueException.class,
                            e -> assertThat(e.code()).isEqualTo(CatalogueErrorCode.VALIDATION_ERROR));
        }
        String twentyOne = IntStream.rangeClosed(1, 21).mapToObj(Integer::toString).collect(Collectors.joining(","));
        assertThatThrownBy(() -> service.list(filter(null, twentyOne)))
                .isInstanceOfSatisfying(CatalogueException.class,
                        e -> assertThat(e.code()).isEqualTo(CatalogueErrorCode.VALIDATION_ERROR));
        String fiftyOne = IntStream.rangeClosed(1, 51).mapToObj(Integer::toString).collect(Collectors.joining(","));
        for (String bad : List.of("x", fiftyOne)) {
            assertThatThrownBy(() -> service.list(new Filter(null, null, null, null, null, null, null, "1", bad)))
                    .isInstanceOfSatisfying(CatalogueException.class,
                            e -> assertThat(e.code()).isEqualTo(CatalogueErrorCode.VALIDATION_ERROR));
        }
    }
}
