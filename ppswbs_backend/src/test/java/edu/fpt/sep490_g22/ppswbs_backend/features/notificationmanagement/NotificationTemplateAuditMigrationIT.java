package edu.fpt.sep490_g22.ppswbs_backend.features.notificationmanagement;

import edu.fpt.sep490_g22.ppswbs_backend.testsupport.MigrationTestSupport;
import org.junit.jupiter.api.AfterAll;
import org.junit.jupiter.api.DisplayName;
import org.junit.jupiter.api.Test;

import java.sql.Connection;
import java.sql.ResultSet;
import java.sql.Statement;

import static org.assertj.core.api.Assertions.assertThat;
import static org.junit.jupiter.api.Assumptions.assumeTrue;

/**
 * Upgrade to V242 (from V239, the release before it on quoc) on a database that already holds template versions (FR-039, data-model §3.1/§3.9):
 * the new counter starts at the highest existing version of each template, and the audit table accepts rows.
 * Needs the isolated MySQL configuration read by {@link MigrationTestSupport}; skipped without it.
 */
class NotificationTemplateAuditMigrationIT {

    private static final MigrationTestSupport DB = MigrationTestSupport.fromEnvironment().orElse(null);

    @AfterAll
    static void close() throws Exception {
        if (DB != null) DB.close();
    }

    @Test
    @DisplayName("Upgrade to V242 backfills highest_version_number from existing versions and creates the audit table")
    void upgradeBackfillsCounterFromExistingVersions() throws Exception {
        assumeTrue(DB != null, "Requires isolated MySQL test configuration");
        String schema = DB.createDatabase();
        DB.flyway(schema, "239").migrate(); // last migration before V242 on quoc; V240/V241 from develop also run on the next step

        long bookingId;
        try (Connection c = DB.databaseConnection(schema); Statement st = c.createStatement()) {
            ResultSet def = st.executeQuery(
                    "SELECT id FROM notification_template_definition WHERE code='BOOKING_CONFIRMED'");
            assertThat(def.next()).isTrue();
            bookingId = def.getLong(1);
            // Data already present before the upgrade: a v2 draft and a gap up to v5.
            for (int n : new int[]{2, 5}) {
                st.executeUpdate("INSERT INTO notification_template_version (template_definition_id, version_number, "
                        + "subject_template, html_template, plain_text_template, status, created_by, created_at, updated_at) "
                        + "VALUES (" + bookingId + ", " + n + ", 's', 'h', 't', 'DRAFT', '42', NOW(6), NOW(6))");
            }
            st.executeUpdate("INSERT INTO notification_template_definition (code, name, owning_module, lifecycle_status, "
                    + "allowed_placeholders, created_at, updated_at) "
                    + "VALUES ('UPGRADE_TEST_EMPTY', 'Empty', 'notificationmanagement', 'DRAFT', '[]', NOW(6), NOW(6))");
        }

        DB.flyway(schema, "242").migrate();

        try (Connection c = DB.databaseConnection(schema); Statement st = c.createStatement()) {
            ResultSet booking = st.executeQuery(
                    "SELECT highest_version_number FROM notification_template_definition WHERE id=" + bookingId);
            assertThat(booking.next()).isTrue();
            assertThat(booking.getInt(1)).isEqualTo(5);

            ResultSet empty = st.executeQuery(
                    "SELECT highest_version_number FROM notification_template_definition WHERE code='UPGRADE_TEST_EMPTY'");
            assertThat(empty.next()).isTrue();
            assertThat(empty.getInt(1)).isZero();

            ResultSet mismatched = st.executeQuery("SELECT COUNT(*) FROM notification_template_definition d "
                    + "WHERE d.highest_version_number <> (SELECT COALESCE(MAX(v.version_number), 0) "
                    + "FROM notification_template_version v WHERE v.template_definition_id = d.id)");
            mismatched.next();
            assertThat(mismatched.getInt(1)).isZero();

            int inserted = st.executeUpdate("INSERT INTO notification_template_audit (template_definition_id, "
                    + "template_code, version_number, action_type, outcome, actor_account_id, actor_role) VALUES ("
                    + bookingId + ", 'BOOKING_CONFIRMED', 5, 'DRAFT_DELETED', 'SUCCEEDED', '42', 'MANAGER')");
            assertThat(inserted).isEqualTo(1);
            ResultSet audit = st.executeQuery("SELECT created_at FROM notification_template_audit");
            assertThat(audit.next()).isTrue();
            assertThat(audit.getTimestamp(1)).isNotNull();
        }
    }
}
