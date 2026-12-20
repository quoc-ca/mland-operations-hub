-- V240: FE-08 Session 2026-12-19, proof photos on shop delivery (T132; FR-08-088 to FR-08-094).
-- One row per photo that proves a Staff step of a SHOP_DELIVERY shipment (DELIVERED, INSPECTION_FAILED or FAIL).
-- The image itself stays in FE-02 media storage (SharedMediaFacade, owner record 'retail-shipment:<shipment id>');
-- media_id has no foreign key because that table belongs to FE-02. The count per step is checked by the service.
CREATE TABLE retail_shipment_proof_photos (
    id                     VARCHAR(36)   NOT NULL,
    shipment_id            VARCHAR(36)   NOT NULL,
    history_id             VARCHAR(36)   NOT NULL,
    media_id               CHAR(36)      NOT NULL,
    position               TINYINT       NOT NULL,
    recorded_by_account_id BIGINT        NOT NULL,
    -- Display name of the Staff at the step (snapshot, as the shipper name of V229); shown in the overlay (FR-08-093).
    recorded_by_name       VARCHAR(400)  NOT NULL,
    created_at             DATETIME(6)   NOT NULL,
    PRIMARY KEY (id),
    -- At most 3 photos per step, each image proves one step only (FR-08-088, FR-08-090).
    CONSTRAINT uk_retail_shipment_proof_photos_step_position UNIQUE (history_id, position),
    CONSTRAINT uk_retail_shipment_proof_photos_media UNIQUE (media_id),
    KEY idx_retail_shipment_proof_photos_shipment (shipment_id, created_at),
    CONSTRAINT fk_retail_shipment_proof_photos_shipment FOREIGN KEY (shipment_id) REFERENCES retail_shipments (id),
    CONSTRAINT fk_retail_shipment_proof_photos_history
        FOREIGN KEY (history_id) REFERENCES retail_shipment_status_history (id),
    CONSTRAINT chk_retail_shipment_proof_photos_position CHECK (position BETWEEN 1 AND 3)
-- Explicit collation (as V230): the foreign keys to retail_shipments and its history need the same collation.
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;
