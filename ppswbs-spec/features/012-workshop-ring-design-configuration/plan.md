# Feature-012 Plan — Member Ring Design and Admin Difficulty Policy Rebaseline

**Date created**: 2026-11-26
**Date updated**: 2026-12-08
**Author**: Phan Sơn
**Last updated by**: Phan Sơn

**Status:** APPROVED FOR IMPLEMENTATION (2026-11-26 Admin difficulty rebaseline approved by Ngô Tiến Đạt; 2026-12-08 Phase 11 Manager Suggested-Model CRUD approved by Phan Sơn).

## Objective and ownership

Feature-012 remains the single backend owner of saved Member designs, difficulty values, evaluation,
classification, recommendation and immutable policy versions. An active Admin
alone previews/publishes them through the proposed Admin API. FE-09 owns the
Admin UI. Manager retains separately authorized non-difficulty catalogue
fields and has no difficulty command or approval. The [spec](spec.md#41-admin-owned-difficulty-policy--proposed-2026-11-26),
[data model](data-model.md#7-proposed-difficulty-policy-model--2026-11-26),
[Admin OpenAPI](contracts/admin-ring-difficulty.openapi.yaml) and
[design pack](design/architecture.md#8-proposed-admin-difficulty-policy-architecture--2026-11-26)
own the observable rules, schema, transport and unit boundaries respectively.
This revision covers the entire Member-only Feature-012 rebaseline, including
general model discovery, package compatibility, saved-design recommendation
and consultation handoff. Signature Silver 925 includes 3g; any excess is shown
in the advisory design estimate, while workshop payment remains independent.
Per the 2026-11-30 clarification, all Member design write/evaluate commands
(`create`, `saveVersion`, `evaluate`, `archive`, `restore`) enforce
`emailVerified == true` on the backend (`403 EMAIL_NOT_VERIFIED`), while the
frontend configurator remains viewable and shows a verification-required
notification when an unverified Member attempts to initiate those actions.

## Delivery order

1. Approve the Member-only flow, removal of Guest persistence and booking attach,
   general catalogue and two design starting modes, material-aware advisory
   recommendation, Silver 925 3g allowance and the Admin-only policy change.
   Approve the fixed additive formula, configurable values,
   threshold precedence, customer display without `/10`, historical snapshot
   behavior and new written Admin visual baseline as one exact revision.
2. Reconcile the current Flyway history (repository files currently reach
   `V203`) and design an append-only migration for immutable full policies,
   score entries, 15-minute preview-proof metadata, audit and future evaluation
   metadata, nullable package context for general design, and correction of
   Copper/Steel models currently assigned to a Silver package. Seed an initial policy
   from existing catalogue scores, `0.5000`/`0.3000` coefficients and
   `3/6/9/11`, Wax `9`, gemstones `5` thresholds; never update an applied
   migration or rewrite historical `ring_designs`.
3. Rebaseline the customer API and design pack to general or package-filtered
   options, Member-only commands and no booking attach. Return each active model
   with its complete default configuration and server-evaluated score/level;
   the model is never scored from material and shape alone. A general design has
   no selected package until the Member explicitly selects one.
4. Implement Feature-012 read/preview/publish with full-set validation,
   required standard and optional Admin examples, a server-verified proof for
   the exact candidate, active Admin authorization, optimistic expected version,
   idempotency, one transaction and safe failure recovery. Preview reports the
   before/after outcome of every active published model. The 15-minute proof
   binds the candidate, active policy and catalogue revision; publication
   revalidates all models inside its transaction and rejects any newly invalid,
   unscored or too-risky default. Catalogue model publication and option
   retirement enforce the same invariant. Exclude difficulty
   fields from Manager catalogue writes. Return a new active option as visible
   but disabled until Admin publishes its score only when no active model uses it.
5. Bind each Member Save/Evaluate to one effective policy version; persist
   score, level and recommendation outcome with the design version. Historical
   reads return stored fields and do not mix old score with new metadata.
   Return classification and recommendation from the server so frontend
   local thresholds cease to be authoritative.
6. Deliver FE-09 Admin UI after written visual review and API approval. Update
   customer displays, bilingual labels and the route/API inventory. Reconcile
   Feature-013's Member-only consultation contract with its newer spec before
   approving the handoff. Then
   specify and execute fresh unit, integration and E2E scenarios under the
   appropriate testing persona.

## Rollout and recovery

Migration must preserve old catalogue score columns for compatibility while
switching evaluation authority to the seeded policy only after the complete
version exists. An incomplete seed or unreadable active policy blocks new
evaluation safely; it cannot fall back to scattered literals. A failed
publication leaves the prior effective version. Operational rollback publishes
a new version copied from an earlier one. Deployment order is migration and
backend contract, then frontend consumption/Admin editor; no deployment or
runtime change is authorized by this document.

## Approval and verification gates

Report 3 DBR-36 supplies the five-year publication-audit retention floor; an
older policy remains while any retained design references it. Older research,
version history and some UI evidence retain Guest/booking descriptions as
historical context; current contracts and workflows must not implement them.
The physical schema, current applied migration baseline, Member-only
contract, written Admin screen baseline and Feature-013 consultation dependency
must be reviewed together. FE-09 needs its own plan and canonical approval.
Ngô Tiến Đạt is the intended reviewer, not an approver of this revision until
he records approval of exact artifact paths/revisions, scope and date in each
feature's approval record. Phan Sơn is responsible for these document updates.

Acceptance design must include: 12 seeded model defaults and all future active
models fully scored and at or below the cutoff; missing-score/too-risky policy
rejection; catalogue retirement guard; distinct edited-variant evaluation;
3.5g Silver advisory surcharge; Copper/Steel without false package advice;
Silver Clay S999 disclosure; historical score/version stability; concurrency,
idempotency and authorization. A static check of the 12 seed models found all
12 scoreable with a maximum default score of 4.7000 under current seed values;
this is not runtime verification. The current code and historical test results
are evidence of existing behavior only. Artisan ratings are a later
calibration input; no accuracy improvement is asserted by this release.

## Manager Suggested-Model CRUD Extension (Approved 2026-12-08)

- **Scope**: Extend `ringdesignconfiguration` so an active **Manager** performs full CRUD on `ring_catalogue_models` via [manager-ring-models.openapi.yaml](contracts/manager-ring-models.openapi.yaml) under the `products/ring-models` tab (`014`), while Admin retains exclusive control over difficulty policy parameters (`009`/`012` §4.1).
- **Concurrency & Real-time Lock**: Replace silent concurrent overwrites with an explicit **Confirm Edit** pessimistic lock (`edit_status = UPDATING`, `locked_by` Manager ID, no TTL), broadcasted via **SSE** (`SseEmitter`) to other Managers, with working-draft auto-save (`pending_draft_json`) so closing the browser mid-edit preserves edits and keeps the lock while public customer reads continue serving the last saved active configuration.
- **Media & Migration**: Append-only migration (`V220__ring_model_manager_crud.sql` after `016`'s `V219`, plus append-only `render_mode` / `default_3d_config_json` support) adds `render_mode` (default `'2D'`, immutable), `default_3d_config_json`, `image_media_id`, `edit_status`, `locked_by`, `locked_by_name`, `locked_at`, `pending_draft_json`, and `ring_catalogue_model_audit_events`. Existing seeded `img_url` values migrate to `002` `SharedMediaFacade` (`ownerModule = "ringdesignconfiguration"`) where matching `catalogue_media_objects` exist, or set `image_media_id = NULL` and `is_active = FALSE` on unseeded/empty DBs (never fabricating fake mock UUIDs). No fake 3D models are seeded in Flyway. `MOD-WS-TRON-TRON-LAZER` is deactivated (`is_active = FALSE`) in DB, and static frontend `SUGGESTED_RING_MODELS` (`suggestedModels.js`) is retired.
- **Validation & 3D Suggested Models (Proposed 2026-12-12)**: Server auto-evaluates difficulty/price at default size `8` (`1.8mm`/`3.5mm` locked for both 2D and 3D presets; `3D` also validates `sectorCount` `1..8`, `profileShape`/`surfaceTexture`, and `>= 5.0mm` gemstone spacing via `RingSurfaceMath3d`), enforces `012` component limits (`≤ 10` gemstones, `maxQuantity`, valid placements), runs `SharedMediaFacade.upload(...)` non-transactionally with UUID `Idempotency-Key` before transactional `attachOwned` (for `3D`, FE auto-captures WebGL canvas on explicit Save only, not on 30s draft auto-save), allows Inactive Draft saves without image (including `503` upload fallback on 3D draft) or with unscored/`TOO_RISKY` status, and requires image + valid score `<= TOO_RISKY` for `isActive = TRUE`. Suggested models carry no `packageReference`, and `CreateDesignRequest` (`PUBLISHED_MODEL`) enforces `renderMode` parity between model and customer design.
- **Difficulty-Tier Recommendation Mapping (Updated 2026-12-12)**: Retire Admin `waxAbove` / `silverClayGemstonesAbove` and hardcoded material/gemstone recommendation overrides. Manager maps each of `EASY`, `MEDIUM`, `HARD`, `VERY_HARD` 1-to-1 to a published `003.2` workshop package via `GET/PUT /api/v1/manager/workshop-ring-difficulty-recommendations`, with `TOO_RISKY` remaining consultation-only and customer evaluation resolving the recommendation dynamically (with `stalePackageWarning` for Manager and `/workshops` fallback for customers if unpublished in `003.2`).

## 3D Interactive Configurator & 2D Parity Plan — 2026-12-08 (Approved)

- Parallel `renderMode: '2D' | '3D'` entry on Feature-012 without 2D↔3D conversion.
- Append-only migration `V221__ring_3d_configuration_and_policy_scores.sql` adding `ring_difficulty_policy_versions.multi_sector_bonus` (`0.2500`), seeding policy `'2026.12-v2.0'` with `PROFILE_3D` (6 items) and `TEXTURE_3D` (7 items including `ball-peen`), updating the effective policy pointer and audit row.
- Pure-Java `RingSurfaceMath3d` mirroring frontend `engine3d` math for `evaluateOuterSurfacePoint`, auto-fitted engraving box (`H_safe = 0.78 * H(theta)`, `|v| <= 0.40`), and `>= 5.0 mm` 3D spacing (gemstone↔gemstone and gemstone↔outer-engraving `3×3` patch grid).
- React Three.js (`three@^0.174.0`) lazy configurator with real 3D attachment meshes (`ATT-BEAD-EDGE`, `ATT-SATIN-FINISH`, `ATT-HEART-EMBOSS`), interactive gemstone + engraving dragging, compressed `320×240` snapshot export (`previewImageUrl`), and downstream Feature-004 / Feature-013 rendering.

## Phase 13 — Member 2D/3D Cloudinary Image Storage Standardization (2026-12-11)

- Reuse `SharedMediaFacade` (`002`, already permitted in `ringdesignconfiguration/package-info.java`) for Member 3D thumbnail snapshots (`previewImageUrl`) and custom laser engraving images (`customEngraving.items[].imageUrl` / `processedPreviewReference`).
- Add `POST /api/v1/workshop-designs/media` (Member-only, `Idempotency-Key` UUID, fail-closed `503`) and `GET /api/v1/workshop-designs/media/{mediaId}` (authorized for owning `MEMBER`, `STAFF`, `MANAGER` across `012`/`004`/`013`).
- Strict-write reject any new `data:image/...` in `SaveDesignVersionRequest` / `EvaluateDesignRequest` (`400`/`422`), while preserving dual-read for legacy base64 rows in DB and downstream `004`/`013` UI.
