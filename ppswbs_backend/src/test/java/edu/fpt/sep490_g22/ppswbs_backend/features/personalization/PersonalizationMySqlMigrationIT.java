package edu.fpt.sep490_g22.ppswbs_backend.features.personalization;

import edu.fpt.sep490_g22.ppswbs_backend.features.personalization.dao.MemberPersonalizationSettingRepository;
import edu.fpt.sep490_g22.ppswbs_backend.features.personalization.dao.MemberProductViewRepository;
import edu.fpt.sep490_g22.ppswbs_backend.features.personalization.dao.PersonalizationAuditEventRepository;
import edu.fpt.sep490_g22.ppswbs_backend.features.personalization.entity.MemberPersonalizationSetting;
import edu.fpt.sep490_g22.ppswbs_backend.features.personalization.entity.MemberProductView;
import edu.fpt.sep490_g22.ppswbs_backend.features.personalization.entity.PersonalizationAuditEvent;
import edu.fpt.sep490_g22.ppswbs_backend.features.personalization.entity.PersonalizationState;
import jakarta.persistence.EntityManager;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.test.context.ActiveProfiles;
import org.springframework.transaction.support.TransactionTemplate;

import java.sql.SQLException;
import java.sql.Timestamp;
import java.time.Instant;
import java.time.temporal.ChronoUnit;
import java.util.concurrent.ThreadLocalRandom;
import java.util.function.Consumer;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;

/**
 * 015 T005 evidence on the external, disposable MySQL test database (profile personalization-mysql-test):
 * Flyway applies V216 (renumbered from V214 on 2026-12-01 after a clash on develop) on top of the existing head
 * (upgrade path) or from empty, the three tables exist,
 * every entity maps to its table under Hibernate, and the database enforces the check constraints of
 * data-model.md. Every data-changing test runs in a transaction that is rolled back.
 */
@SpringBootTest(webEnvironment = SpringBootTest.WebEnvironment.NONE)
@ActiveProfiles("personalization-mysql-test")
class PersonalizationMySqlMigrationIT {

    private static final Instant NOW = Instant.parse("2026-12-01T03:00:00.123456Z");

    @Autowired private JdbcTemplate jdbc;
    @Autowired private TransactionTemplate transaction;
    @Autowired private EntityManager entityManager;
    @Autowired private MemberPersonalizationSettingRepository settings;
    @Autowired private MemberProductViewRepository views;
    @Autowired private PersonalizationAuditEventRepository audits;

    private static long randomMemberId() {
        return ThreadLocalRandom.current().nextLong(9_000_000_000L, 9_900_000_000L);
    }

    private void rolledBack(Consumer<JdbcTemplate> work) {
        transaction.executeWithoutResult(status -> {
            try {
                work.accept(jdbc);
            } finally {
                status.setRollbackOnly();
            }
        });
    }

    /** MySQL 3819 = check constraint violated. */
    private void assertCheckRejected(Consumer<JdbcTemplate> work) {
        assertThatThrownBy(() -> rolledBack(work)).satisfies(failure -> {
            Throwable cause = failure;
            while (cause != null && !(cause instanceof SQLException)) {
                cause = cause.getCause();
            }
            assertThat(cause).as("expected a check-constraint failure but got %s", failure).isNotNull();
            assertThat(((SQLException) cause).getErrorCode()).isEqualTo(3819);
        });
    }

    @Test
    void migrationCreatesTheThreeTables() {
        Integer applied = jdbc.queryForObject(
                "SELECT COUNT(*) FROM flyway_schema_history WHERE version = '216' AND success = 1", Integer.class);
        assertThat(applied).isEqualTo(1);
        for (String table : new String[] {"member_personalization_settings", "member_product_views",
                "personalization_audit_events"}) {
            Integer count = jdbc.queryForObject("SELECT COUNT(*) FROM information_schema.tables "
                    + "WHERE table_schema = DATABASE() AND table_name = ?", Integer.class, table);
            assertThat(count).as(table).isEqualTo(1);
        }
    }

    @Test
    void viewTableHasNoTrackingColumnsBeyondMemberProductAndTime() {
        var columns = jdbc.queryForList("SELECT column_name FROM information_schema.columns "
                + "WHERE table_schema = DATABASE() AND table_name = 'member_product_views'", String.class);
        assertThat(columns).extracting(String::toLowerCase)
                .containsExactlyInAnyOrder("id", "member_account_id", "product_id", "viewed_at");
    }

    @Test
    void entitiesRoundTripThroughRepositories() {
        long member = randomMemberId();
        transaction.executeWithoutResult(status -> {
            try {
                settings.saveAndFlush(MemberPersonalizationSetting.answer(member, PersonalizationState.ON, NOW));
                views.saveAndFlush(MemberProductView.of(member, 42L, NOW));
                audits.saveAndFlush(PersonalizationAuditEvent.settingChanged(member,
                        PersonalizationState.NOT_ANSWERED, PersonalizationState.ON, "corr-1", NOW));
                audits.saveAndFlush(PersonalizationAuditEvent.historyDeleted(member, 3, null, NOW));
                entityManager.clear();

                MemberPersonalizationSetting locked = settings.findForUpdate(member).orElseThrow();
                assertThat(locked.getState()).isEqualTo(PersonalizationState.ON);
                assertThat(locked.getChangedAt()).isEqualTo(NOW);
                assertThat(views.existsByMemberAccountIdAndProductIdAndViewedAtAfter(member, 42L,
                        NOW.minus(30, ChronoUnit.MINUTES))).isTrue();
                assertThat(views.findByMemberAccountIdAndViewedAtAfterOrderByViewedAtDesc(member,
                        NOW.minus(90, ChronoUnit.DAYS))).hasSize(1);
                assertThat(audits.findByMemberAccountIdOrderByIdAsc(member))
                        .extracting(PersonalizationAuditEvent::getAction)
                        .containsExactly(PersonalizationAuditEvent.SETTING_CHANGED,
                                PersonalizationAuditEvent.VIEW_HISTORY_DELETED);
            } finally {
                status.setRollbackOnly();
            }
        });
    }

    @Test
    void bulkDeletesRemoveOnlyTheTargetedRows() {
        long member = randomMemberId();
        long other = member + 1;
        transaction.executeWithoutResult(status -> {
            try {
                views.save(MemberProductView.of(member, 1L, NOW));
                views.save(MemberProductView.of(member, 2L, NOW.minus(91, ChronoUnit.DAYS)));
                views.save(MemberProductView.of(other, 1L, NOW));
                views.flush();

                assertThat(views.deleteOlderThan(NOW.minus(90, ChronoUnit.DAYS))).isGreaterThanOrEqualTo(1);
                assertThat(views.findByMemberAccountIdAndViewedAtAfterOrderByViewedAtDesc(member,
                        NOW.minus(365, ChronoUnit.DAYS))).hasSize(1);

                assertThat(views.deleteAllOfMember(member)).isEqualTo(1);
                assertThat(views.findByMemberAccountIdAndViewedAtAfterOrderByViewedAtDesc(member,
                        NOW.minus(365, ChronoUnit.DAYS))).isEmpty();
                assertThat(views.findByMemberAccountIdAndViewedAtAfterOrderByViewedAtDesc(other,
                        NOW.minus(365, ChronoUnit.DAYS))).hasSize(1);
            } finally {
                status.setRollbackOnly();
            }
        });
    }

    @Test
    void databaseRejectsInvalidValues() {
        Timestamp now = Timestamp.from(NOW);
        assertCheckRejected(sql -> sql.update("INSERT INTO member_personalization_settings "
                + "(member_account_id, state, changed_at, version) VALUES (?, 'NOT_ANSWERED', ?, 0)",
                randomMemberId(), now));
        assertCheckRejected(sql -> sql.update("INSERT INTO member_product_views "
                + "(member_account_id, product_id, viewed_at) VALUES (?, 0, ?)", randomMemberId(), now));
        assertCheckRejected(sql -> sql.update("INSERT INTO personalization_audit_events "
                + "(member_account_id, action, occurred_at) VALUES (?, 'VIEWED', ?)", randomMemberId(), now));
        assertCheckRejected(sql -> sql.update("INSERT INTO personalization_audit_events "
                + "(member_account_id, action, deleted_count, occurred_at) VALUES (?, 'VIEW_HISTORY_DELETED', -1, ?)",
                randomMemberId(), now));
    }
}
