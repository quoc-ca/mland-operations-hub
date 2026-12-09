-- V223: 003.3 FR-033 / T243 (decided 2026-12-09 by Hồ Hoàng Quốc). When the whole balance still owed is under
-- 5,000 VND and not a whole thousand, neither VNPay nor whole-thousand cash can take it, so the counter takes cash
-- rounded up to the next thousand. The rounding (1-999 VND) is kept, not given back and not applied to the folio.
ALTER TABLE settlement_folio_collections
    ADD COLUMN rounding_vnd BIGINT NOT NULL DEFAULT 0 AFTER cash_change_vnd;

ALTER TABLE settlement_folio_collections DROP CHECK ck_sfc_cash_amounts;

ALTER TABLE settlement_folio_collections
    ADD CONSTRAINT ck_sfc_cash_amounts CHECK (
        (method <> 'CASH' AND cash_received_vnd IS NULL AND cash_change_vnd IS NULL AND rounding_vnd = 0)
        OR (method = 'CASH' AND rounding_vnd BETWEEN 0 AND 999 AND cash_change_vnd >= 0
            AND cash_received_vnd >= amount_vnd + rounding_vnd
            AND cash_received_vnd - cash_change_vnd = amount_vnd + rounding_vnd));
