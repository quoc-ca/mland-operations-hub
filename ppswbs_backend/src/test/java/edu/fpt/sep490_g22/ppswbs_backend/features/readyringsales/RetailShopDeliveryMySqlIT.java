package edu.fpt.sep490_g22.ppswbs_backend.features.readyringsales;

import edu.fpt.sep490_g22.ppswbs_backend.features.accountmanagement.facade.ActorRole;
import edu.fpt.sep490_g22.ppswbs_backend.features.accountmanagement.facade.ActorStatus;
import edu.fpt.sep490_g22.ppswbs_backend.features.accountmanagement.facade.CurrentAccountActor;
import edu.fpt.sep490_g22.ppswbs_backend.features.accountmanagement.facade.StaffContactFacade;
import edu.fpt.sep490_g22.ppswbs_backend.features.productmanagement.support.CatalogueTestSupport;
import edu.fpt.sep490_g22.ppswbs_backend.features.readyringsales.dao.GroupedCheckoutRepository;
import edu.fpt.sep490_g22.ppswbs_backend.features.readyringsales.dao.RetailShipmentRepository;
import edu.fpt.sep490_g22.ppswbs_backend.features.readyringsales.dto.StaffRetailShipmentSummary.TransitionRequest;
import edu.fpt.sep490_g22.ppswbs_backend.features.readyringsales.entity.GroupedCheckout;
import edu.fpt.sep490_g22.ppswbs_backend.features.readyringsales.entity.RetailOrder;
import edu.fpt.sep490_g22.ppswbs_backend.features.readyringsales.entity.RetailShipment;
import edu.fpt.sep490_g22.ppswbs_backend.features.readyringsales.service.RetailConflictException;
import edu.fpt.sep490_g22.ppswbs_backend.features.readyringsales.service.StaffShopDeliveryService;
import org.junit.jupiter.api.AfterEach;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.test.context.ActiveProfiles;
import org.springframework.test.context.bean.override.mockito.MockitoBean;
import org.springframework.transaction.support.TransactionTemplate;

import java.math.BigDecimal;
import java.util.ArrayList;
import java.util.Collections;
import java.util.List;
import java.util.Optional;
import java.util.UUID;
import java.util.concurrent.CountDownLatch;
import java.util.concurrent.ExecutorService;
import java.util.concurrent.Executors;
import java.util.concurrent.Future;
import java.util.concurrent.TimeUnit;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;
import static org.mockito.Mockito.when;

/**
 * FE-08 T098/T099 on the MySQL 8.4 test database: the V229 columns and checks of a shop delivery shipment, and two
 * Staff pressing "Nhận giao" on the same shipment at once (only one becomes the Staff in charge). The test checkout,
 * order and shipment are deleted afterwards.
 */
@SpringBootTest(webEnvironment = SpringBootTest.WebEnvironment.NONE)
@ActiveProfiles(CatalogueTestSupport.MYSQL_PROFILE)
class RetailShopDeliveryMySqlIT {
    private static final long STAFF_A = 990_226_001L;
    private static final long STAFF_B = 990_226_002L;

    @Autowired private StaffShopDeliveryService shopDelivery;
    @Autowired private edu.fpt.sep490_g22.ppswbs_backend.features.readyringsales.service.RetailPickupSwitchService pickupSwitches;
    @Autowired private edu.fpt.sep490_g22.ppswbs_backend.features.readyringsales.dao.RetailOrderRepository orders;
    @Autowired private edu.fpt.sep490_g22.ppswbs_backend.features.readyringsales.service.RetailOrderQueryService orderQueries;
    @Autowired private GroupedCheckoutRepository checkouts;
    @Autowired private RetailShipmentRepository shipments;
    @Autowired private TransactionTemplate transactions;
    @Autowired private JdbcTemplate jdbc;
    @Autowired private edu.fpt.sep490_g22.ppswbs_backend.features.fulfilment.service.PickupOperationsService pickupOperations;
    @MockitoBean private StaffContactFacade contacts;

    private long location;
    private long member;
    private String checkoutId;
    private String orderId;
    private String shipmentId;

    @BeforeEach
    void awaitingShipper() {
        location = jdbc.queryForObject("SELECT id FROM workshop_locations WHERE code = 'HN-HOANKIEM'", Long.class);
        member = jdbc.queryForObject("SELECT MIN(id) FROM accounts", Long.class);
        when(contacts.findContact(STAFF_A)).thenReturn(Optional.of(new StaffContactFacade.StaffContact(STAFF_A, "Nhân viên A", "0911000001")));
        when(contacts.findContact(STAFF_B)).thenReturn(Optional.of(new StaffContactFacade.StaffContact(STAFF_B, "Nhân viên B", "0911000002")));
        transactions.executeWithoutResult(status -> {
            var checkout = new GroupedCheckout(member, "it-v226-" + UUID.randomUUID(), 0, BigDecimal.valueOf(2_000_000),
                BigDecimal.valueOf(30_000), BigDecimal.ZERO);
            var order = new RetailOrder(checkout, location, "SHOP_DELIVERY", BigDecimal.valueOf(2_000_000),
                BigDecimal.valueOf(30_000), BigDecimal.ZERO);
            order.useDeliveryWindow("ANY_TIME");
            checkout.addOrder(order);
            checkout.markPaid();
            checkouts.saveAndFlush(checkout);
            var shipment = new RetailShipment(checkout, order, "S9" + String.format("%09d", System.nanoTime() % 1_000_000_000L),
                "Người nhận IT", "0900000000", "12 Lý Thường Kiệt", "Thành phố Hà Nội", null, "Phường Cửa Nam");
            shipment.pack(STAFF_A, "STAFF#" + STAFF_A, null);
            shipments.saveAndFlush(shipment);
            checkoutId = checkout.getId();
            orderId = order.getId();
            shipmentId = shipment.getId();
        });
    }

    @AfterEach
    void cleanUp() {
        if (shipmentId != null) {
            jdbc.update("DELETE FROM retail_shipment_status_history WHERE shipment_id = ?", shipmentId);
            jdbc.update("DELETE FROM retail_shipments WHERE id = ?", shipmentId);
        }
        if (orderId != null) {
            jdbc.update("DELETE FROM retail_pickup_evidence WHERE retail_order_id = ?", orderId);
            jdbc.update("DELETE FROM retail_refund_requests WHERE branch_order_id = ?", orderId);
        }
        if (checkoutId != null) {
            jdbc.update("DELETE FROM retail_orders WHERE grouped_checkout_id = ?", checkoutId);
            jdbc.update("DELETE FROM retail_grouped_checkouts WHERE id = ?", checkoutId);
        }
    }

    private CurrentAccountActor staff(long id) {
        return new CurrentAccountActor(id, ActorRole.STAFF, ActorStatus.ACTIVE, true, List.of(location));
    }

    /** MySQL error 3819 names the violated check. */
    private void refused(String sql, String constraint) {
        assertThatThrownBy(() -> jdbc.update(sql, shipmentId))
            .isInstanceOf(org.springframework.dao.DataAccessException.class).hasMessageContaining(constraint);
    }

    private int version() {
        return jdbc.queryForObject("SELECT version FROM retail_shipments WHERE id = ?", Integer.class, shipmentId);
    }

    @Test
    void migrationStoresTheShopDeliveryFactsAndRefusesInconsistentRows() {
        assertThat(jdbc.queryForObject("SELECT status FROM retail_shipments WHERE id = ?", String.class, shipmentId))
            .isEqualTo("AWAITING_SHIPPER");
        assertThat(jdbc.queryForObject("""
            SELECT CONCAT(previous_status, '>', status, ':', action) FROM retail_shipment_status_history
            WHERE shipment_id = ?""", String.class, shipmentId)).isEqualTo("PREPARING>AWAITING_SHIPPER:PACKED");
        // A shipper without phone, a fourth failure, a third customer reschedule, a slot without date.
        refused("UPDATE retail_shipments SET shipper_account_id = 1, shipper_name = 'X' WHERE id = ?", "chk_retail_shipments_shipper");
        refused("UPDATE retail_shipments SET failed_attempts = 4 WHERE id = ?", "chk_retail_shipments_attempts");
        refused("UPDATE retail_shipments SET customer_reschedules = 3 WHERE id = ?", "chk_retail_shipments_attempts");
        refused("UPDATE retail_shipments SET appointment_slot = 'MORNING' WHERE id = ?", "chk_retail_shipments_appointment");
        refused("UPDATE retail_shipments SET appointment_date = CURDATE(), appointment_slot = 'NIGHT' WHERE id = ?", "chk_retail_shipments_appointment");
        // Shop delivery facts never on a GHTK shipment.
        refused("UPDATE retail_shipments SET fulfilment_method = 'GHTK', failed_attempts = 1 WHERE id = ?", "chk_retail_shipments_shop_delivery_only");
    }

    @Test
    void twoStaffTakingTheSameShipmentAtOnceLeaveOneStaffInCharge() throws Exception {
        int version = version();
        CountDownLatch start = new CountDownLatch(1);
        ExecutorService pool = Executors.newFixedThreadPool(2);
        List<Throwable> refusals = Collections.synchronizedList(new ArrayList<>());
        try {
            List<Future<?>> runs = new ArrayList<>();
            for (long staffId : List.of(STAFF_A, STAFF_B)) {
                runs.add(pool.submit(() -> {
                    start.await();
                    try {
                        shopDelivery.act(staff(staffId), shipmentId,
                            new TransitionRequest(null, version, null, "TAKE", null, null, null, null, null, null, null));
                    } catch (RetailConflictException refused) {
                        refusals.add(refused);
                    }
                    return null;
                }));
            }
            start.countDown();
            for (Future<?> run : runs) run.get(30, TimeUnit.SECONDS);
        } finally {
            pool.shutdownNow();
        }
        assertThat(refusals).hasSize(1);
        var row = jdbc.queryForMap("SELECT status, shipper_account_id, shipper_name, shipper_phone, version FROM retail_shipments WHERE id = ?", shipmentId);
        assertThat(row.get("status")).isEqualTo("SCHEDULING");
        long winner = ((Number) row.get("shipper_account_id")).longValue();
        assertThat(winner).isIn(STAFF_A, STAFF_B);
        assertThat(row.get("shipper_phone")).isEqualTo(winner == STAFF_A ? "0911000001" : "0911000002");
        assertThat(((Number) row.get("version")).intValue()).isEqualTo(version + 1);
        assertThat(jdbc.queryForObject("SELECT COUNT(*) FROM retail_shipment_status_history WHERE shipment_id = ? AND action = 'TAKE'",
            Integer.class, shipmentId)).isEqualTo(1);
        assertThat(jdbc.queryForObject("SELECT fulfilment_state FROM retail_orders WHERE grouped_checkout_id = ?", String.class, checkoutId))
            .isEqualTo("SCHEDULING");
    }

    private void step(String action, java.time.LocalDate date, String slot, String reason) {
        shopDelivery.act(staff(STAFF_A), shipmentId,
            new TransitionRequest(null, version(), null, action, date, slot, reason, null, null, null, null));
    }

    /** FR-08-075 (Session 2026-12-10): the Member order view reads the shipment history without an open session. */
    @Test
    void memberOrderShowsTheStaffInChargeTheAttemptAndEachFailureWithItsTime() {
        var tomorrow = java.time.LocalDate.now(java.time.ZoneId.of("Asia/Ho_Chi_Minh")).plusDays(1);
        step("TAKE", null, null, null);
        step("SCHEDULE", tomorrow, "MORNING", null);
        step("DEPART", null, null, null);
        step("FAIL", null, null, "CUSTOMER_ABSENT");

        var view = orderQueries.find(member, orderId);

        assertThat(view.fulfilmentState()).isEqualTo("SCHEDULING");
        var delivery = view.delivery();
        assertThat(delivery.method()).isEqualTo("SHOP_DELIVERY");
        assertThat(delivery.fee()).isEqualTo("30000");
        assertThat(delivery.deliveryWindow()).isEqualTo("ANY_TIME");
        assertThat(delivery.shipperName()).isEqualTo("Nhân viên A");
        assertThat(delivery.shipperPhone()).isEqualTo("0911000001");
        assertThat(delivery.appointmentDate()).isNull();
        assertThat(delivery.attempt()).isEqualTo(2);
        assertThat(delivery.failures()).singleElement().satisfies(failure -> {
            assertThat(failure.attempt()).isEqualTo(1);
            assertThat(failure.reason()).isEqualTo("CUSTOMER_ABSENT");
            assertThat(failure.at()).isNotNull();
        });
    }

    /** T103 (FR-08-065, FR-08-071): a failed inspection cancels the paid order and stores one full refund request. */
    @Test
    void failedInspectionCancelsThePaidOrderAndStoresItsRefundRequest() {
        var tomorrow = java.time.LocalDate.now(java.time.ZoneId.of("Asia/Ho_Chi_Minh")).plusDays(1);
        step("TAKE", null, null, null);
        step("SCHEDULE", tomorrow, "MORNING", null);
        step("DEPART", null, null, null);
        step("INSPECTION_FAILED", null, null, "DAMAGED");

        var order = jdbc.queryForMap("SELECT payment_state, fulfilment_state, cancellation_cause, cancelled_at, benefit_restoration_state FROM retail_orders WHERE id = ?", orderId);
        assertThat(order.get("payment_state")).isEqualTo("PAID");
        assertThat(order.get("fulfilment_state")).isEqualTo("RETURNING");
        assertThat(order.get("cancellation_cause")).isEqualTo("INSPECTION_FAILED");
        assertThat(order.get("cancelled_at")).isNotNull();
        assertThat(order.get("benefit_restoration_state")).isEqualTo("PENDING");
        var refund = jdbc.queryForMap("SELECT cause, amount, state, location_id FROM retail_refund_requests WHERE branch_order_id = ?", orderId);
        assertThat(refund.get("cause")).isEqualTo("INSPECTION_FAILED");
        assertThat((BigDecimal) refund.get("amount")).isEqualByComparingTo("2030000");
        assertThat(refund.get("state")).isEqualTo("PENDING");
        assertThat(jdbc.queryForObject("SELECT reason FROM retail_shipment_status_history WHERE shipment_id = ? AND action = 'INSPECTION_FAILED'",
            String.class, shipmentId)).isEqualTo("DAMAGED");
        assertThat(orderQueries.find(member, orderId).afterSale().refunds()).singleElement()
            .satisfies(line -> assertThat(line.state()).isEqualTo("PENDING"));
    }

    /** T106 (FR-08-068): the Member switches a packed shop delivery to pickup; the counter lists it, ready, with its fee refund. */
    @Test
    void aPackedShopDeliverySwitchedToPickupIsReadyAtTheCounterWithItsFeeRefund() {
        var view = pickupSwitches.switchToPickup(member, orderId);

        assertThat(view.afterSale().switchedToPickupAt()).isNotNull();
        assertThat(view.afterSale().pickupDeadline()).isNotNull();
        assertThat(view.fulfilmentState()).isEqualTo("READY_FOR_PICKUP");
        assertThat(view.afterSale().refunds()).singleElement().satisfies(line -> {
            assertThat(line.cause()).isEqualTo("SWITCHED_TO_PICKUP");
            assertThat(line.amount()).isEqualTo("30000");
        });
        var row = jdbc.queryForMap("SELECT fulfilment_method, fulfilment_state, pickup_ready_confirmed, switched_to_pickup_at FROM retail_orders WHERE id = ?", orderId);
        assertThat(row.get("fulfilment_method")).isEqualTo("SHOP_DELIVERY");
        assertThat(row.get("switched_to_pickup_at")).isNotNull();
        assertThat(jdbc.queryForObject("SELECT status FROM retail_shipments WHERE id = ?", String.class, shipmentId)).isEqualTo("SWITCHED_TO_PICKUP");
        assertThat(orders.findBranchPickupOrders(List.of(location), java.time.Instant.now().minusSeconds(3600)))
            .extracting(RetailOrder::getId).contains(orderId);
        // A repeat changes nothing; Staff can no longer take the delivery.
        pickupSwitches.switchToPickup(member, orderId);
        assertThat(jdbc.queryForObject("SELECT COUNT(*) FROM retail_refund_requests WHERE branch_order_id = ?", Integer.class, orderId)).isEqualTo(1);
        assertThatThrownBy(() -> step("TAKE", null, null, null)).isInstanceOf(RetailConflictException.class);
    }

    /** ST_RO_10 (2026-12-14): a packed order switched to pickup is handed over at once, without pressing "Đã chuẩn bị xong" again. */
    @Test
    void aPackedOrderSwitchedToPickupIsHandedOverWithoutPreparingAgain() {
        // The counter records the Staff as a real account (fk_retail_pickup_actor).
        long counterStaff = jdbc.queryForObject("SELECT COALESCE(MIN(CASE WHEN role = 'STAFF' THEN id END), MIN(id)) FROM accounts", Long.class);
        pickupSwitches.switchToPickup(member, orderId);

        var handedOver = pickupOperations.handOver(staff(counterStaff), orderId);

        assertThat(handedOver.fulfilmentState()).isEqualTo("PICKED_UP");
        assertThat(jdbc.queryForObject("SELECT fulfilment_state FROM retail_orders WHERE id = ?", String.class, orderId)).isEqualTo("PICKED_UP");
        assertThat(jdbc.queryForList("SELECT milestone FROM retail_pickup_evidence WHERE retail_order_id = ?", String.class, orderId))
            .containsExactly("HANDED_OVER");
        // Preparing again is still refused: the order was ready the moment it was switched.
        assertThatThrownBy(() -> pickupOperations.prepare(staff(counterStaff), orderId))
            .isInstanceOf(org.springframework.web.server.ResponseStatusException.class);
    }
}
