-- V225: FE-08 Session 2026-12-09 delivery redesign, Slice A (T093; FR-08-053 to FR-08-058).
-- Each branch has a system-set province (FR-08-055) and a Manager-maintained list of inner-city wards
-- (FR-08-054). A delivery address in one of them is delivered by the shop (SHOP_DELIVERY, flat fee, with a
-- delivery window); any other address goes to GHTK. The order columns for the later slices (pickup deadline,
-- switch to pickup, cancellation, benefit restoration) are added here so the schema changes once.

CREATE TABLE retail_branch_delivery_zones (
    -- = workshop_locations.id; no foreign key, as catalogue_variant_branch_stock (V109).
    location_id BIGINT UNSIGNED NOT NULL,
    province_code VARCHAR(64) NOT NULL,
    version BIGINT NOT NULL DEFAULT 0,
    updated_by_account_id BIGINT UNSIGNED NULL,
    updated_at DATETIME(6) NOT NULL DEFAULT CURRENT_TIMESTAMP(6),
    PRIMARY KEY (location_id),
    CONSTRAINT chk_retail_zone_province CHECK (CHAR_LENGTH(TRIM(province_code)) > 0)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE retail_inner_city_wards (
    location_id BIGINT UNSIGNED NOT NULL,
    commune_code VARCHAR(64) NOT NULL,
    directory_version VARCHAR(64) NOT NULL,
    PRIMARY KEY (location_id, commune_code),
    CONSTRAINT fk_retail_inner_ward_zone FOREIGN KEY (location_id)
        REFERENCES retail_branch_delivery_zones (location_id) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- Province per branch, by branch code (ids differ between databases). The wards start empty: until a Manager
-- picks them, every delivery of the branch goes to GHTK (FR-08-055).
INSERT INTO retail_branch_delivery_zones (location_id, province_code)
SELECT id, CASE code WHEN 'HN-HOANKIEM' THEN 'HN' WHEN 'HN-TAYHO' THEN 'HN' WHEN 'DN-HAICHAU' THEN 'DN' END
FROM workshop_locations
WHERE code IN ('HN-HOANKIEM', 'HN-TAYHO', 'DN-HAICHAU');

-- Branch order: window of a shop delivery, and the facts of the later slices.
ALTER TABLE retail_orders
    ADD COLUMN delivery_window VARCHAR(16) NULL,
    ADD COLUMN pickup_deadline DATETIME(6) NULL,
    ADD COLUMN switched_to_pickup_at DATETIME(6) NULL,
    ADD COLUMN cancellation_cause VARCHAR(32) NULL,
    ADD COLUMN cancelled_at DATETIME(6) NULL,
    ADD COLUMN benefit_restoration_state VARCHAR(16) NULL,
    ADD CONSTRAINT chk_retail_orders_delivery_window CHECK (
        (fulfilment_method = 'SHOP_DELIVERY' AND delivery_window IN ('ANY_TIME', 'OFFICE_HOURS'))
        OR (fulfilment_method <> 'SHOP_DELIVERY' AND delivery_window IS NULL)),
    ADD CONSTRAINT chk_retail_orders_cancellation_cause CHECK (cancellation_cause IS NULL
        OR cancellation_cause IN ('DELIVERY_FAILED', 'CARRIER_RETURNED', 'INSPECTION_FAILED', 'PICKUP_NOT_COLLECTED')),
    ADD CONSTRAINT chk_retail_orders_benefit_restoration CHECK (benefit_restoration_state IS NULL
        OR benefit_restoration_state IN ('NOT_NEEDED', 'PENDING', 'DONE'));

-- Quote branch: the derived method, its window and the saved address it was derived from, so that acceptance
-- re-derives the method and compares (FR-08-053).
ALTER TABLE retail_checkout_quote_branches
    ADD COLUMN delivery_window VARCHAR(16) NULL,
    ADD COLUMN recipient_address_id BIGINT UNSIGNED NULL,
    ADD COLUMN recipient_province_code VARCHAR(64) NULL,
    ADD COLUMN recipient_commune_code VARCHAR(64) NULL;

-- V56 allowed PICKUP and GHTK only. The two existing branches keep their rule; SHOP_DELIVERY has no GHTK quote
-- and always a window.
ALTER TABLE retail_checkout_quote_branches DROP CHECK chk_retail_quote_branch_method;
ALTER TABLE retail_checkout_quote_branches ADD CONSTRAINT chk_retail_quote_branch_method CHECK (
    (fulfilment_method = 'PICKUP' AND shipping_quote_id IS NULL AND shipping_charge = 0 AND delivery_window IS NULL)
    OR (fulfilment_method = 'GHTK' AND shipping_quote_id IS NOT NULL AND CHAR_LENGTH(TRIM(shipping_quote_id)) > 0
        AND delivery_window IS NULL)
    OR (fulfilment_method = 'SHOP_DELIVERY' AND shipping_quote_id IS NULL AND shipping_charge > 0
        AND delivery_window IN ('ANY_TIME', 'OFFICE_HOURS')
        AND recipient_province_code IS NOT NULL AND recipient_commune_code IS NOT NULL));
