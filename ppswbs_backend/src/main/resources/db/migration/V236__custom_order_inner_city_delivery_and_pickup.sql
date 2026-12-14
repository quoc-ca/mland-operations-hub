-- Flyway Migration V228: Custom Order Inner-City Shop Delivery, Store Pickup & Manual Refunds (FE-004 v2.3)

ALTER TABLE custom_orders
    ADD COLUMN fulfilment_method VARCHAR(24) NULL AFTER fulfilment_status,
    ADD COLUMN delivery_window VARCHAR(16) NULL AFTER fulfilment_method,
    ADD COLUMN pickup_location_id BIGINT UNSIGNED NULL AFTER delivery_window,
    ADD COLUMN switched_to_pickup_at DATETIME(6) NULL AFTER pickup_location_id;

ALTER TABLE custom_order_shipping_quotes
    ADD COLUMN fulfilment_method VARCHAR(24) NOT NULL DEFAULT 'SHOP_DELIVERY' AFTER custom_order_id,
    ADD COLUMN delivery_window VARCHAR(16) NULL AFTER fulfilment_method,
    ADD COLUMN pickup_location_id BIGINT UNSIGNED NULL AFTER delivery_window,
    MODIFY COLUMN member_address_id BIGINT NULL,
    MODIFY COLUMN address_snapshot_json TEXT NULL;

ALTER TABLE custom_order_payment_context
    ADD COLUMN fulfilment_method VARCHAR(24) NOT NULL DEFAULT 'SHOP_DELIVERY' AFTER address_snapshot_json,
    ADD COLUMN delivery_window VARCHAR(16) NULL AFTER fulfilment_method,
    ADD COLUMN pickup_location_id BIGINT UNSIGNED NULL AFTER delivery_window;

ALTER TABLE custom_order_shipments
    ADD COLUMN pickup_location_id BIGINT UNSIGNED NULL AFTER carrier_service,
    ADD COLUMN delivery_window VARCHAR(16) NULL AFTER pickup_location_id,
    ADD COLUMN shipper_account_id BIGINT UNSIGNED NULL AFTER ready_at,
    ADD COLUMN shipper_name VARCHAR(120) NULL AFTER shipper_account_id,
    ADD COLUMN shipper_phone VARCHAR(32) NULL AFTER shipper_name,
    ADD COLUMN appointment_date DATE NULL AFTER shipper_phone,
    ADD COLUMN appointment_slot VARCHAR(16) NULL AFTER appointment_date,
    ADD COLUMN failed_attempts INT NOT NULL DEFAULT 0 AFTER appointment_slot,
    ADD COLUMN customer_reschedules INT NOT NULL DEFAULT 0 AFTER failed_attempts,
    ADD COLUMN last_failure_reason VARCHAR(64) NULL AFTER customer_reschedules,
    ADD COLUMN last_failure_note VARCHAR(500) NULL AFTER last_failure_reason,
    ADD COLUMN inspection_passed BOOLEAN NULL AFTER last_failure_note,
    ADD COLUMN receiver_name VARCHAR(120) NULL AFTER inspection_passed,
    ADD COLUMN switched_to_pickup_at DATETIME(6) NULL AFTER delivered_at,
    ADD COLUMN returned_at DATETIME(6) NULL AFTER switched_to_pickup_at;

CREATE TABLE IF NOT EXISTS custom_order_refund_requests (
    id BIGINT AUTO_INCREMENT PRIMARY KEY,
    refund_reference VARCHAR(64) NOT NULL UNIQUE,
    custom_order_id VARCHAR(36) NOT NULL,
    custom_order_reference VARCHAR(64) NOT NULL,
    location_id BIGINT UNSIGNED NULL,
    cause VARCHAR(32) NOT NULL,
    refund_amount_vnd BIGINT NOT NULL,
    vnpay_transaction_no VARCHAR(64) NULL,
    status VARCHAR(16) NOT NULL DEFAULT 'PENDING',
    refund_tx_code VARCHAR(64) NULL,
    refunded_by_account_id BIGINT UNSIGNED NULL,
    refunded_at DATETIME(6) NULL,
    created_at DATETIME(6) NOT NULL DEFAULT CURRENT_TIMESTAMP(6),
    CONSTRAINT uk_co_refund_order_cause UNIQUE (custom_order_id, cause),
    INDEX idx_co_refund_status_loc (status, location_id, created_at)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;
