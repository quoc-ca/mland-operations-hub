-- FE-08 Session 2026-12-21 (FR-08-096): each branch's Manager sets the inner-city delivery fee beside its wards.
-- NULL keeps the system default (retail.shop-delivery.fee, 30,000 VND). Orders keep the fee they were placed with.
ALTER TABLE retail_branch_delivery_zones
    ADD COLUMN shop_delivery_fee BIGINT NULL DEFAULT NULL AFTER province_code,
    ADD CONSTRAINT chk_retail_zone_shop_delivery_fee
        CHECK (shop_delivery_fee IS NULL OR (shop_delivery_fee BETWEEN 0 AND 200000 AND MOD(shop_delivery_fee, 1000) = 0));
