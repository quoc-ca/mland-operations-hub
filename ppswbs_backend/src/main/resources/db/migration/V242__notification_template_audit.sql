-- FE-007 template maintenance (FR-039–FR-041, 2026-12-21): audit for delete draft, test send and restore default,
-- plus a per-template counter so the number of a deleted draft is never given to a new draft.

CREATE TABLE notification_template_audit (
    id BIGINT AUTO_INCREMENT NOT NULL,
    template_definition_id BIGINT NOT NULL,
    template_code VARCHAR(64) NOT NULL,
    version_number INT NOT NULL,
    source_version_number INT NULL,
    action_type VARCHAR(32) NOT NULL,
    outcome VARCHAR(32) NOT NULL,
    actor_account_id VARCHAR(64) NOT NULL,
    actor_role VARCHAR(32) NOT NULL,
    recipient_masked VARCHAR(255) NULL,
    created_at DATETIME(6) NOT NULL DEFAULT CURRENT_TIMESTAMP(6),
    PRIMARY KEY (id),
    CONSTRAINT fk_nta_definition FOREIGN KEY (template_definition_id) REFERENCES notification_template_definition (id),
    KEY idx_nta_actor_action (actor_account_id, action_type, created_at),
    KEY idx_nta_definition (template_definition_id, created_at)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

ALTER TABLE notification_template_definition
    ADD COLUMN highest_version_number INT NOT NULL DEFAULT 0;

UPDATE notification_template_definition d
SET d.highest_version_number = (
    SELECT COALESCE(MAX(v.version_number), 0)
    FROM notification_template_version v
    WHERE v.template_definition_id = d.id
);
