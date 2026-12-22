-- One row per named scheduled sweep that must run on a single instance at a time (SchedulerLockService).
-- locked_until is UTC; a row whose locked_until is in the past is free.
CREATE TABLE scheduler_locks (
    name         VARCHAR(100) NOT NULL,
    locked_until DATETIME(6)  NOT NULL,
    locked_by    VARCHAR(64)  NOT NULL,
    CONSTRAINT pk_scheduler_locks PRIMARY KEY (name)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;
