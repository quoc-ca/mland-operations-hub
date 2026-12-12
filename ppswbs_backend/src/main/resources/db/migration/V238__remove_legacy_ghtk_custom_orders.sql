-- Flyway Migration V238: Remove remaining legacy GHTK custom orders and normalize shipping quote carrier_code.
-- Feature 004 v2.3+ supports only PICKUP and inner-city SHOP_DELIVERY; Feature 008 live GHTK retail tables are untouched.

CREATE TEMPORARY TABLE tmp_legacy_ghtk_custom_orders AS
SELECT DISTINCT co.id
FROM custom_orders co
LEFT JOIN custom_order_shipments cos ON cos.custom_order_id = co.id
WHERE UPPER(COALESCE(co.fulfilment_method, '')) = 'GHTK'
   OR UPPER(COALESCE(co.status, '')) = 'READY_FOR_CARRIER'
   OR UPPER(COALESCE(co.fulfilment_status, '')) IN ('READY_FOR_CARRIER', 'HANDED_TO_CARRIER')
   OR UPPER(COALESCE(cos.carrier_service, '')) = 'GHTK';

DELETE h
FROM custom_order_shipment_status_history h
INNER JOIN custom_order_shipments s ON s.id = h.shipment_id
WHERE s.custom_order_id IN (SELECT id FROM tmp_legacy_ghtk_custom_orders)
   OR UPPER(COALESCE(s.carrier_service, '')) = 'GHTK';

DELETE FROM custom_order_shipments
WHERE custom_order_id IN (SELECT id FROM tmp_legacy_ghtk_custom_orders)
   OR UPPER(COALESCE(carrier_service, '')) = 'GHTK';

DELETE FROM custom_order_refund_requests
WHERE custom_order_id IN (SELECT id FROM tmp_legacy_ghtk_custom_orders);

DELETE FROM custom_order_shipping_quotes
WHERE custom_order_id IN (SELECT id FROM tmp_legacy_ghtk_custom_orders);

DELETE FROM custom_order_payment_context
WHERE custom_order_id IN (SELECT id FROM tmp_legacy_ghtk_custom_orders);

DELETE FROM custom_order_idempotency_records
WHERE custom_order_id IN (SELECT id FROM tmp_legacy_ghtk_custom_orders);

DELETE FROM custom_order_quotes
WHERE custom_order_id IN (SELECT id FROM tmp_legacy_ghtk_custom_orders);

DELETE FROM custom_orders
WHERE id IN (SELECT id FROM tmp_legacy_ghtk_custom_orders);

DROP TEMPORARY TABLE IF EXISTS tmp_legacy_ghtk_custom_orders;

-- Normalize any remaining non-legacy shipping quote rows that defaulted carrier_code to 'GHTK'
UPDATE custom_order_shipping_quotes
SET carrier_code = 'SHOP_DELIVERY'
WHERE UPPER(COALESCE(carrier_code, '')) = 'GHTK';
