-- V237: Remove deprecated CARRIER role from account role enum.
-- Feature 008 uses direct GHTK integration + SHOP_DELIVERY; Feature 004 uses PICKUP + SHOP_DELIVERY.

UPDATE accounts
SET role = 'MEMBER',
    status = 'SUSPENDED'
WHERE role = 'CARRIER';

ALTER TABLE accounts
    MODIFY COLUMN role ENUM('MEMBER', 'STAFF', 'MANAGER', 'ADMIN') NOT NULL DEFAULT 'MEMBER';
