package edu.fpt.sep490_g22.ppswbs_backend.features.personalization.service;

import edu.fpt.sep490_g22.ppswbs_backend.features.productmanagement.facade.RecommendableProduct;

import java.time.Duration;
import java.time.Instant;
import java.util.ArrayDeque;
import java.util.ArrayList;
import java.util.Collection;
import java.util.Comparator;
import java.util.Deque;
import java.util.HashMap;
import java.util.Iterator;
import java.util.LinkedHashMap;
import java.util.LinkedHashSet;
import java.util.List;
import java.util.Map;
import java.util.Objects;
import java.util.Set;
import java.util.function.Function;

/**
 * Pure interest scoring and slot selection of 015 (T018, FR-007–FR-012, research R3, R9). No database, no clock:
 * the caller passes the signals, the time and the catalogue reads.
 *
 * <p>Scoring: every signal inside the 90-day window adds {@code weight × e^(−ageDays / 14)} to its category; weights
 * are purchase 5, cart 4, view 1. Categories are ranked by score (ties: lower category ID). The reason of a category
 * is its strongest signal, that is the highest single contribution; a tie goes to the most recent signal, then to the
 * lower product ID.
 *
 * <p>Selection: categories are filled in rank order; inside a category best-selling products come first (quantity
 * sold in the window, descending; the category's best sellers are candidates even when the newest-products read does
 * not return them), then newest, then higher product ID. Purchased and in-cart products are never
 * shown. Remaining slots take best sellers, then new arrivals. At most {@link #MAX_ITEMS}, no product twice.
 */
public final class InterestScorer {

    public static final int MAX_ITEMS = 8;
    public static final Duration WINDOW = Duration.ofDays(90);
    static final double DECAY_DAYS = 14.0;

    private static final double SECONDS_PER_DAY = 86_400.0;

    private InterestScorer() {
    }

    public enum SignalType {
        PURCHASED(5),
        IN_CART(4),
        VIEWED(1);

        private final int weight;

        SignalType(int weight) {
            this.weight = weight;
        }

        public int weight() {
            return weight;
        }
    }

    public enum ReasonCode {
        PURCHASED,
        IN_CART,
        VIEWED,
        BEST_SELLER,
        NEW_ARRIVAL;

        static ReasonCode of(SignalType type) {
            return valueOf(type.name());
        }

        boolean personal() {
            return this == PURCHASED || this == IN_CART || this == VIEWED;
        }
    }

    /** One personal signal, already mapped to its product and category. */
    public record Signal(SignalType type, long productId, long categoryId, String productName, Instant at) {
        public Signal {
            Objects.requireNonNull(type, "type");
            Objects.requireNonNull(productName, "productName");
            Objects.requireNonNull(at, "at");
        }
    }

    /** A ranked category with its score and the signal that names it. */
    public record CategoryInterest(long categoryId, double score, Signal reason) {
    }

    /** One slot of the strip. Source fields are set for personal reasons only. */
    public record Pick(RecommendableProduct product, ReasonCode reason, Long sourceProductId, String sourceProductName) {
        public Pick {
            Objects.requireNonNull(product, "product");
            Objects.requireNonNull(reason, "reason");
        }
    }

    /** Result of {@link #select}: {@code personalized} when one or more slots carry a personal reason. */
    public record Selection(boolean personalized, List<Pick> picks) {
        public Selection {
            picks = List.copyOf(picks);
        }
    }

    /** Weight of one signal at {@code now}: {@code weight × e^(−ageDays / 14)}; a future time counts as age 0. */
    public static double contribution(SignalType type, Instant at, Instant now) {
        double ageDays = Math.max(0, Duration.between(at, now).toMillis() / 1000.0) / SECONDS_PER_DAY;
        return type.weight() * Math.exp(-ageDays / DECAY_DAYS);
    }

    /** Ranks categories from the signals inside the 90-day window; signals before {@code now − 90 days} are ignored. */
    public static List<CategoryInterest> score(Collection<Signal> signals, Instant now) {
        Objects.requireNonNull(now, "now");
        Instant since = now.minus(WINDOW);
        Map<Long, Double> scores = new HashMap<>();
        Map<Long, Signal> reasons = new HashMap<>();
        Map<Long, Double> reasonWeights = new HashMap<>();
        for (Signal signal : signals) {
            if (signal.at().isBefore(since)) {
                continue;
            }
            double weight = contribution(signal.type(), signal.at(), now);
            scores.merge(signal.categoryId(), weight, Double::sum);
            Signal current = reasons.get(signal.categoryId());
            if (current == null || stronger(signal, weight, current, reasonWeights.get(signal.categoryId()))) {
                reasons.put(signal.categoryId(), signal);
                reasonWeights.put(signal.categoryId(), weight);
            }
        }
        return scores.entrySet().stream()
                .map(entry -> new CategoryInterest(entry.getKey(), entry.getValue(), reasons.get(entry.getKey())))
                .sorted(Comparator.comparingDouble(CategoryInterest::score).reversed()
                        .thenComparingLong(CategoryInterest::categoryId))
                .toList();
    }

    private static boolean stronger(Signal candidate, double candidateWeight, Signal current, double currentWeight) {
        int byWeight = Double.compare(candidateWeight, currentWeight);
        if (byWeight != 0) {
            return byWeight > 0;
        }
        int byTime = candidate.at().compareTo(current.at());
        if (byTime != 0) {
            return byTime > 0;
        }
        return candidate.productId() < current.productId();
    }

    /**
     * Fills up to 8 slots: the scored categories take turns (one product each per round, in rank order), then best
     * sellers, then new arrivals.
     *
     * @param interests     ranked categories from {@link #score}; empty when personalization is not ON
     * @param candidatesOf  published, buyable products of one category (for example the newest ones); read for at
     *                      most 8 categories that have an eligible product
     * @param soldByProduct quantity sold in the window per product (absent = 0)
     * @param excluded      purchased and in-cart products, never shown
     * @param bestSellers   published, buyable best sellers, best first; those sold in the window are also the first
     *                      candidates of their own category, next to {@code candidatesOf}
     * @param newArrivals   supplies published, buyable products newest first, given the products to leave out and the
     *                      number still needed; called once, only when slots remain
     */
    public static Selection select(List<CategoryInterest> interests,
                                   Function<Long, List<RecommendableProduct>> candidatesOf,
                                   Map<Long, Long> soldByProduct,
                                   Set<Long> excluded,
                                   List<RecommendableProduct> bestSellers,
                                   NewArrivals newArrivals) {
        Map<Long, Pick> picks = new LinkedHashMap<>();
        Comparator<RecommendableProduct> inCategory = Comparator
                .comparingLong((RecommendableProduct p) -> soldByProduct.getOrDefault(p.productId(), 0L)).reversed()
                .thenComparing(RecommendableProduct::createdAt, Comparator.reverseOrder())
                .thenComparing(RecommendableProduct::productId, Comparator.reverseOrder());

        // FR-010 (thinh 2026-12-14): a category's products sold in the window are its first candidates, so an older
        // top seller outside the newest products of candidatesOf is not missed.
        Map<Long, List<RecommendableProduct>> soldInCategory = new HashMap<>();
        for (RecommendableProduct product : bestSellers) {
            if (soldByProduct.getOrDefault(product.productId(), 0L) > 0) {
                soldInCategory.computeIfAbsent(product.categoryId(), key -> new ArrayList<>()).add(product);
            }
        }

        // Categories take turns in rank order (one product each per round), so a strong category cannot take every
        // slot and a weaker interest such as a few views still shows (thinh 2026-12-01). At most 8 categories with an
        // eligible product are read: a ninth could never get a slot.
        List<Deque<Pick>> turns = new ArrayList<>();
        for (CategoryInterest interest : interests) {
            if (turns.size() >= MAX_ITEMS) {
                break;
            }
            Signal reason = interest.reason();
            Map<Long, RecommendableProduct> merged = new LinkedHashMap<>();
            soldInCategory.getOrDefault(interest.categoryId(), List.of())
                    .forEach(product -> merged.putIfAbsent(product.productId(), product));
            candidatesOf.apply(interest.categoryId())
                    .forEach(product -> merged.putIfAbsent(product.productId(), product));
            List<RecommendableProduct> candidates = new ArrayList<>(merged.values());
            candidates.sort(inCategory);
            Deque<Pick> queue = new ArrayDeque<>();
            for (RecommendableProduct product : candidates) {
                if (product.categoryId() == interest.categoryId() && !excluded.contains(product.productId())) {
                    queue.add(new Pick(product, ReasonCode.of(reason.type()), reason.productId(),
                            reason.productName()));
                }
            }
            if (!queue.isEmpty()) {
                turns.add(queue);
            }
        }
        while (picks.size() < MAX_ITEMS && !turns.isEmpty()) {
            Iterator<Deque<Pick>> round = turns.iterator();
            while (round.hasNext() && picks.size() < MAX_ITEMS) {
                Deque<Pick> queue = round.next();
                Pick next = queue.poll();
                while (next != null && picks.containsKey(next.product().productId())) {
                    next = queue.poll();
                }
                if (next != null) {
                    picks.put(next.product().productId(), next);
                }
                if (queue.isEmpty()) {
                    round.remove();
                }
            }
        }
        for (RecommendableProduct product : bestSellers) {
            if (picks.size() >= MAX_ITEMS) {
                break;
            }
            offer(picks, excluded, new Pick(product, ReasonCode.BEST_SELLER, null, null));
        }
        if (picks.size() < MAX_ITEMS) {
            Set<Long> leaveOut = new LinkedHashSet<>(excluded);
            leaveOut.addAll(picks.keySet());
            for (RecommendableProduct product : newArrivals.newest(leaveOut, MAX_ITEMS - picks.size())) {
                if (picks.size() >= MAX_ITEMS) {
                    break;
                }
                offer(picks, excluded, new Pick(product, ReasonCode.NEW_ARRIVAL, null, null));
            }
        }
        List<Pick> result = List.copyOf(picks.values());
        return new Selection(result.stream().anyMatch(pick -> pick.reason().personal()), result);
    }

    private static void offer(Map<Long, Pick> picks, Set<Long> excluded, Pick pick) {
        long productId = pick.product().productId();
        if (!excluded.contains(productId)) {
            picks.putIfAbsent(productId, pick);
        }
    }

    /** Source of new arrivals for the last slots. */
    @FunctionalInterface
    public interface NewArrivals {
        List<RecommendableProduct> newest(Set<Long> excludeProductIds, int limit);
    }
}
