package edu.fpt.sep490_g22.ppswbs_backend.features.productmanagement.service;

import edu.fpt.sep490_g22.ppswbs_backend.features.productmanagement.dao.ProductRepository;
import edu.fpt.sep490_g22.ppswbs_backend.features.productmanagement.dao.PublicCatalogueQueryRepository;
import edu.fpt.sep490_g22.ppswbs_backend.features.productmanagement.dao.PublicCatalogueQueryRepository.RecommendableRow;
import edu.fpt.sep490_g22.ppswbs_backend.features.productmanagement.dto.PublicCatalogueDtos;
import edu.fpt.sep490_g22.ppswbs_backend.features.productmanagement.entity.Product;
import edu.fpt.sep490_g22.ppswbs_backend.features.productmanagement.facade.CatalogueSalesException;
import edu.fpt.sep490_g22.ppswbs_backend.features.productmanagement.facade.ProductCategoryRef;
import edu.fpt.sep490_g22.ppswbs_backend.features.productmanagement.facade.PublicProductCard;
import edu.fpt.sep490_g22.ppswbs_backend.features.productmanagement.facade.RecommendableProduct;
import edu.fpt.sep490_g22.ppswbs_backend.features.productmanagement.facade.RecommendableQuery;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.time.Instant;
import java.util.ArrayList;
import java.util.Collection;
import java.util.Collections;
import java.util.Comparator;
import java.util.HashMap;
import java.util.HashSet;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;
import java.util.Objects;
import java.util.Set;
import java.util.TreeSet;
import java.util.function.Function;
import java.util.stream.Collectors;

/**
 * FE-15 read-only catalogue facts behind {@code CatalogueSalesFacade} (015 contracts/facade-extensions.md, T006).
 * "Recommendable" is exactly the public listing rule with {@code canBuy=true}: publicly eligible (published, not
 * deleted, active category, READY image, applied price) and at least one size buyable at a branch after holds
 * ({@link PublicCatalogueProjection#availability}). Cards come from {@link PublicCatalogueProjection#load}, the same
 * projection as the public API. No catalogue lock or source guard is taken.
 */
@Service
public class RecommendableCatalogueService {

    /** Public "newest": creation time descending, then product ID descending ({@code PublicCatalogueQueryService}). */
    private static final Comparator<Map.Entry<Long, Instant>> NEWEST_FIRST = Map.Entry.<Long, Instant>comparingByValue()
            .reversed()
            .thenComparing(Map.Entry.<Long, Instant>comparingByKey().reversed());

    private final ProductRepository products;
    private final PublicCatalogueQueryRepository publicQueries;
    private final PublicCatalogueProjection projection;

    public RecommendableCatalogueService(ProductRepository products, PublicCatalogueQueryRepository publicQueries,
                                         PublicCatalogueProjection projection) {
        this.products = products;
        this.publicQueries = publicQueries;
        this.projection = projection;
    }

    @Transactional(readOnly = true)
    public Map<Long, ProductCategoryRef> categoriesOfProducts(Collection<Long> productIds) {
        Set<Long> ids = ids(productIds);
        if (ids.isEmpty()) {
            return Map.of();
        }
        Set<Long> eligible = new HashSet<>(publicQueries.findEligibleIds(ids));
        Map<Long, Product> found = products.findAllById(ids).stream()
                .collect(Collectors.toMap(Product::getId, Function.identity()));
        Map<Long, ProductCategoryRef> result = new LinkedHashMap<>();
        for (Long id : ids) {
            Product product = found.get(id);
            if (product != null) {
                result.put(id, new ProductCategoryRef(id, product.getCategoryId(), product.getName(),
                        eligible.contains(id)));
            }
        }
        return Collections.unmodifiableMap(result);
    }

    @Transactional(readOnly = true)
    public List<RecommendableProduct> listRecommendable(RecommendableQuery query) {
        if (query == null) {
            throw invalid("A query is required.");
        }
        List<RecommendableRow> rows = publicQueries.findRecommendableCandidates(query.categoryIds());
        if (rows.isEmpty()) {
            return List.of();
        }
        Map<Long, PublicCatalogueProjection.SizeAvailability> availability = projection.availability(rows.stream()
                .map(row -> new PublicCatalogueProjection.SizeLine(row.variantId(), row.saleEnabled(),
                        row.remainingUnsold()))
                .toList());
        Map<Long, Instant> buyable = new HashMap<>();
        for (RecommendableRow row : rows) {
            if (!query.excludeProductIds().contains(row.productId()) && availability.get(row.variantId()).canBuy()) {
                buyable.put(row.productId(), row.createdAt());
            }
        }
        Comparator<Map.Entry<Long, Instant>> order = switch (query.ordering()) {
            case NEWEST -> NEWEST_FIRST;
        };
        List<Long> chosen = buyable.entrySet().stream()
                .sorted(order)
                .limit(query.limit())
                .map(Map.Entry::getKey)
                .toList();
        return cards(chosen);
    }

    @Transactional(readOnly = true)
    public List<RecommendableProduct> readRecommendable(Collection<Long> productIds) {
        Set<Long> ids = ids(productIds);
        if (ids.isEmpty()) {
            return List.of();
        }
        return cards(new ArrayList<>(ids));
    }

    /** Public cards of the given products in the given order; products not eligible or not buyable now are left out. */
    private List<RecommendableProduct> cards(List<Long> productIds) {
        if (productIds.isEmpty()) {
            return List.of();
        }
        return projection.load(productIds).stream()
                .filter(PublicCatalogueDtos.PublicProduct::canBuy)
                .map(RecommendableCatalogueService::recommendable)
                .toList();
    }

    private static RecommendableProduct recommendable(PublicCatalogueDtos.PublicProduct product) {
        return new RecommendableProduct(Long.parseLong(product.id()), Long.parseLong(product.category().id()),
                product.createdAt(), card(product));
    }

    static PublicProductCard card(PublicCatalogueDtos.PublicProduct product) {
        return new PublicProductCard(product.id(), product.name(), product.description(),
                new PublicProductCard.Category(product.category().id(), product.category().name()),
                product.images().stream()
                        .map(image -> new PublicProductCard.Image(image.id(), image.url(), image.altText(),
                                image.position()))
                        .toList(),
                product.variants().stream()
                        .map(variant -> new PublicProductCard.Variant(variant.id(), variant.size(), variant.sku(),
                                variant.appliedPrice(), variant.currency(), variant.saleEnabled(), variant.canBuy(),
                                variant.assignedToBranches(),
                                variant.branches() == null ? List.of() : variant.branches().stream()
                                        .map(branch -> new PublicProductCard.VariantBranch(branch.locationId(),
                                                branch.canBuy(), branch.availableQuantity()))
                                        .toList(),
                                variant.availableQuantity()))
                        .toList(),
                new PublicProductCard.PriceRange(product.priceRange().minimum(), product.priceRange().maximum(),
                        product.priceRange().currency()),
                product.canBuy(), product.createdAt());
    }

    /** Distinct IDs in ascending order; a null collection or a null ID is {@code INVALID_REQUEST}. */
    private static Set<Long> ids(Collection<Long> productIds) {
        if (productIds == null || productIds.stream().anyMatch(Objects::isNull)) {
            throw invalid("Product IDs must be given and must not be empty.");
        }
        return new TreeSet<>(productIds);
    }

    private static CatalogueSalesException invalid(String message) {
        return new CatalogueSalesException(CatalogueSalesException.Reason.INVALID_REQUEST, message);
    }
}
