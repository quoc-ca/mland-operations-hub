package edu.fpt.sep490_g22.ppswbs_backend.common;

import edu.fpt.sep490_g22.ppswbs_backend.testsupport.MigrationTestSupport;
import org.junit.jupiter.api.Test;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.jdbc.datasource.SingleConnectionDataSource;

import java.sql.Connection;
import java.time.Duration;
import java.util.concurrent.atomic.AtomicInteger;

import static org.assertj.core.api.Assertions.assertThat;

/** V247: one instance at a time per named sweep, on the real schema. Skipped without the migration test database. */
class SchedulerLockServiceIT {

    @Test
    void onlyOneInstanceHoldsALockAtATimeAndItFreesOnReleaseOrExpiry() throws Exception {
        var found = MigrationTestSupport.fromEnvironment();
        if (found.isEmpty()) return;
        try (MigrationTestSupport support = found.get()) {
            String database = support.createDatabase();
            support.flyway(database, null).migrate();
            try (Connection connection = support.databaseConnection(database)) {
                JdbcTemplate jdbc = new JdbcTemplate(new SingleConnectionDataSource(connection, true));
                SchedulerLockService first = new SchedulerLockService(jdbc);
                SchedulerLockService second = new SchedulerLockService(jdbc);

                assertThat(first.tryAcquire("sweep", Duration.ofMinutes(5))).isTrue();
                assertThat(second.tryAcquire("sweep", Duration.ofMinutes(5))).isFalse();
                assertThat(second.tryAcquire("another-sweep", Duration.ofMinutes(5))).isTrue();

                // Only the holder can release; another instance's release changes nothing.
                second.release("sweep");
                assertThat(second.tryAcquire("sweep", Duration.ofMinutes(5))).isFalse();
                first.release("sweep");
                assertThat(second.tryAcquire("sweep", Duration.ofMinutes(5))).isTrue();

                // A lock whose holder died lapses on its own.
                assertThat(first.tryAcquire("lapsing", Duration.ofMillis(50))).isTrue();
                Thread.sleep(120);
                assertThat(second.tryAcquire("lapsing", Duration.ofMinutes(1))).isTrue();

                // runLocked skips the task while another instance holds the lock, and releases it afterwards.
                AtomicInteger runs = new AtomicInteger();
                assertThat(first.runLocked("sweep", Duration.ofMinutes(1), runs::incrementAndGet)).isFalse();
                second.release("sweep");
                assertThat(first.runLocked("sweep", Duration.ofMinutes(1), runs::incrementAndGet)).isTrue();
                assertThat(runs.get()).isEqualTo(1);
                assertThat(second.tryAcquire("sweep", Duration.ofMinutes(1))).isTrue();
            }
        }
    }
}
