-- Demo seed (2026-12-22): published workshop sessions for the next 120 days, from tomorrow (Asia/Ho_Chi_Minh),
-- for every active location and every active slot. Capacity 8 per session, as V161 did for the first 45 days.
-- Safe to run on a database that already holds sessions: a (location, date, slot) that exists in ANY state,
-- cancelled included, is skipped, so nothing is overwritten and the unique key uq_session_location_date_slot holds.
-- DATETIME values are Vietnam local time, as the application stores them (connectionTimeZone +07:00).

SET @now = UTC_TIMESTAMP(6) + INTERVAL 7 HOUR;
SET @first_day = DATE(@now) + INTERVAL 1 DAY;

INSERT INTO workshop_sessions (reference, location_id, slot_id, workshop_date, scheduled_start_at,
                               scheduled_end_at, check_in_opens_at, check_in_opening_source, capacity,
                               state, version, created_at, updated_at)
WITH RECURSIVE demo_dates AS (
  SELECT @first_day AS workshop_date
  UNION ALL
  SELECT workshop_date + INTERVAL 1 DAY FROM demo_dates
  WHERE workshop_date < @first_day + INTERVAL 118 DAY
)
SELECT UUID(), s.location_id, s.id, d.workshop_date,
       TIMESTAMP(d.workshop_date, s.start_time),
       TIMESTAMP(d.workshop_date, s.end_time),
       TIMESTAMP(d.workshop_date, s.start_time) - INTERVAL 60 MINUTE,
       'DEFAULT', 8, 'PUBLISHED', 0,
       @now, @now
FROM demo_dates d
JOIN workshop_slots s ON s.active = 1
JOIN workshop_locations l ON l.id = s.location_id AND l.active = 1
WHERE NOT EXISTS (SELECT 1 FROM workshop_sessions existing
                  WHERE existing.location_id = s.location_id
                    AND existing.workshop_date = d.workshop_date
                    AND existing.slot_id = s.id);

-- A customer can book only inside the furthest-ahead setting, so the demo needs it to cover the new sessions.
-- Only the untouched seed row (default 90, never edited: version 0) is raised; a value a Manager set stays.
UPDATE workshop_booking_settings
SET furthest_booking_days = 120, version = version + 1
WHERE id = 1 AND furthest_booking_days = 90 AND version = 0;
