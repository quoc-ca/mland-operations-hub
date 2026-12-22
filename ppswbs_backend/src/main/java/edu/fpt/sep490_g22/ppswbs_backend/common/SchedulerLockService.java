package edu.fpt.sep490_g22.ppswbs_backend.common;

import lombok.extern.slf4j.Slf4j;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.stereotype.Service;

import java.time.Duration;
import java.util.UUID;

/**
 * A named lock shared by every running instance, kept in the {@code scheduler_locks} table, so a scheduled sweep that
 * calls an outside service or sends mail runs on one instance at a time. The clock is the database's (UTC), so
 * instances whose own clocks differ still agree on when a lock lapses. A lock also lapses on its own after
 * {@code maxHold}, so an instance that dies mid-run never blocks the sweep for good.
 */
@Slf4j
@Service
public class SchedulerLockService {

    private final JdbcTemplate jdbc;
    /** Tells this instance's locks from another's when releasing. */
    private final String owner = UUID.randomUUID().toString();

    public SchedulerLockService(JdbcTemplate jdbc) {
        this.jdbc = jdbc;
    }

    /** A service that always grants the lock, for tests of the sweeps themselves. */
    public static SchedulerLockService alwaysGranted() {
        return new SchedulerLockService(null) {
            @Override
            public boolean tryAcquire(String name, Duration maxHold) {
                return true;
            }

            @Override
            public void release(String name) {
            }
        };
    }

    /** Runs {@code task} only if no other instance holds {@code name}; returns whether it ran. */
    public boolean runLocked(String name, Duration maxHold, Runnable task) {
        if (!tryAcquire(name, maxHold)) {
            log.debug("Scheduler lock {} is held by another instance; skipping this run", name);
            return false;
        }
        try {
            task.run();
            return true;
        } finally {
            release(name);
        }
    }

    public boolean tryAcquire(String name, Duration maxHold) {
        long micros = Math.max(1L, maxHold.toNanos() / 1000L);
        int inserted = jdbc.update(
                "INSERT IGNORE INTO scheduler_locks (name, locked_until, locked_by) "
                        + "VALUES (?, DATE_ADD(UTC_TIMESTAMP(6), INTERVAL ? MICROSECOND), ?)", name, micros, owner);
        if (inserted == 1) {
            return true;
        }
        return jdbc.update(
                "UPDATE scheduler_locks SET locked_until = DATE_ADD(UTC_TIMESTAMP(6), INTERVAL ? MICROSECOND), "
                        + "locked_by = ? WHERE name = ? AND locked_until <= UTC_TIMESTAMP(6)", micros, owner, name) == 1;
    }

    public void release(String name) {
        jdbc.update("UPDATE scheduler_locks SET locked_until = UTC_TIMESTAMP(6) WHERE name = ? AND locked_by = ?",
                name, owner);
    }
}
