-- V231: FE-08 Session 2026-12-11, live GHTK shipments (T114; FR-08-079 to FR-08-085).
-- A GHTK shipment created at GHTK is live (carrier_mode = 'GHTK'); otherwise it stays with the simulated partner
-- portal. The partner order id is <branch order id>-<round>; the round rises only after GHTK cancelled the previous
-- order before pickup (FR-08-081). GHTK's own words (error message, estimated times) are kept as text, never the raw
-- response. History actions GHTK_CREATED, GHTK_STATUS and GHTK_CANCELLED need no schema change.

ALTER TABLE retail_shipments
    ADD COLUMN carrier_mode            VARCHAR(16)   NOT NULL DEFAULT 'SIMULATED',
    ADD COLUMN ghtk_partner_order_id   VARCHAR(64)   NULL,
    ADD COLUMN ghtk_creation_round     INT           NOT NULL DEFAULT 1,
    ADD COLUMN ghtk_creation_state     VARCHAR(16)   NULL,
    ADD COLUMN ghtk_creation_error     VARCHAR(255)  NULL,
    ADD COLUMN ghtk_label              VARCHAR(64)   NULL,
    ADD COLUMN ghtk_status_code        INT           NULL,
    ADD COLUMN ghtk_reason_code        VARCHAR(16)   NULL,
    ADD COLUMN ghtk_status_at          DATETIME(6)   NULL,
    ADD COLUMN ghtk_synced_at          DATETIME(6)   NULL,
    ADD COLUMN ghtk_fee                DECIMAL(19,2) NULL,
    ADD COLUMN ghtk_estimated_pick     VARCHAR(64)   NULL,
    ADD COLUMN ghtk_estimated_delivery VARCHAR(64)   NULL,
    ADD CONSTRAINT uk_retail_shipments_ghtk_partner_order UNIQUE (ghtk_partner_order_id),
    ADD CONSTRAINT uk_retail_shipments_ghtk_label UNIQUE (ghtk_label),
    -- The status job reads live shipments, least recently read first (FR-08-084).
    ADD KEY idx_retail_shipments_ghtk_sync (carrier_mode, status, ghtk_synced_at),
    ADD CONSTRAINT chk_retail_shipments_carrier_mode CHECK (carrier_mode IN ('SIMULATED', 'GHTK')
        AND (carrier_mode = 'SIMULATED' OR fulfilment_method = 'GHTK')),
    ADD CONSTRAINT chk_retail_shipments_ghtk_creation CHECK (ghtk_creation_round >= 1
        AND (ghtk_creation_state IS NULL OR ghtk_creation_state IN ('CREATED', 'FAILED', 'UNKNOWN'))),
    -- A GHTK label exists only for an order GHTK created.
    ADD CONSTRAINT chk_retail_shipments_ghtk_label CHECK (ghtk_label IS NULL OR ghtk_creation_state = 'CREATED'),
    -- A shop delivery never carries GHTK facts.
    ADD CONSTRAINT chk_retail_shipments_ghtk_only CHECK (fulfilment_method = 'GHTK'
        OR (ghtk_partner_order_id IS NULL AND ghtk_creation_state IS NULL AND ghtk_label IS NULL
            AND ghtk_status_code IS NULL));
