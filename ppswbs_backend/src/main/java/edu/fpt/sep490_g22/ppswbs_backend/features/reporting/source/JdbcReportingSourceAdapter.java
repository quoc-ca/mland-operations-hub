package edu.fpt.sep490_g22.ppswbs_backend.features.reporting.source;

import org.springframework.jdbc.core.namedparam.MapSqlParameterSource;
import org.springframework.jdbc.core.namedparam.NamedParameterJdbcTemplate;
import org.springframework.stereotype.Component;
import org.springframework.transaction.annotation.Transactional;

import java.math.BigDecimal;
import java.math.BigInteger;
import java.math.RoundingMode;
import java.sql.Timestamp;
import java.time.Instant;
import java.util.ArrayList;
import java.util.Collection;
import java.util.HashMap;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;
import java.util.Set;

/**
 * Read-only aggregate queries over committed source tables, following the FE-11 review-eligibility precedent of a
 * feature-owned JDBC adapter. Each query aggregates in MySQL and returns one row per branch, so no raw orders,
 * payments or customer data cross into reporting. Source owners review these queries (FE-08 retail, FE-03 workshop,
 * FE-04 custom orders).
 */
@Component
public class JdbcReportingSourceAdapter implements ReportingSourcePort {

    private static final String RETAIL = """
        SELECT o.location_id AS location_id, c.currency AS currency,
               COALESCE(SUM(o.payable_amount - o.shipping_charge), 0) AS revenue, COUNT(*) AS paid_orders
        FROM retail_orders o
        JOIN retail_grouped_checkouts c ON c.id = o.grouped_checkout_id
        WHERE o.payment_state = 'PAID' AND o.cancelled_at IS NULL
          AND o.paid_at >= :from AND o.paid_at < :to AND o.location_id IN (:ids)
        GROUP BY o.location_id, c.currency
        """;

    /**
     * FE-08 FR-08-078: a paid branch order cancelled after payment keeps payment_state PAID but is left out of revenue
     * above; its refund requests (pending or refunded) created in the period are reported per branch instead.
     */
    private static final String RETAIL_REFUNDS = """
        SELECT r.location_id AS location_id, COALESCE(SUM(r.amount), 0) AS refunded, COUNT(*) AS refunds
        FROM retail_refund_requests r
        WHERE r.currency = 'VND' AND r.created_at >= :from AND r.created_at < :to AND r.location_id IN (:ids)
        GROUP BY r.location_id
        """;

    /** Finalized folios by branch; the folio facts are shared with the trend queries ({@link WorkshopFolioSql}). */
    private static final String WORKSHOP = "SELECT f.location_id AS location_id, f.currency_code AS currency, "
        + "COUNT(*) AS folios, COALESCE(SUM(f.total_vnd), 0) AS revenue FROM (" + WorkshopFolioSql.FINALIZED_FOLIOS
        + ") f WHERE f.fully_paid_at >= :from AND f.fully_paid_at < :to GROUP BY f.location_id, f.currency_code";

    /*
     * FE-04 custom orders (Session 2026-12-22, FR-039; reviewed by the custom-order owner). An order is paid once, in
     * full, by VNPay: its payment context becomes PAID and is never written again, so updated_at is the payment time.
     * Revenue leaves out the delivery fee, as retail does; an order cancelled after payment (failed inspection) is left
     * out. Orders without a branch (paid before V236) are counted apart, never attributed.
     */
    private static final String CUSTOM_ORDERS = """
        SELECT co.pickup_location_id AS location_id, pc.currency AS currency, COUNT(*) AS paid_orders,
               COALESCE(SUM(pc.amount_vnd - COALESCE(pc.shipping_fee_vnd, 0)), 0) AS revenue
        FROM custom_order_payment_context pc
        JOIN custom_orders co ON co.id = pc.custom_order_id
        WHERE pc.status = 'PAID' AND co.cancelled_at IS NULL
          AND pc.updated_at >= :from AND pc.updated_at < :to
          AND (co.pickup_location_id IN (:ids) OR co.pickup_location_id IS NULL)
        GROUP BY co.pickup_location_id, pc.currency
        """;

    /** Custom-order refund requests (pending or refunded) created in the period, by branch; amounts are VND. */
    private static final String CUSTOM_ORDER_REFUNDS = """
        SELECT r.location_id AS location_id, COALESCE(SUM(r.refund_amount_vnd), 0) AS refunded, COUNT(*) AS refunds
        FROM custom_order_refund_requests r
        WHERE r.created_at >= :from AND r.created_at < :to AND r.location_id IN (:ids)
        GROUP BY r.location_id
        """;

    private static final String SESSIONS = """
        SELECT ws.location_id AS location_id, COUNT(*) AS sessions, COALESCE(SUM(ws.capacity), 0) AS capacity,
               COALESCE(SUM((SELECT COUNT(*) FROM ticket_session_entitlements e
                             WHERE e.session_id = ws.id AND e.attendance_state = 'CHECKED_IN')), 0) AS checked_in
        FROM workshop_sessions ws
        WHERE ws.state = 'ATTENDANCE_FINALIZED' AND ws.scheduled_start_at >= :from AND ws.scheduled_start_at < :to
          AND ws.location_id IN (:ids)
        GROUP BY ws.location_id
        """;

    private static final String NAMES = "SELECT id, display_name FROM workshop_locations WHERE id IN (:ids)";

    private final NamedParameterJdbcTemplate jdbc;

    public JdbcReportingSourceAdapter(NamedParameterJdbcTemplate jdbc) { this.jdbc = jdbc; }

    @Override
    @Transactional(readOnly = true)
    public List<RetailBranchRevenue> retailRevenue(Collection<Long> locationIds, Instant from, Instant to) {
        if (locationIds.isEmpty()) return List.of();
        var params = params(locationIds, from, to);
        List<RetailBranchRevenue> rows = new ArrayList<>(jdbc.query(RETAIL, params, (rs, row) -> new RetailBranchRevenue(
            rs.getLong("location_id"), rs.getString("currency"), whole(rs.getBigDecimal("revenue")), rs.getLong("paid_orders"))));
        jdbc.query(RETAIL_REFUNDS, params, rs -> {
            long locationId = rs.getLong("location_id");
            BigInteger refunded = whole(rs.getBigDecimal("refunded"));
            long refunds = rs.getLong("refunds");
            int at = -1;
            for (int i = 0; i < rows.size(); i++) {
                if (rows.get(i).locationId() == locationId && "VND".equals(rows.get(i).currency())) { at = i; break; }
            }
            if (at < 0) rows.add(new RetailBranchRevenue(locationId, "VND", BigInteger.ZERO, 0, refunded, refunds));
            else rows.set(at, rows.get(at).withRefunds(refunded, refunds));
        });
        return rows;
    }

    @Override
    @Transactional(readOnly = true)
    public WorkshopRevenue workshopRevenue(Collection<Long> locationIds, Instant from, Instant to) {
        Set<Long> scope = Set.copyOf(locationIds);
        Map<Long, WorkshopBranchRevenue> branches = new LinkedHashMap<>();
        long[] unresolved = {0};
        long[] nonVnd = {0};
        jdbc.query(WORKSHOP, params(locationIds, from, to), rs -> {
            Object location = rs.getObject("location_id");
            long folios = rs.getLong("folios");
            if (location == null) { unresolved[0] += folios; return; }
            long locationId = ((Number) location).longValue();
            if (!scope.contains(locationId)) return;
            if (!"VND".equals(rs.getString("currency"))) { nonVnd[0] += folios; return; }
            BigInteger revenue = whole(rs.getBigDecimal("revenue"));
            branches.merge(locationId, new WorkshopBranchRevenue(locationId, revenue, folios),
                (a, b) -> new WorkshopBranchRevenue(locationId, a.revenue().add(b.revenue()), a.folioCount() + b.folioCount()));
        });
        return new WorkshopRevenue(new ArrayList<>(branches.values()), unresolved[0], nonVnd[0]);
    }

    @Override
    @Transactional(readOnly = true)
    public CustomOrderRevenue customOrderRevenue(Collection<Long> locationIds, Instant from, Instant to) {
        if (locationIds.isEmpty()) return new CustomOrderRevenue(List.of(), 0, 0);
        var params = params(locationIds, from, to);
        Map<Long, CustomOrderBranchRevenue> branches = new LinkedHashMap<>();
        long[] unresolved = {0};
        long[] nonVnd = {0};
        jdbc.query(CUSTOM_ORDERS, params, rs -> {
            Object location = rs.getObject("location_id");
            long orders = rs.getLong("paid_orders");
            if (location == null) { unresolved[0] += orders; return; }
            if (!"VND".equals(rs.getString("currency"))) { nonVnd[0] += orders; return; }
            long locationId = ((Number) location).longValue();
            branches.merge(locationId, new CustomOrderBranchRevenue(locationId, whole(rs.getBigDecimal("revenue")), orders, BigInteger.ZERO, 0),
                (a, b) -> new CustomOrderBranchRevenue(locationId, a.revenue().add(b.revenue()), a.paidOrderCount() + b.paidOrderCount(), BigInteger.ZERO, 0));
        });
        jdbc.query(CUSTOM_ORDER_REFUNDS, params, rs -> {
            long locationId = rs.getLong("location_id");
            BigInteger refunded = whole(rs.getBigDecimal("refunded"));
            long refunds = rs.getLong("refunds");
            branches.merge(locationId, new CustomOrderBranchRevenue(locationId, BigInteger.ZERO, 0, refunded, refunds),
                (a, b) -> new CustomOrderBranchRevenue(locationId, a.revenue(), a.paidOrderCount(), b.refundAmount(), b.refundCount()));
        });
        return new CustomOrderRevenue(new ArrayList<>(branches.values()), unresolved[0], nonVnd[0]);
    }

    @Override
    @Transactional(readOnly = true)
    public List<SessionCapacity> completedSessions(Collection<Long> locationIds, Instant from, Instant to) {
        if (locationIds.isEmpty()) return List.of();
        return jdbc.query(SESSIONS, params(locationIds, from, to), (rs, row) -> new SessionCapacity(
            rs.getLong("location_id"), rs.getLong("sessions"), rs.getLong("capacity"), rs.getLong("checked_in")));
    }

    @Override
    @Transactional(readOnly = true)
    public Map<Long, String> branchNames(Collection<Long> locationIds) {
        if (locationIds.isEmpty()) return Map.of();
        Map<Long, String> names = new HashMap<>();
        jdbc.query(NAMES, new MapSqlParameterSource("ids", locationIds),
            rs -> { names.put(rs.getLong("id"), rs.getString("display_name")); });
        return names;
    }

    private static MapSqlParameterSource params(Collection<Long> ids, Instant from, Instant to) {
        return new MapSqlParameterSource("ids", ids).addValue("from", Timestamp.from(from)).addValue("to", Timestamp.from(to));
    }

    private static BigInteger whole(BigDecimal amount) {
        return amount == null ? BigInteger.ZERO : amount.setScale(0, RoundingMode.DOWN).toBigIntegerExact();
    }
}
