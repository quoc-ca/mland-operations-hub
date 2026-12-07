-- V219__ring_3d_configuration_and_policy_scores.sql
-- Feature-012 / FE-09: Add 3D multi-sector bonus column and seed immutable policy '2026.12-v2.0'
-- with PROFILE_3D (6 profiles) and TEXTURE_3D (7 textures including ball-peen).

ALTER TABLE ring_difficulty_policy_versions
    ADD COLUMN multi_sector_bonus DECIMAL(18,4) NOT NULL DEFAULT 0.2500 AFTER custom_image_bonus_per_image;

INSERT INTO ring_difficulty_policy_versions (
    rules_version,
    engraving_bonus,
    custom_image_bonus_per_image,
    multi_sector_bonus,
    easy_max,
    medium_max,
    hard_max,
    very_hard_max,
    wax_above,
    silver_clay_gemstones_above,
    published_by,
    published_at
)
SELECT
    '2026.12-v2.0',
    v.engraving_bonus,
    v.custom_image_bonus_per_image,
    0.2500,
    v.easy_max,
    v.medium_max,
    v.hard_max,
    v.very_hard_max,
    v.wax_above,
    v.silver_clay_gemstones_above,
    'SYSTEM_SEED',
    CURRENT_TIMESTAMP(6)
FROM ring_difficulty_effective_policy ep
JOIN ring_difficulty_policy_versions v ON v.id = ep.policy_version_id
WHERE ep.policy_scope = 'WORKSHOP_RING_DIFFICULTY';

-- Copy all option scores from the currently effective policy into '2026.12-v2.0'
INSERT INTO ring_difficulty_option_scores (policy_version_id, option_kind, option_reference, score)
SELECT new_v.id, s.option_kind, s.option_reference, s.score
FROM ring_difficulty_effective_policy ep
JOIN ring_difficulty_option_scores s ON s.policy_version_id = ep.policy_version_id
JOIN ring_difficulty_policy_versions new_v ON new_v.rules_version = '2026.12-v2.0'
WHERE ep.policy_scope = 'WORKSHOP_RING_DIFFICULTY';

-- Seed PROFILE_3D (6 cross-section profiles)
INSERT INTO ring_difficulty_option_scores (policy_version_id, option_kind, option_reference, score)
SELECT id, 'PROFILE_3D', 'flat', 1.0000 FROM ring_difficulty_policy_versions WHERE rules_version = '2026.12-v2.0'
UNION ALL
SELECT id, 'PROFILE_3D', 'domed', 1.0000 FROM ring_difficulty_policy_versions WHERE rules_version = '2026.12-v2.0'
UNION ALL
SELECT id, 'PROFILE_3D', 'comfort', 1.2000 FROM ring_difficulty_policy_versions WHERE rules_version = '2026.12-v2.0'
UNION ALL
SELECT id, 'PROFILE_3D', 'beveled', 1.3000 FROM ring_difficulty_policy_versions WHERE rules_version = '2026.12-v2.0'
UNION ALL
SELECT id, 'PROFILE_3D', 'concave', 1.4000 FROM ring_difficulty_policy_versions WHERE rules_version = '2026.12-v2.0'
UNION ALL
SELECT id, 'PROFILE_3D', 'knife-edge', 1.5000 FROM ring_difficulty_policy_versions WHERE rules_version = '2026.12-v2.0';

-- Seed TEXTURE_3D (7 procedural PBR textures matching 2D textures including ball-peen)
INSERT INTO ring_difficulty_option_scores (policy_version_id, option_kind, option_reference, score)
SELECT id, 'TEXTURE_3D', 'polished', 0.0000 FROM ring_difficulty_policy_versions WHERE rules_version = '2026.12-v2.0'
UNION ALL
SELECT id, 'TEXTURE_3D', 'matte', 0.3000 FROM ring_difficulty_policy_versions WHERE rules_version = '2026.12-v2.0'
UNION ALL
SELECT id, 'TEXTURE_3D', 'brushed', 0.4000 FROM ring_difficulty_policy_versions WHERE rules_version = '2026.12-v2.0'
UNION ALL
SELECT id, 'TEXTURE_3D', 'ribbed', 0.7000 FROM ring_difficulty_policy_versions WHERE rules_version = '2026.12-v2.0'
UNION ALL
SELECT id, 'TEXTURE_3D', 'hammered', 0.8000 FROM ring_difficulty_policy_versions WHERE rules_version = '2026.12-v2.0'
UNION ALL
SELECT id, 'TEXTURE_3D', 'ball-peen', 0.8000 FROM ring_difficulty_policy_versions WHERE rules_version = '2026.12-v2.0'
UNION ALL
SELECT id, 'TEXTURE_3D', 'knurled', 0.9000 FROM ring_difficulty_policy_versions WHERE rules_version = '2026.12-v2.0';

INSERT INTO ring_difficulty_publication_audit (
    actor_reference,
    previous_policy_version_id,
    new_policy_version_id,
    correlation_id,
    reason,
    old_values_snapshot,
    new_values_snapshot,
    published_at
)
SELECT
    'SYSTEM_SEED',
    ep.policy_version_id,
    new_v.id,
    'MIGRATION-V219',
    'Seed 3D multi-sector policy scores (PROFILE_3D, TEXTURE_3D, multi_sector_bonus)',
    JSON_OBJECT('rulesVersion', old_v.rules_version),
    '{"rulesVersion":"2026.12-v2.0","multiSectorBonus":"0.2500"}',
    new_v.published_at
FROM ring_difficulty_effective_policy ep
JOIN ring_difficulty_policy_versions old_v ON old_v.id = ep.policy_version_id
JOIN ring_difficulty_policy_versions new_v ON new_v.rules_version = '2026.12-v2.0'
WHERE ep.policy_scope = 'WORKSHOP_RING_DIFFICULTY';

UPDATE ring_difficulty_effective_policy ep
JOIN ring_difficulty_policy_versions new_v ON new_v.rules_version = '2026.12-v2.0'
SET ep.policy_version_id = new_v.id,
    ep.updated_at = CURRENT_TIMESTAMP(6)
WHERE ep.policy_scope = 'WORKSHOP_RING_DIFFICULTY';
