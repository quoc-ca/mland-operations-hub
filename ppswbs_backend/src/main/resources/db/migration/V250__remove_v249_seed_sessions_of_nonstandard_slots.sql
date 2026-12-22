-- V249 seeded sessions for every active slot. The demo needs only the three standard slots
-- (09:30-12:00, 13:00-16:00, 16:00-19:00); a slot a Manager added or edited (for example 20:00) must not be seeded.
-- This removes only the rows V249 inserted for the other slots. A row is removed only when ALL hold:
--   * it still looks like a V249 row: PUBLISHED, version 0, capacity 8, default check-in, never updated since it was
--     created, created within a day of the moment V249 was applied, and starting at its slot's own start time;
--   * its slot is not one of the three standard windows;
--   * nothing points at it: no hold, ticket, booking, cancellation case or replacement.
-- Its automatic Staff assignments go with it (they are re-created for real sessions by the periodic sync).
-- Audit rows are kept. Standard slots, sessions made by hand, and any session that is used are never touched.
-- On a database where V249 never ran, nothing matches and nothing is removed.

CREATE TEMPORARY TABLE tmp_v249_extra_sessions (
    id BIGINT UNSIGNED NOT NULL PRIMARY KEY
);

INSERT INTO tmp_v249_extra_sessions (id)
SELECT s.id
FROM workshop_sessions s
JOIN workshop_slots sl ON sl.id = s.slot_id
JOIN flyway_schema_history h ON h.version = '249' AND h.success = 1
WHERE s.state = 'PUBLISHED'
  AND s.version = 0
  AND s.capacity = 8
  AND s.check_in_opening_source = 'DEFAULT'
  AND s.created_at = s.updated_at
  AND s.created_at BETWEEN h.installed_on - INTERVAL 1 DAY AND h.installed_on + INTERVAL 1 DAY
  AND s.scheduled_start_at = TIMESTAMP(s.workshop_date, sl.start_time)
  AND NOT ((sl.start_time = '09:30:00' AND sl.end_time = '12:00:00')
        OR (sl.start_time = '13:00:00' AND sl.end_time = '16:00:00')
        OR (sl.start_time = '16:00:00' AND sl.end_time = '19:00:00'))
  AND NOT EXISTS (SELECT 1 FROM capacity_holds x WHERE x.session_id = s.id)
  AND NOT EXISTS (SELECT 1 FROM ticket_session_entitlements x WHERE x.session_id = s.id)
  AND NOT EXISTS (SELECT 1 FROM ticket_entitlement_releases x WHERE x.session_id = s.id)
  AND NOT EXISTS (SELECT 1 FROM ticket_session_replacements x WHERE x.source_session_id = s.id OR x.target_session_id = s.id)
  AND NOT EXISTS (SELECT 1 FROM attendance_actions x WHERE x.session_id = s.id)
  AND NOT EXISTS (SELECT 1 FROM cancellation_handoffs x WHERE x.session_id = s.id)
  AND NOT EXISTS (SELECT 1 FROM booking_session_commitments x WHERE x.session_reference COLLATE utf8mb4_unicode_ci = s.reference COLLATE utf8mb4_unicode_ci)
  AND NOT EXISTS (SELECT 1 FROM booking_group_line_sessions x WHERE x.session_reference COLLATE utf8mb4_unicode_ci = s.reference COLLATE utf8mb4_unicode_ci)
  AND NOT EXISTS (SELECT 1 FROM settlement_cancellation_cases x WHERE x.session_reference COLLATE utf8mb4_unicode_ci = s.reference COLLATE utf8mb4_unicode_ci)
  AND NOT EXISTS (SELECT 1 FROM workshop_cancellation_outbox x WHERE x.session_reference COLLATE utf8mb4_unicode_ci = s.reference COLLATE utf8mb4_unicode_ci);

DELETE a FROM session_staff_assignments a
JOIN tmp_v249_extra_sessions t ON t.id = a.session_id;

DELETE s FROM workshop_sessions s
JOIN tmp_v249_extra_sessions t ON t.id = s.id;

DROP TEMPORARY TABLE tmp_v249_extra_sessions;
