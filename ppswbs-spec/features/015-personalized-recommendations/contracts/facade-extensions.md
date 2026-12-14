# Facade Extensions: Personalized Product Recommendations

**Date created**: 2026-12-01
**Date updated**: 2026-12-14
**Author**: thinh
**Last updated by**: thinh

Status: PROPOSED. Signatures are draft; names are contracts once approved.
All methods are read-only, run in the provider's read-only transaction and return boundary records
declared in the provider's `facade` package.

## FE-02 `productmanagement` — extend `CatalogueSalesFacade` (owner: Đặng Thị Khương)

```text
Map<Long, ProductCategoryRef> categoriesOfProducts(Collection<Long> productIds)
    ProductCategoryRef(long productId, long categoryId, String productName, boolean published)
    Unknown ids are absent from the map.

List<RecommendableProduct> listRecommendable(RecommendableQuery query)
    RecommendableQuery(Collection<Long> categoryIds /* empty = any */, Collection<Long> excludeProductIds,
                       Ordering ordering /* NEWEST */, int limit /* 1..50 */)
    RecommendableProduct(long productId, long categoryId, Instant createdAt, PublicProductCard card)
    Returns only published products buyable at one or more branches (same rule as public `canBuy=true`).
    PublicProductCard carries the fields of the existing public `PublicProduct` response.

List<RecommendableProduct> readRecommendable(Collection<Long> productIds)
    Same filter; preserves no order. Used to render best sellers chosen by FE-08 counts.
```

Existing `readSaleFacts(variantIds)` already maps variant → product and is reused for cart and order lines.

## FE-08 `readyringsales` — new `MemberRetailSignalFacade` (owner: thinh)

```text
List<PurchasedLine> paidLinesSince(long memberAccountId, Instant since)
    PurchasedLine(long variantId, Instant paidAt)        // orders with payment state PAID

List<Long> purchasedVariantIds(long memberAccountId)    // added 2026-12-14 (T041, FR-003)
    distinct variant IDs of PAID orders not cancelled after payment, no time bound, ascending; exclusion only

List<CartLineSignal> currentCartLines(long memberAccountId)
    CartLineSignal(long variantId, Instant addedAt)      // retail_cart_lines.createdAt

List<VariantSales> bestSellingVariants(Instant since, int limit)
    VariantSales(long variantId, long quantity)          // PAID orders, JPQL aggregate, quantity desc
```

## Dependency direction

`personalization → productmanagement::facade`, `personalization → readyringsales::facade`,
`personalization → accountmanagement::facade`. Neither provider depends on `personalization`.
`readyringsales` already depends on `productmanagement`; this design adds no reverse edge.
