package edu.fpt.sep490_g22.ppswbs_backend.features.productmanagement;

import edu.fpt.sep490_g22.ppswbs_backend.features.productmanagement.dao.ProductCategoryRepository;
import edu.fpt.sep490_g22.ppswbs_backend.features.productmanagement.dao.PublicCatalogueQueryRepository;
import edu.fpt.sep490_g22.ppswbs_backend.features.productmanagement.dao.PublicCatalogueQueryRepository.CandidateRow;
import edu.fpt.sep490_g22.ppswbs_backend.features.productmanagement.service.PublicCatalogueProjection;
import edu.fpt.sep490_g22.ppswbs_backend.features.productmanagement.service.PublicCatalogueQueryService;
import edu.fpt.sep490_g22.ppswbs_backend.features.productmanagement.service.PublicCatalogueQueryService.Filter;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.mockito.ArgumentCaptor;

import java.math.BigInteger;
import java.text.Normalizer;
import java.time.Instant;
import java.util.List;

import static org.assertj.core.api.Assertions.assertThat;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.Mockito.clearInvocations;
import static org.mockito.Mockito.mock;
import static org.mockito.Mockito.verify;
import static org.mockito.Mockito.when;

/**
 * Keyword search of the public list (thinh 2026-12-01): name only, case-insensitive, accents as typed, and never
 * reordered by a Member's preferred categories. The database collation ignores accents, so the repository returns a
 * wider set here (as MySQL would) and the service narrows it.
 */
class PublicCatalogueKeywordTest {

    private static final Instant T = Instant.parse("2026-11-01T00:00:00Z");

    private final PublicCatalogueQueryRepository queries = mock(PublicCatalogueQueryRepository.class);
    private final PublicCatalogueProjection projection = mock(PublicCatalogueProjection.class);
    private PublicCatalogueQueryService service;

    @BeforeEach
    void setUp() {
        service = new PublicCatalogueQueryService(queries, projection, mock(ProductCategoryRepository.class));
        // What an accent-insensitive LIKE '%vàng%' on the name returns.
        when(queries.findCandidates(any())).thenReturn(List.of(
                row(1, "vàng", 9), row(2, "Nhẫn hoa văn vàng thạch anh tím", 12), row(3, "Vầng trăng bạc", 12),
                row(4, "Nhẫn VÀNG lớn", 12), row(5, "Nhẫn vang", 12)));
        when(projection.load(any())).thenReturn(List.of());
    }

    private static CandidateRow row(long id, String name, long category) {
        return new CandidateRow(id, name, T.plusSeconds(id), category, id * 10, BigInteger.valueOf(100), true,
                BigInteger.ONE);
    }

    @SuppressWarnings("unchecked")
    private List<Long> search(Filter filter) {
        clearInvocations(projection, queries);
        service.list(filter);
        ArgumentCaptor<List<Long>> ids = ArgumentCaptor.forClass(List.class);
        verify(projection).load(ids.capture());
        return ids.getValue();
    }

    private static Filter keyword(String q) {
        return new Filter(q, null, null, null, null, null, null);
    }

    @Test
    void onlyNamesWithTheKeywordAndItsAccentsRemainInNameOrder() {
        assertThat(search(keyword("vàng"))).containsExactly(2L, 4L, 1L);
    }

    @Test
    void theKeywordIsMatchedInJavaNotInSqlAndIgnoresCase() {
        assertThat(search(keyword("  VÀNG "))).containsExactly(2L, 4L, 1L);
        ArgumentCaptor<PublicCatalogueQueryRepository.Criteria> criteria =
                ArgumentCaptor.forClass(PublicCatalogueQueryRepository.Criteria.class);
        verify(queries).findCandidates(criteria.capture());
        assertThat(criteria.getValue().namePattern()).isNull();
    }

    @Test
    void aPlainKeywordMatchesEveryAccentedForm() {
        assertThat(search(keyword("va"))).containsExactlyInAnyOrder(1L, 2L, 3L, 4L, 5L);
        assertThat(search(keyword("vang"))).containsExactlyInAnyOrder(1L, 2L, 3L, 4L, 5L); // 2 holds "vàng"
        assertThat(search(keyword("văn"))).containsExactly(2L);
    }

    @Test
    void aKeywordTypedWithCombiningMarksMatchesTheSameNames() {
        String decomposed = Normalizer.normalize("vàng", Normalizer.Form.NFD);
        assertThat(decomposed).isNotEqualTo("vàng");
        assertThat(search(keyword(decomposed))).containsExactly(2L, 4L, 1L);
    }

    @Test
    void preferredCategoriesDoNotReorderASearch() {
        Filter withPreference = new Filter("vàng", null, null, null, null, null, null, "9", "1");
        assertThat(search(withPreference)).containsExactly(2L, 4L, 1L);
    }
}
