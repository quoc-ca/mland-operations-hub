# Feature-012 Approval Record

**Date created**: 2026-11-08
**Date updated**: 2026-12-12
**Author**: Ngô Tiến Đạt
**Last updated by**: Phan Sơn

## Status

**Current approval status:** `APPROVED — 2026-11-26 FULL-SCOPE REBASELINE APPROVED (Ngô Tiến Đạt); 2026-11-30 T035–T036 APPROVED (Phan Sơn); 2026-12-08 PHASE 11 MANAGER SUGGESTED-MODEL CRUD APPROVED (Phan Sơn); 2026-12-12 T041a MANAGER TIER-RECOMMENDATION MAPPING & MODEL DETACHMENT APPROVED (Phan Sơn); 2026-12-12 T041b 3D SUGGESTED RING MODELS & TABBED ENTRY APPROVED (Phan Sơn)`

> Tech Lead Ngô Tiến Đạt approved the 2026-11-26 full-scope rebaseline via
> `review-for-approval.md` (covering Member-only flow, retired Guest/booking
> attachment, updated `V204` base pricing & `120,000 VND/g` excess formula,
> Admin-owned difficulty policy, FE-09 editor, `data-model.md` §7–8,
> customer/Admin OpenAPI contracts, and C7 Technical Projection).

## Approved 2026-11-26 full-scope rebaseline

| Field | Approved value |
| --- | --- |
| Decision | APPROVED |
| Approved scope | `spec.md`, `plan.md`, `formula.md`, `data-model.md`, `contracts/{workshop-ring-design,admin-ring-difficulty}.openapi.yaml`, `design/{architecture,workflows,ui-flow}.md`, `frontend-handoff.md`, `tasks.md`, and `review-for-approval.md` |
| Date approved | 2026-11-26 |
| Tech Lead | Ngô Tiến Đạt |

The Member-only general/package-filtered design flow, retired Guest/booking
commands, saved-design recommendation/consultation boundary, new Admin-only
difficulty policy, FE-09 editor, immutable version schema, customer/Admin APIs,
server-side level/recommendation fields and historical read behavior form one
proposed revision. The earlier 2026-11-09 full-stack approval and 2026-11-22
visual approval below do not cover this revision. No checkbox below is
reinterpreted as approval. Before code handoff, Ngô Tiến Đạt must approve the
exact updated spec, plan, design, data-model, customer/Admin contracts,
migration design and written FE-09 Admin visual baseline; the decision record
must identify scope, date and exact content revision. Phan Sơn is the
responsible updater, not the approver.

The 2026-11-26 user clarifications narrow FE-09 delivery to ring difficulty,
keep new unscored options visible but disabled, require standard and optional
non-personal preview examples, require server-verified preview proof before
publication, and retain audit for at least five years with referenced policy
versions kept longer. These clarify the proposed revision; they do not approve
the Admin API, schema, visual design or implementation.

Further 2026-11-26 decisions in the same proposed revision: Signature Silver
925 includes 3g; excess mass remains an advisory design estimate. Every active
published model must keep a full-default score and remain at or below the
too-risky cutoff across policy/catalogue publication. General discovery keeps
Copper/Steel models without attaching them to a Silver workshop; package pages
filter compatible models. Copper/Steel have no incompatible package advice;
S925-to-S999 Silver Clay advice discloses the material difference. The
publication preview must show exhaustive model impact, and publish must reject
an unsafe candidate atomically. The static seed check found 12/12 models
scoreable with maximum 4.7000 under current values; this is not runtime proof.

The review-ready proposed revision is summarized in
`review-for-approval.md` with candidate fingerprint
`0fcb4666b9631b5226f42d2eef79f5a2f82f6bcad13775eb6c236865e9cdb246`.
This fingerprint identifies the review candidate, not an approval.
Feature-013's current Member-only consultation spec
postdates its approval and must be revalidated for this handoff. FE-09 has a
separate pending `approval.md`. None of these statements records approval.

## Visual baseline approval — 2026-11-22

**Status:** `APPROVED FOR FRONTEND VISUAL BASELINE ONLY`

The user approved the latest in-place Figma updates for the saved-design
recommendation, consultation handoff and existing configurator screens. This
approval covers visual direction and frame reuse only. It does not approve a
change to Feature-012 business behavior, API contracts, persistence, or
implementation readiness.

Approved existing-frame references:

- Member configurator/saved-design section: `457:1553`.
- Saved-design recommendation frame: `457:1749`.
- Recommendation panel: `579:1408`.
- Consultation action: `579:1415`.
- UI redesign configurator desktop/mobile: `498:482`, `498:581`.
- Existing homepage custom-request entry points: `498:14`, `498:130`, `498:131`.

The existing-style-first rule in `ppswbs-spec/DESIGN.md` is mandatory for
subsequent frontend implementation.

`APPROVED FOR FULL-STACK IMPLEMENTATION — BACKEND & FRONTEND AUTHORIZED`

Formal approval granted by Tech Lead on 2026-11-09 for Feature-012 full-stack implementation:
Backend persistence, Modulith architecture, REST API, Migration `V110__workshop_ring_design_configuration.sql`,
and Frontend React + Vite configurator using Figma frames (457:1553, 457:1554, 457:1655, 457:1698, 457:1749, 457:1795).

## Approved scope

- `research.md` (Approved)
- `spec.md` (Approved)
- `data-model.md` (Approved)
- `contracts/workshop-ring-design.openapi.yaml` (Approved)
- `design/architecture.md` (Approved)
- `design/workflows.md` (Approved)
- `design/ui-flow.md` (Approved)
- `frontend-handoff.md` (Approved)

## Required approval fields

| Field | Value |
| --- | --- |
| Approved revision | Rev 1.1 (Full-stack Backend & Frontend) |
| Approved scope | Backend API, Flyway V110, OpenAPI DTOs, Frontend React 19 + Vite configurator, Vitest suite |
| Date approved | 2026-11-09 |
| Tech Lead | Ngô Tiến Đạt |
| Physical migration approved | Yes (V110__workshop_ring_design_configuration.sql) |
| Production code approved | Yes (Spring Modulith module & React 19 Frontend) |

## Conditions before implementation

1. [x] Approve physical mapping of configured-design versions and P2.9 snapshot persistence. (Row-per-version `ring_designs`, `source_design_id` lineage, JSON snapshot).
2. [x] Retire the Feature-012-owned Guest session table and cleanup/replay rules. Guest preview is local-only and no Guest design state is persisted.
3. [x] Approve the Manager-owned option/rule facade and its versioned evaluation input/output contract. (`DesignOptionRulesPort`, advisory estimate, difficulty score, `DesignOptionsResponse`).
4. [x] Approve the superseding removal of Workshop Booking attachment. The former `attachAndLockDesignForBooking(...)` and REST attachment endpoint are retired and must not be implemented in the current baseline.

---

## Revision 2026-11-30 — Member Email Verification Gate (`T035`–`T036`)

- **Decision state:** **APPROVED FOR IMPLEMENTATION of `T035`–`T036`**.
- **Approved by (Tech Lead):** **Phan Sơn**
- **Approval date:** `2026-11-30`
- **Approved paths & scope:** `ppswbs-spec/features/012-workshop-ring-design-configuration/{spec.md,plan.md,frontend-handoff.md,tasks.md}` and `contracts/workshop-ring-design.openapi.yaml` (`403 EMAIL_NOT_VERIFIED` on `createWorkshopDesign`, `saveWorkshopDesignVersion`, `evaluateWorkshopDesign`, `archiveWorkshopDesign`, `restoreWorkshopDesign`). Keep configurator and local preview viewable for unverified Members; block server-mutating actions with the `001` auto-recheck + verification-required notification gate. Does not assert code or tests are complete yet.
5. [x] Verify Flyway version/history; repository baseline verified at `V109__catalogue_variant_branch_stock.sql`. Next append-only migration is confirmed as `V110__workshop_ring_design_configuration.sql`.
6. [x] Approve Frontend visual baseline and Figma node IDs (`457:1553`, `457:1554`, `457:1655`, `457:1698`, `457:1749`, `457:1795`), local-only Guest preview state, and 2D SVG Live Preview.

## Figma evidence — historical baseline pending superseding review

The Feature-012 visual baseline is confirmed from the Figma design frames:

```text
Section: 457:1553
Desktop configurator: 457:1554
Mobile configurator: 457:1655
Model/blank selection: 457:1698
Validation/estimate: 457:1749
Branch recovery: 457:1795
```

---

## Approved 2026-12-08 — Phase 11 Manager Suggested-Model CRUD (`T037`–`T044`)

- **Decision state:** **APPROVED FOR IMPLEMENTATION of `T037`–`T044`**.
- **Approved by (Tech Lead):** **Phan Sơn**
- **Approval date:** `2026-12-08`
- **Design revision** (SHA-256 prefixes):
  - `ppswbs-spec/features/012-workshop-ring-design-configuration/spec.md` (`1feeb7054ac3b602`)
  - `ppswbs-spec/features/012-workshop-ring-design-configuration/plan.md` (`8836c32ad4a3ce89`)
  - `ppswbs-spec/features/012-workshop-ring-design-configuration/data-model.md` (`799eb583ccedcee0`)
  - `ppswbs-spec/features/012-workshop-ring-design-configuration/contracts/manager-ring-models.openapi.yaml` (`84755081b9092924`)
  - `ppswbs-spec/features/012-workshop-ring-design-configuration/design/architecture.md` (`eff098d203013a5b`)
  - `ppswbs-spec/features/012-workshop-ring-design-configuration/design/workflows.md` (`3c51cfc85f9d935a`)
  - `ppswbs-spec/features/012-workshop-ring-design-configuration/design/ui-flow.md` (`ae430a582d55fe1e`)
- **Approved scope & key decisions**:
  - Manager CRUD on `ring_catalogue_models` (`W15`–`W17`, `T038`–`T044`, migration `V218__ring_model_manager_crud.sql`), keeping Admin difficulty policy ownership exclusive (`009`/`012` §4.1).
  - `packageReference` supports both the 4 canonical `012` design-package contexts (`PKG-COUPLE-SILVER`, `PKG-SIGNATURE-BRASS`, `PKG-SILVER-CLAY`, `PKG-WAX-CASTING`) and published `003.2` workshop packages via `WorkshopOperationsFacade.listPublishedPackages()` (non-blocking `stalePackageWarning` if a `003.2` package is later unpublished).
  - Pessimistic `UPDATING` edit lock (canonical decimal MySQL `accountId`, no TTL), header-authenticated `fetch` SSE streaming (`Authorization: Bearer`, zero query-string token), 30s periodic auto-save + per-user `localStorage` fallback, `SharedMediaFacade.upload(...)` (non-transactional UUID `Idempotency-Key` prior to `attachOwned` separating `model-draft:<modelCode>` vs `model:<modelCode>`), `IdentityGateFilter` + `SecurityConfiguration` allowlisting with 7-day HTTP cache on `/api/v1/workshop-design-models/*/image`, and retirement of FE `suggestedModels.js` + `MOD-WS-TRON-TRON-LAZER` hardcoded exclusion.
- **Pre-coding DB number check**: Verify applied `flyway_schema_history` after `016` (`V217`) before finalizing `V218__ring_model_manager_crud.sql` (no fabricated mock UUIDs on unseeded DBs).

---

## Revision 2026-12-12 — Manager Difficulty-Tier Recommendation Mapping & Model Detachment (`T041a`)

- **Decision state:** **APPROVED FOR IMPLEMENTATION of `T041a`**.
- **Approved by (Tech Lead):** **Phan Sơn**
- **Approval date:** `2026-12-12`
- **Design revision** (SHA-256 prefixes):
  - `ppswbs-spec/features/012-workshop-ring-design-configuration/spec.md` (`d49e5aca0c0d6d61`)
  - `ppswbs-spec/features/012-workshop-ring-design-configuration/formula.md` (`8109854a2873d8ea`)
  - `ppswbs-spec/features/012-workshop-ring-design-configuration/data-model.md` (`e8276fef8372f511`)
  - `ppswbs-spec/features/012-workshop-ring-design-configuration/plan.md` (`4feda03b761772d7`)
  - `ppswbs-spec/features/012-workshop-ring-design-configuration/tasks.md` (`e4efc46ee399c3bc`)
  - `ppswbs-spec/features/012-workshop-ring-design-configuration/contracts/admin-ring-difficulty.openapi.yaml` (`4d2896f56f8a959c`)
  - `ppswbs-spec/features/012-workshop-ring-design-configuration/contracts/manager-ring-models.openapi.yaml` (`1633bdb45198af97`)
  - `ppswbs-spec/features/012-workshop-ring-design-configuration/contracts/workshop-ring-design.openapi.yaml` (`53a17bb80af8de02`)
  - `ppswbs-spec/features/012-workshop-ring-design-configuration/design/architecture.md` (`3681d7ac7cc19cee`)
  - `ppswbs-spec/features/012-workshop-ring-design-configuration/design/workflows.md` (`6243990d0a4bb669`)
  - `ppswbs-spec/features/012-workshop-ring-design-configuration/design/ui-flow.md` (`91945d5a814b9bae`)
- **Approved scope & key decisions**:
  - Retire `packageReference` (1-Model-to-1-Package) on `ring_catalogue_models` via append-only column drop; suggested models are 2D presets only.
  - Retire Admin `waxAbove` / `silverClayGemstonesAbove` and hardcoded Copper/Steel `NO_COMPATIBLE_PACKAGE` / S999 overrides.
  - Manager maps all 4 craftable tiers (`EASY`, `MEDIUM`, `HARD`, `VERY_HARD`) 1-to-1 to published `003.2` packages via `GET/PUT /api/v1/manager/workshop-ring-difficulty-recommendations` (all 4 non-null required on `PUT`, last-write-wins with `Idempotency-Key`, alignment confirmation popup on UI, `stalePackageWarning` on unpublish); `TOO_RISKY` remains unmapped.
  - Customer saved designs resolve recommendation dynamically from `difficultyLevel` using `003.2` package `description` (fallback to `/workshops` if unmapped or unpublished).

---

## Revision 2026-12-12 (Delta) — 3D Suggested Ring Models & Tabbed Entry (`T041b`)

- **Decision state:** **APPROVED FOR IMPLEMENTATION of `T041b`** (supersedes the `2D-only` suggested-model restriction in `T041a`).
- **Approved by (Tech Lead):** **Phan Sơn**
- **Approval date:** `2026-12-12`
- **Design revision** (SHA-256 prefixes):
  - `ppswbs-spec/features/012-workshop-ring-design-configuration/spec.md` (`1bc52638c28033f4`)
  - `ppswbs-spec/features/012-workshop-ring-design-configuration/data-model.md` (`8be5167f48939ad3`)
  - `ppswbs-spec/features/012-workshop-ring-design-configuration/plan.md` (`4a5f5bc2685b3a3d`)
  - `ppswbs-spec/features/012-workshop-ring-design-configuration/tasks.md` (`fb70ced85ead9775`)
  - `ppswbs-spec/features/012-workshop-ring-design-configuration/contracts/manager-ring-models.openapi.yaml` (`60ee649f1b851d58`)
  - `ppswbs-spec/features/012-workshop-ring-design-configuration/contracts/workshop-ring-design.openapi.yaml` (`a2eef146847037d6`)
  - `ppswbs-spec/features/012-workshop-ring-design-configuration/design/architecture.md` (`902800d52ffcd79f`)
  - `ppswbs-spec/features/012-workshop-ring-design-configuration/design/workflows.md` (`8c09a2760ef1790b`)
  - `ppswbs-spec/features/012-workshop-ring-design-configuration/design/ui-flow.md` (`cd24025086693abb`)
- **Approved scope & key decisions**:
  - Add immutable `renderMode` (`2D` | `3D`) and `default3dConfig` (`sectorCount` `1..8`, `sectors[]` with locked `1.8mm`/`3.5mm`, `gemstones3d[]` `≤ 10` and `≥ 5.0 mm` spacing) to `ring_catalogue_models`, OpenAPI contracts, and Manager CRUD (`T041b`).
  - Customer `/design/rings` uses 3 tabs (`Chọn mẫu nhẫn gợi ý` with `Mẫu 2D` / `Mẫu 3D` sub-tabs, `2D Design`, `3D Design`) synced with URL/query and deep-links; Guests may preview `Mẫu 3D` locally, while `PUBLISHED_MODEL` hydration into `/design/rings/configure-3d` is enabled for `3D` models with cross-mode `2D`↔`3D` hydration blocked on both FE and BE (`422`).
  - Manager `/catalogue-management/ring-models` uses 2 tabs (`Mẫu 2D` / `Mẫu 3D`) sharing the 4-tier mapping panel; `Mẫu 3D` embeds a dedicated 3D Configurator copy, evaluates via `RingDifficultyPolicyEvaluator` 3D pipeline, enforces 3D structural/geometric rules on every Create/Update (including Draft `isActive = false`), and auto-captures the WebGL canvas thumbnail on explicit Save (`503`/capture failure rejects `isActive = true` without keeping a stale `imageMediaId`, while allowing Draft save with warning). No fake 3D seed rows in Flyway.
