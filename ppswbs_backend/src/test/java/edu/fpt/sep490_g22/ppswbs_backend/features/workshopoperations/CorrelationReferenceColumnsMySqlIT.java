package edu.fpt.sep490_g22.ppswbs_backend.features.workshopoperations;

import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.test.context.ActiveProfiles;

import java.util.List;
import java.util.Map;

import static org.assertj.core.api.Assertions.assertThat;

/**
 * V251 on MySQL: the settlement services keep a correlation reference of up to 128 characters and hand it to the
 * booking and operations modules (cancel ticket, answer a Mland remedy offer). Every column those flows write must hold
 * it, so a 65-128 character value never fails with "Data too long".
 */
@SpringBootTest
@ActiveProfiles("workshopoperations-mysql-test")
class CorrelationReferenceColumnsMySqlIT {

    /** table, column, nullable as before V251. */
    private static final List<String[]> COLUMNS = List.of(
            new String[]{"booking_audit_evidence", "correlation_reference", "NO"},
            new String[]{"facade_command_idempotency_records", "correlation_reference", "NO"},
            new String[]{"operations_audit_events", "correlation_id", "NO"},
            new String[]{"ticket_session_replacements", "correlation_reference", "YES"},
            new String[]{"ticket_entitlement_releases", "correlation_reference", "YES"});

    @Autowired private JdbcTemplate jdbc;

    @Test
    void everyColumnTheTwoFlowsWriteHolds128CharactersAndKeepsItsNullability() {
        for (String[] column : COLUMNS) {
            Map<String, Object> info = jdbc.queryForMap(
                    "select character_maximum_length as len, is_nullable as nullable from information_schema.columns "
                            + "where table_schema = database() and table_name = ? and column_name = ?",
                    column[0], column[1]);
            assertThat(((Number) info.get("len")).intValue()).as(column[0] + "." + column[1]).isEqualTo(128);
            assertThat(info.get("nullable")).as(column[0] + "." + column[1] + " nullable").isEqualTo(column[2]);
        }
    }

    @Test
    void anOperationsAuditRowAcceptsA128CharacterCorrelation() {
        String correlation = "c".repeat(128);
        jdbc.update("insert into operations_audit_events (action, outcome, correlation_id) values (?, ?, ?)",
                "V251_PROBE", "SUCCESS", correlation);
        try {
            String stored = jdbc.queryForObject(
                    "select correlation_id from operations_audit_events where action = 'V251_PROBE'", String.class);
            assertThat(stored).hasSize(128);
        } finally {
            jdbc.update("delete from operations_audit_events where action = 'V251_PROBE'");
        }
    }
}
