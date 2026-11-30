-- 003.1 FR-041b–FR-041h (decision 2026-11-30, owner Hồ Hoàng Quốc): ticket transfer to a recipient.
-- Append-only; V113 and V127 are not edited. Existing rows stay valid and keep their counts (FR-043).

-- A revoked recipient (FR-041f) keeps its row: NULL email = no recipient, change_count (online deliveries used)
-- and qr_generation are kept.
ALTER TABLE ticket_recipients
    MODIFY COLUMN recipient_email VARCHAR(254) NULL DEFAULT NULL;

-- Resend (FR-041e) and revoke (FR-041f) are audited in the same history; a revoke has no new email.
ALTER TABLE ticket_recipient_changes
    MODIFY COLUMN new_email_masked VARCHAR(254) NULL DEFAULT NULL;

ALTER TABLE ticket_recipient_changes
    DROP CHECK ck_trc_kind;

ALTER TABLE ticket_recipient_changes
    ADD CONSTRAINT ck_trc_kind CHECK (change_kind IN ('FIRST_SEND', 'CHANGE', 'RESEND', 'REVOKE')),
    ADD CONSTRAINT ck_trc_revoke_new_email CHECK ((change_kind = 'REVOKE') = (new_email_masked IS NULL));

-- The 60-second resend rule reads the ticket's latest recipient notification intent.
CREATE INDEX idx_bgni_ticket_created ON booking_group_notification_intents (ticket_id, created_at);
