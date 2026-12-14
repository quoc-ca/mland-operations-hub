package edu.fpt.sep490_g22.ppswbs_backend.features.personalization.service;

import edu.fpt.sep490_g22.ppswbs_backend.features.personalization.dao.MemberProductViewRepository;
import edu.fpt.sep490_g22.ppswbs_backend.features.personalization.entity.MemberProductView;
import edu.fpt.sep490_g22.ppswbs_backend.features.personalization.entity.PersonalizationState;
import edu.fpt.sep490_g22.ppswbs_backend.features.personalization.service.InterestScorer.CategoryInterest;
import edu.fpt.sep490_g22.ppswbs_backend.features.personalization.service.InterestScorer.Selection;
import edu.fpt.sep490_g22.ppswbs_backend.features.personalization.service.InterestScorer.Signal;
import edu.fpt.sep490_g22.ppswbs_backend.features.personalization.service.InterestScorer.SignalType;
import edu.fpt.sep490_g22.ppswbs_backend.features.productmanagement.facade.CartSaleFact;
import edu.fpt.sep490_g22.ppswbs_backend.features.productmanagement.facade.CatalogueSalesFacade;
import edu.fpt.sep490_g22.ppswbs_backend.features.productmanagement.facade.ProductCategoryRef;
import edu.fpt.sep490_g22.ppswbs_backend.features.productmanagement.facade.RecommendableProduct;
import edu.fpt.sep490_g22.ppswbs_backend.features.productmanagement.facade.RecommendableQuery;
import edu.fpt.sep490_g22.ppswbs_backend.features.readyringsales.facade.MemberRetailSignalFacade;
import edu.fpt.sep490_g22.ppswbs_backend.features.readyringsales.facade.MemberRetailSignalFacade.CartLineSignal;
import edu.fpt.sep490_g22.ppswbs_backend.features.readyringsales.facade.MemberRetailSignalFacade.PurchasedLine;
import edu.fpt.sep490_g22.ppswbs_backend.features.readyringsales.facade.MemberRetailSignalFacade.VariantSales;
import org.springframework.beans.factory.ObjectProvider;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.time.Clock;
import java.time.Instant;
import java.util.ArrayList;
import java.util.Comparator;
import java.util.HashSet;
import java.util.LinkedHashMap;
import java.util.LinkedHashSet;
import java.util.List;
import java.util.Map;
import java.util.Set;
import java.util.function.Function;
import java.util.stream.Collectors;

/**
 * WF-05 (015 T020): up to 8 recommendations for a Member. Reads only, writes nothing and caches nothing (R4), so a
 * deletion or a switch to OFF shows on the next load. Cross-module data comes only through the FE-02
 * {@link CatalogueSalesFacade} and the FE-08 {@link MemberRetailSignalFacade}; scoring is {@link InterestScorer}.
 *
 * <p>In every state the products of the Member's current cart and of every purchase not cancelled after payment, with
 * no time limit, are left out of the strip (FR-003, thinh 2026-12-14); the 90-day window applies to scoring only.
 * When the state is not {@code ON}, those reads serve only that exclusion: no paid line, cart line or view is a signal
 * or a reason (FR-020c), views are not read at all, and the strip holds best sellers, then new arrivals. A view counts
 * only while its product is publicly visible, so a deleted product's views stop contributing; purchases and cart
 * lines keep their category even when the product is hidden. A facade failure is not caught: the request fails and
 * the client hides the strip (FR-006).
 */
@Service
public class RecommendationService {

    /** Variant rows read for best-seller ranking; products are ranked by their summed quantity. */
    static final int BEST_SELLING_VARIANTS = 200;

    private final PersonalizationSettingService settings;
    private final MemberProductViewRepository views;
    private final MemberRetailSignalFacade retail;
    private final CatalogueSalesFacade catalogue;
    private final Clock clock;

    public RecommendationService(PersonalizationSettingService settings, MemberProductViewRepository views,
                                 MemberRetailSignalFacade retail, CatalogueSalesFacade catalogue,
                                 ObjectProvider<Clock> clock) {
        this.settings = settings;
        this.views = views;
        this.retail = retail;
        this.catalogue = catalogue;
        this.clock = clock.getIfAvailable(Clock::systemUTC);
    }

    @Transactional(readOnly = true)
    public Selection recommend(long memberAccountId) {
        Instant now = clock.instant();
        Instant since = now.minus(InterestScorer.WINDOW);

        Map<Long, Long> soldByProduct = soldByProduct(since);
        List<RecommendableProduct> bestSellers = bestSellers(soldByProduct);

        List<CategoryInterest> interests = List.of();
        Set<Long> excluded;
        if (settings.read(memberAccountId).state() == PersonalizationState.ON) {
            Personal personal = personalSignals(memberAccountId, since, true);
            interests = InterestScorer.score(personal.signals(), now);
            excluded = personal.excluded();
        } else {
            excluded = ownedProducts(memberAccountId);
        }

        // One read per scored category (the 50 newest); InterestScorer adds the category's best sellers from
        // bestSellers, so an older top seller of a large category stays a candidate (FR-010, thinh 2026-12-14).
        Set<Long> leaveOut = excluded;
        Function<Long, List<RecommendableProduct>> candidatesOf = categoryId -> catalogue.listRecommendable(
                new RecommendableQuery(Set.of(categoryId), leaveOut, RecommendableQuery.Ordering.NEWEST,
                        RecommendableQuery.MAX_LIMIT));
        InterestScorer.NewArrivals newArrivals = (exclude, limit) -> catalogue.listRecommendable(
                new RecommendableQuery(Set.of(), exclude, RecommendableQuery.Ordering.NEWEST,
                        Math.clamp(limit, RecommendableQuery.MIN_LIMIT, RecommendableQuery.MAX_LIMIT)));
        return InterestScorer.select(interests, candidatesOf, soldByProduct, excluded, bestSellers, newArrivals);
    }

    /**
     * For the "for you" order of the public product list (thinh 2026-12-01).
     *
     * @param categoryIds        the Member's scored categories, highest interest first (same scoring as
     *                           {@link #recommend}), at most {@link #MAX_RANKED_CATEGORIES}
     * @param bestSellerProductIds products of those categories sold in the 90-day window, highest quantity first
     *                           (ties: lower product ID), at most {@link #MAX_BEST_SELLERS}; the same for every Member
     */
    public record Interests(List<Long> categoryIds, List<Long> bestSellerProductIds) {
        static final Interests NONE = new Interests(List.of(), List.of());
    }

    /** Same bounds as the public list's preferred categories and products. */
    static final int MAX_RANKED_CATEGORIES = 20;
    static final int MAX_BEST_SELLERS = 50;

    /** Empty when the state is not {@code ON}; then nothing personal is read. */
    @Transactional(readOnly = true)
    public Interests interests(long memberAccountId) {
        if (settings.read(memberAccountId).state() != PersonalizationState.ON) {
            return Interests.NONE;
        }
        Instant now = clock.instant();
        Instant since = now.minus(InterestScorer.WINDOW);
        List<Long> categories = InterestScorer.score(personalSignals(memberAccountId, since, false).signals(), now)
                .stream()
                .map(CategoryInterest::categoryId)
                .limit(MAX_RANKED_CATEGORIES)
                .toList();
        if (categories.isEmpty()) {
            return Interests.NONE;
        }
        Map<Long, Long> sold = soldByProduct(since);
        Set<Long> wanted = Set.copyOf(categories);
        Map<Long, ProductCategoryRef> refs = sold.isEmpty() ? Map.of() : catalogue.categoriesOfProducts(sold.keySet());
        List<Long> bestSellers = sold.entrySet().stream()
                .filter(entry -> {
                    ProductCategoryRef ref = refs.get(entry.getKey());
                    return ref != null && ref.published() && wanted.contains(ref.categoryId());
                })
                .sorted(Map.Entry.<Long, Long>comparingByValue().reversed().thenComparing(Map.Entry.comparingByKey()))
                .map(Map.Entry::getKey)
                .limit(MAX_BEST_SELLERS)
                .toList();
        return new Interests(categories, bestSellers);
    }

    private record Personal(List<Signal> signals, Set<Long> excluded) {
    }

    /**
     * WF-05 steps 3–4: signals mapped variant → product → category; unknown products are left out. With
     * {@code readEverBought} the exclusion also holds every product ever bought (no time bound, FR-003); the signals
     * stay those of the 90-day window.
     */
    private Personal personalSignals(long memberAccountId, Instant since, boolean readEverBought) {
        List<PurchasedLine> paid = retail.paidLinesSince(memberAccountId, since);
        List<CartLineSignal> cart = retail.currentCartLines(memberAccountId);
        List<MemberProductView> viewed = views.findByMemberAccountIdAndViewedAtAfterOrderByViewedAtDesc(
                memberAccountId, since);
        List<Long> everBought = readEverBought ? retail.purchasedVariantIds(memberAccountId) : List.of();

        Set<Long> variantIds = new LinkedHashSet<>();
        paid.forEach(line -> variantIds.add(line.variantId()));
        cart.forEach(line -> variantIds.add(line.variantId()));
        variantIds.addAll(everBought);
        Map<Long, Long> productOfVariant = productOfVariant(variantIds);

        Set<Long> productIds = new LinkedHashSet<>(productOfVariant.values());
        viewed.forEach(view -> productIds.add(view.getProductId()));
        Map<Long, ProductCategoryRef> refs = productIds.isEmpty() ? Map.of()
                : catalogue.categoriesOfProducts(productIds);

        List<Signal> signals = new ArrayList<>();
        Set<Long> excluded = new HashSet<>();
        for (Long variantId : everBought) {
            Long product = productOfVariant.get(variantId);
            if (product != null) {
                excluded.add(product);
            }
        }
        for (PurchasedLine line : paid) {
            Long product = productOfVariant.get(line.variantId());
            if (product != null) {
                excluded.add(product);
                add(signals, SignalType.PURCHASED, refs.get(product), line.paidAt());
            }
        }
        for (CartLineSignal line : cart) {
            Long product = productOfVariant.get(line.variantId());
            if (product != null) {
                excluded.add(product);
                add(signals, SignalType.IN_CART, refs.get(product), line.addedAt());
            }
        }
        for (MemberProductView view : viewed) {
            ProductCategoryRef ref = refs.get(view.getProductId());
            if (ref != null && ref.published()) {
                add(signals, SignalType.VIEWED, ref, view.getViewedAt());
            }
        }
        return new Personal(signals, excluded);
    }

    /**
     * FR-003 when the state is not {@code ON} (thinh 2026-12-14): the products of the current cart and of every
     * purchase, used only to leave them out. Only variant IDs are read (no purchase time, no view) and nothing becomes
     * a signal or a reason (FR-020c).
     */
    private Set<Long> ownedProducts(long memberAccountId) {
        Set<Long> variantIds = new LinkedHashSet<>(retail.purchasedVariantIds(memberAccountId));
        retail.currentCartLines(memberAccountId).forEach(line -> variantIds.add(line.variantId()));
        return new HashSet<>(productOfVariant(variantIds).values());
    }

    private static void add(List<Signal> signals, SignalType type, ProductCategoryRef ref, Instant at) {
        if (ref != null) {
            signals.add(new Signal(type, ref.productId(), ref.categoryId(), ref.productName(), at));
        }
    }

    /** FR-012: quantity sold in paid branch orders of the window, summed per product. */
    private Map<Long, Long> soldByProduct(Instant since) {
        List<VariantSales> sales = retail.bestSellingVariants(since, BEST_SELLING_VARIANTS);
        Map<Long, Long> productOfVariant = productOfVariant(
                sales.stream().map(VariantSales::variantId).collect(Collectors.toCollection(LinkedHashSet::new)));
        Map<Long, Long> sold = new LinkedHashMap<>();
        for (VariantSales line : sales) {
            Long product = productOfVariant.get(line.variantId());
            if (product != null) {
                sold.merge(product, line.quantity(), Long::sum);
            }
        }
        return sold;
    }

    /** Published, buyable best sellers, highest quantity first (ties: lower product ID). */
    private List<RecommendableProduct> bestSellers(Map<Long, Long> soldByProduct) {
        if (soldByProduct.isEmpty()) {
            return List.of();
        }
        Comparator<RecommendableProduct> byQuantity = Comparator
                .comparingLong((RecommendableProduct p) -> soldByProduct.getOrDefault(p.productId(), 0L)).reversed()
                .thenComparingLong(RecommendableProduct::productId);
        return catalogue.readRecommendable(soldByProduct.keySet()).stream().sorted(byQuantity).toList();
    }

    /**
     * Variant → product through {@code readSaleFacts}. Sizes are never hard-deleted by the application; an unknown
     * size would be {@code NOT_FOUND} and fail the request (WF-05 failure 1: the client hides the strip).
     */
    private Map<Long, Long> productOfVariant(Set<Long> variantIds) {
        if (variantIds.isEmpty()) {
            return Map.of();
        }
        return catalogue.readSaleFacts(variantIds).stream().collect(Collectors.toMap(CartSaleFact::variantId,
                CartSaleFact::productId, (first, second) -> first, LinkedHashMap::new));
    }
}
