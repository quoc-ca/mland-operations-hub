-- V217__homepage_banner_studio.sql
-- Schema migration for Feature 016 Homepage Banner Studio (T004).
-- Source: ppswbs-spec/features/016-homepage-banner-studio/data-model.md.
-- Approved: approval.md, Tech Lead Phan Son, 2026-12-08.
-- Append-only: never edit after it has been applied.

CREATE TABLE homepage_banner_sets (
    id BIGINT NOT NULL AUTO_INCREMENT,
    workspace_role VARCHAR(16) NOT NULL,
    version BIGINT NOT NULL DEFAULT 0,
    draft_owner_id VARCHAR(128) NULL,
    draft_owner_name VARCHAR(160) NULL,
    published_revision BIGINT NOT NULL DEFAULT 0,
    updated_by VARCHAR(128) NULL,
    updated_at DATETIME(6) NOT NULL,
    PRIMARY KEY (id),
    UNIQUE KEY uk_homepage_banner_sets_role (workspace_role),
    CONSTRAINT chk_homepage_banner_sets_role CHECK (workspace_role IN ('DRAFT', 'PUBLISHED')),
    CONSTRAINT chk_homepage_banner_sets_version CHECK (version >= 0 AND published_revision >= 0)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE homepage_banner_slides (
    id BIGINT NOT NULL AUTO_INCREMENT,
    banner_set_id BIGINT NOT NULL,
    slide_key CHAR(36) NOT NULL,
    display_order INT NOT NULL,
    is_active BOOLEAN NOT NULL DEFAULT TRUE,
    primary_media_id CHAR(36) NULL,
    phone_media_id CHAR(36) NULL,
    scrim_opacity INT NOT NULL DEFAULT 35,
    layout_mode VARCHAR(16) NOT NULL DEFAULT 'SHARED',
    grid_config_json JSON NOT NULL,
    content_json JSON NOT NULL,
    PRIMARY KEY (id),
    UNIQUE KEY uk_homepage_banner_slides_set_key (banner_set_id, slide_key),
    KEY idx_homepage_banner_slides_set_order (banner_set_id, display_order),
    CONSTRAINT fk_homepage_banner_slides_set FOREIGN KEY (banner_set_id)
        REFERENCES homepage_banner_sets (id) ON DELETE CASCADE,
    CONSTRAINT chk_homepage_banner_slides_scrim CHECK (scrim_opacity BETWEEN 0 AND 80),
    CONSTRAINT chk_homepage_banner_slides_layout CHECK (layout_mode IN ('SHARED', 'PER_DEVICE')),
    CONSTRAINT chk_homepage_banner_slides_order CHECK (display_order >= 0)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE homepage_banner_audit_events (
    id BIGINT NOT NULL AUTO_INCREMENT,
    event_type VARCHAR(48) NOT NULL,
    actor_id VARCHAR(128) NOT NULL,
    published_revision BIGINT NULL,
    slide_count INT NULL,
    outcome VARCHAR(16) NOT NULL,
    summary VARCHAR(500) NULL,
    created_at DATETIME(6) NOT NULL,
    PRIMARY KEY (id),
    KEY idx_homepage_banner_audit_created (created_at),
    CONSTRAINT chk_homepage_banner_audit_outcome CHECK (outcome IN ('SUCCESS', 'DENIED'))
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE homepage_banner_idempotency_records (
    id BIGINT NOT NULL AUTO_INCREMENT,
    actor_id VARCHAR(128) NOT NULL,
    action VARCHAR(32) NOT NULL,
    idempotency_key VARCHAR(128) NOT NULL,
    request_digest VARCHAR(64) NOT NULL,
    response_status INT NOT NULL,
    response_json LONGTEXT NOT NULL,
    created_at DATETIME(6) NOT NULL,
    PRIMARY KEY (id),
    UNIQUE KEY uk_homepage_banner_idem (actor_id, action, idempotency_key),
    KEY idx_homepage_banner_idem_created (created_at)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;
