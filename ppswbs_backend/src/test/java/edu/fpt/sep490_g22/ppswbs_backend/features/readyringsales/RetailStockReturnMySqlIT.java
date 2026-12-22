package edu.fpt.sep490_g22.ppswbs_backend.features.readyringsales;

import edu.fpt.sep490_g22.ppswbs_backend.features.accountmanagement.facade.ActorRole;
import edu.fpt.sep490_g22.ppswbs_backend.features.accountmanagement.facade.ActorStatus;
import edu.fpt.sep490_g22.ppswbs_backend.features.accountmanagement.facade.CurrentAccountActor;
import edu.fpt.sep490_g22.ppswbs_backend.features.accountmanagement.facade.StaffContactFacade;
import edu.fpt.sep490_g22.ppswbs_backend.features.productmanagement.dao.ProductVariantRepository;
import edu.fpt.sep490_g22.ppswbs_backend.features.productmanagement.dao.VariantBranchStockRepository;
import edu.fpt.sep490_g22.ppswbs_backend.features.productmanagement.facade.BranchVariant;
import edu.fpt.sep490_g22.ppswbs_backend.features.productmanagement.facade.CatalogueSalesFacade;
import edu.fpt.sep490_g22.ppswbs_backend.features.productmanagement.service.ProductBranchStockService;
import edu.fpt.sep490_g22.ppswbs_backend.features.productmanagement.support.CatalogueFlowFixture;
import edu.fpt.sep490_g22.ppswbs_backend.features.productmanagement.support.CatalogueTestSupport;
import edu.fpt.sep490_g22.ppswbs_backend.features.productmanagement.support.RealRetailHolds;
import edu.fpt.sep490_g22.ppswbs_backend.features.readyringsales.dao.GroupedCheckoutRepository;
import edu.fpt.sep490_g22.ppswbs_backend.features.readyringsales.dao.RetailOrderRepository;
import edu.fpt.sep490_g22.ppswbs_backend.features.readyringsales.dao.RetailShipmentRepository;
import edu.fpt.sep490_g22.ppswbs_backend.features.readyringsales.dto.StaffRetailShipmentSummary.TransitionRequest;
import edu.fpt.sep490_g22.ppswbs_backend.features.readyringsales.entity.GroupedCheckout;
import edu.fpt.sep490_g22.ppswbs_backend.features.readyringsales.entity.OrderItem;
import edu.fpt.sep490_g22.ppswbs_backend.features.readyringsales.entity.RetailOrder;
import edu.fpt.sep490_g22.ppswbs_backend.features.readyringsales.entity.RetailShipment;
import edu.fpt.sep490_g22.ppswbs_backend.features.readyringsales.entity.RetailShipmentStatus;
import edu.fpt.sep490_g22.ppswbs_backend.features.readyringsales.service.GhtkQuoteProperties;
import edu.fpt.sep490_g22.ppswbs_backend.features.readyringsales.service.GhtkShipmentGateway;
import edu.fpt.sep490_g22.ppswbs_backend.features.readyringsales.service.GhtkShipmentProperties;
import edu.fpt.sep490_g22.ppswbs_backend.features.readyringsales.service.GhtkShipmentService;
import edu.fpt.sep490_g22.ppswbs_backend.features.readyringsales.service.RetailConflictException;
import edu.fpt.sep490_g22.ppswbs_backend.features.readyringsales.service.RetailIntegrationUnavailableException;
import edu.fpt.sep490_g22.ppswbs_backend.features.readyringsales.service.RetailNotFoundException;
import edu.fpt.sep490_g22.ppswbs_backend.features.readyringsales.service.RetailPickupDeadlineService;
import edu.fpt.sep490_g22.ppswbs_backend.features.readyringsales.service.RetailStockReturnService;
import edu.fpt.sep490_g22.ppswbs_backend.features.readyringsales.service.StaffShopDeliveryService;
import org.junit.jupiter.api.AfterEach;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.context.annotation.Import;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.test.context.ActiveProfiles;
import org.springframework.test.context.bean.override.mockito.MockitoBean;
import org.springframework.transaction.support.TransactionTemplate;

import java.math.BigDecimal;
import java.math.BigInteger;
import java.time.LocalDate;
import java.time.ZoneId;
import java.util.List;
import java.util.Optional;
import java.util.UUID;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;
import static org.mockito.Mockito.when;

/**
 * FE-08 T104 (FR-08-073) on MySQL 8.4 with a real product: a paid shop delivery sold 2 pieces at branch B; after a
 * failed inspection Staff confirm "Đã nhận lại hàng", which puts the 2 pieces back at B and in the size total once.
 * The test order, shipment and refund are deleted afterwards.
 */
@SpringBootTest(webEnvironment = SpringBootTest.WebEnvironment.NONE)
@ActiveProfiles(CatalogueTestSupport.MYSQL_PROFILE)
@Import({CatalogueFlowFixture.class, RealRetailHolds.class})
class RetailStockReturnMySqlIT {
    private static final long STAFF_ID = 990_228_001L;

    @Autowired private CatalogueFlowFixture fixture;
    @Autowired private ProductBranchStockService branchStock;
    @Autowired private ProductVariantRepository variants;
    @Autowired private VariantBranchStockRepository stocks;
    @Autowired private CatalogueSalesFacade sales;
    @Autowired private StaffShopDeliveryService shopDelivery;
    @Autowired private RetailStockReturnService stockReturns;
    @Autowired private RetailPickupDeadlineService pickupDeadlines;
    @Autowired private GhtkShipmentService ghtk;
    @Autowired private GhtkShipmentProperties ghtkProperties;
    @Autowired private GhtkQuoteProperties ghtkConnection;
    @MockitoBean private GhtkShipmentGateway ghtkGateway;
    @Autowired private GroupedCheckoutRepository checkouts;
    @Autowired private RetailOrderRepository orders;
    @Autowired private RetailShipmentRepository shipments;
    @Autowired private TransactionTemplate transaction;
    @Autowired private JdbcTemplate jdbc;
    @MockitoBean private StaffContactFacade contacts;
    @MockitoBean private edu.fpt.sep490_g22.ppswbs_backend.features.productmanagement.service.MediaStoragePort storage;
    @Autowired private edu.fpt.sep490_g22.ppswbs_backend.features.readyringsales.service.RetailProofPhotoService proofPhotos;

    private long branchA;
    private long branchB;
    private long size5;
    private String checkoutId;
    private String orderId;
    private String shipmentId;
    private String pickupCheckoutId;
    private String pickupOrderId;
    private String ghtkShipmentId;

    @BeforeEach
    void paidShopDeliveryOfTwoPiecesAtB() {
        branchA = fixture.testBranch();
        branchB = branch("FE08-T104-BRANCH-B");
        long productId = fixture.publishedProduct(CatalogueTestSupport.STAFF, CatalogueTestSupport.MANAGER);
        branchStock.addBranch(CatalogueTestSupport.STAFF, UUID.randomUUID(), Long.toString(productId), fixture.productVersion(productId),
            new ProductBranchStockService.BranchInput(Long.toString(branchB), List.of(new ProductBranchStockService.SizeQuantity(5, "2"))));
        size5 = transaction.execute(status -> variants.findByProductIdOrderByRingSizeAsc(productId)).getFirst().getId();
        long member = jdbc.queryForObject("SELECT MIN(id) FROM accounts", Long.class);
        when(contacts.findContact(STAFF_ID)).thenReturn(Optional.of(new StaffContactFacade.StaffContact(STAFF_ID, "Nhân viên IT", "0911000228")));
        transaction.executeWithoutResult(status -> {
            var checkout = new GroupedCheckout(member, "it-t104-" + UUID.randomUUID(), 0, BigDecimal.valueOf(1_000_000),
                BigDecimal.valueOf(30_000), BigDecimal.ZERO);
            var order = new RetailOrder(checkout, branchB, "SHOP_DELIVERY", BigDecimal.valueOf(1_000_000), BigDecimal.valueOf(30_000), BigDecimal.ZERO);
            order.useDeliveryWindow("ANY_TIME");
            order.addItem(new OrderItem(order, size5, 2, BigDecimal.valueOf(500_000)));
            checkout.addOrder(order);
            checkout.markPaidWithProof("VNPAY-14999228");
            checkouts.saveAndFlush(checkout);
            // The sale recorded at payment, as RetailBranchPartService does.
            BranchVariant key = new BranchVariant(size5, branchB);
            sales.withLockedHistoricalBranchContext(checkout.getId(), List.of(key),
                context -> sales.recordAcceptedSale(UUID.randomUUID(), size5, branchB, BigInteger.TWO));
            var shipment = new RetailShipment(checkout, order, "S8" + String.format("%09d", System.nanoTime() % 1_000_000_000L),
                "Người nhận IT", "0900000000", "12 Lý Thường Kiệt", "Thành phố Hà Nội", null, "Phường Cửa Nam");
            shipment.pack(STAFF_ID, "STAFF#" + STAFF_ID, null);
            shipments.saveAndFlush(shipment);
            checkoutId = checkout.getId();
            orderId = order.getId();
            shipmentId = shipment.getId();
        });
    }

    @AfterEach
    void cleanUp() {
        if (ghtkShipmentId != null) {
            jdbc.update("DELETE FROM retail_shipment_status_history WHERE shipment_id = ?", ghtkShipmentId);
            jdbc.update("DELETE FROM retail_shipments WHERE id = ?", ghtkShipmentId);
        }
        if (pickupOrderId != null) {
            jdbc.update("DELETE FROM retail_refund_requests WHERE branch_order_id = ?", pickupOrderId);
            jdbc.update("DELETE FROM retail_order_items WHERE retail_order_id = ?", pickupOrderId);
            jdbc.update("DELETE FROM retail_orders WHERE id = ?", pickupOrderId);
            jdbc.update("DELETE FROM retail_grouped_checkouts WHERE id = ?", pickupCheckoutId);
        }
        if (shipmentId != null) {
            ProofPhotoItSupport.cleanUp(jdbc, shipmentId, STAFF_ID);
            jdbc.update("DELETE FROM retail_shipment_status_history WHERE shipment_id = ?", shipmentId);
            jdbc.update("DELETE FROM retail_shipments WHERE id = ?", shipmentId);
        }
        if (orderId != null) {
            jdbc.update("DELETE FROM retail_refund_requests WHERE branch_order_id = ?", orderId);
            jdbc.update("DELETE FROM retail_order_items WHERE retail_order_id = ?", orderId);
        }
        if (checkoutId != null) {
            jdbc.update("DELETE FROM retail_orders WHERE grouped_checkout_id = ?", checkoutId);
            jdbc.update("DELETE FROM retail_grouped_checkouts WHERE id = ?", checkoutId);
        }
    }

    @Test
    void receivingTheGoodsBackPutsThemOnSaleAtTheBranchOnce() {
        assertThat(atB()).isZero();
        assertThat(total()).isEqualTo(BigInteger.valueOf(3));
        step("TAKE", null, null, null);
        step("SCHEDULE", LocalDate.now(ZoneId.of("Asia/Ho_Chi_Minh")).plusDays(1), "MORNING", null);
        appointmentDue();
        step("DEPART", null, null, null);
        inspectionFailedWithPhotos("WRONG_ITEM");
        // Not back yet: nothing on sale again.
        assertThat(atB()).isZero();

        step("RECEIVED_BACK", null, null, null);

        assertThat(atB()).isEqualTo(BigInteger.TWO);
        assertThat(total()).isEqualTo(BigInteger.valueOf(5));
        assertThat(jdbc.queryForObject("SELECT status FROM retail_shipments WHERE id = ?", String.class, shipmentId)).isEqualTo("RETURNED");
        assertThat(jdbc.queryForObject("SELECT fulfilment_state FROM retail_orders WHERE id = ?", String.class, orderId)).isEqualTo("RETURNED");
        assertThatThrownBy(() -> step("RECEIVED_BACK", null, null, null)).isInstanceOf(RetailConflictException.class);
        // A repeated return of the same order changes nothing.
        transaction.executeWithoutResult(status -> stockReturns.returnStock(orders.findById(orderId).orElseThrow()));
        assertThat(atB()).isEqualTo(BigInteger.TWO);
        assertThat(total()).isEqualTo(BigInteger.valueOf(5));
    }

    /** T105 (FR-08-069): a ready VNPay pickup order not collected within 72 hours is cancelled and its goods go back. */
    @Test
    void aPickupNotCollectedByItsDeadlineIsCancelledAndItsGoodsGoBackOnce() {
        long member = jdbc.queryForObject("SELECT MIN(id) FROM accounts", Long.class);
        transaction.executeWithoutResult(status -> {
            var checkout = new GroupedCheckout(member, "it-t105-" + UUID.randomUUID(), 0, BigDecimal.valueOf(500_000), BigDecimal.ZERO, BigDecimal.ZERO);
            var order = new RetailOrder(checkout, branchA, "PICKUP", BigDecimal.valueOf(500_000), BigDecimal.ZERO, BigDecimal.ZERO);
            order.addItem(new OrderItem(order, size5, 1, BigDecimal.valueOf(500_000)));
            checkout.addOrder(order);
            checkout.markPaidWithProof("VNPAY-14999229");
            order.markPickupReady();
            order.startPickupDeadline(java.time.Instant.now().minus(java.time.Duration.ofHours(73)));
            checkouts.saveAndFlush(checkout);
            sales.withLockedHistoricalBranchContext(checkout.getId(), List.of(new BranchVariant(size5, branchA)),
                context -> sales.recordAcceptedSale(UUID.randomUUID(), size5, branchA, BigInteger.ONE));
            pickupCheckoutId = checkout.getId();
            pickupOrderId = order.getId();
        });
        BigInteger beforeAtA = at(branchA);
        assertThat(orders.findPickupDeadlinePassed(java.time.Instant.now(), org.springframework.data.domain.PageRequest.of(0, 500)))
            .contains(pickupOrderId);

        assertThat(pickupDeadlines.expire(pickupOrderId)).isTrue();
        assertThat(pickupDeadlines.expire(pickupOrderId)).isFalse();

        assertThat(at(branchA)).isEqualTo(beforeAtA.add(BigInteger.ONE));
        var row = jdbc.queryForMap("SELECT payment_state, cancellation_cause, pickup_deadline FROM retail_orders WHERE id = ?", pickupOrderId);
        assertThat(row.get("payment_state")).isEqualTo("PAID");
        assertThat(row.get("cancellation_cause")).isEqualTo("PICKUP_NOT_COLLECTED");
        assertThat(row.get("pickup_deadline")).isNotNull();
        var refund = jdbc.queryForMap("SELECT cause, amount FROM retail_refund_requests WHERE branch_order_id = ?", pickupOrderId);
        assertThat(refund.get("cause")).isEqualTo("PICKUP_NOT_COLLECTED");
        assertThat((BigDecimal) refund.get("amount")).isEqualByComparingTo("500000");
        assertThat(orders.findPickupDeadlinePassed(java.time.Instant.now(), org.springframework.data.domain.PageRequest.of(0, 500)))
            .doesNotContain(pickupOrderId);
    }

    /**
     * Session 2026-12-12: retail GHTK orders left the simulated partner portal. The portal does not know them (404, not
     * listed), and without GHTK configured the packing answers 503 and leaves the order as it was. GHTK's own return is
     * covered by the live test below.
     */
    @Test
    void aRetailGhtkOrderHasNoSimulatedPortalAndWaitsForGhtk() {
        long member = jdbc.queryForObject("SELECT MIN(id) FROM accounts", Long.class);
        transaction.executeWithoutResult(status -> {
            var checkout = new GroupedCheckout(member, "it-t107-" + UUID.randomUUID(), 0, BigDecimal.valueOf(500_000),
                BigDecimal.valueOf(30_000), BigDecimal.ZERO);
            var order = new RetailOrder(checkout, branchA, "GHTK", BigDecimal.valueOf(500_000), BigDecimal.valueOf(30_000), BigDecimal.ZERO);
            order.addItem(new OrderItem(order, size5, 1, BigDecimal.valueOf(500_000)));
            checkout.addOrder(order);
            checkout.markPaidWithProof("VNPAY-14999230");
            checkouts.saveAndFlush(checkout);
            sales.withLockedHistoricalBranchContext(checkout.getId(), List.of(new BranchVariant(size5, branchA)),
                context -> sales.recordAcceptedSale(UUID.randomUUID(), size5, branchA, BigInteger.ONE));
            var shipment = new RetailShipment(checkout, order, "S9" + String.format("%09d", System.nanoTime() % 1_000_000_000L),
                "Người nhận IT", "0900000000", "12 Lý Thường Kiệt", "Thành phố Hà Nội", null, "Phường Cửa Nam");
            shipments.saveAndFlush(shipment);
            pickupCheckoutId = checkout.getId();
            pickupOrderId = order.getId();
            ghtkShipmentId = shipment.getId();
        });
        boolean wasEnabled = ghtkProperties.isEnabled();
        try {
            ghtkProperties.setEnabled(false);
            var staff = new CurrentAccountActor(STAFF_ID, ActorRole.STAFF, ActorStatus.ACTIVE, true, List.of(branchA));
            assertThatThrownBy(() -> shopDelivery.act(staff, ghtkShipmentId,
                new TransitionRequest(null, ghtkVersion(), null, "PACKED", null, null, null, null, null, null, null)))
                .isInstanceOf(RetailIntegrationUnavailableException.class);
        } finally {
            ghtkProperties.setEnabled(wasEnabled);
        }
        assertThat(jdbc.queryForObject("SELECT status FROM retail_shipments WHERE id = ?", String.class, ghtkShipmentId))
            .isEqualTo("PREPARING");
        assertThat(jdbc.queryForObject("SELECT COUNT(*) FROM retail_refund_requests WHERE branch_order_id = ?", Integer.class,
            pickupOrderId)).isZero();
    }

    /** T114–T117 (FR-08-079, FR-08-082): live GHTK on MySQL, with GHTK stubbed: create, GHTK's return, Staff receive back. */
    @Test
    void aLiveGhtkOrderIsCreatedAtPackingAndFollowsGhtksStatus() {
        long member = jdbc.queryForObject("SELECT MIN(id) FROM accounts", Long.class);
        transaction.executeWithoutResult(status -> {
            var checkout = new GroupedCheckout(member, "it-t116-" + UUID.randomUUID(), 0, BigDecimal.valueOf(500_000),
                BigDecimal.valueOf(30_000), BigDecimal.ZERO);
            var order = new RetailOrder(checkout, branchA, "GHTK", BigDecimal.valueOf(500_000), BigDecimal.valueOf(30_000), BigDecimal.ZERO);
            order.addItem(new OrderItem(order, size5, 1, BigDecimal.valueOf(500_000)));
            checkout.addOrder(order);
            checkout.markPaidWithProof("VNPAY-14999231");
            checkouts.saveAndFlush(checkout);
            sales.withLockedHistoricalBranchContext(checkout.getId(), List.of(new BranchVariant(size5, branchA)),
                context -> sales.recordAcceptedSale(UUID.randomUUID(), size5, branchA, BigInteger.ONE));
            var shipment = new RetailShipment(checkout, order, "S7" + String.format("%09d", System.nanoTime() % 1_000_000_000L),
                "Người nhận IT", "0900000000", "12 Lý Thường Kiệt", "Thành phố Hà Nội", null, "Phường Cửa Nam");
            shipments.saveAndFlush(shipment);
            pickupCheckoutId = checkout.getId();
            pickupOrderId = order.getId();
            ghtkShipmentId = shipment.getId();
        });
        String label = "S23174273.IT." + (System.nanoTime() % 1_000_000_000L);
        boolean wasEnabled = ghtkProperties.isEnabled();
        String[] saved = {ghtkProperties.getPickupName(), ghtkProperties.getPickupTel(), ghtkConnection.getToken(),
            ghtkConnection.getPickupAddress(), ghtkConnection.getPickupProvince(), ghtkConnection.getPickupWard()};
        try {
            ghtkProperties.setEnabled(true);
            ghtkProperties.setPickupName("Mland IT");
            ghtkProperties.setPickupTel("0911222333");
            ghtkConnection.setToken("it-token");
            ghtkConnection.setPickupAddress("83 Mã Mây");
            ghtkConnection.setPickupProvince("Hà Nội");
            ghtkConnection.setPickupWard("Phường Hàng Buồm");
            when(ghtkGateway.create(org.mockito.ArgumentMatchers.any())).thenReturn(
                new GhtkShipmentGateway.Created(label, BigDecimal.valueOf(10_000), "Sáng 2026-12-11", "Chiều 2026-12-11", 1));

            shopDelivery.act(new CurrentAccountActor(STAFF_ID, ActorRole.STAFF, ActorStatus.ACTIVE, true, List.of(branchA)), ghtkShipmentId,
                new TransitionRequest(null, ghtkVersion(), null, "PACKED", null, null, null, null, null, null, null));

            var row = jdbc.queryForMap("SELECT status, carrier_mode, ghtk_label, ghtk_partner_order_id, ghtk_creation_state, ghtk_fee"
                + " FROM retail_shipments WHERE id = ?", ghtkShipmentId);
            assertThat(row.get("status")).isEqualTo("READY_FOR_CARRIER");
            assertThat(row.get("carrier_mode")).isEqualTo("GHTK");
            assertThat(row.get("ghtk_label")).isEqualTo(label);
            assertThat(row.get("ghtk_partner_order_id")).isEqualTo(pickupOrderId + "-1");
            assertThat(row.get("ghtk_creation_state")).isEqualTo("CREATED");
            assertThat((BigDecimal) row.get("ghtk_fee")).isEqualByComparingTo("10000");

            when(ghtkGateway.findByLabel(label)).thenReturn(Optional.of(new GhtkShipmentGateway.Status(label, pickupOrderId + "-1", 20,
                java.time.Instant.now())));
            ghtk.onWebhook(label, null, 20, "131");

            var order = jdbc.queryForMap("SELECT cancellation_cause, fulfilment_state FROM retail_orders WHERE id = ?", pickupOrderId);
            assertThat(order.get("cancellation_cause")).isEqualTo("CARRIER_RETURNED");
            assertThat(order.get("fulfilment_state")).isEqualTo("RETURNING");
            assertThat(jdbc.queryForList("SELECT reason FROM retail_shipment_status_history WHERE shipment_id = ? AND action = 'GHTK_STATUS'"
                + " ORDER BY created_at", String.class, ghtkShipmentId)).containsExactly("GHTK 20/131", "GHTK 20/131");
            var refund = jdbc.queryForMap("SELECT cause, amount FROM retail_refund_requests WHERE branch_order_id = ?", pickupOrderId);
            assertThat(refund.get("cause")).isEqualTo("CARRIER_RETURNED");
            assertThat((BigDecimal) refund.get("amount")).isEqualByComparingTo("500000");

            BigInteger beforeAtA = at(branchA);
            shopDelivery.act(new CurrentAccountActor(STAFF_ID, ActorRole.STAFF, ActorStatus.ACTIVE, true, List.of(branchA)), ghtkShipmentId,
                new TransitionRequest(null, ghtkVersion(), null, "RECEIVED_BACK", null, null, null, null, null, null, null));
            assertThat(at(branchA)).isEqualTo(beforeAtA.add(BigInteger.ONE));

            // V231: a shop delivery never carries GHTK facts.
            assertThatThrownBy(() -> jdbc.update("UPDATE retail_shipments SET ghtk_label = 'X' WHERE id = ?", shipmentId))
                .isInstanceOf(org.springframework.dao.DataAccessException.class).hasMessageContaining("chk_retail_shipments_ghtk_only");
        } finally {
            ghtkProperties.setEnabled(wasEnabled);
            ghtkProperties.setPickupName(saved[0]);
            ghtkProperties.setPickupTel(saved[1]);
            ghtkConnection.setToken(saved[2]);
            ghtkConnection.setPickupAddress(saved[3]);
            ghtkConnection.setPickupProvince(saved[4]);
            ghtkConnection.setPickupWard(saved[5]);
        }
    }

    private int ghtkVersion() {
        return jdbc.queryForObject("SELECT version FROM retail_shipments WHERE id = ?", Integer.class, ghtkShipmentId);
    }


    /** T132 (FR-08-088): "Đồng kiểm không đạt" with the parcel label and the wrong item. */
    private void inspectionFailedWithPhotos(String reason) {
        ProofPhotoItSupport.stubStorage(storage);
        var actor = new CurrentAccountActor(STAFF_ID, ActorRole.STAFF, ActorStatus.ACTIVE, true, List.of(branchB));
        List<java.util.UUID> photos = List.of(
            proofPhotos.upload(actor, shipmentId, java.util.UUID.randomUUID().toString(), "image/png", ProofPhotoItSupport.png()).mediaId(),
            proofPhotos.upload(actor, shipmentId, java.util.UUID.randomUUID().toString(), "image/png", ProofPhotoItSupport.png()).mediaId());
        int version = jdbc.queryForObject("SELECT version FROM retail_shipments WHERE id = ?", Integer.class, shipmentId);
        shopDelivery.act(actor, shipmentId,
            new TransitionRequest(null, version, null, "INSPECTION_FAILED", null, null, reason, null, null, null, null, photos));
    }

    /** FR-08-063: the Staff departs only once the appointment has come; the test moves it to yesterday instead of waiting. */
    private void appointmentDue() {
        jdbc.update("UPDATE retail_shipments SET appointment_date = ? WHERE id = ?",
            java.time.LocalDate.now(java.time.ZoneId.of("Asia/Ho_Chi_Minh")).minusDays(1), shipmentId);
    }

    private void step(String action, LocalDate date, String slot, String reason) {
        int version = jdbc.queryForObject("SELECT version FROM retail_shipments WHERE id = ?", Integer.class, shipmentId);
        shopDelivery.act(new CurrentAccountActor(STAFF_ID, ActorRole.STAFF, ActorStatus.ACTIVE, true, List.of(branchB)), shipmentId,
            new TransitionRequest(null, version, null, action, date, slot, reason, null, null, null, null));
    }

    private BigInteger atB() {
        return at(branchB);
    }

    private BigInteger at(long location) {
        return transaction.execute(status -> stocks.findByVariantIdInOrderByVariantIdAscLocationIdAsc(List.of(size5))).stream()
            .filter(row -> row.getLocationId() == location).findFirst().orElseThrow().getRemainingUnsold();
    }

    private BigInteger total() {
        return transaction.execute(status -> variants.findById(size5).orElseThrow().getRemainingUnsold());
    }

    private long branch(String code) {
        jdbc.update("INSERT IGNORE INTO workshop_locations (code, display_name, address_snapshot, active) VALUES (?, ?, ?, 1)",
            code, "Chi nhánh " + code, "Địa chỉ");
        jdbc.update("UPDATE workshop_locations SET active = 1 WHERE code = ?", code);
        return jdbc.queryForObject("SELECT id FROM workshop_locations WHERE code = ?", Long.class, code);
    }
}
