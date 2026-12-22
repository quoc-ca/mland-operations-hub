-- Decision 2026-12-22 (Owner 003, Hồ Hoàng Quốc): the furthest-ahead booking setting accepts 1-365 days
-- (was 1-90). The default of 90 is unchanged. See 003.2 spec "Session creation horizon".
ALTER TABLE workshop_booking_settings DROP CHECK ck_wbs_furthest;
ALTER TABLE workshop_booking_settings
    ADD CONSTRAINT ck_wbs_furthest CHECK (furthest_booking_days BETWEEN 1 AND 365);
