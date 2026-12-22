-- V229: FE-08 Session 2026-12-09 delivery redesign, Slice B (T098; FR-08-059 to FR-08-064, FR-08-076).
-- A SHOP_DELIVERY branch order gets a shipment like a GHTK one; the Staff of the branch deliver it themselves.
-- retail_shipments.status stays a VARCHAR(32) without a CHECK: the new states (AWAITING_SHIPPER, SCHEDULING,
-- SCHEDULED, OUT_FOR_DELIVERY, RETURNING, RETURNED, SWITCHED_TO_PICKUP) need no schema change.

ALTER TABLE retail_shipments
    ADD COLUMN shipper_account_id   BIGINT       NULL,
    ADD COLUMN shipper_name         VARCHAR(400) NULL,
    ADD COLUMN shipper_phone        VARCHAR(30)  NULL,
    ADD COLUMN appointment_date     DATE         NULL,
    ADD COLUMN appointment_slot     VARCHAR(16)  NULL,
    ADD COLUMN failed_attempts      INT          NOT NULL DEFAULT 0,
    ADD COLUMN customer_reschedules INT          NOT NULL DEFAULT 0,
    ADD COLUMN receiver_name        VARCHAR(255) NULL,
    ADD KEY idx_retail_shipments_shipper (shipper_account_id, status),
    -- The shipper is taken once with a name and phone snapshot (FR-08-060).
    ADD CONSTRAINT chk_retail_shipments_shipper CHECK (
        (shipper_account_id IS NULL AND shipper_name IS NULL AND shipper_phone IS NULL)
        OR (shipper_account_id IS NOT NULL AND shipper_name IS NOT NULL AND shipper_phone IS NOT NULL)),
    -- An appointment is a date and one slot (FR-08-061).
    ADD CONSTRAINT chk_retail_shipments_appointment CHECK (
        (appointment_date IS NULL AND appointment_slot IS NULL)
        OR (appointment_date IS NOT NULL AND appointment_slot IN ('MORNING', 'AFTERNOON', 'EVENING'))),
    -- At most three counted failures and two customer reschedules (FR-08-062, FR-08-063).
    ADD CONSTRAINT chk_retail_shipments_attempts CHECK (failed_attempts BETWEEN 0 AND 3
        AND customer_reschedules BETWEEN 0 AND 2),
    -- Shop delivery facts never appear on a GHTK shipment.
    ADD CONSTRAINT chk_retail_shipments_shop_delivery_only CHECK (fulfilment_method = 'SHOP_DELIVERY'
        OR (shipper_account_id IS NULL AND appointment_date IS NULL AND failed_attempts = 0
            AND customer_reschedules = 0 AND receiver_name IS NULL));

-- Every delivery action keeps its actor, previous and new state, reason and attempt (FR-08-076).
ALTER TABLE retail_shipment_status_history
    ADD COLUMN previous_status  VARCHAR(32) NULL,
    ADD COLUMN action           VARCHAR(32) NULL,
    ADD COLUMN reason           VARCHAR(64) NULL,
    ADD COLUMN attempt_number   INT         NULL,
    ADD COLUMN appointment_date DATE        NULL,
    ADD COLUMN appointment_slot VARCHAR(16) NULL,
    ADD CONSTRAINT chk_retail_shipment_history_attempt CHECK (attempt_number IS NULL OR attempt_number BETWEEN 1 AND 3),
    ADD CONSTRAINT chk_retail_shipment_history_slot CHECK (appointment_slot IS NULL
        OR appointment_slot IN ('MORNING', 'AFTERNOON', 'EVENING'));
