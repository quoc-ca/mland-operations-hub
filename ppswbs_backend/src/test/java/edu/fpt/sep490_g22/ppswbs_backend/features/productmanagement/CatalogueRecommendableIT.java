package edu.fpt.sep490_g22.ppswbs_backend.features.productmanagement;

import edu.fpt.sep490_g22.ppswbs_backend.features.productmanagement.dao.ProductVariantRepository;
import edu.fpt.sep490_g22.ppswbs_backend.features.productmanagement.entity.PriceProposal;
import edu.fpt.sep490_g22.ppswbs_backend.features.productmanagement.entity.ProductVariant;
import edu.fpt.sep490_g22.ppswbs_backend.features.productmanagement.facade.AvailabilityGuardPort;
import edu.fpt.sep490_g22.ppswbs_backend.features.productmanagement.facade.CatalogueSalesException;
import edu.fpt.sep490_g22.ppswbs_backend.features.productmanagement.facade.CatalogueSalesException.Reason;
import edu.fpt.sep490_g22.ppswbs_backend.features.productmanagement.facade.CatalogueSalesFacade;
import edu.fpt.sep490_g22.ppswbs_backend.features.productmanagement.facade.ProductCategoryRef;
import edu.fpt.sep490_g22.ppswbs_backend.features.productmanagement.facade.PublicProductCard;
import edu.fpt.sep490_g22.ppswbs_backend.features.productmanagement.facade.RecommendableProduct;
import edu.fpt.sep490_g22.ppswbs_backend.features.productmanagement.facade.RecommendableQuery;
import edu.fpt.sep490_g22.ppswbs_backend.features.productmanagement.facade.RecommendableQuery.Ordering;
import edu.fpt.sep490_g22.ppswbs_backend.features.productmanagement.service.CreateProductService;
import edu.fpt.sep490_g22.ppswbs_backend.features.productmanagement.service.DeleteProductService;
import edu.fpt.sep490_g22.ppswbs_backend.features.productmanagement.service.PriceApplicationService;
import edu.fpt.sep490_g22.ppswbs_backend.features.productmanagement.service.ProductPublicationService;
import edu.fpt.sep490_g22.ppswbs_backend.features.productmanagement.service.PublicCatalogueQueryService;
import edu.fpt.sep490_g22.ppswbs_backend.features.productmanagement.service.VariantSaleStatusService;
import edu.fpt.sep490_g22.ppswbs_backend.features.productmanagement.support.CatalogueFlowFixture;
import edu.fpt.sep490_g22.ppswbs_backend.features.productmanagement.support.CatalogueTestSupport;
import edu.fpt.sep490_g22.ppswbs_backend.features.productmanagement.support.TestOnlyAvailabilityGuard;
import org.assertj.core.api.ThrowableAssert;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.boot.test.context.TestConfiguration;
import org.springframework.context.annotation.Bean;
import org.springframework.context.annotation.Import;
import org.springframework.context.annotation.Primary;
import org.springframework.test.context.ActiveProfiles;
import org.springframework.transaction.support.TransactionTemplate;

import java.util.Comparator;
import java.util.List;
import java.util.Map;
import java.util.Set;
import java.util.UUID;

import static edu.fpt.sep490_g22.ppswbs_backend.features.productmanagement.support.CatalogueTestSupport.MANAGER;
import static edu.fpt.sep490_g22.ppswbs_backend.features.productmanagement.support.CatalogueTestSupport.STAFF;
import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;

/**
 * 015 T007 evidence on the MySQL 8.4 test database: the three FE-15 read methods of {@link CatalogueSalesFacade}
 * (contracts/facade-extensions.md). Every product here is new and gets its own new category, so the category-scoped
 * assertions do not depend on other rows of the shared test database.
 */
@SpringBootTest(webEnvironment = SpringBootTest.WebEnvironment.NONE)
@ActiveProfiles(CatalogueTestSupport.MYSQL_PROFILE)
@Import({CatalogueFlowFixture.class, CatalogueRecommendableIT.StubHolds.class})
class CatalogueRecommendableIT {

    @TestConfiguration
    static class StubHolds {
        static final TestOnlyAvailabilityGuard SOURCE = new TestOnlyAvailabilityGuard();

        // @Primary: the real FE-08 source is also a bean; these tests need controllable held quantities.
        @Bean
        @Primary
        AvailabilityGuardPort testOnlyAvailabilityGuard() {
            return SOURCE;
        }
    }

    @Autowired private CatalogueFlowFixture fixture;
    @Autowired private CatalogueSalesFacade sales;
    @Autowired private PublicCatalogueQueryService publicCatalogue;
    @Autowired private CreateProductService createProducts;
    @Autowired private PriceApplicationService applyService;
    @Autowired private ProductPublicationService publication;
    @Autowired private DeleteProductService deletion;
    @Autowired private VariantSaleStatusService saleStatus;
    @Autowired private ProductVariantRepository variants;
    @Autowired private TransactionTemplate transaction;

    @BeforeEach
    void resetHolds() {
        StubHolds.SOURCE.reset();
    }

    // ---- categoriesOfProducts ----

    @Test
    void categoriesOfProductsReportsCategoryNameAndCurrentPublication() {
        long visible = fixture.publishedProduct(STAFF, MANAGER);
        long hidden = fixture.publishedProduct(STAFF, MANAGER);
        publication.setPublication(STAFF, UUID.randomUUID(), Long.toString(hidden), fixture.productVersion(hidden), false);
        long deleted = fixture.publishedProduct(STAFF, MANAGER);
        deletion.delete(STAFF, UUID.randomUUID(), Long.toString(deleted), fixture.productVersion(deleted));
        long draft = fixture.draftProduct(STAFF);

        Map<Long, ProductCategoryRef> refs = sales.categoriesOfProducts(
                List.of(draft, Long.MAX_VALUE, deleted, hidden, visible, visible));

        assertThat(refs.keySet()).as("unknown IDs are absent, known ones in ascending order")
                .containsExactly(visible, hidden, deleted, draft);
        ProductCategoryRef ref = refs.get(visible);
        assertThat(ref.productId()).isEqualTo(visible);
        assertThat(ref.categoryId()).isEqualTo(fixture.categoryOf(visible));
        assertThat(ref.productName()).isEqualTo(publicCatalogue.get(Long.toString(visible)).name());
        assertThat(ref.published()).isTrue();
        assertThat(refs.get(hidden).published()).isFalse();
        assertThat(refs.get(hidden).categoryId()).isEqualTo(fixture.categoryOf(hidden));
        assertThat(refs.get(deleted).published()).isFalse();
        assertThat(refs.get(draft).published()).isFalse();
    }

    @Test
    void categoriesOfProductsGivesEmptyForEmptyInputAndRejectsNull() {
        assertThat(sales.categoriesOfProducts(List.of())).isEmpty();
        assertThat(sales.categoriesOfProducts(List.of(Long.MAX_VALUE))).isEmpty();
        assertInvalid(() -> sales.categoriesOfProducts(null));
        assertInvalid(() -> sales.categoriesOfProducts(java.util.Arrays.asList(1L, null)));
    }

    // ---- listRecommendable ----

    @Test
    void listRecommendableReturnsOnlyPublishedBuyableProductsOfTheCategoriesNewestFirst() {
        long categoryA = fixture.activeCategory();
        long categoryB = fixture.activeCategory();
        long a1 = publishedIn(categoryA);
        long a2 = publishedIn(categoryA);
        long hidden = publishedIn(categoryA);
        publication.setPublication(STAFF, UUID.randomUUID(), Long.toString(hidden), fixture.productVersion(hidden), false);
        long disabled = publishedIn(categoryA);
        ProductVariant onlyStockedSize = sizes(disabled).get(0);
        saleStatus.setSaleEnabled(STAFF, UUID.randomUUID(), onlyStockedSize.getId().toString(),
                onlyStockedSize.getVersion(), false);
        long fullyHeld = publishedIn(categoryA);
        StubHolds.SOURCE.setHeld(sizes(fullyHeld).get(0).getId(), 3);
        long excluded = publishedIn(categoryA);
        long b1 = publishedIn(categoryB);
        long deleted = publishedIn(categoryA);
        deletion.delete(STAFF, UUID.randomUUID(), Long.toString(deleted), fixture.productVersion(deleted));

        List<RecommendableProduct> inA = sales.listRecommendable(
                new RecommendableQuery(List.of(categoryA), List.of(excluded), Ordering.NEWEST, 50));
        assertThat(inA).extracting(RecommendableProduct::productId).containsExactly(a2, a1);

        List<RecommendableProduct> inBoth = sales.listRecommendable(
                new RecommendableQuery(Set.of(categoryA, categoryB), Set.of(), Ordering.NEWEST, 2));
        assertThat(inBoth).extracting(RecommendableProduct::productId).containsExactly(b1, excluded);

        List<RecommendableProduct> one = sales.listRecommendable(
                new RecommendableQuery(List.of(categoryA, categoryB), List.of(b1, excluded), Ordering.NEWEST, 1));
        assertThat(one).extracting(RecommendableProduct::productId).containsExactly(a2);
    }

    @Test
    void listRecommendableCarriesThePublicCard() {
        long category = fixture.activeCategory();
        long product = publishedIn(category);

        RecommendableProduct found = sales.listRecommendable(
                new RecommendableQuery(List.of(category), List.of(), Ordering.NEWEST, 8)).get(0);

        var publicView = publicCatalogue.get(Long.toString(product));
        assertThat(found.productId()).isEqualTo(product);
        assertThat(found.categoryId()).isEqualTo(category);
        assertThat(found.createdAt()).isEqualTo(publicView.createdAt());
        PublicProductCard card = found.card();
        assertThat(card.id()).isEqualTo(Long.toString(product));
        assertThat(card.name()).isEqualTo(publicView.name());
        assertThat(card.category().id()).isEqualTo(Long.toString(category));
        assertThat(card.canBuy()).isTrue();
        assertThat(card.images()).hasSize(1)
                .allSatisfy(image -> assertThat(image.url()).startsWith("/api/v1/product-media/"));
        assertThat(card.variants()).extracting(PublicProductCard.Variant::size).containsExactly(5, 12);
        assertThat(card.priceRange().minimum()).isEqualTo("150000");
        assertThat(card.priceRange().maximum()).isEqualTo("180000");
        assertThat(card.priceRange().currency()).isEqualTo("VND");
    }

    @Test
    void listRecommendableWithoutCategoryIsNewestFirstOverTheWholeCatalogue() {
        long newest = fixture.publishedProduct(STAFF, MANAGER);

        List<RecommendableProduct> any = sales.listRecommendable(
                new RecommendableQuery(List.of(), List.of(), Ordering.NEWEST, 50));
        assertThat(any).hasSizeBetween(1, 50)
                .allSatisfy(item -> assertThat(item.card().canBuy()).isTrue())
                .isSortedAccordingTo(Comparator.comparing(RecommendableProduct::createdAt).reversed()
                        .thenComparing(Comparator.comparingLong(RecommendableProduct::productId).reversed()));
        assertThat(any).extracting(RecommendableProduct::productId).contains(newest);

        List<RecommendableProduct> withoutIt = sales.listRecommendable(
                new RecommendableQuery(List.of(), List.of(newest), Ordering.NEWEST, 50));
        assertThat(withoutIt).extracting(RecommendableProduct::productId).doesNotContain(newest);
    }

    @Test
    void listRecommendableOfAnEmptyCategoryIsEmptyAndANullQueryIsRejected() {
        long empty = fixture.activeCategory();
        assertThat(sales.listRecommendable(new RecommendableQuery(List.of(empty), List.of(), Ordering.NEWEST, 8)))
                .isEmpty();
        assertInvalid(() -> sales.listRecommendable(null));
    }

    // ---- readRecommendable ----

    @Test
    void readRecommendableKeepsOnlyPublishedBuyableProducts() {
        long visible = fixture.publishedProduct(STAFF, MANAGER);
        long hidden = fixture.publishedProduct(STAFF, MANAGER);
        publication.setPublication(STAFF, UUID.randomUUID(), Long.toString(hidden), fixture.productVersion(hidden), false);
        long disabled = fixture.publishedProduct(STAFF, MANAGER);
        ProductVariant onlyStockedSize = sizes(disabled).get(0);
        saleStatus.setSaleEnabled(STAFF, UUID.randomUUID(), onlyStockedSize.getId().toString(),
                onlyStockedSize.getVersion(), false);
        long draft = fixture.draftProduct(STAFF);

        List<RecommendableProduct> read = sales.readRecommendable(
                List.of(hidden, disabled, Long.MAX_VALUE, draft, visible, visible));

        assertThat(read).extracting(RecommendableProduct::productId).containsExactly(visible);
        assertThat(read.get(0).categoryId()).isEqualTo(fixture.categoryOf(visible));
        assertThat(read.get(0).card().canBuy()).isTrue();
    }

    @Test
    void readRecommendableGivesEmptyForEmptyInputAndRejectsNull() {
        assertThat(sales.readRecommendable(List.of())).isEmpty();
        assertInvalid(() -> sales.readRecommendable(null));
        assertInvalid(() -> sales.readRecommendable(java.util.Arrays.asList(null, 1L)));
    }

    // ---- helpers ----

    /** Same flow as {@link CatalogueFlowFixture#publishedProduct} (sizes 5 qty 3 and 12 qty 0) in a given category. */
    private long publishedIn(long categoryId) {
        var command = fixture.atTestBranch(new CreateProductService.CreateProductCommand("Nhẫn " + UUID.randomUUID(),
                "Mô tả", Long.toString(categoryId), List.of(new CreateProductService.VariantInput(5, "150000", "3"),
                new CreateProductService.VariantInput(12, "180000", "0")), List.of()));
        long productId = Long.parseLong(createProducts.create(STAFF, UUID.randomUUID(), command).resourceId());
        fixture.addReadyImage(productId, STAFF);
        fixture.submit(productId, STAFF);
        fixture.approveAll(productId, MANAGER);
        for (PriceProposal proposal : fixture.proposalsOf(fixture.currentReview(productId).getId())) {
            applyService.apply(STAFF, UUID.randomUUID(), proposal.getId().toString(), proposal.getVersion());
        }
        publication.setPublication(STAFF, UUID.randomUUID(), Long.toString(productId), fixture.productVersion(productId),
                true);
        return productId;
    }

    private List<ProductVariant> sizes(long productId) {
        return transaction.execute(status -> variants.findByProductIdOrderByRingSizeAsc(productId));
    }

    private static void assertInvalid(ThrowableAssert.ThrowingCallable call) {
        assertThatThrownBy(call).isInstanceOfSatisfying(CatalogueSalesException.class,
                error -> assertThat(error.reason()).isEqualTo(Reason.INVALID_REQUEST));
    }
}
