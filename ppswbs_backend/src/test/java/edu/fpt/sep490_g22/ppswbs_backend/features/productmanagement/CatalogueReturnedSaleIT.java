package edu.fpt.sep490_g22.ppswbs_backend.features.productmanagement;

import edu.fpt.sep490_g22.ppswbs_backend.features.productmanagement.dao.ProductVariantRepository;
import edu.fpt.sep490_g22.ppswbs_backend.features.productmanagement.dao.VariantBranchStockRepository;
import edu.fpt.sep490_g22.ppswbs_backend.features.productmanagement.entity.ProductVariant;
import edu.fpt.sep490_g22.ppswbs_backend.features.productmanagement.facade.BranchAcceptedSaleResult;
import edu.fpt.sep490_g22.ppswbs_backend.features.productmanagement.facade.BranchVariant;
import edu.fpt.sep490_g22.ppswbs_backend.features.productmanagement.facade.CatalogueSalesException;
import edu.fpt.sep490_g22.ppswbs_backend.features.productmanagement.facade.CatalogueSalesException.Reason;
import edu.fpt.sep490_g22.ppswbs_backend.features.productmanagement.facade.CatalogueSalesFacade;
import edu.fpt.sep490_g22.ppswbs_backend.features.productmanagement.service.ProductBranchStockService;
import edu.fpt.sep490_g22.ppswbs_backend.features.productmanagement.support.CatalogueFlowFixture;
import edu.fpt.sep490_g22.ppswbs_backend.features.productmanagement.support.CatalogueTestSupport;
import edu.fpt.sep490_g22.ppswbs_backend.features.productmanagement.support.RealRetailHolds;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.context.annotation.Import;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.test.context.ActiveProfiles;
import org.springframework.transaction.IllegalTransactionStateException;
import org.springframework.transaction.support.TransactionTemplate;

import java.math.BigInteger;
import java.util.List;
import java.util.UUID;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;

/**
 * FE-08 Session 2026-12-09 (FR-08-069, FR-08-073) on MySQL 8.4: {@link CatalogueSalesFacade#recordReturnedSale} adds
 * the goods of a cancelled paid branch order back at its branch and in the size total exactly once, refuses reuse of
 * the reference for another key, a branch that does not hold the size and a call without a locked context.
 */
@SpringBootTest(webEnvironment = SpringBootTest.WebEnvironment.NONE)
@ActiveProfiles(CatalogueTestSupport.MYSQL_PROFILE)
@Import({CatalogueFlowFixture.class, RealRetailHolds.class})
class CatalogueReturnedSaleIT {
    private static final String STAFF = CatalogueTestSupport.STAFF;
    private static final String MANAGER = CatalogueTestSupport.MANAGER;

    @Autowired private CatalogueFlowFixture fixture;
    @Autowired private CatalogueSalesFacade sales;
    @Autowired private ProductBranchStockService branchStock;
    @Autowired private ProductVariantRepository variants;
    @Autowired private VariantBranchStockRepository stocks;
    @Autowired private JdbcTemplate jdbc;
    @Autowired private TransactionTemplate transaction;

    private long branchA;
    private long branchB;
    private long branchC;

    @BeforeEach
    void branches() {
        branchA = fixture.testBranch();
        branchB = branch("PM-TEST-BRANCH-B");
        branchC = branch("PM-TEST-BRANCH-C");
    }

    @Test
    void aReturnedSaleGoesBackToItsBranchAndTheTotalOnce() {
        ProductVariant size5 = publishedAtAAndB();   // size 5: A = 3, B = 2; total 5
        BranchVariant atB = new BranchVariant(size5.getId(), branchB);
        sell(atB, UUID.randomUUID(), 2);
        assertThat(branchQuantity(size5.getId(), branchB)).isZero();

        UUID operation = UUID.randomUUID();
        BranchAcceptedSaleResult first = giveBack(atB, operation, 2);
        BranchAcceptedSaleResult again = giveBack(atB, operation, 2);

        assertThat(first.replayed()).isFalse();
        assertThat(first.branchRemainingAfter()).isEqualTo(BigInteger.TWO);
        assertThat(first.sizeRemainingAfter()).isEqualTo(BigInteger.valueOf(5));
        assertThat(again.replayed()).isTrue();
        assertThat(branchQuantity(size5.getId(), branchB)).isEqualTo(BigInteger.TWO);
        assertThat(branchQuantity(size5.getId(), branchA)).isEqualTo(BigInteger.valueOf(3));
        assertThat(total(size5.getId())).isEqualTo(BigInteger.valueOf(5));
        assertThat(jdbc.queryForObject("SELECT COUNT(*) FROM catalogue_command_receipts WHERE action = 'sale.returned' AND command_id = ?",
            Integer.class, operation.toString())).isEqualTo(1);
    }

    @Test
    void aReferenceIsNeverReusedAndTheBranchMustHoldTheSize() {
        ProductVariant size5 = publishedAtAAndB();
        BranchVariant atA = new BranchVariant(size5.getId(), branchA);
        UUID operation = UUID.randomUUID();
        giveBack(atA, operation, 1);

        assertReason(() -> giveBack(atA, operation, 2), Reason.OPERATION_CONFLICT);
        assertReason(() -> giveBack(new BranchVariant(size5.getId(), branchB), operation, 1), Reason.OPERATION_CONFLICT);
        assertReason(() -> giveBack(new BranchVariant(size5.getId(), branchC), UUID.randomUUID(), 1), Reason.NOT_FOR_SALE);
        assertReason(() -> giveBack(atA, UUID.randomUUID(), 0), Reason.INVALID_REQUEST);
        // Same command id as a sale is a different receipt: a return never replays a sale.
        UUID shared = UUID.randomUUID();
        sell(atA, shared, 1);
        assertThat(giveBack(atA, shared, 1).replayed()).isFalse();
        assertThat(total(size5.getId())).isEqualTo(BigInteger.valueOf(6));
    }

    @Test
    void aReturnNeedsTheLockedContextAndATransaction() {
        ProductVariant size5 = publishedAtAAndB();
        assertReason(() -> transaction.execute(status ->
            sales.recordReturnedSale(UUID.randomUUID(), size5.getId(), branchA, BigInteger.ONE)), Reason.NO_LOCKED_CONTEXT);
        assertThatThrownBy(() -> sales.recordReturnedSale(UUID.randomUUID(), size5.getId(), branchA, BigInteger.ONE))
            .isInstanceOf(IllegalTransactionStateException.class);
    }

    @Test
    void aProductNotYetAssignedToABranchGoesBackToItsTotal() {
        ProductVariant size5 = publishedAtAAndB();
        transaction.executeWithoutResult(status -> jdbc.update(
            "DELETE s FROM catalogue_variant_branch_stock s JOIN catalogue_variants v ON v.id = s.variant_id WHERE v.product_id = ?",
            size5.getProductId()));
        BranchAcceptedSaleResult back = giveBack(new BranchVariant(size5.getId(), branchC), UUID.randomUUID(), 1);
        assertThat(back.sizeRemainingAfter()).isEqualTo(BigInteger.valueOf(6));
        assertThat(back.branchRemainingAfter()).isEqualTo(BigInteger.valueOf(6));
    }

    // ---- helpers ----

    private ProductVariant publishedAtAAndB() {
        long productId = fixture.publishedProduct(STAFF, MANAGER);
        branchStock.addBranch(STAFF, UUID.randomUUID(), Long.toString(productId), fixture.productVersion(productId),
            new ProductBranchStockService.BranchInput(Long.toString(branchB),
                List.of(new ProductBranchStockService.SizeQuantity(5, "2"))));
        return transaction.execute(status -> variants.findByProductIdOrderByRingSizeAsc(productId)).getFirst();
    }

    private BranchAcceptedSaleResult sell(BranchVariant key, UUID operation, int quantity) {
        return transaction.execute(status -> sales.withLockedHistoricalBranchContext("order-" + operation, List.of(key),
            context -> sales.recordAcceptedSale(operation, key.variantId(), key.locationId(), BigInteger.valueOf(quantity))));
    }

    private BranchAcceptedSaleResult giveBack(BranchVariant key, UUID operation, int quantity) {
        return transaction.execute(status -> sales.withLockedHistoricalBranchContext("returned-" + operation, List.of(key),
            context -> sales.recordReturnedSale(operation, key.variantId(), key.locationId(), BigInteger.valueOf(quantity))));
    }

    private BigInteger branchQuantity(long variantId, long locationId) {
        return transaction.execute(status -> stocks.findByVariantIdInOrderByVariantIdAscLocationIdAsc(List.of(variantId)))
            .stream().filter(row -> row.getLocationId() == locationId).findFirst().orElseThrow().getRemainingUnsold();
    }

    private BigInteger total(long variantId) {
        return transaction.execute(status -> variants.findById(variantId).orElseThrow().getRemainingUnsold());
    }

    private long branch(String code) {
        jdbc.update("INSERT IGNORE INTO workshop_locations (code, display_name, address_snapshot, active) VALUES (?, ?, ?, 1)",
            code, "Chi nhánh " + code, "Địa chỉ");
        jdbc.update("UPDATE workshop_locations SET active = 1 WHERE code = ?", code);
        return jdbc.queryForObject("SELECT id FROM workshop_locations WHERE code = ?", Long.class, code);
    }

    private static void assertReason(Runnable call, Reason reason) {
        assertThatThrownBy(call::run).isInstanceOfSatisfying(CatalogueSalesException.class,
            error -> assertThat(error.reason()).isEqualTo(reason));
    }
}
