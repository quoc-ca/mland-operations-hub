package edu.fpt.sep490_g22.ppswbs_backend.features.readyringsales;

import edu.fpt.sep490_g22.ppswbs_backend.features.accountmanagement.facade.ActorRole;
import edu.fpt.sep490_g22.ppswbs_backend.features.accountmanagement.facade.ActorStatus;
import edu.fpt.sep490_g22.ppswbs_backend.features.accountmanagement.facade.CurrentAccountActor;
import edu.fpt.sep490_g22.ppswbs_backend.features.accountmanagement.facade.StaffContactFacade;
import edu.fpt.sep490_g22.ppswbs_backend.features.productmanagement.support.CatalogueTestSupport;
import edu.fpt.sep490_g22.ppswbs_backend.features.readyringsales.dao.GroupedCheckoutRepository;
import edu.fpt.sep490_g22.ppswbs_backend.features.readyringsales.dao.RetailOrderRepository;
import edu.fpt.sep490_g22.ppswbs_backend.features.readyringsales.dto.RetailRefundDtos;
import edu.fpt.sep490_g22.ppswbs_backend.features.readyringsales.entity.GroupedCheckout;
import edu.fpt.sep490_g22.ppswbs_backend.features.readyringsales.entity.RetailOrder;
import edu.fpt.sep490_g22.ppswbs_backend.features.readyringsales.entity.RetailRefundCause;
import edu.fpt.sep490_g22.ppswbs_backend.features.readyringsales.service.RetailRefundService;
import edu.fpt.sep490_g22.ppswbs_backend.features.reporting.source.ReportingSourcePort;
import org.junit.jupiter.api.AfterEach;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.dao.DataAccessException;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.test.context.ActiveProfiles;
import org.springframework.test.context.bean.override.mockito.MockitoBean;
import org.springframework.transaction.IllegalTransactionStateException;
import org.springframework.transaction.support.TransactionTemplate;

import java.math.BigDecimal;
import java.math.BigInteger;
import java.time.temporal.ChronoUnit;
import java.time.Instant;
import java.util.List;
import java.util.Optional;
import java.util.UUID;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;
import static org.mockito.Mockito.when;

/**
 * FE-08 T102 on the MySQL 8.4 test database: the V230 refund table and its checks, one request per cause, and the
 * Manager recording the VNPay refund code. The test checkout, order and refunds are deleted afterwards.
 */
@SpringBootTest(webEnvironment = SpringBootTest.WebEnvironment.NONE)
@ActiveProfiles(CatalogueTestSupport.MYSQL_PROFILE)
class RetailRefundMySqlIT {
    private static final long MANAGER = 990_227_001L;

    @Autowired private RetailRefundService refunds;
    @Autowired private GroupedCheckoutRepository checkouts;
    @Autowired private RetailOrderRepository orders;
    @Autowired private TransactionTemplate transactions;
    @Autowired private JdbcTemplate jdbc;
    @Autowired private ReportingSourcePort reporting;
    @MockitoBean private StaffContactFacade contacts;

    private long location;
    private String checkoutId;
    private String orderId;

    @BeforeEach
    void paidShopDelivery() {
        location = jdbc.queryForObject("SELECT id FROM workshop_locations WHERE code = 'HN-HOANKIEM'", Long.class);
        long member = jdbc.queryForObject("SELECT MIN(id) FROM accounts", Long.class);
        when(contacts.findContact(MANAGER)).thenReturn(Optional.of(new StaffContactFacade.StaffContact(MANAGER, "Quản lý IT", "0911000009")));
        transactions.executeWithoutResult(status -> {
            var checkout = new GroupedCheckout(member, "it-v227-" + UUID.randomUUID(), 0, BigDecimal.valueOf(2_000_000),
                BigDecimal.valueOf(30_000), BigDecimal.valueOf(200_000));
            var order = new RetailOrder(checkout, location, "SHOP_DELIVERY", BigDecimal.valueOf(2_000_000),
                BigDecimal.valueOf(30_000), BigDecimal.valueOf(200_000));
            order.useDeliveryWindow("ANY_TIME");
            checkout.addOrder(order);
            checkout.markPaidWithProof("VNPAY-14999227");
            checkouts.saveAndFlush(checkout);
            checkoutId = checkout.getId();
            orderId = order.getId();
        });
    }

    @AfterEach
    void cleanUp() {
        if (orderId != null) jdbc.update("DELETE FROM retail_refund_requests WHERE branch_order_id = ?", orderId);
        if (checkoutId != null) {
            jdbc.update("DELETE FROM retail_orders WHERE grouped_checkout_id = ?", checkoutId);
            jdbc.update("DELETE FROM retail_grouped_checkouts WHERE id = ?", checkoutId);
        }
    }

    private Optional<String> request(RetailRefundCause cause) {
        return transactions.execute(status -> {
            RetailOrder order = orders.findById(orderId).orElseThrow();
            return refunds.request(order, cause, Instant.now()).map(refund -> refund.getId());
        });
    }

    /**
     * T110 (FR-08-078): FE-10 leaves a paid branch order cancelled after payment out of retail revenue and the paid
     * order count, and reports its refund request instead. Measured as a difference, so other rows of the shared test
     * database in the same hour do not matter.
     */
    @Test
    void fe10RevenueLeavesOutAnOrderCancelledAfterPaymentAndReportsItsRefund() {
        Instant from = Instant.now().minus(1, ChronoUnit.HOURS);
        Instant to = Instant.now().plus(1, ChronoUnit.HOURS);
        var before = branchRow(from, to);

        transactions.executeWithoutResult(status -> {
            RetailOrder order = orders.findById(orderId).orElseThrow();
            order.cancelAfterPayment(RetailRefundCause.DELIVERY_FAILED, Instant.now());
            refunds.request(order, RetailRefundCause.DELIVERY_FAILED, Instant.now());
        });
        var after = branchRow(from, to);

        // Revenue is the product value after discount without shipping: 2.000.000 - 200.000.
        assertThat(before.revenue().subtract(after.revenue())).isEqualTo(BigInteger.valueOf(1_800_000));
        assertThat(before.paidOrderCount() - after.paidOrderCount()).isEqualTo(1);
        assertThat(after.refundCount() - before.refundCount()).isEqualTo(1);
        assertThat(after.refundAmount().subtract(before.refundAmount())).isPositive();
    }

    /**
     * FE-10 QS-19 on the real schema: a payment still pending is not revenue; once verified it counts in the period of
     * its verified payment time, not of the order time.
     */
    @Test
    void fe10RevenueCountsAnOrderOnlyFromItsVerifiedPaymentTime() {
        Instant from = Instant.now().minus(1, ChronoUnit.HOURS);
        Instant to = Instant.now().plus(1, ChronoUnit.HOURS);
        jdbc.update("UPDATE retail_orders SET payment_state = 'PAYMENT_INITIATED', paid_at = NULL WHERE id = ?", orderId);
        var pending = branchRow(from, to);

        jdbc.update("UPDATE retail_orders SET payment_state = 'PAID', paid_at = ? WHERE id = ?", java.sql.Timestamp.from(Instant.now()), orderId);
        var verified = branchRow(from, to);
        // Verified two days ago: outside the current window.
        jdbc.update("UPDATE retail_orders SET paid_at = ? WHERE id = ?", java.sql.Timestamp.from(Instant.now().minus(2, ChronoUnit.DAYS)), orderId);
        var earlier = branchRow(from, to);

        assertThat(verified.revenue().subtract(pending.revenue())).isEqualTo(BigInteger.valueOf(1_800_000));
        assertThat(verified.paidOrderCount() - pending.paidOrderCount()).isEqualTo(1);
        assertThat(earlier.revenue()).isEqualTo(pending.revenue());
    }

    private ReportingSourcePort.RetailBranchRevenue branchRow(Instant from, Instant to) {
        return reporting.retailRevenue(List.of(location), from, to).stream()
            .filter(row -> row.locationId() == location && "VND".equals(row.currency())).findFirst()
            .orElse(new ReportingSourcePort.RetailBranchRevenue(location, "VND", BigInteger.ZERO, 0));
    }

    private CurrentAccountActor manager() {
        return new CurrentAccountActor(MANAGER, ActorRole.MANAGER, ActorStatus.ACTIVE, true, List.of(location));
    }

    @Test
    void oneRequestPerCauseWithTheFrozenAmountAndTheVnpayNumber() {
        String failed = request(RetailRefundCause.DELIVERY_FAILED).orElseThrow();
        assertThat(request(RetailRefundCause.DELIVERY_FAILED)).isEmpty();
        assertThat(request(RetailRefundCause.SWITCHED_TO_PICKUP)).isPresent();

        var row = jdbc.queryForMap("SELECT location_id, amount, currency, original_transaction_reference, state FROM retail_refund_requests WHERE id = ?", failed);
        assertThat(((Number) row.get("location_id")).longValue()).isEqualTo(location);
        assertThat((BigDecimal) row.get("amount")).isEqualByComparingTo("1800000");
        assertThat(row.get("currency")).isEqualTo("VND");
        assertThat(row.get("original_transaction_reference")).isEqualTo("14999227");
        assertThat(row.get("state")).isEqualTo("PENDING");
        assertThat(jdbc.queryForObject("SELECT amount FROM retail_refund_requests WHERE branch_order_id = ? AND cause = 'SWITCHED_TO_PICKUP'",
            BigDecimal.class, orderId)).isEqualByComparingTo("30000");
    }

    @Test
    void requestOnlyJoinsTheCallersTransaction() {
        RetailOrder order = transactions.execute(status -> orders.findById(orderId).orElseThrow());
        assertThatThrownBy(() -> refunds.request(order, RetailRefundCause.DELIVERY_FAILED, Instant.now()))
            .isInstanceOf(IllegalTransactionStateException.class);
    }

    @Test
    void migrationRefusesASecondRequestOfACauseZeroAmountsAndHalfRecordedRefunds() {
        String id = request(RetailRefundCause.INSPECTION_FAILED).orElseThrow();
        assertThatThrownBy(() -> jdbc.update("""
            INSERT INTO retail_refund_requests (id, branch_order_id, location_id, cause, amount, created_at)
            VALUES (UUID(), ?, ?, 'INSPECTION_FAILED', 1, NOW(6))""", orderId, location))
            .isInstanceOf(DataAccessException.class).hasMessageContaining("uk_retail_refund_requests_order_cause");
        assertThatThrownBy(() -> jdbc.update("""
            INSERT INTO retail_refund_requests (id, branch_order_id, location_id, cause, amount, created_at)
            VALUES (UUID(), ?, ?, 'DELIVERY_FAILED', 0, NOW(6))""", orderId, location))
            .isInstanceOf(DataAccessException.class).hasMessageContaining("chk_retail_refund_requests_amount");
        assertThatThrownBy(() -> jdbc.update("""
            INSERT INTO retail_refund_requests (id, branch_order_id, location_id, cause, amount, created_at)
            VALUES (UUID(), ?, ?, 'CUSTOMER_REQUEST', 1, NOW(6))""", orderId, location))
            .isInstanceOf(DataAccessException.class).hasMessageContaining("chk_retail_refund_requests_cause");
        assertThatThrownBy(() -> jdbc.update("UPDATE retail_refund_requests SET state = 'REFUNDED' WHERE id = ?", id))
            .isInstanceOf(DataAccessException.class).hasMessageContaining("chk_retail_refund_requests_state");
        assertThatThrownBy(() -> jdbc.update("UPDATE retail_refund_requests SET refund_transaction_code = 'X' WHERE id = ?", id))
            .isInstanceOf(DataAccessException.class).hasMessageContaining("chk_retail_refund_requests_state");
    }

    @Test
    void managerRecordsTheDemoCodeOnceAndTheListMovesItToRefunded() {
        String id = request(RetailRefundCause.DELIVERY_FAILED).orElseThrow();
        var pending = refunds.list(manager(), "PENDING", location, 0, 50);
        assertThat(pending.items()).extracting(RetailRefundDtos.RefundView::id).contains(id);

        var done = refunds.markRefunded(manager(), id, new RetailRefundDtos.MarkRefundedRequest("DEMO-0001"));
        var repeat = refunds.markRefunded(manager(), id, new RetailRefundDtos.MarkRefundedRequest("DEMO-0002"));

        assertThat(done.state()).isEqualTo("REFUNDED");
        assertThat(repeat.refundTransactionCode()).isEqualTo("DEMO-0001");
        var row = jdbc.queryForMap("SELECT state, refund_transaction_code, refunded_by_account_id, refunded_by_name, refunded_at, version FROM retail_refund_requests WHERE id = ?", id);
        assertThat(row.get("state")).isEqualTo("REFUNDED");
        assertThat(row.get("refund_transaction_code")).isEqualTo("DEMO-0001");
        assertThat(((Number) row.get("refunded_by_account_id")).longValue()).isEqualTo(MANAGER);
        assertThat(row.get("refunded_by_name")).isEqualTo("Quản lý IT");
        assertThat(row.get("refunded_at")).isNotNull();
        assertThat(((Number) row.get("version")).intValue()).isEqualTo(1);
        var refunded = refunds.list(manager(), "REFUNDED", location, 0, 50);
        assertThat(refunded.items()).extracting(RetailRefundDtos.RefundView::id).contains(id);
        assertThat(refunds.list(manager(), "PENDING", location, 0, 50).items())
            .extracting(RetailRefundDtos.RefundView::id).doesNotContain(id);
    }
}
