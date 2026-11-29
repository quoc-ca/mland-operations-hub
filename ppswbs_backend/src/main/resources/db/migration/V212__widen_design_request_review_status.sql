-- Flyway Migration V212: Allow QUOTE_PENDING in design_requests.review_status check constraint (Feature 004)

ALTER TABLE design_requests DROP CHECK chk_dr_review_status;
ALTER TABLE design_requests
    ADD CONSTRAINT chk_dr_review_status
    CHECK (review_status IN ('NOT_REQUIRED', 'NEED_REVIEW', 'QUOTE_PENDING', 'ACCEPTED', 'REJECTED', 'CLARIFICATION_REQUIRED'));
