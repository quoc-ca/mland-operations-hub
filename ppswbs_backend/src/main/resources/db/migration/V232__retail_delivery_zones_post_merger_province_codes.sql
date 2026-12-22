-- V232: FE-08 FR-08-087 (Session 2026-12-12). V228 made the post-merger directory VN-2026-V2 active with GSO
-- numeric province codes, so the branch provinces seeded by V225 ('HN', 'DN') no longer match any address.
-- Hà Nội is '01' and Đà Nẵng is '48' in VN-2026-V2. The inner-city wards saved under VN-2026-V1 stay as they are:
-- they no longer count (FR-08-087) and the Manager page asks to choose the wards again.

UPDATE retail_branch_delivery_zones
SET province_code = CASE province_code WHEN 'HN' THEN '01' WHEN 'DN' THEN '48' END,
    version = version + 1
WHERE province_code IN ('HN', 'DN');
