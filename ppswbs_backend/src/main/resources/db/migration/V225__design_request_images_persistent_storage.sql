-- 004 Persistent Reference Image Storage (T043)
-- Adds provider metadata to design_request_images so reads/deletes route deterministically
-- by row storage_provider ('CLOUDINARY' | 'LOCAL_DISK'), defaulting legacy rows to 'LOCAL_DISK'.

ALTER TABLE design_request_images
    ADD COLUMN storage_provider VARCHAR(32) NOT NULL DEFAULT 'LOCAL_DISK',
    ADD COLUMN provider_asset_id VARCHAR(128) NULL,
    ADD COLUMN provider_version VARCHAR(64) NULL,
    ADD COLUMN provider_format VARCHAR(32) NULL;
