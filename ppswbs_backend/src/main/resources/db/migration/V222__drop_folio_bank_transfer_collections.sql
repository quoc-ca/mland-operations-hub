-- V222: 003.3 FR-031 amended 2026-12-09 (owner Hồ Hoàng Quốc). Direct bank transfer is no longer a folio
-- collection method: a folio is collected by VNPay or cash only. The transfer collections that exist were test
-- data, so they are deleted, then the column allows VNPAY and CASH only. Bank refunds are not touched.

-- A cash reversal only ever points at a cash collection; this guards the foreign key all the same.
DELETE r FROM settlement_cash_reversals r
    JOIN settlement_folio_collections c ON c.id = r.collection_id
WHERE c.method = 'BANK_TRANSFER';

DELETE FROM settlement_folio_collections WHERE method = 'BANK_TRANSFER';

ALTER TABLE settlement_folio_collections MODIFY method ENUM('VNPAY', 'CASH') NOT NULL;
