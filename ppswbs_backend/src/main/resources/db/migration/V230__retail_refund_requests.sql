-- V230: FE-08 Session 2026-12-09 delivery redesign, Slice C (T102; FR-08-071, FR-08-072, FR-08-076).
-- A paid branch order cancelled after payment (or switched to pickup before any attempt) gets one refund request per
-- cause. The Manager of the branch refunds it by hand in the VNPay merchant portal and records the VNPay refund
-- transaction code here; the system never calls a VNPay refund API and never changes the amount.
CREATE TABLE retail_refund_requests (
    id                             CHAR(36)        NOT NULL,
    branch_order_id                CHAR(36)        NOT NULL,
    location_id                    BIGINT UNSIGNED NOT NULL,
    cause                          VARCHAR(32)     NOT NULL,
    amount                         DECIMAL(19,2)   NOT NULL,
    currency                       CHAR(3)         NOT NULL DEFAULT 'VND',
    original_transaction_reference VARCHAR(128)    NULL,
    state                          VARCHAR(16)     NOT NULL DEFAULT 'PENDING',
    refund_transaction_code        VARCHAR(64)     NULL,
    refunded_by_account_id         BIGINT          NULL,
    -- Display name of the Manager at confirmation time (snapshot, as the shipper name of V229).
    refunded_by_name               VARCHAR(400)    NULL,
    refunded_at                    DATETIME(6)     NULL,
    version                        INT             NOT NULL DEFAULT 0,
    created_at                     DATETIME(6)     NOT NULL,
    PRIMARY KEY (id),
    -- Exactly one request per cause of a branch order (FR-08-071).
    CONSTRAINT uk_retail_refund_requests_order_cause UNIQUE (branch_order_id, cause),
    KEY idx_retail_refund_requests_location_state (location_id, state, created_at),
    CONSTRAINT fk_retail_refund_requests_order FOREIGN KEY (branch_order_id) REFERENCES retail_orders (id),
    CONSTRAINT chk_retail_refund_requests_cause CHECK (cause IN
        ('DELIVERY_FAILED', 'CARRIER_RETURNED', 'INSPECTION_FAILED', 'PICKUP_NOT_COLLECTED', 'SWITCHED_TO_PICKUP')),
    -- A request of 0 is never created (FR-08-071).
    CONSTRAINT chk_retail_refund_requests_amount CHECK (amount > 0),
    -- PENDING has no refund facts; REFUNDED has the code (1-64 characters), the Manager and the time (FR-08-072).
    CONSTRAINT chk_retail_refund_requests_state CHECK (
        (state = 'PENDING' AND refund_transaction_code IS NULL AND refunded_by_account_id IS NULL AND refunded_at IS NULL)
        OR (state = 'REFUNDED' AND refund_transaction_code IS NOT NULL AND CHAR_LENGTH(refund_transaction_code) BETWEEN 1 AND 64
            AND refunded_by_account_id IS NOT NULL AND refunded_at IS NOT NULL))
-- Explicit collation (as V220, V225): a database whose default is utf8mb4_0900_ai_ci would otherwise refuse the
-- foreign key to retail_orders.id (utf8mb4_unicode_ci), MySQL error 3780.
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;
