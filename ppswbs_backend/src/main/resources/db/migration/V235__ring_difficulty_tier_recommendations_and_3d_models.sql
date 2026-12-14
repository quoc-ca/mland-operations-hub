-- V235__ring_difficulty_tier_recommendations_and_3d_models.sql
-- Feature-012 T041a & T041b:
--   1. Drop package_reference from ring_catalogue_models and add immutable render_mode + default_3d_config_json.
--   2. Drop legacy wax_above and silver_clay_gemstones_above from ring_difficulty_policy_versions.
--   3. Create ring_difficulty_tier_recommendations (4 fixed craftable tiers) and audit table.

ALTER TABLE ring_catalogue_models
    DROP COLUMN package_reference,
    ADD COLUMN render_mode VARCHAR(8) NOT NULL DEFAULT '2D' AFTER model_code,
    ADD COLUMN default_3d_config_json JSON NULL AFTER default_components,
    ADD CONSTRAINT chk_ring_catalogue_models_render_mode CHECK (render_mode IN ('2D', '3D'));

ALTER TABLE ring_difficulty_policy_versions
    DROP COLUMN wax_above,
    DROP COLUMN silver_clay_gemstones_above;

CREATE TABLE ring_difficulty_tier_recommendations (
    difficulty_level VARCHAR(32) NOT NULL,
    package_reference VARCHAR(128) NULL,
    updated_by VARCHAR(128) NULL,
    updated_at DATETIME(6) NOT NULL DEFAULT CURRENT_TIMESTAMP(6),
    PRIMARY KEY (difficulty_level),
    CONSTRAINT chk_rdtr_difficulty_level CHECK (difficulty_level IN ('EASY', 'MEDIUM', 'HARD', 'VERY_HARD'))
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

INSERT INTO ring_difficulty_tier_recommendations (difficulty_level, package_reference, updated_by)
VALUES
    ('EASY', NULL, 'SYSTEM_SEED'),
    ('MEDIUM', NULL, 'SYSTEM_SEED'),
    ('HARD', NULL, 'SYSTEM_SEED'),
    ('VERY_HARD', NULL, 'SYSTEM_SEED');

CREATE TABLE ring_difficulty_tier_recommendation_audit (
    id BIGINT NOT NULL AUTO_INCREMENT,
    actor_reference VARCHAR(128) NOT NULL,
    correlation_id VARCHAR(128) NULL,
    previous_mappings_json JSON NULL,
    new_mappings_json JSON NOT NULL,
    created_at DATETIME(6) NOT NULL DEFAULT CURRENT_TIMESTAMP(6),
    PRIMARY KEY (id),
    KEY idx_rdtra_created_at (created_at)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;
