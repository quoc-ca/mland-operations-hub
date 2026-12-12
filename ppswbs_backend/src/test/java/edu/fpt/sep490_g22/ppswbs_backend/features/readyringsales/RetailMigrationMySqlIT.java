package edu.fpt.sep490_g22.ppswbs_backend.features.readyringsales;

import edu.fpt.sep490_g22.ppswbs_backend.features.productmanagement.support.CatalogueTestSupport;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.test.context.ActiveProfiles;

import java.util.List;

import static org.assertj.core.api.Assertions.assertThat;

/**
 * FE-08 T055: after Flyway has run on the MySQL 8.4 test database, every migration succeeded, the retail tables exist
 * and the order rules are also checks in the database, not only in Java.
 */
@SpringBootTest(webEnvironment = SpringBootTest.WebEnvironment.NONE)
@ActiveProfiles(CatalogueTestSupport.MYSQL_PROFILE)
class RetailMigrationMySqlIT {

    @Autowired private JdbcTemplate jdbc;

    @Test
    void everyMigrationSucceededUpToTheLatestRetailOne() {
        assertThat(jdbc.queryForObject("SELECT COUNT(*) FROM flyway_schema_history WHERE success = 0", Integer.class)).isZero();
        assertThat(jdbc.queryForList("SELECT version FROM flyway_schema_history WHERE success = 1", String.class))
            .contains("225", "229", "230", "231", "232", "233", "234");
    }

    @Test
    void theRetailTablesExist() {
        List<String> tables = jdbc.queryForList("""
            SELECT table_name FROM information_schema.tables
            WHERE table_schema = DATABASE() AND table_name LIKE 'retail%'""", String.class);
        assertThat(tables).contains("retail_carts", "retail_cart_lines", "retail_grouped_checkouts", "retail_orders", "retail_order_items",
            "retail_checkout_quotes", "retail_checkout_holds", "retail_variant_holds", "retail_cash_collections", "retail_payment_reconciliation",
            "retail_pickup_evidence", "retail_shipments", "retail_shipment_status_history", "retail_shipping_quotes",
            "retail_branch_delivery_zones", "retail_inner_city_wards", "retail_refund_requests");
    }

    @Test
    void theOrderChecksAreEnforcedByTheDatabase() {
        assertThat(jdbc.queryForList("""
            SELECT constraint_name FROM information_schema.check_constraints
            WHERE constraint_schema = DATABASE() AND constraint_name LIKE 'chk_retail_orders_%'""", String.class))
            .contains("chk_retail_orders_benefit_earn", "chk_retail_orders_benefit_restoration", "chk_retail_orders_cancellation_cause", "chk_retail_orders_delivery_window",
                "chk_retail_orders_non_negative");
        assertThat(jdbc.queryForList("""
            SELECT constraint_name FROM information_schema.check_constraints
            WHERE constraint_schema = DATABASE() AND constraint_name = 'chk_retail_cart_lines_quantity'""", String.class)).hasSize(1);
        assertThat(jdbc.queryForObject("""
            SELECT check_clause FROM information_schema.check_constraints
            WHERE constraint_schema = DATABASE() AND constraint_name = 'chk_retail_orders_benefit_restoration'""", String.class))
            .contains("NOT_NEEDED", "PENDING", "DONE");
        // V234 (T109): the FE-06 earn of a handed-over branch order.
        assertThat(jdbc.queryForObject("""
            SELECT check_clause FROM information_schema.check_constraints
            WHERE constraint_schema = DATABASE() AND constraint_name = 'chk_retail_orders_benefit_earn'""", String.class))
            .contains("NOT_NEEDED", "PENDING", "DONE");
    }
}
