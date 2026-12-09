# Data Model: Homepage Banner Studio (016)

**Date created**: 2026-12-05
**Date updated**: 2026-12-05
**Author**: Phan Sơn
**Last updated by**: Phan Sơn

**Status:** PROPOSED (2026-12-05 — pending Tech Lead approval).

## 1. Ownership & Module Boundary

Backend module `features.homepagebanners` owns all banner set, slide, grid region, and banner audit persistence. It NEVER shares JPA repositories with `productmanagement` or `workshopoperations`; media storage uses `SharedMediaFacade` (`ownerModule = "homepagebanners"`), and CTA target lookup/validation uses public facades from `productmanagement` and `workshopoperations`.

## 2. Logical & Physical Entities (Proposed `V217__homepage_banner_studio.sql`)

### 2.1 `homepage_banner_sets`

Represents the singleton Draft workspace and the current Published pointer/metadata (two rows max keyed by `workspace_role` = `DRAFT` or `PUBLISHED`, or singleton status rows).

| Column | Type | Nullable | Constraints / Invariants |
| --- | --- | --- | --- |
| `id` | `BIGINT` PK | No | Auto-increment |
| `workspace_role` | `VARCHAR(16)` | No | Unique (`DRAFT`, `PUBLISHED`) |
| `version` | `BIGINT` | No | JPA `@Version` optimistic lock |
| `draft_owner_id` | `VARCHAR(128)` | Yes | Null for `PUBLISHED` or empty `DRAFT`; canonical decimal MySQL `accountId` string (`CurrentAccountActor.accountId().toString()`) matching `SharedMediaFacade.attachOwned` when a Manager locks `DRAFT` |
| `draft_owner_name` | `VARCHAR(160)` | Yes | Display name for read-only notice to other Managers |
| `published_revision` | `BIGINT` | No | Monotonic counter incremented on every Publish (`0` before first Publish) |
| `updated_by` | `VARCHAR(128)` | Yes | Canonical decimal MySQL `accountId` of last acting Manager |
| `updated_at` | `TIMESTAMP(6)` | No | UTC timestamp |

### 2.2 `homepage_banner_slides`

Ordered slides belonging to either the `DRAFT` set or the `PUBLISHED` set.

| Column | Type | Nullable | Constraints / Invariants |
| --- | --- | --- | --- |
| `id` | `BIGINT` PK | No | Auto-increment |
| `banner_set_id` | `BIGINT` FK | No | FK → `homepage_banner_sets(id)` ON DELETE CASCADE |
| `slide_key` | `CHAR(36)` | No | Stable UUID per slide across draft saves |
| `display_order` | `INT` | No | `0..N`, contiguous ordering within set |
| `is_active` | `BOOLEAN` | No | `TRUE` or `FALSE`; `PUBLISHED` set MUST keep `1 <= count(is_active = TRUE) <= 5` |
| `primary_media_id` | `CHAR(36)` | Yes | `CatalogueMediaObject.id` via `SharedMediaFacade`; required for active publishable slides |
| `phone_media_id` | `CHAR(36)` | Yes | Optional phone-specific Layer 1 image; falls back to `primary_media_id` if null |
| `scrim_opacity` | `INT` | No | `0..80` (percentage darkening overlay for readability, default `35`) |
| `layout_mode` | `VARCHAR(16)` | No | `SHARED` or `PER_DEVICE` |
| `grid_config_json` | `JSON` | No | Structured dimensions (`rows`, `cols` `1..8`) and contiguous rectangular regions per target (`SHARED` or `LAPTOP`/`TABLET`/`PHONE`) |
| `content_json` | `JSON` | No | Bilingual `vi`/`en` copy + styling (`fontSizePx` `12..72`, `#RRGGBB` color, `align` `left|center|right`) + CTA target definitions (`type`, `ref`) |

### 2.3 `homepage_banner_audit_events`

Append-only audit trail for banner lifecycle events (`DRAFT_CREATED`, `DRAFT_SAVED`, `DRAFT_DISCARDED`, `BANNER_PUBLISHED`, `PUBLISH_REJECTED`).

| Column | Type | Nullable | Constraints / Invariants |
| --- | --- | --- | --- |
| `id` | `BIGINT` PK | No | Auto-increment |
| `event_type` | `VARCHAR(48)` | No | Enumerated action name |
| `actor_id` | `VARCHAR(128)` | No | Canonical decimal MySQL `accountId` of acting Manager |
| `published_revision` | `BIGINT` | Yes | Resulting revision on Publish |
| `slide_count` | `INT` | Yes | Active slide count |
| `outcome` | `VARCHAR(16)` | No | `SUCCESS` or `DENIED` |
| `summary` | `VARCHAR(500)` | Yes | Non-PII summary |
| `created_at` | `TIMESTAMP(6)` | No | UTC timestamp |

## 3. JSON Payload Invariants (`grid_config_json` & `content_json`)

1. **Grid dimensions**: For every active layout object, `1 <= rows <= 8` and `1 <= cols <= 8`.
2. **Regions**: Each region specifies `blockType` (`EYEBROW | HEADING | DESCRIPTION | CTA_GROUP`), `rowStart`, `rowEnd`, `colStart`, `colEnd` with `1 <= rowStart <= rowEnd <= rows`, `1 <= colStart <= colEnd <= cols`.
   - Within a layout target, at most ONE region per `blockType`.
   - No two regions in the same layout target may intersect (`rowStart..rowEnd` × `colStart..colEnd` disjoint).
3. **Content & Styling**:
   - Every block in `content_json` (`eyebrow`, `heading`, `description`, `ctaGroup`) is optional.
   - Styling: `fontSizePx` integer `12..72`; `colorHex` matches `^#[0-9A-Fa-f]{6}$`; `align` in `left | center | right`. In `PER_DEVICE` mode, `deviceStyleOverrides` inside `content_json` (or `ViewportGridLayout`) may specify per-viewport (`laptop`, `tablet`, `phone`) `fontSizePx` and `align` per block (`eyebrow`, `heading`, `description`, `ctaGroup`), while `vi`/`en` copy, `colorHex`, and CTA button definitions remain shared across viewports. CTA buttons use fixed site theme colors (button 1 = primary accent, button 2 = secondary ghost/outline).
   - Bilingual rule on active slide publish: any present text block MUST have non-blank `vi` and `en`; any CTA button MUST have non-blank `label.vi`, `label.en`, and valid allowlisted `targetType` (`PAGE | PRODUCT | WORKSHOP_PACKAGE`) + `targetRef`.
   - `ctaGroup.buttons`: `1..2` items (index 0 = primary accent, index 1 = secondary ghost/outline).

## 4. State Transitions

```text
[NO_PUBLISHED] ──(Manager A creates/saves)──▶ [DRAFT_LOCKED(A)] ──(Manager A discards)──▶ [NO_PUBLISHED]
                                                   │
                                           (Manager A publishes, 1..5 active slides valid)
                                                   ▼
                                            [PUBLISHED(rev N)]
                                                   │
                   (Manager B creates/saves) ──────┴──▶ [DRAFT_LOCKED(B) + PUBLISHED(rev N)]
```

- While `[DRAFT_LOCKED(A)]` exists: Manager B sees `readOnly = true` with `draftOwnerName`, and cannot save, discard, or publish.
- Media ownership transitions:
  - Upload in Studio → `SharedMediaFacade.attachOwned(actorId, "homepagebanners", "DRAFT", mediaId)` immediately.
  - Discard Draft → release media refs in `"DRAFT"` that are not present in `"PUBLISHED"`.
  - Publish Draft → copy Draft slides to `"PUBLISHED"`, attach all published media refs under `"PUBLISHED"`, clear `"DRAFT"` lock/slides, and release any prior `"PUBLISHED"` or `"DRAFT"` media refs no longer referenced by `"PUBLISHED"`.
