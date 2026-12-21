-- FE-08 Session 2026-12-21 (FR-08-096 amended by Thinh): the branch inner-city fee has no upper limit any more; it stays
-- 0 or more and a multiple of 1,000 VND.
ALTER TABLE retail_branch_delivery_zones DROP CHECK chk_retail_zone_shop_delivery_fee;
ALTER TABLE retail_branch_delivery_zones
    ADD CONSTRAINT chk_retail_zone_shop_delivery_fee
        CHECK (shop_delivery_fee IS NULL OR (shop_delivery_fee >= 0 AND MOD(shop_delivery_fee, 1000) = 0));
