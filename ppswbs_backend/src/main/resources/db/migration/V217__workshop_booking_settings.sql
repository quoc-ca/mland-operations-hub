-- 003.2 FR-075: the one system-wide record of the booking window and deposit settings.
CREATE TABLE workshop_booking_settings (
    id TINYINT NOT NULL,
    late_booking_limit_minutes INT NOT NULL,
    furthest_booking_days INT NOT NULL,
    deposit_per_ticket_vnd BIGINT NOT NULL,
    version BIGINT NOT NULL,
    PRIMARY KEY (id),
    CONSTRAINT ck_wbs_single CHECK (id = 1),
    CONSTRAINT ck_wbs_late CHECK (late_booking_limit_minutes BETWEEN 0 AND 120),
    CONSTRAINT ck_wbs_furthest CHECK (furthest_booking_days BETWEEN 1 AND 90),
    CONSTRAINT ck_wbs_deposit CHECK (deposit_per_ticket_vnd BETWEEN 5000 AND 10000000)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

INSERT INTO workshop_booking_settings
    (id, late_booking_limit_minutes, furthest_booking_days, deposit_per_ticket_vnd, version)
VALUES (1, 20, 90, 200000, 0);
