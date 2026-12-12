-- V216__personalization.sql (renumbered from V214 on 2026-12-01: develop already had V214 and V215)
-- Schema migration for Feature 015 Personalized Product Recommendations (T001).
-- Source: ppswbs-spec/features/015-personalized-recommendations/data-model.md (3 tables).
-- Approved: approval.md, Tech Lead Hồ Hoàng Quốc, 2026-12-01.
-- Append-only: never edit after it has been applied; changes go into a new migration.
-- Member ids are logical references to the identity module and product ids to the catalogue
-- module: no foreign key crosses a module boundary. Timestamps are UTC DATETIME(6).

-- One row per Member who has answered; no row means NOT_ANSWERED. The row is the per-Member
-- write lock for setting changes, view recording and history deletion (research R5).
CREATE TABLE member_personalization_settings (
    member_account_id BIGINT NOT NULL,
    state VARCHAR(16) NOT NULL,
    changed_at DATETIME(6) NOT NULL,
    version BIGINT NOT NULL DEFAULT 0,
    PRIMARY KEY (member_account_id),
    CONSTRAINT chk_member_personalization_state CHECK (state IN ('ON', 'OFF')),
    CONSTRAINT chk_member_personalization_ids CHECK (member_account_id > 0 AND version >= 0)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- Product views of Members who opted in. Only Member, product and time; no IP, device,
-- location or referrer (FR-014). Purged after 90 days (FR-023).
CREATE TABLE member_product_views (
    id BIGINT NOT NULL AUTO_INCREMENT,
    member_account_id BIGINT NOT NULL,
    product_id BIGINT NOT NULL,
    viewed_at DATETIME(6) NOT NULL,
    PRIMARY KEY (id),
    KEY idx_member_product_views_member_time (member_account_id, viewed_at),
    KEY idx_member_product_views_member_product_time (member_account_id, product_id, viewed_at),
    KEY idx_member_product_views_time (viewed_at),
    CONSTRAINT chk_member_product_views_ids CHECK (member_account_id > 0 AND product_id > 0)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- Setting changes and history deletions. Never holds product ids (FR-025). Retention TBD (research R8).
CREATE TABLE personalization_audit_events (
    id BIGINT NOT NULL AUTO_INCREMENT,
    member_account_id BIGINT NOT NULL,
    action VARCHAR(32) NOT NULL,
    from_state VARCHAR(16) NULL DEFAULT NULL,
    to_state VARCHAR(16) NULL DEFAULT NULL,
    deleted_count INT NULL DEFAULT NULL,
    correlation_id VARCHAR(64) NULL DEFAULT NULL,
    occurred_at DATETIME(6) NOT NULL,
    PRIMARY KEY (id),
    KEY idx_personalization_audit_member_time (member_account_id, occurred_at),
    CONSTRAINT chk_personalization_audit_action CHECK (action IN ('SETTING_CHANGED', 'VIEW_HISTORY_DELETED')),
    CONSTRAINT chk_personalization_audit_states CHECK (
        (from_state IS NULL OR from_state IN ('NOT_ANSWERED', 'ON', 'OFF'))
        AND (to_state IS NULL OR to_state IN ('ON', 'OFF'))),
    CONSTRAINT chk_personalization_audit_count CHECK (deleted_count IS NULL OR deleted_count >= 0)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;
