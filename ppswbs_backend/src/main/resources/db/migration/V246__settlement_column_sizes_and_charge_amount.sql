-- Audit reason can carry a Manager reason of up to 1000 characters (ManagerReasonRequest).
ALTER TABLE settlement_business_audits MODIFY COLUMN reason_reference VARCHAR(1000) NULL;

-- proofReference is accepted up to 256 characters by the API contract.
ALTER TABLE settlement_refund_requests MODIFY COLUMN transfer_proof_reference VARCHAR(256) NULL DEFAULT NULL;

-- A charge is a whole VND amount greater than 0 (owner decision 2026-12-22); the code already refuses 0.
ALTER TABLE settlement_charges DROP CHECK ck_settlement_charge_amount;
ALTER TABLE settlement_charges ADD CONSTRAINT ck_settlement_charge_amount CHECK (amount_vnd > 0);
