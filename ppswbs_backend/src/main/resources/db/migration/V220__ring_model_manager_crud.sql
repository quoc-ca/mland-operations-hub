-- V218__ring_model_manager_crud.sql
-- Schema migration for Feature 012 Phase 11 Manager Suggested-Model CRUD (T038).
-- Source: ppswbs-spec/features/012-workshop-ring-design-configuration/data-model.md §9.
-- Approved: approval.md, Tech Lead Phan Son, 2026-12-08.
-- Append-only: never edit after it has been applied.

ALTER TABLE ring_catalogue_models
    ADD COLUMN image_media_id CHAR(36) NULL AFTER img_url,
    ADD COLUMN edit_status VARCHAR(16) NOT NULL DEFAULT 'IDLE' AFTER is_active,
    ADD COLUMN locked_by VARCHAR(128) NULL AFTER edit_status,
    ADD COLUMN locked_by_name VARCHAR(160) NULL AFTER locked_by,
    ADD COLUMN locked_at TIMESTAMP(6) NULL AFTER locked_by_name,
    ADD COLUMN pending_draft_json JSON NULL AFTER locked_at,
    ADD CONSTRAINT chk_ring_catalogue_models_edit_status CHECK (edit_status IN ('IDLE', 'UPDATING'));

-- Link matching catalogue_media_objects for legacy img_url rows; leave NULL + inactive when missing (no mock UUIDs).
UPDATE ring_catalogue_models m
SET m.image_media_id = (
    SELECT cmo.id
    FROM catalogue_media_objects cmo
    WHERE m.img_url IS NOT NULL
      AND m.img_url LIKE CONCAT('%', cmo.id, '%')
    LIMIT 1
);

UPDATE ring_catalogue_models
SET is_active = FALSE
WHERE image_media_id IS NULL;

UPDATE ring_catalogue_models
SET is_active = FALSE
WHERE model_code = 'MOD-WS-TRON-TRON-LAZER';

CREATE TABLE ring_catalogue_model_audit_events (
    id BIGINT NOT NULL AUTO_INCREMENT,
    model_code VARCHAR(64) NOT NULL,
    action_type VARCHAR(32) NOT NULL,
    actor_id VARCHAR(128) NOT NULL,
    outcome VARCHAR(16) NOT NULL,
    summary VARCHAR(500) NULL,
    created_at DATETIME(6) NOT NULL,
    PRIMARY KEY (id),
    KEY idx_ring_model_audit_code_created (model_code, created_at),
    CONSTRAINT chk_ring_model_audit_outcome CHECK (outcome IN ('SUCCESS', 'DENIED'))
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;
