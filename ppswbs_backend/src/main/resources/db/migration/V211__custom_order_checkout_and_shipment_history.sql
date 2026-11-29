-- Flyway Migration V211: Feature-004 Custom Order Checkout, Formula Estimate, Pre-Approval Quote Loop & Shipment History

ALTER TABLE design_requests
    ADD COLUMN difficulty_score DECIMAL(18, 4) NULL;

ALTER TABLE custom_order_quotes
    ADD COLUMN design_request_id VARCHAR(36) NULL AFTER id,
    MODIFY COLUMN custom_order_id VARCHAR(36) NULL,
    ADD COLUMN quote_validity_hours INT NOT NULL DEFAULT 72 AFTER currency,
    MODIFY COLUMN expires_at TIMESTAMP NULL;

UPDATE custom_order_quotes q
    JOIN custom_orders o ON q.custom_order_id = o.id
SET q.design_request_id = o.design_request_id
WHERE q.design_request_id IS NULL;

-- Fallback for any orphaned test rows if present
UPDATE custom_order_quotes
SET design_request_id = COALESCE(custom_order_id, id)
WHERE design_request_id IS NULL;

ALTER TABLE custom_order_quotes
    MODIFY COLUMN design_request_id VARCHAR(36) NOT NULL,
    ADD INDEX idx_coq_design_request (design_request_id, quote_generation);

ALTER TABLE custom_orders
    ADD COLUMN recipient_name VARCHAR(120) NULL AFTER shipping_address,
    ADD COLUMN recipient_phone VARCHAR(32) NULL AFTER recipient_name,
    ADD COLUMN province_name VARCHAR(120) NULL AFTER recipient_phone,
    ADD COLUMN district_name VARCHAR(120) NULL AFTER province_name,
    ADD COLUMN ward_name VARCHAR(120) NULL AFTER district_name,
    ADD COLUMN shipping_fee_vnd BIGINT NULL AFTER ward_name,
    ADD COLUMN cancelled_at DATETIME(6) NULL AFTER shipping_fee_vnd,
    ADD COLUMN cancellation_reason VARCHAR(64) NULL AFTER cancelled_at;

ALTER TABLE custom_order_payment_context
    ADD COLUMN quoted_amount_vnd BIGINT NULL AFTER quote_id,
    ADD COLUMN shipping_fee_vnd BIGINT NULL AFTER quoted_amount_vnd,
    ADD COLUMN shipping_quote_id BIGINT NULL AFTER amount_vnd,
    ADD COLUMN address_snapshot_json TEXT NULL AFTER shipping_quote_id;

ALTER TABLE custom_order_shipments
    ADD COLUMN shipping_fee_vnd BIGINT NOT NULL DEFAULT 0 AFTER recipient_phone,
    ADD COLUMN ready_at DATETIME(6) NULL AFTER version;

CREATE TABLE IF NOT EXISTS custom_order_shipping_quotes (
    id BIGINT AUTO_INCREMENT PRIMARY KEY,
    custom_order_id VARCHAR(36) NOT NULL,
    member_address_id BIGINT NOT NULL,
    shipping_fee_vnd BIGINT NOT NULL,
    carrier_code VARCHAR(16) NOT NULL DEFAULT 'GHTK',
    weight_grams INT NOT NULL DEFAULT 50,
    declared_value_vnd BIGINT NOT NULL,
    delivery_available BOOLEAN NOT NULL DEFAULT TRUE,
    address_snapshot_json TEXT NOT NULL,
    address_digest CHAR(64) NOT NULL,
    created_at DATETIME(6) NOT NULL DEFAULT CURRENT_TIMESTAMP(6),
    expires_at DATETIME(6) NOT NULL,
    INDEX idx_cosq_order (custom_order_id, expires_at)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS custom_order_shipment_status_history (
    id BIGINT AUTO_INCREMENT PRIMARY KEY,
    shipment_id BIGINT NOT NULL,
    status VARCHAR(32) NOT NULL,
    actor_account_id BIGINT NULL,
    actor_role VARCHAR(32) NOT NULL,
    note VARCHAR(500) NULL,
    changed_at DATETIME(6) NOT NULL DEFAULT CURRENT_TIMESTAMP(6),
    INDEX idx_cossh_shipment (shipment_id, changed_at)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- Backfill pre-V206 custom orders in READY_FOR_FULFILMENT or CLOSED missing a custom_order_shipments row
INSERT INTO custom_order_shipments (
    custom_order_id,
    custom_order_reference,
    tracking_number,
    carrier_service,
    shipping_address,
    recipient_name,
    recipient_phone,
    shipping_fee_vnd,
    status,
    version,
    ready_at,
    delivered_at,
    created_at,
    updated_at
)
SELECT
    co.id,
    co.custom_order_reference,
    CONCAT('S', LPAD(MOD(CRC32(co.custom_order_reference), 10000000000), 10, '0')),
    'GHTK',
    COALESCE(NULLIF(TRIM(co.shipping_address), ''), 'Địa chỉ mặc định (đồng bộ dữ liệu cũ)'),
    co.recipient_name,
    co.recipient_phone,
    COALESCE(co.shipping_fee_vnd, 0),
    CASE WHEN co.status = 'CLOSED' THEN 'DELIVERED' ELSE 'PREPARING' END,
    1,
    CASE WHEN co.status = 'CLOSED' THEN co.updated_at ELSE NULL END,
    CASE WHEN co.status = 'CLOSED' THEN co.updated_at ELSE NULL END,
    co.created_at,
    co.updated_at
FROM custom_orders co
LEFT JOIN custom_order_shipments s ON s.custom_order_id = co.id
WHERE s.id IS NULL
  AND co.status IN ('READY_FOR_FULFILMENT', 'READY_FOR_CARRIER', 'DELIVERING', 'CLOSED');

-- Backfill initial shipment status history for any shipment without history rows
INSERT INTO custom_order_shipment_status_history (
    shipment_id,
    status,
    actor_account_id,
    actor_role,
    note,
    changed_at
)
SELECT
    s.id,
    s.status,
    NULL,
    'SYSTEM',
    'Đồng bộ lịch sử vận đơn từ dữ liệu trước V211',
    s.created_at
FROM custom_order_shipments s
LEFT JOIN custom_order_shipment_status_history h ON h.shipment_id = s.id
WHERE h.id IS NULL;
