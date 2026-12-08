-- 003.1 FR-069: the deposit per ticket is a Manager setting (5,000-10,000,000 VND), so ck_tps_kind of V113
-- no longer fixes it at 200,000. Existing rows satisfy the wider rule; none is changed.
ALTER TABLE ticket_price_snapshots DROP CHECK ck_tps_kind;

ALTER TABLE ticket_price_snapshots ADD CONSTRAINT ck_tps_kind CHECK (
    (collection_kind = 'FREE' AND final_price_vnd = 0 AND collected_at_booking_vnd = 0)
    OR (collection_kind = 'FULL' AND final_price_vnd BETWEEN 1 AND 10000000
        AND collected_at_booking_vnd = final_price_vnd)
    OR (collection_kind = 'DEPOSIT' AND collected_at_booking_vnd BETWEEN 5000 AND 10000000
        AND final_price_vnd > collected_at_booking_vnd)
    OR (collection_kind = 'DEFERRED_BELOW_VNPAY_MINIMUM' AND final_price_vnd >= 1
        AND collected_at_booking_vnd = 0));
