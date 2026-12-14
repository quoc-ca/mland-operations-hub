package edu.fpt.sep490_g22.ppswbs_backend.features.personalization;

import edu.fpt.sep490_g22.ppswbs_backend.features.personalization.service.InterestScorer;
import edu.fpt.sep490_g22.ppswbs_backend.features.personalization.service.InterestScorer.CategoryInterest;
import edu.fpt.sep490_g22.ppswbs_backend.features.personalization.service.InterestScorer.Pick;
import edu.fpt.sep490_g22.ppswbs_backend.features.personalization.service.InterestScorer.ReasonCode;
import edu.fpt.sep490_g22.ppswbs_backend.features.personalization.service.InterestScorer.Selection;
import edu.fpt.sep490_g22.ppswbs_backend.features.personalization.service.InterestScorer.Signal;
import edu.fpt.sep490_g22.ppswbs_backend.features.personalization.service.InterestScorer.SignalType;
import edu.fpt.sep490_g22.ppswbs_backend.features.productmanagement.facade.PublicProductCard;
import edu.fpt.sep490_g22.ppswbs_backend.features.productmanagement.facade.RecommendableProduct;
import org.junit.jupiter.api.Test;

import java.time.Duration;
import java.time.Instant;
import java.util.ArrayList;
import java.util.HashMap;
import java.util.List;
import java.util.Map;
import java.util.Set;
import java.util.stream.LongStream;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.within;

/**
 * 015 T019: decay values, weights, 90-day window, category ranking and tie-breaks, reason choice, exclusions,
 * ordering inside a category, fill order to 8 (personal → best seller → new arrival) and empty input.
 */
class InterestScorerTest {

    private static final Instant NOW = Instant.parse("2026-12-01T03:00:00Z");
    private static final Map<Long, List<RecommendableProduct>> NO_CANDIDATES = Map.of();

    private static Instant daysAgo(double days) {
        return NOW.minus(Duration.ofSeconds(Math.round(days * 86_400)));
    }

    private static Signal signal(SignalType type, long product, long category, double daysAgo) {
        return new Signal(type, product, category, "P" + product, daysAgo(daysAgo));
    }

    private static RecommendableProduct product(long id, long category, double daysOld) {
        PublicProductCard card = new PublicProductCard(Long.toString(id), "P" + id, null,
                new PublicProductCard.Category(Long.toString(category), "C" + category), List.of(), List.of(), null,
                true, daysAgo(daysOld));
        return new RecommendableProduct(id, category, daysAgo(daysOld), card);
    }

    private static Selection select(List<CategoryInterest> interests, Map<Long, List<RecommendableProduct>> byCategory,
                                    Map<Long, Long> sold, Set<Long> excluded, List<RecommendableProduct> bestSellers,
                                    List<RecommendableProduct> newest) {
        return InterestScorer.select(interests, category -> byCategory.getOrDefault(category, List.of()), sold,
                excluded, bestSellers,
                (leaveOut, limit) -> newest.stream().filter(p -> !leaveOut.contains(p.productId())).limit(limit)
                        .toList());
    }

    private static List<Long> ids(Selection selection) {
        return selection.picks().stream().map(p -> p.product().productId()).toList();
    }

    // ---- scoring ----

    @Test
    void weightsAreFullOnTheSameDayAndAbout37PercentAfter14Days() {
        assertThat(InterestScorer.contribution(SignalType.PURCHASED, NOW, NOW)).isEqualTo(5.0);
        assertThat(InterestScorer.contribution(SignalType.IN_CART, NOW, NOW)).isEqualTo(4.0);
        assertThat(InterestScorer.contribution(SignalType.VIEWED, NOW, NOW)).isEqualTo(1.0);
        assertThat(InterestScorer.contribution(SignalType.VIEWED, daysAgo(14), NOW))
                .isCloseTo(Math.exp(-1), within(1e-9)).isCloseTo(0.368, within(0.001));
        assertThat(InterestScorer.contribution(SignalType.PURCHASED, daysAgo(28), NOW))
                .isCloseTo(5 * Math.exp(-2), within(1e-9));
        assertThat(InterestScorer.contribution(SignalType.VIEWED, NOW.plusSeconds(60), NOW))
                .as("a future time counts as now").isEqualTo(1.0);
    }

    @Test
    void scoresSumPerCategoryAndRankHighestFirst() {
        List<CategoryInterest> ranked = InterestScorer.score(List.of(
                signal(SignalType.VIEWED, 1, 10, 0),
                signal(SignalType.VIEWED, 2, 10, 0),
                signal(SignalType.IN_CART, 3, 20, 0),
                signal(SignalType.PURCHASED, 4, 30, 14)), NOW);

        // cart 4 > two same-day views 1 + 1 = 2 > purchase 14 days ago 5 × e^(−1) ≈ 1.84
        assertThat(ranked).extracting(CategoryInterest::categoryId).containsExactly(20L, 10L, 30L);
        assertThat(ranked.get(0).score()).isCloseTo(4.0, within(1e-9));
        assertThat(ranked.get(1).score()).isCloseTo(2.0, within(1e-9));
        assertThat(ranked.get(2).score()).isCloseTo(5 * Math.exp(-1), within(1e-9));
    }

    @Test
    void anOldPurchaseLosesToARecentView() {
        List<CategoryInterest> ranked = InterestScorer.score(List.of(
                signal(SignalType.PURCHASED, 1, 10, 60),
                signal(SignalType.VIEWED, 2, 20, 0)), NOW);

        // 5 × e^(−60/14) ≈ 0.069 < 1
        assertThat(ranked).extracting(CategoryInterest::categoryId).containsExactly(20L, 10L);
    }

    @Test
    void signalsOutsideThe90DayWindowAreIgnored() {
        List<CategoryInterest> ranked = InterestScorer.score(List.of(
                signal(SignalType.PURCHASED, 1, 10, 90.01),
                signal(SignalType.VIEWED, 2, 20, 89.99)), NOW);

        assertThat(ranked).extracting(CategoryInterest::categoryId).containsExactly(20L);
    }

    @Test
    void equalScoresRankByLowerCategoryId() {
        List<CategoryInterest> ranked = InterestScorer.score(List.of(
                signal(SignalType.VIEWED, 1, 30, 1),
                signal(SignalType.VIEWED, 2, 10, 1)), NOW);

        assertThat(ranked).extracting(CategoryInterest::categoryId).containsExactly(10L, 30L);
    }

    @Test
    void theReasonIsTheStrongestSignalThenTheMostRecentThenTheLowerProduct() {
        List<CategoryInterest> strongest = InterestScorer.score(List.of(
                signal(SignalType.VIEWED, 1, 10, 0),
                signal(SignalType.PURCHASED, 2, 10, 3),
                signal(SignalType.IN_CART, 3, 10, 20)), NOW);
        assertThat(strongest.getFirst().reason().productId()).isEqualTo(2L);
        assertThat(strongest.getFirst().reason().type()).isEqualTo(SignalType.PURCHASED);

        List<CategoryInterest> sameWeight = InterestScorer.score(List.of(
                signal(SignalType.VIEWED, 5, 10, 0),
                signal(SignalType.VIEWED, 4, 10, 0)), NOW);
        assertThat(sameWeight.getFirst().reason().productId()).isEqualTo(4L);
    }

    @Test
    void noSignalsGiveNoCategories() {
        assertThat(InterestScorer.score(List.of(), NOW)).isEmpty();
    }

    // ---- selection ----

    @Test
    void categoriesTakeTurnsInRankOrderWithTheCategoryReasonAndBestSellersFirstInsideACategory() {
        List<CategoryInterest> ranked = InterestScorer.score(List.of(
                signal(SignalType.PURCHASED, 100, 10, 1),
                signal(SignalType.VIEWED, 200, 20, 1)), NOW);
        Map<Long, List<RecommendableProduct>> byCategory = Map.of(
                10L, List.of(product(11, 10, 1), product(12, 10, 5), product(13, 10, 3)),
                20L, List.of(product(21, 20, 1)));

        Selection selection = select(ranked, byCategory, Map.of(12L, 7L), Set.of(100L, 200L), List.of(), List.of());

        // Round 1: best of category 10 (12 sold most), then category 21; round 2: 11 (newer) before 13.
        assertThat(ids(selection)).containsExactly(12L, 21L, 11L, 13L);
        assertThat(selection.personalized()).isTrue();
        Pick first = selection.picks().getFirst();
        assertThat(first.reason()).isEqualTo(ReasonCode.PURCHASED);
        assertThat(first.sourceProductId()).isEqualTo(100L);
        assertThat(first.sourceProductName()).isEqualTo("P100");
        Pick second = selection.picks().get(1);
        assertThat(second.reason()).isEqualTo(ReasonCode.VIEWED);
        assertThat(second.sourceProductId()).isEqualTo(200L);
    }

    /** T041 (thinh 2026-12-14): FR-010 when the category read returns only the newest products. */
    @Test
    void aCategoryBestSellerMissingFromItsNewestCandidatesStillComesFirst() {
        List<CategoryInterest> ranked = InterestScorer.score(List.of(signal(SignalType.VIEWED, 1, 10, 0)), NOW);
        // The category read returns 50 newer products only; 7 (category 10) and 8 (category 20) sold, 9 did not.
        Map<Long, List<RecommendableProduct>> byCategory = Map.of(
                10L, LongStream.rangeClosed(100, 149).mapToObj(id -> product(id, 10, id - 99)).toList());
        List<RecommendableProduct> bestSellers = List.of(product(8, 20, 1), product(7, 10, 400), product(9, 10, 500));

        Selection selection = select(ranked, byCategory, Map.of(7L, 3L, 8L, 20L), Set.of(), bestSellers, List.of());

        assertThat(ids(selection)).containsExactly(7L, 100L, 101L, 102L, 103L, 104L, 105L, 106L);
        assertThat(selection.picks()).extracting(Pick::reason).containsOnly(ReasonCode.VIEWED);
        assertThat(selection.picks().getFirst().sourceProductId()).isEqualTo(1L);
    }

    @Test
    void anExcludedCategoryBestSellerIsNotShown() {
        List<CategoryInterest> ranked = InterestScorer.score(List.of(signal(SignalType.IN_CART, 7, 10, 0)), NOW);

        Selection selection = select(ranked, Map.of(10L, List.of(product(100, 10, 1))), Map.of(7L, 3L), Set.of(7L),
                List.of(product(7, 10, 400)), List.of());

        assertThat(ids(selection)).containsExactly(100L);
        assertThat(selection.picks().getFirst().reason()).isEqualTo(ReasonCode.IN_CART);
    }

    @Test
    void aWeakViewedCategoryStillGetsSlotsNextToAStrongPurchasedCategoryThatCouldFillTheStrip() {
        List<CategoryInterest> ranked = InterestScorer.score(List.of(
                signal(SignalType.PURCHASED, 1, 10, 0),
                signal(SignalType.VIEWED, 201, 20, 0),
                signal(SignalType.VIEWED, 202, 20, 0),
                signal(SignalType.VIEWED, 203, 20, 0)), NOW);
        Map<Long, List<RecommendableProduct>> byCategory = Map.of(
                10L, LongStream.rangeClosed(100, 120).mapToObj(id -> product(id, 10, id)).toList(),
                20L, List.of(product(201, 20, 1), product(202, 20, 2), product(203, 20, 3), product(204, 20, 4)));

        Selection selection = select(ranked, byCategory, Map.of(), Set.of(1L), List.of(), List.of());

        // Viewed products are not excluded; categories alternate until 8 slots are full.
        assertThat(ids(selection)).containsExactly(100L, 201L, 101L, 202L, 102L, 203L, 103L, 204L);
        assertThat(selection.picks()).extracting(Pick::reason).containsExactly(
                ReasonCode.PURCHASED, ReasonCode.VIEWED, ReasonCode.PURCHASED, ReasonCode.VIEWED,
                ReasonCode.PURCHASED, ReasonCode.VIEWED, ReasonCode.PURCHASED, ReasonCode.VIEWED);
    }

    @Test
    void purchasedAndInCartProductsAreNeverShownAndAWrongCategoryCandidateIsIgnored() {
        List<CategoryInterest> ranked = InterestScorer.score(List.of(
                signal(SignalType.PURCHASED, 11, 10, 1),
                signal(SignalType.IN_CART, 12, 10, 1)), NOW);
        Map<Long, List<RecommendableProduct>> byCategory = Map.of(
                10L, List.of(product(11, 10, 1), product(12, 10, 1), product(13, 10, 1), product(99, 20, 1)));

        Selection selection = select(ranked, byCategory, Map.of(), Set.of(11L, 12L),
                List.of(product(11, 10, 1), product(14, 30, 1)), List.of(product(12, 10, 0), product(15, 30, 0)));

        assertThat(ids(selection)).containsExactly(13L, 14L, 15L);
        assertThat(selection.picks()).extracting(Pick::reason)
                .containsExactly(ReasonCode.PURCHASED, ReasonCode.BEST_SELLER, ReasonCode.NEW_ARRIVAL);
    }

    @Test
    void personalSlotsAreFilledToEightWithBestSellersThenNewArrivalsWithoutDuplicates() {
        List<CategoryInterest> ranked = InterestScorer.score(List.of(signal(SignalType.VIEWED, 1, 10, 0)), NOW);
        Map<Long, List<RecommendableProduct>> byCategory = Map.of(10L, List.of(product(2, 10, 1), product(3, 10, 2)));
        List<RecommendableProduct> bestSellers = List.of(product(3, 10, 2), product(40, 40, 1), product(41, 40, 1));
        List<RecommendableProduct> newest = new ArrayList<>();
        LongStream.rangeClosed(50, 60).forEach(id -> newest.add(product(id, 50, 0)));
        newest.addFirst(product(40, 40, 1));

        Selection selection = select(ranked, byCategory, Map.of(), Set.of(), bestSellers, newest);

        assertThat(ids(selection)).containsExactly(2L, 3L, 40L, 41L, 50L, 51L, 52L, 53L);
        assertThat(selection.picks()).extracting(Pick::reason).containsExactly(
                ReasonCode.VIEWED, ReasonCode.VIEWED, ReasonCode.BEST_SELLER, ReasonCode.BEST_SELLER,
                ReasonCode.NEW_ARRIVAL, ReasonCode.NEW_ARRIVAL, ReasonCode.NEW_ARRIVAL, ReasonCode.NEW_ARRIVAL);
        assertThat(selection.picks()).filteredOn(p -> !p.reason().name().startsWith("VIEW"))
                .allSatisfy(p -> {
                    assertThat(p.sourceProductId()).isNull();
                    assertThat(p.sourceProductName()).isNull();
                });
    }

    @Test
    void atMostEightAndOnlyTheFirstEightCategoriesWithAnEligibleProductAreRead() {
        // Ten viewed categories ranked 1..10 (newer view = higher score); category 2 has only an excluded product.
        List<Signal> signals = new ArrayList<>();
        LongStream.rangeClosed(1, 10).forEach(c -> signals.add(signal(SignalType.VIEWED, 1000 + c, c, c)));
        List<CategoryInterest> ranked = InterestScorer.score(signals, NOW);
        Map<Long, Integer> reads = new HashMap<>();

        Selection selection = InterestScorer.select(ranked, category -> {
            reads.merge(category, 1, Integer::sum);
            return List.of(product(category * 10, category, 0), product(category * 10 + 1, category, 1));
        }, Map.of(), Set.of(20L, 21L), List.of(product(300, 30, 0)), (leaveOut, limit) -> {
            throw new AssertionError("new arrivals are not needed");
        });

        assertThat(selection.picks()).hasSize(InterestScorer.MAX_ITEMS);
        assertThat(ids(selection)).containsExactly(10L, 30L, 40L, 50L, 60L, 70L, 80L, 90L);
        assertThat(reads).containsOnlyKeys(1L, 2L, 3L, 4L, 5L, 6L, 7L, 8L, 9L);
    }

    @Test
    void withoutPersonalSignalsOnlyBestSellersAndNewArrivalsAndNotPersonalized() {
        Selection selection = select(List.of(), NO_CANDIDATES, Map.of(), Set.of(),
                List.of(product(1, 10, 3)), List.of(product(1, 10, 3), product(2, 10, 0)));

        assertThat(ids(selection)).containsExactly(1L, 2L);
        assertThat(selection.personalized()).isFalse();
        assertThat(selection.picks()).extracting(Pick::reason)
                .containsExactly(ReasonCode.BEST_SELLER, ReasonCode.NEW_ARRIVAL);
    }

    @Test
    void noBestSellersMeansNewArrivalsOnly() {
        Selection selection = select(List.of(), NO_CANDIDATES, Map.of(), Set.of(), List.of(),
                List.of(product(7, 10, 0), product(8, 10, 1)));

        assertThat(selection.picks()).extracting(Pick::reason)
                .containsExactly(ReasonCode.NEW_ARRIVAL, ReasonCode.NEW_ARRIVAL);
    }

    @Test
    void anEmptyCatalogueGivesAnEmptyStrip() {
        Selection selection = select(List.of(), NO_CANDIDATES, Map.of(), Set.of(), List.of(), List.of());

        assertThat(selection.picks()).isEmpty();
        assertThat(selection.personalized()).isFalse();
    }

    @Test
    void personalizedIsFalseWhenScoredCategoriesHaveNoEligibleProduct() {
        List<CategoryInterest> ranked = InterestScorer.score(List.of(signal(SignalType.PURCHASED, 1, 10, 0)), NOW);

        Selection selection = select(ranked, Map.of(10L, List.of(product(1, 10, 0))), Map.of(), Set.of(1L),
                List.of(product(5, 20, 0)), List.of());

        assertThat(ids(selection)).containsExactly(5L);
        assertThat(selection.personalized()).isFalse();
    }
}
