-- V245: database-level guards for rules the services already enforce (003.2 FR-005, FR-005a, FR-005c; 003.3 FR-045a).
-- Rows that already break a rule are repaired first, so the constraints can be added to an existing database.
-- Owner decision 2026-12-22: a session has no upper capacity, so the capacity guard only requires 1 or more.

-- A check-in that opens after the session starts is moved to the start (FR-005a: at or before the start).
UPDATE workshop_sessions
SET check_in_opens_at = scheduled_start_at
WHERE check_in_opens_at > scheduled_start_at;

ALTER TABLE workshop_sessions
    ADD CONSTRAINT ck_session_capacity CHECK (capacity > 0),
    ADD CONSTRAINT ck_session_times CHECK (scheduled_start_at < scheduled_end_at),
    ADD CONSTRAINT ck_session_check_in CHECK (check_in_opens_at <= scheduled_start_at);

ALTER TABLE workshop_slots
    ADD CONSTRAINT ck_slot_times CHECK (start_time < end_time);

-- One active assignment per Staff member and session. Duplicates that are active today are revoked, keeping the
-- oldest. The key column is NULL for a revoked row, so any number of revoked rows can stay beside the active one.
UPDATE session_staff_assignments a
    JOIN (SELECT session_id, account_id, MIN(id) AS keep_id
          FROM session_staff_assignments
          WHERE active = 1
          GROUP BY session_id, account_id
          HAVING COUNT(*) > 1) d
      ON d.session_id = a.session_id AND d.account_id = a.account_id
SET a.active = 0, a.revoked_at = CURRENT_TIMESTAMP(6)
WHERE a.active = 1 AND a.id <> d.keep_id;

ALTER TABLE session_staff_assignments
    ADD COLUMN active_account_id BIGINT UNSIGNED
        GENERATED ALWAYS AS (IF(active = 1, account_id, NULL)) STORED,
    ADD UNIQUE KEY uq_ssa_one_active (session_id, active_account_id);

-- The wrong-attempt limit is a configuration value (workshop.booking.buyer-verification.max-wrong-attempts), so the
-- table must not cap it at 5.
ALTER TABLE booking_buyer_verifications DROP CHECK ck_bbv_attempts;
ALTER TABLE booking_buyer_verifications
    ADD CONSTRAINT ck_bbv_attempts CHECK (failed_attempts >= 0);

-- A change request is in one of four states (FR-045a); until now only the service kept the value.
ALTER TABLE settlement_ticket_change_requests
    ADD CONSTRAINT ck_stcr_status CHECK (status IN ('PENDING', 'APPROVED', 'REJECTED', 'EXPIRED'));
