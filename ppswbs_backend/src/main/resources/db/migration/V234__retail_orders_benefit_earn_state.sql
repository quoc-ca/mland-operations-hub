-- FE-08 T109 (FE-06 D-016, Session 2026-12-12): a paid branch order earns its FE-06 points when it is delivered or
-- picked up, not at payment. The earn is sent after the handover has committed, in its own transaction, and retried
-- while PENDING; NOT_NEEDED marks an order whose checkout earned at payment (accepted before parts) or has no benefit.
ALTER TABLE retail_orders
    ADD COLUMN benefit_earn_state VARCHAR(16) NULL,
    ADD CONSTRAINT chk_retail_orders_benefit_earn CHECK (benefit_earn_state IS NULL
        OR benefit_earn_state IN ('NOT_NEEDED', 'PENDING', 'DONE'));
