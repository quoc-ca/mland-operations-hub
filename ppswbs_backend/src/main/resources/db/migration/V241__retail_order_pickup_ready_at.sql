-- FE-08 Session 2026-12-20 (FR-08-095): when a pickup order became ready at the counter, shown in the Member's order
-- journey ("Hàng đã sẵn sàng tại cửa hàng"). Existing orders take it from the Staff "prepared" evidence, else from the
-- switch to pickup of a parcel that was already packed (ready at once, FR-08-068).
ALTER TABLE retail_orders ADD COLUMN pickup_ready_at DATETIME(6) NULL DEFAULT NULL AFTER pickup_ready_confirmed;

UPDATE retail_orders o
JOIN retail_pickup_evidence e ON e.retail_order_id = o.id AND e.milestone = 'PREPARED'
SET o.pickup_ready_at = e.occurred_at
WHERE o.pickup_ready_confirmed = TRUE AND o.pickup_ready_at IS NULL;

UPDATE retail_orders o
SET o.pickup_ready_at = o.switched_to_pickup_at
WHERE o.pickup_ready_confirmed = TRUE AND o.pickup_ready_at IS NULL AND o.switched_to_pickup_at IS NOT NULL;
