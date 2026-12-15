package edu.fpt.sep490_g22.ppswbs_backend.features.personalization;

import edu.fpt.sep490_g22.ppswbs_backend.features.personalization.dao.MemberProductViewRepository;
import edu.fpt.sep490_g22.ppswbs_backend.features.personalization.entity.MemberProductView;
import edu.fpt.sep490_g22.ppswbs_backend.features.personalization.entity.PersonalizationState;
import edu.fpt.sep490_g22.ppswbs_backend.features.personalization.service.InterestScorer.Pick;
import edu.fpt.sep490_g22.ppswbs_backend.features.personalization.service.InterestScorer.ReasonCode;
import edu.fpt.sep490_g22.ppswbs_backend.features.personalization.service.InterestScorer.Selection;
import edu.fpt.sep490_g22.ppswbs_backend.features.personalization.service.PersonalizationSettingService;
import edu.fpt.sep490_g22.ppswbs_backend.features.personalization.service.RecommendationService;
import edu.fpt.sep490_g22.ppswbs_backend.features.productmanagement.facade.CartSaleFact;
import edu.fpt.sep490_g22.ppswbs_backend.features.productmanagement.facade.CatalogueSalesFacade;
import edu.fpt.sep490_g22.ppswbs_backend.features.productmanagement.facade.ProductCategoryRef;
import edu.fpt.sep490_g22.ppswbs_backend.features.productmanagement.facade.PublicProductCard;
import edu.fpt.sep490_g22.ppswbs_backend.features.productmanagement.facade.RecommendableProduct;
import edu.fpt.sep490_g22.ppswbs_backend.features.productmanagement.facade.RecommendableQuery;
import edu.fpt.sep490_g22.ppswbs_backend.features.readyringsales.facade.MemberRetailSignalFacade;
import edu.fpt.sep490_g22.ppswbs_backend.features.readyringsales.facade.MemberRetailSignalFacade.CartLineSignal;
import edu.fpt.sep490_g22.ppswbs_backend.features.readyringsales.facade.MemberRetailSignalFacade.PurchasedLine;
import edu.fpt.sep490_g22.ppswbs_backend.features.readyringsales.facade.MemberRetailSignalFacade.VariantSales;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.extension.ExtendWith;
import org.mockito.ArgumentCaptor;
import org.mockito.Mock;
import org.mockito.junit.jupiter.MockitoExtension;
import org.mockito.junit.jupiter.MockitoSettings;
import org.mockito.quality.Strictness;
import org.springframework.beans.factory.ObjectProvider;

import java.math.BigInteger;
import java.time.Clock;
import java.time.Duration;
import java.time.Instant;
import java.time.ZoneOffset;
import java.util.ArrayList;
import java.util.Collection;
import java.util.Comparator;
import java.util.HashMap;
import java.util.List;
import java.util.Map;
import java.util.Set;

import static org.assertj.core.api.Assertions.assertThat;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.ArgumentMatchers.anyCollection;
import static org.mockito.ArgumentMatchers.anyInt;
import static org.mockito.ArgumentMatchers.anyLong;
import static org.mockito.ArgumentMatchers.eq;
import static org.mockito.Mockito.atLeastOnce;
import static org.mockito.Mockito.mock;
import static org.mockito.Mockito.never;
import static org.mockito.Mockito.verify;
import static org.mockito.Mockito.when;

/**
 * 015 T022: {@link RecommendationService} orchestration (WF-05) over an in-memory catalogue behind mocked FE-02 and
 * FE-08 facades: two Members get different strips from their own activity; OFF uses no personal signal and shows only
 * best sellers/new arrivals, yet still leaves out cart and ever-bought products (T041); views are read on every call so
 * deleted views are not used; unpublished products neither score (as views) nor appear; purchased and in-cart products
 * are excluded and passed to the catalogue query; a large category's old best seller comes first (T041).
 */
@ExtendWith(MockitoExtension.class)
@MockitoSettings(strictness = Strictness.LENIENT)
class RecommendationServiceTest {

    private static final Instant NOW = Instant.parse("2026-12-01T03:00:00Z");
    private static final long A = 1L;
    private static final long B = 2L;

    @Mock private PersonalizationSettingService settings;
    @Mock private MemberProductViewRepository views;
    @Mock private MemberRetailSignalFacade retail;
    @Mock private CatalogueSalesFacade catalogue;

    private RecommendationService service;

    /** Product → (category, published, buyable, created days ago). */
    private record Item(long id, long category, boolean published, boolean buyable, long daysOld) {
    }

    private final Map<Long, Item> items = new HashMap<>();
    private final Map<Long, Long> productOfVariant = new HashMap<>();

    @BeforeEach
    void setUp() {
        @SuppressWarnings("unchecked")
        ObjectProvider<Clock> clock = mock(ObjectProvider.class);
        when(clock.getIfAvailable(any())).thenReturn(Clock.fixed(NOW, ZoneOffset.UTC));
        service = new RecommendationService(settings, views, retail, catalogue, clock);

        // Category 10: products 11–13 (13 unpublished); category 20: 21–22; category 30: 31 (best seller).
        // Category 40: 41 (newest overall).
        add(new Item(11, 10, true, true, 30));
        add(new Item(12, 10, true, true, 20));
        add(new Item(13, 10, false, false, 1));
        add(new Item(21, 20, true, true, 30));
        add(new Item(22, 20, true, true, 25));
        add(new Item(31, 30, true, true, 60));
        add(new Item(41, 40, true, true, 0));
        add(new Item(99, 90, false, false, 0));

        when(retail.bestSellingVariants(any(), anyInt())).thenReturn(List.of(
                new VariantSales(3101, 9), new VariantSales(9901, 5)));
        when(retail.paidLinesSince(anyLong(), any())).thenReturn(List.of());
        when(retail.purchasedVariantIds(anyLong())).thenReturn(List.of());
        when(retail.currentCartLines(anyLong())).thenReturn(List.of());
        when(views.findByMemberAccountIdAndViewedAtAfterOrderByViewedAtDesc(anyLong(), any())).thenReturn(List.of());
        state(A, PersonalizationState.ON);
        state(B, PersonalizationState.ON);

        when(catalogue.readSaleFacts(anyCollection())).thenAnswer(call -> {
            Collection<Long> ids = call.getArgument(0);
            return ids.stream().sorted().map(v -> new CartSaleFact(v, productOfVariant.get(v), "P" + productOfVariant.get(v),
                    "SKU" + v, 10, BigInteger.TEN, "VND", true, BigInteger.ONE)).toList();
        });
        when(catalogue.categoriesOfProducts(anyCollection())).thenAnswer(call -> {
            Collection<Long> ids = call.getArgument(0);
            Map<Long, ProductCategoryRef> refs = new HashMap<>();
            ids.stream().filter(items::containsKey).forEach(id -> refs.put(id,
                    new ProductCategoryRef(id, items.get(id).category(), "P" + id, items.get(id).published())));
            return refs;
        });
        when(catalogue.listRecommendable(any())).thenAnswer(call -> {
            RecommendableQuery query = call.getArgument(0);
            return items.values().stream()
                    .filter(i -> i.published() && i.buyable())
                    .filter(i -> query.categoryIds().isEmpty() || query.categoryIds().contains(i.category()))
                    .filter(i -> !query.excludeProductIds().contains(i.id()))
                    .sorted(Comparator.comparingLong(Item::daysOld).thenComparing(Item::id, Comparator.reverseOrder()))
                    .limit(query.limit())
                    .map(RecommendationServiceTest::recommendable)
                    .toList();
        });
        when(catalogue.readRecommendable(anyCollection())).thenAnswer(call -> {
            Collection<Long> ids = call.getArgument(0);
            return ids.stream().map(items::get).filter(i -> i != null && i.published() && i.buyable())
                    .map(RecommendationServiceTest::recommendable).toList();
        });
    }

    private void add(Item item) {
        items.put(item.id(), item);
        productOfVariant.put(item.id() * 100 + 1, item.id());
    }

    private static long variant(long product) {
        return product * 100 + 1;
    }

    private static RecommendableProduct recommendable(Item item) {
        Instant created = NOW.minus(Duration.ofDays(item.daysOld()));
        return new RecommendableProduct(item.id(), item.category(), created, new PublicProductCard(
                Long.toString(item.id()), "P" + item.id(), null,
                new PublicProductCard.Category(Long.toString(item.category()), "C" + item.category()),
                List.of(), List.of(), null, true, created));
    }

    private void state(long member, PersonalizationState state) {
        when(settings.read(member)).thenReturn(new PersonalizationSettingService.Setting(state,
                state == PersonalizationState.NOT_ANSWERED ? null : NOW));
    }

    private static Instant daysAgo(long days) {
        return NOW.minus(Duration.ofDays(days));
    }

    private static List<Long> ids(Selection selection) {
        return selection.picks().stream().map(p -> p.product().productId()).toList();
    }

    @Test
    void twoMembersWithDifferentActivityGetDifferentStripsNamingTheirOwnProducts() {
        when(retail.paidLinesSince(eq(A), any())).thenReturn(List.of(new PurchasedLine(variant(11), daysAgo(3))));
        when(views.findByMemberAccountIdAndViewedAtAfterOrderByViewedAtDesc(eq(B), any())).thenReturn(List.of(
                MemberProductView.of(B, 21, daysAgo(1))));

        Selection a = service.recommend(A);
        Selection b = service.recommend(B);

        assertThat(a.personalized()).isTrue();
        assertThat(a.picks().getFirst().product().productId()).isEqualTo(12L);
        assertThat(a.picks().getFirst().reason()).isEqualTo(ReasonCode.PURCHASED);
        assertThat(a.picks().getFirst().sourceProductId()).isEqualTo(11L);
        assertThat(ids(a)).doesNotContain(11L, 13L);

        assertThat(b.personalized()).isTrue();
        assertThat(b.picks().getFirst().product().productId()).isIn(21L, 22L);
        assertThat(b.picks().getFirst().reason()).isEqualTo(ReasonCode.VIEWED);
        assertThat(b.picks().getFirst().sourceProductId()).isEqualTo(21L);
        assertThat(a.picks().getFirst().product().productId()).isNotEqualTo(b.picks().getFirst().product().productId());
    }

    /** T041 (thinh 2026-12-14): when not ON, cart and ever-bought variants are read for FR-003 only, nothing else. */
    @Test
    void offUsesNoPersonalSignalAndShowsBestSellersThenNewArrivalsOnly() {
        state(A, PersonalizationState.OFF);
        state(B, PersonalizationState.NOT_ANSWERED);

        for (long member : List.of(A, B)) {
            Selection selection = service.recommend(member);

            assertThat(selection.personalized()).isFalse();
            assertThat(selection.picks()).extracting(Pick::reason)
                    .allMatch(r -> r == ReasonCode.BEST_SELLER || r == ReasonCode.NEW_ARRIVAL);
            assertThat(selection.picks().getFirst().product().productId()).as("best seller first").isEqualTo(31L);
            assertThat(selection.picks().getFirst().reason()).isEqualTo(ReasonCode.BEST_SELLER);
            assertThat(selection.picks().get(1).reason()).isEqualTo(ReasonCode.NEW_ARRIVAL);
            assertThat(selection.picks().get(1).product().productId()).as("newest").isEqualTo(41L);
            assertThat(selection.picks()).hasSize(6);
        }
        verify(retail, never()).paidLinesSince(anyLong(), any());
        verify(views, never()).findByMemberAccountIdAndViewedAtAfterOrderByViewedAtDesc(anyLong(), any());
        verify(catalogue, never()).categoriesOfProducts(anyCollection());
    }

    /** T041 (thinh 2026-12-14): FR-003/SC-003 hold when not ON; cart and purchases exclude but never score or name. */
    @Test
    void offAndNotAnsweredStillExcludeCartAndEverBoughtProductsWithoutUsingThemAsSignals() {
        state(A, PersonalizationState.OFF);
        state(B, PersonalizationState.NOT_ANSWERED);
        for (long member : List.of(A, B)) {
            // 31 is the only best seller, 41 the newest product.
            when(retail.purchasedVariantIds(member)).thenReturn(List.of(variant(31)));
            when(retail.currentCartLines(member)).thenReturn(List.of(new CartLineSignal(variant(41), daysAgo(0))));
        }

        for (long member : List.of(A, B)) {
            Selection selection = service.recommend(member);

            assertThat(selection.personalized()).isFalse();
            assertThat(ids(selection)).doesNotContain(31L, 41L).containsExactly(12L, 22L, 21L, 11L);
            assertThat(selection.picks()).extracting(Pick::reason).containsOnly(ReasonCode.NEW_ARRIVAL);
            assertThat(selection.picks()).allSatisfy(pick -> assertThat(pick.sourceProductId()).isNull());
        }
        ArgumentCaptor<RecommendableQuery> queries = ArgumentCaptor.forClass(RecommendableQuery.class);
        verify(catalogue, atLeastOnce()).listRecommendable(queries.capture());
        assertThat(queries.getAllValues()).allSatisfy(q -> assertThat(q.excludeProductIds()).contains(31L, 41L));
        verify(retail, never()).paidLinesSince(anyLong(), any());
        verify(views, never()).findByMemberAccountIdAndViewedAtAfterOrderByViewedAtDesc(anyLong(), any());
        verify(catalogue, never()).categoriesOfProducts(anyCollection());
    }

    /** T041 (thinh 2026-12-14): a purchase older than 90 days still excludes its product but is no signal. */
    @Test
    void aPurchaseOutsideTheWindowIsExcludedButDoesNotScore() {
        when(retail.purchasedVariantIds(A)).thenReturn(List.of(variant(22)));
        when(views.findByMemberAccountIdAndViewedAtAfterOrderByViewedAtDesc(eq(A), any())).thenReturn(List.of(
                MemberProductView.of(A, 21, daysAgo(1))));

        Selection selection = service.recommend(A);

        assertThat(selection.picks().getFirst().product().productId()).isEqualTo(21L);
        assertThat(selection.picks().getFirst().reason()).isEqualTo(ReasonCode.VIEWED);
        assertThat(ids(selection)).doesNotContain(22L);
        assertThat(selection.picks()).extracting(Pick::reason).doesNotContain(ReasonCode.PURCHASED);
        verify(retail).paidLinesSince(A, NOW.minus(Duration.ofDays(90)));
    }

    /** T041 (thinh 2026-12-14): FR-010 in a category with more than 50 products; the old top seller comes first. */
    @Test
    void anOldBestSellerOfALargeCategoryIsItsFirstRecommendation() {
        // Category 50: product 500 created 400 days ago (top seller), then 55 newer products 501–555.
        add(new Item(500, 50, true, true, 400));
        for (long id = 501; id <= 555; id++) {
            add(new Item(id, 50, true, true, id - 500));
        }
        when(retail.bestSellingVariants(any(), anyInt())).thenReturn(List.of(new VariantSales(variant(500), 12)));
        when(views.findByMemberAccountIdAndViewedAtAfterOrderByViewedAtDesc(eq(A), any())).thenReturn(List.of(
                MemberProductView.of(A, 555, daysAgo(1))));

        Selection selection = service.recommend(A);

        assertThat(ids(selection)).startsWith(500L, 501L, 502L).hasSize(8);
        assertThat(selection.picks().getFirst().reason()).isEqualTo(ReasonCode.VIEWED);
        assertThat(selection.picks().getFirst().sourceProductId()).isEqualTo(555L);
        ArgumentCaptor<RecommendableQuery> queries = ArgumentCaptor.forClass(RecommendableQuery.class);
        verify(catalogue).listRecommendable(queries.capture());
        assertThat(queries.getValue().categoryIds()).containsExactly(50L);
        assertThat(queries.getValue().limit()).isEqualTo(RecommendableQuery.MAX_LIMIT);
    }

    @Test
    void viewsAreReadOnEveryCallSoDeletedViewsAreNotUsed() {
        when(views.findByMemberAccountIdAndViewedAtAfterOrderByViewedAtDesc(eq(A), any()))
                .thenReturn(List.of(MemberProductView.of(A, 21, daysAgo(1))))
                .thenReturn(List.of());

        Selection before = service.recommend(A);
        Selection after = service.recommend(A);

        assertThat(before.personalized()).isTrue();
        assertThat(after.personalized()).isFalse();
        assertThat(after.picks()).extracting(Pick::reason).doesNotContain(ReasonCode.VIEWED);
        ArgumentCaptor<Instant> since = ArgumentCaptor.forClass(Instant.class);
        verify(views, atLeastOnce()).findByMemberAccountIdAndViewedAtAfterOrderByViewedAtDesc(eq(A), since.capture());
        assertThat(since.getValue()).isEqualTo(NOW.minus(Duration.ofDays(90)));
    }

    @Test
    void unpublishedProductsDoNotScoreAsViewsAndNeverAppear() {
        when(views.findByMemberAccountIdAndViewedAtAfterOrderByViewedAtDesc(eq(A), any()))
                .thenReturn(List.of(MemberProductView.of(A, 99, daysAgo(0)), MemberProductView.of(A, 13, daysAgo(0))));

        Selection selection = service.recommend(A);

        assertThat(selection.personalized()).isFalse();
        assertThat(ids(selection)).doesNotContain(13L, 99L);
        // The best seller variant 9901 belongs to unpublished 99: dropped by readRecommendable.
        assertThat(selection.picks().getFirst().product().productId()).isEqualTo(31L);
    }

    @Test
    void cartAndPurchasedProductsAreExcludedAndPassedToTheCatalogueQuery() {
        when(retail.currentCartLines(A)).thenReturn(List.of(new CartLineSignal(variant(21), daysAgo(0))));
        when(retail.paidLinesSince(eq(A), any())).thenReturn(List.of(new PurchasedLine(variant(31), daysAgo(80))));

        Selection selection = service.recommend(A);

        assertThat(selection.picks().getFirst().product().productId()).isEqualTo(22L);
        assertThat(selection.picks().getFirst().reason()).isEqualTo(ReasonCode.IN_CART);
        assertThat(selection.picks().getFirst().sourceProductId()).isEqualTo(21L);
        assertThat(ids(selection)).doesNotContain(21L, 31L);
        ArgumentCaptor<RecommendableQuery> queries = ArgumentCaptor.forClass(RecommendableQuery.class);
        verify(catalogue, atLeastOnce()).listRecommendable(queries.capture());
        assertThat(queries.getAllValues()).allSatisfy(q -> assertThat(q.excludeProductIds()).contains(21L, 31L));
        assertThat(new ArrayList<>(queries.getAllValues())).allSatisfy(q ->
                assertThat(q.limit()).isBetween(RecommendableQuery.MIN_LIMIT, RecommendableQuery.MAX_LIMIT));
    }

    @Test
    void interestsRankCategoriesByScoreAndListTheirBestSellers() {
        when(retail.paidLinesSince(eq(A), any())).thenReturn(List.of(new PurchasedLine(variant(11), daysAgo(3))));
        when(retail.currentCartLines(A)).thenReturn(List.of(new CartLineSignal(variant(31), daysAgo(0))));
        when(views.findByMemberAccountIdAndViewedAtAfterOrderByViewedAtDesc(eq(A), any())).thenReturn(List.of(
                MemberProductView.of(A, 21, daysAgo(0)), MemberProductView.of(A, 99, daysAgo(0))));
        when(retail.bestSellingVariants(any(), anyInt())).thenReturn(List.of(
                new VariantSales(variant(31), 9), new VariantSales(variant(22), 9), new VariantSales(variant(41), 7),
                new VariantSales(variant(99), 5), new VariantSales(variant(12), 3)));

        RecommendationService.Interests interests = service.interests(A);

        // Purchase 5·e^(-3/14) ≈ 4.03 (category 10) > cart 4 (category 30) > view 1 (category 20); 99 is unpublished.
        assertThat(interests.categoryIds()).containsExactly(10L, 30L, 20L);
        // Quantity first, tie by lower ID; 41 (category 40) is not of interest, 99 is unpublished.
        assertThat(interests.bestSellerProductIds()).containsExactly(22L, 31L, 12L);
    }

    @Test
    void interestsAreEmptyAndReadNothingPersonalWhenNotOn() {
        state(A, PersonalizationState.OFF);
        state(B, PersonalizationState.NOT_ANSWERED);

        for (long member : List.of(A, B)) {
            RecommendationService.Interests interests = service.interests(member);
            assertThat(interests.categoryIds()).isEmpty();
            assertThat(interests.bestSellerProductIds()).isEmpty();
        }
        verify(retail, never()).purchasedVariantIds(anyLong());
        verify(retail, never()).paidLinesSince(anyLong(), any());
        verify(retail, never()).currentCartLines(anyLong());
        verify(views, never()).findByMemberAccountIdAndViewedAtAfterOrderByViewedAtDesc(anyLong(), any());
    }

    @Test
    void anEmptyCatalogueAndNoSalesGiveAnEmptyStrip() {
        items.clear();
        when(retail.bestSellingVariants(any(), anyInt())).thenReturn(List.of());

        Selection selection = service.recommend(A);

        assertThat(selection.picks()).isEmpty();
        assertThat(selection.personalized()).isFalse();
        verify(catalogue, never()).readRecommendable(anyCollection());
        verify(retail).bestSellingVariants(NOW.minus(Duration.ofDays(90)), 200);
        assertThat(Set.copyOf(ids(selection))).isEmpty();
    }
}
