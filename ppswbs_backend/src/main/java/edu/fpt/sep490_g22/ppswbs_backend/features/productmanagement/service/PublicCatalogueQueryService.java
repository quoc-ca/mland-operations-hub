package edu.fpt.sep490_g22.ppswbs_backend.features.productmanagement.service;

import edu.fpt.sep490_g22.ppswbs_backend.features.productmanagement.dao.ProductCategoryRepository;
import edu.fpt.sep490_g22.ppswbs_backend.features.productmanagement.dao.PublicCatalogueQueryRepository;
import edu.fpt.sep490_g22.ppswbs_backend.features.productmanagement.dao.PublicCatalogueQueryRepository.CandidateRow;
import edu.fpt.sep490_g22.ppswbs_backend.features.productmanagement.dto.CategoryDtos;
import edu.fpt.sep490_g22.ppswbs_backend.features.productmanagement.dto.ManagementProductDtos;
import edu.fpt.sep490_g22.ppswbs_backend.features.productmanagement.dto.PublicCatalogueDtos;
import edu.fpt.sep490_g22.ppswbs_backend.features.productmanagement.entity.ProductCategory;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.PageRequest;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.math.BigInteger;
import java.text.Collator;
import java.text.Normalizer;
import java.time.Instant;
import java.util.Comparator;
import java.util.LinkedHashMap;
import java.util.LinkedHashSet;
import java.util.List;
import java.util.Locale;
import java.util.Map;

/**
 * Public catalogue search, filter, sort and paging (T068, US8, FR-032/033/035). No identity is needed.
 *
 * <ul>
 *   <li>Keyword: trimmed, at most 200 code points, case-insensitive literal substring of the product name only, with
 *       the accents as typed ("vàng" does not match "vầng"; thinh 2026-12-01).
 *       Category must be active. Price bounds are inclusive whole VND, minimum &lt;= maximum.</li>
 *   <li>Price range and "can buy" must hold for the same size (FR-033): a disabled size's price never pairs
 *       with another size's availability.</li>
 *   <li>Sorts: name A–Z (default; with preferred categories, those categories first), price ascending/descending
 *       by the lowest matching size price, newest by
 *       creation time; ties by product ID. 20 products per page.</li>
 *   <li>The sort keys of every matching product are read first (small scalar rows), filtered and paged; then
 *       only the page's products are loaded. Pages are therefore never short because of filtering.</li>
 * </ul>
 */
@Service
public class PublicCatalogueQueryService {

    public enum Sort {
        NAME_ASC("name-asc"),
        PRICE_ASC("price-asc"),
        PRICE_DESC("price-desc"),
        NEWEST("newest");

        private final String value;

        Sort(String value) {
            this.value = value;
        }

        static Sort parse(String raw) {
            if (raw == null) {
                return NAME_ASC;
            }
            for (Sort sort : values()) {
                if (sort.value.equals(raw)) {
                    return sort;
                }
            }
            throw new CatalogueException(CatalogueErrorCode.INVALID_SORT);
        }
    }

    /**
     * @param preferredCategoryIds optional comma-separated category IDs, most preferred first (FE-15 "for you" order,
     *                             supplied by the client from its own interests). Used only with the default sort:
     *                             products of these categories come first in this order, each group by name; unknown
     *                             or inactive IDs are ignored. At most {@value #MAX_PREFERRED_CATEGORIES} IDs.
     * @param preferredProductIds  optional comma-separated product IDs in the order to show them inside a preferred
     *                             category (FE-15: best sellers of the Member's categories). Only with preferred
     *                             categories; products not listed follow by name; other categories stay by name.
     *                             At most {@value #MAX_PREFERRED_PRODUCTS} IDs.
     */
    public record Filter(String q, String categoryId, String minimumPrice, String maximumPrice, Boolean canBuy,
                         String sort, Integer page, String preferredCategoryIds, String preferredProductIds) {

        public Filter(String q, String categoryId, String minimumPrice, String maximumPrice, Boolean canBuy,
                      String sort, Integer page) {
            this(q, categoryId, minimumPrice, maximumPrice, canBuy, sort, page, null, null);
        }
    }

    static final int MAX_PREFERRED_CATEGORIES = 20;
    static final int MAX_PREFERRED_PRODUCTS = 50;

    /** Vietnamese alphabetical order, ignoring case. */
    private static final Collator NAME_ORDER = vietnameseOrder();

    private record ProductKey(Long productId, String name, Instant createdAt, Long categoryId, BigInteger lowestPrice) {
    }

    private final PublicCatalogueQueryRepository publicQueries;
    private final PublicCatalogueProjection projection;
    private final ProductCategoryRepository categories;

    public PublicCatalogueQueryService(PublicCatalogueQueryRepository publicQueries,
                                       PublicCatalogueProjection projection, ProductCategoryRepository categories) {
        this.publicQueries = publicQueries;
        this.projection = projection;
        this.categories = categories;
    }

    @Transactional(readOnly = true)
    public PublicCatalogueDtos.PublicProductPage list(Filter filter) {
        String keyword = CatalogueValues.searchQuery("q", filter.q());
        Long categoryId = filter.categoryId() == null ? null : CatalogueValues.parseId("categoryId", filter.categoryId());
        BigInteger minimum = filter.minimumPrice() == null ? null
                : CatalogueValues.parseQuantity("minimumPrice", filter.minimumPrice());
        BigInteger maximum = filter.maximumPrice() == null ? null
                : CatalogueValues.parseQuantity("maximumPrice", filter.maximumPrice());
        if (minimum != null && maximum != null && minimum.compareTo(maximum) > 0) {
            throw CatalogueException.invalidField("minimumPrice", "The minimum price must not exceed the maximum price.");
        }
        Sort sort = Sort.parse(filter.sort());
        // A keyword search is never reordered by a Member's preferences (thinh 2026-12-01).
        List<Long> preferred = filter.sort() == null && keyword == null
                ? preferredIds("preferredCategoryIds", filter.preferredCategoryIds(), MAX_PREFERRED_CATEGORIES)
                : List.of();
        List<Long> preferredProducts = preferred.isEmpty() ? List.of()
                : preferredIds("preferredProductIds", filter.preferredProductIds(), MAX_PREFERRED_PRODUCTS);
        int page = filter.page() == null ? 0 : filter.page();
        if (page < 0) {
            throw CatalogueException.invalidField("page", "Page must be zero or greater.");
        }
        if (categoryId != null && categories.findByIdAndActiveTrue(categoryId).isEmpty()) {
            throw CatalogueException.invalidField("categoryId", "The category does not exist or is not active.");
        }
        boolean onlyBuyable = Boolean.TRUE.equals(filter.canBuy());

        List<CandidateRow> rows = publicQueries.findCandidates(new PublicCatalogueQueryRepository.Criteria(
                keyword == null ? null : "%" + escapeLike(foldCase(keyword)) + "%",
                categoryId, minimum, maximum, onlyBuyable));
        if (keyword != null) {
            // The database match ignores accents; keep only names that contain the keyword with its accents.
            String wanted = foldCase(keyword);
            rows = rows.stream().filter(row -> row.name() != null && foldCase(row.name()).contains(wanted)).toList();
        }
        if (onlyBuyable) {
            // US10 FR-052/FR-033: buyable at at least one branch, with the same size passing the price filter.
            Map<Long, PublicCatalogueProjection.SizeAvailability> availability = projection.availability(rows.stream()
                    .map(row -> new PublicCatalogueProjection.SizeLine(row.variantId(), row.saleEnabled(),
                            row.remainingUnsold()))
                    .toList());
            rows = rows.stream().filter(row -> availability.get(row.variantId()).canBuy()).toList();
        }
        Map<Long, ProductKey> keys = new LinkedHashMap<>();
        for (CandidateRow row : rows) {
            keys.merge(row.productId(), new ProductKey(row.productId(), row.name(), row.createdAt(), row.categoryId(),
                    row.appliedPrice()), (a, b) -> a.lowestPrice().compareTo(b.lowestPrice()) <= 0 ? a : b);
        }
        Comparator<ProductKey> order = comparator(sort);
        if (!preferred.isEmpty()) {
            // Preferred categories first in the given order; inside one of them the listed products (best sellers)
            // first in the given order; everything else keeps the default order.
            Comparator<ProductKey> byPreference = Comparator.comparingInt(key -> rank(preferred, key.categoryId()));
            Comparator<ProductKey> byListedProduct = Comparator.comparingInt(key ->
                    rank(preferred, key.categoryId()) == Integer.MAX_VALUE ? Integer.MAX_VALUE
                            : rank(preferredProducts, key.productId()));
            order = byPreference.thenComparing(byListedProduct).thenComparing(order);
        }
        List<Long> ordered = keys.values().stream().sorted(order).map(ProductKey::productId).toList();
        int from = (int) Math.min((long) page * ManagementProductDtos.PAGE_SIZE, ordered.size());
        int to = Math.min(from + ManagementProductDtos.PAGE_SIZE, ordered.size());
        return new PublicCatalogueDtos.PublicProductPage(projection.load(ordered.subList(from, to)), page,
                ManagementProductDtos.PAGE_SIZE, Integer.toString(ordered.size()));
    }

    /** A product that is hidden, deleted or otherwise ineligible is "not found", like one that never existed. */
    @Transactional(readOnly = true)
    public PublicCatalogueDtos.PublicProduct get(String productId) {
        long id = CatalogueValues.parseId("productId", productId);
        return projection.load(List.of(id)).stream().findFirst()
                .orElseThrow(() -> new CatalogueException(CatalogueErrorCode.PRODUCT_NOT_FOUND));
    }

    /** Active categories only, for the public filter. */
    @Transactional(readOnly = true)
    public CategoryDtos.CategoryPage categories(Integer page) {
        int pageNumber = page == null ? 0 : page;
        if (pageNumber < 0) {
            throw CatalogueException.invalidField("page", "Page must be zero or greater.");
        }
        Page<ProductCategory> found = categories.findAllByActiveTrueOrderByNameAscIdAsc(
                PageRequest.of(pageNumber, ManagementProductDtos.PAGE_SIZE));
        return new CategoryDtos.CategoryPage(found.getContent().stream().map(ProductCategoryService::view).toList(),
                pageNumber, ManagementProductDtos.PAGE_SIZE, Long.toString(found.getTotalElements()));
    }

    /** Lower case in composed form (NFC), so "Vàng" typed with combining marks still matches; accents are kept. */
    private static String foldCase(String text) {
        return Normalizer.normalize(text, Normalizer.Form.NFC).toLowerCase(Locale.ROOT);
    }

    /** Position in the list, or {@link Integer#MAX_VALUE} when absent. */
    private static int rank(List<Long> ids, Long id) {
        int index = ids.indexOf(id);
        return index < 0 ? Integer.MAX_VALUE : index;
    }

    /** Parses "12,14": blank means none; each entry must be an ID; duplicates keep their first position. */
    private static List<Long> preferredIds(String field, String raw, int max) {
        if (raw == null || raw.isBlank()) {
            return List.of();
        }
        String[] parts = raw.split(",", -1);
        if (parts.length > max) {
            throw CatalogueException.invalidField(field, "At most " + max + " IDs are allowed.");
        }
        LinkedHashSet<Long> ids = new LinkedHashSet<>();
        for (String part : parts) {
            ids.add(CatalogueValues.parseId(field, part.trim()));
        }
        return List.copyOf(ids);
    }

    private static Comparator<ProductKey> comparator(Sort sort) {
        Comparator<ProductKey> byId = Comparator.comparing(ProductKey::productId);
        return switch (sort) {
            case NAME_ASC -> Comparator.comparing(ProductKey::name, NAME_ORDER).thenComparing(byId);
            case PRICE_ASC -> Comparator.comparing(ProductKey::lowestPrice).thenComparing(byId);
            case PRICE_DESC -> Comparator.comparing(ProductKey::lowestPrice).reversed().thenComparing(byId);
            case NEWEST -> Comparator.comparing(ProductKey::createdAt).reversed().thenComparing(byId.reversed());
        };
    }

    private static Collator vietnameseOrder() {
        Collator collator = Collator.getInstance(Locale.forLanguageTag("vi"));
        collator.setStrength(Collator.SECONDARY);
        return collator;
    }

    private static String escapeLike(String text) {
        return text.replace("!", "!!").replace("%", "!%").replace("_", "!_");
    }
}
