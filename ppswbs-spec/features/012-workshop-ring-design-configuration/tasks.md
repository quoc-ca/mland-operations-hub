# Feature-012 Tasks: Workshop Ring Design Configuration

**Date created**: 2026-11-08
**Date updated**: 2026-12-08
**Author**: Ngô Tiến Đạt
**Last updated by**: Phan Sơn

> Superseding baseline 2026-11-22: booking attachment and the Feature-003
> facade are retired. Current implementation tasks end at saved-design
> recommendation and Feature-013 consultation handoff.

> Actor rebaseline 2026-11-25: Guest access is limited to local preview. Guest
> session persistence, Guest save, Guest evaluation and Guest design history are
> retired. Member authentication is required for all server commands and
> persisted design data; older Guest-session tasks are historical only.

## Phase 0 — Baseline and Decisions

## Phase 4 — 2026-11-22 change request: saved recommendation and custom reference

- [ ] Remove current booking attachment endpoint/facade from the implementation
  path; preserve legacy rows as read-only compatibility data.
- [ ] Add `SAVED` lifecycle semantics and separate technical evaluation from
  human approval terminology.
- [ ] Add catalogue-backed recommendation projection for Signature Silver/Brass,
  Silver Clay and Wax Casting.
- [ ] Preserve Explore workshops and make recommendation non-blocking.
- [ ] Allow Feature-004 to snapshot any owner-visible design state.
- [ ] Add the saved-design consultation entry point for Guest and Member.
- [ ] Retire or supersede booking-attachment tests and add recommendation/state
  regression scenarios.

- [x] Read and apply `ppswbs-spec/AGENT.md`, constitution and design kit.
- [x] Confirm Feature-012 boundary: Guest and Member workshop ring configuration; advisory price & difficulty scoring only; no direct booking/payment side effects.
- [x] Confirm separation of duties: Feature-012 owns `ring_designs` and `guest_design_sessions`; Feature-003 consumes validated design snapshots via `WorkshopRingDesignFacade`.
- [x] Record approval in `approval.md` (Tech Lead approval on 2026-11-09).

## Phase 1 — Specification and Data Model

- [x] Finalize `spec.md` with 5 core flows (Entry, Live 2D SVG preview, Save & Evaluate, Branch Compatibility Recovery, Session Expiry & Member History).
- [x] Define `data-model.md` with row-per-version `ring_designs` schema, `guest_design_sessions` schema, SHA-256 session digests, and JSON component snapshots.
- [x] Verify Flyway migration history: allocate and implement `V110__workshop_ring_design_configuration.sql` after `V109`.
- [x] Define 20-minute inactivity TTL for Guest sessions with `@Scheduled` purge job.
- [x] Define version locking via `If-Match-Version` and command idempotency via `Idempotency-Key`.

## Phase 2 — API Contract and Facade Architecture

- [x] Author OpenAPI contract `contracts/workshop-ring-design.openapi.yaml` (0.2.0-review).
- [x] Implement backend Spring Modulith module `features.ringdesignconfiguration`.
- [x] Implement DTO layer: `DesignOptionsResponseDto`, `CreateDesignRequest`, `SaveDesignVersionRequest`, `DesignResponseDto`, `AttachDesignRequestDto`, `BookingDesignSnapshotDto`.
- [x] Implement DAO layer: `RingDesignRepository`, `GuestDesignSessionRepository`, `RingCatalogueModelRepository`, `RingDesignIdempotencyRecordRepository`.
- [x] Implement service layer: `WorkshopRingDesignApplicationService`, `GuestDesignSessionService`, `RingDesignIdempotencyService`.
- [x] Implement rule engine & port: `DesignOptionRulesPort`, `ManagerDesignRuleAdapter`.
- [x] Implement controller layer: `WorkshopRingDesignController`, `WorkshopDesignOptionsController`, `WorkshopRingDesignExceptionHandler` with `@Order(HIGHEST_PRECEDENCE)`.
- [x] Implement inter-module integration facade: `WorkshopRingDesignFacade` and `WorkshopRingDesignFacadeImpl`.

## Phase 3 — Frontend Delivery

- [x] T001 Implement API adapter `workshopRingDesignApi.js` with headers `X-Guest-Design-Session`, `If-Match-Version`, and `Idempotency-Key`.
- [x] T002 Implement command hook `useWorkshopDesignCommand.js` with automatic session storage.
- [x] T003 Implement draft state hook `useWorkshopDesignDraft.js` with reactive 2D SVG model derivation.
- [x] T004 Implement bilingual messages dictionary `messages.js` (VI/EN).
- [x] T005 Implement `RingDesignEntryPage.jsx` (Model catalogue vs Blank canvas entry).
- [x] T006 Implement `RingModelSelectionPage.jsx` (Catalogue model selection).
- [x] T007 Implement `RingConfigurationPage.jsx` (5 parameter sections, live 2D SVG preview, reactive price summary, advisory disclaimer).
- [x] T008 Implement `RingPreview.jsx` (Dynamic SVG rendering for material textures, bands, gemstones, milgrain, engravings).
- [x] T009 Implement `DesignEvaluationPage.jsx` (Technical evaluation results, difficulty score, version history, archive action, booking transition).
- [x] T010 Implement `BranchCompatibilityPage.jsx` (Branch capability limitation recovery).
- [x] T011 Implement `MemberDesignHistoryPage.jsx` (Member design history and ownership list).
- [x] T012 Register routes in `routes.jsx` and mount in application router.
- [x] T013 Connect Feature-012 evaluation handoff to `WorkshopBookingPage.jsx` via `/workshops/:packageId/book?designId=...`.

## Phase 4 — Verification Evidence

- [x] Backend integration test suite: 25/25 tests passed (100%) (`GuestDesignSessionServiceTest`, `ManagerDesignRuleAdapterTest`, `WorkshopRingDesignApplicationServiceTest`, `WorkshopRingDesignControllerMockMvcTest`).
- [x] Frontend Vitest suite: 32/32 tests passed (100%) (`workshopRingDesignApi.test.js`, `designDomain.test.js`, `screens.test.jsx`).
- [x] Spring Modulith Architecture verification: 5/5 tests passed (100%).
- [x] E2E-012-001 (Model or Blank Entry): PASS with JPEG screenshot evidence.
- [x] E2E-012-002 (Live Ring Configuration): PASS with JPEG screenshot evidence.
- [x] E2E-012-003 (Save, Evaluate & Versioning): PASS with JPEG screenshot evidence (Re-tested and verified).
- [x] E2E-012-004 (Branch Compatibility Recovery): PASS with JPEG screenshot evidence.
- [x] E2E-012-005 (Guest Expiry 20-min branch): PASS with JPEG screenshot evidence (HTTP 401 `DESIGN_SESSION_EXPIRED`).
- [x] BUG-E2E-0004 resolved and closed in `ppswbs-testing/BUG-LOG.md`.

## Phase 6 — Materials, Sizes 6-29, Catalogue Models & Dual-View Sliders

- [x] T014 Implement migration `V120__ring_design_copper_steel_and_models.sql` (Deactivate Gold, add Copper & Stainless Steel 316L, expand models to 12).
- [x] T015 Expand backend size range to sizes 6-29 in `ManagerDesignRuleAdapter.java`.
- [x] T016 Add perimeter calculation in mm ($P = \text{size} + 40\text{mm}$) and update UI size selector pills.
- [x] T017 Implement Dual View SVG (Top View and Side View) in `RingPreview.jsx`.
- [x] T018 Add thickness slider (1.0 - 3.0mm) and band width slider (1.5 - 6.0mm) with synchronized preview update.
- [x] T019 Update Navbar with direct link for workshop ring design discoverability.

## Phase 7 — Multi-Gemstone Stepper & Constrained Circular Drag-and-Drop

- [x] T020 Implement stepper controls `[-] {count} [+]` on gemstone cards with unit price & subtotal.
- [x] T021 Support multiple gemstone instances per type up to `maxQuantity`.
- [x] T022 Implement drag-and-drop on Top View SVG preview strictly constrained to ring circle band ($R = 85\text{px}$) via polar projection $\theta = \text{atan2}(y - 135, x - 150)$.
- [x] T023 Synchronize prong settings and gemstone silhouettes on Side View SVG.
- [x] T024 Update design evaluation summary to format `${quantity}x ${label}`.
- [x] T025 Verify full Vitest suite (88/88 tests passed) and browser E2E test verification.

## Phase 8 — Release Gates

- [ ] Giai đoạn 1: Quản trị danh mục động cho Manager — chỉ các trường catalogue không ảnh hưởng độ khó. Mọi điểm/hệ số/ngưỡng và việc công bố bộ quy tắc thuộc Admin; FE-09 chỉ cung cấp hành trình UI Admin.
- [ ] Giai đoạn 2: Phê duyệt chính thức Revision Figma — Cập nhật mã revision Figma chính thức khi Tech Lead và UI Designer hoàn thiện rà soát giao diện visual.

## Phase 9 — Quota, preprocessing, preview and encoding correction

- [x] Update backend and frontend contract for aggregate gemstone quantity `<= 10`.
- [x] Add separate `TEXT <= 2`, `SYMBOL <= 2` and `CUSTOM_IMAGE <= 2` validation.
- [x] Add localized quota counters, disabled controls and boundary messages.
- [x] Add persisted image `contrast` and `sharpness` values (`0..100`, default `50`).
- [x] Restore image source/processed preview safely after saved-design reload.
- [x] Render all text, symbol and image engraving items in configurator and evaluation previews.
- [x] Remove preview dependence on the first text item or transient browser-only data URL.
- [x] Normalize Feature-012 message resources and SVG labels to UTF-8 with one active locale.
- [x] Add unit, component, integration and Browser MCP E2E scenarios E2E-012-007 through E2E-012-011.
- [x] Do not mark this phase complete until new execution evidence and screenshots exist.

## Phase 10 — Proposed Admin-only difficulty policy (2026-11-26)

The tasks below are unapproved implementation handoff work. Historical `[x]`
markers above do not prove this scope exists or passes verification.

- [ ] T026 Reconcile the complete Member-only Feature-012 and FE-09 revision, including general/package-filtered catalogue, Silver 925 3g advisory allowance, material-aware recommendation, customer/Admin OpenAPI, written Admin UI, DBR-36 retention and current Feature-013 handoff; obtain named Tech Lead approval of exact artifact revisions.
- [ ] T027 Design an append-only Flyway migration and upgrade path for the complete immutable policy, option-score entries, expiring preview-proof metadata, audit, historical evaluation metadata, nullable general-design package context and correction of four Copper/Steel model package associations; widen stored score precision and validate candidate totals against it. Seed the first policy from current catalogue scores and hardcoded coefficients/thresholds without editing applied migrations or rewriting saved designs.
- [ ] T028 Implement Feature-012 policy read, whole-candidate validation, required standard plus optional non-personal preview, exhaustive active-model impact, 15-minute server-side proof bound to policy/catalogue revisions and Admin-only publication with in-transaction model revalidation, expected-version concurrency, idempotency, atomic effective-pointer switch and minimized audit.
- [ ] T029 Remove difficulty fields from Manager catalogue write contracts and reject attempts to change them; return newly active unscored options as visible but disabled when no active model uses them. Guard model publication and referenced-option retirement so no active published model silently loses complete scoring or eligibility.
- [ ] T030 Make Member Save/Evaluate capture one policy version for score, level and material-compatible recommendation; evaluate every published-model default component/attachment, persist outputs in the immutable design snapshot and read historical results without current-policy recalculation. Support general designs without a selected package.
- [ ] T031 Replace frontend local difficulty classification and package-choice constants with server-returned metadata; remove `/10`, display full model-default scores, general catalogue, Copper/Steel consultation-only outcome, S925-to-S999 Silver Clay disclosure and Silver 925 excess-mass advisory amount.
- [ ] T032 Implement the FE-09 Admin UI tasks after the Feature-012 Admin API and visual contract are approved; see FE-09 `tasks.md`.
- [ ] T033 Specify authorization, invalid/incomplete policy, all-model publication guard, catalogue retirement race, disabled unscored option, standard/optional preview, proof bypass/expiry/mismatch, threshold equality, 3.5g Silver surcharge, material compatibility/disclosure, simultaneous publish, duplicate retry, outage, history and old/new evaluation scenarios; execute and record fresh unit/integration/E2E evidence under the testing persona. No historical pass marker satisfies this task.
- [ ] T034 Perform static cross-artifact and Modulith boundary review; verify the current migration baseline, route masking, API registration and source-to-task-to-scenario trace before handoff.

## Phase 2026-11-30 — Email Verification Gate (`APPROVED FOR IMPLEMENTATION T035–T036 — Tech Lead: Phan Sơn`)

- [ ] T035 Enforce `emailVerified == true` (`403 EMAIL_NOT_VERIFIED`) on Member design write endpoints in `ringdesignconfiguration` (`create`, `saveVersion`, `evaluate`, `archive`, `restore`, `attach-to-booking` if present) and add backend unit/integration tests.
- [ ] T036 Keep the Feature-012 configurator viewable for unverified Members, block action initiation (Save/Evaluate/Archive/Restore) with a verification-required notification, and handle `403 EMAIL_NOT_VERIFIED` in `ppswbs_frontend/src/features/ringdesignconfiguration/`.

## Phase 11 — Manager Suggested-Model CRUD (`2026-12-08` — Approved)

- [x] T037 Design approval gate (no Phase 11 code before Tech Lead approval): review `spec.md` §4.2, `data-model.md` §9, `contracts/manager-ring-models.openapi.yaml`, and `design/*` §10/W15–W17, and record Tech Lead approval in `ppswbs-spec/features/012-workshop-ring-design-configuration/approval.md`. *(Approved 2026-12-08 by Tech Lead Phan Sơn)*
- [ ] T038 Create append-only Flyway migration `ppswbs_backend/src/main/resources/db/migration/V220__ring_model_manager_crud.sql` adding `image_media_id` (`CHAR(36)`), `edit_status` (`IDLE|UPDATING`), `locked_by`, `locked_by_name`, `locked_at`, `pending_draft_json`, and `ring_catalogue_model_audit_events`; link matching `catalogue_media_objects` for legacy `img_url` rows or set `image_media_id = NULL` + `is_active = FALSE` when missing (no mock UUIDs); set `MOD-WS-TRON-TRON-LAZER` to `is_active = FALSE`.
- [ ] T039 Implement `RingModelSseService.java`, `RingCatalogueModelAuditEvent.java`, `RingCatalogueModelAuditRepository.java`, and `ManagerRingModelService.java` in `ppswbs_backend/src/main/java/.../features/ringdesignconfiguration/` enforcing `MANAGER` auth, `UPDATING` + `lockedBy` (canonical MySQL `accountId`, no TTL), `pending_draft_json` draft storage, `012` component & Admin-policy activation guards (size `8`, `1.8mm`/`3.5mm`; Commit Save re-evaluates latest policy while §4.1 Admin preview inspects committed state), non-transactional `SharedMediaFacade.upload` (UUID `Idempotency-Key`) + transactional `attachOwned` separating `model-draft:<modelCode>` vs `model:<modelCode>` and `release`, and hard-delete reference check (no `packageReference` on suggested models).
- [ ] T040 Implement `ManagerRingModelController.java` and DTOs matching `contracts/manager-ring-models.openapi.yaml` (CRUD, `/edit-lock`, `/draft`, `/events` SSE via `Authorization: Bearer` header, `/media-uploads` via `SharedMediaFacade.upload`, `/media/{mediaId}` `Cache-Control: no-store`, and public `/api/v1/workshop-design-models/{modelCode}/image` with `Cache-Control: public, max-age=604800`), register public `/api/v1/workshop-design-models/*/image` in BOTH `SecurityConfiguration` and `IdentityGateFilter.isPublicRoute`, and add unit, SSE, lock-conflict (`409`), and MockMvc integration tests.
- [ ] T041 Implement `managerRingModelApi.js`, `useManagerRingModels.js` (`fetch` ReadableStream SSE lock sync using `Authorization` header with reconnect backoff — no query-string token, 30s periodic auto-save + per-user `localStorage` working fallback, `beforeunload` prompt, `stalePackageWarning` notice), `RingModelImage.jsx`, and `ManagerRingModelsPage.jsx`, registering `/catalogue-management/ring-models` directly in `ringdesignconfiguration/routes.jsx` → `src/app/router.jsx` (Manager-only guard masked to `/404` for non-Managers, zero cross-feature import from `product-management`).
- [ ] T041a **(2026-12-12 Spec Update — BE/Migration + FE Completion)**:
  - **BE & Migration**: Add append-only Flyway migration dropping `ring_catalogue_models.package_reference`, retiring `wax_above` and `silver_clay_gemstones_above` from Admin policy inputs, and creating `ring_difficulty_tier_recommendations` + `ring_difficulty_tier_recommendation_audit`; update `CreateRingModelRequest`, `UpdateRingModelRequest`, `ManagerRingModelService`, `AdminRingDifficultyService`, and `RingDifficultyPolicyEvaluator` to remove model `packageReference`, `waxAbove`, `silverClayGemstonesAbove`, and Copper/Steel `NO_COMPATIBLE_PACKAGE`, enforcing all 4 craftable tiers non-null on `PUT` (last-write-wins with `Idempotency-Key`) and resolving recommendations dynamically (using `003.2` package `description`) via `ManagerDifficultyTierRecommendationService`.
  - **FE**: (1) Add a dedicated copy of the 2D Blank Configurator UI (live SVG preview, material, shape, default gemstones/attachments) inside `ManagerRingModelsPage.jsx` without modifying `RingConfigurationPage.jsx`, while hiding/locking size (`8`), thickness (`1.8mm`), band width (`3.5mm`), and engraving; (2) remove `packageReference` from Manager model Create/Edit forms and add the 4-tier (`EASY`, `MEDIUM`, `HARD`, `VERY_HARD`) workshop recommendation mapping panel populated from `GET /api/v1/workshop-packages` (`PUBLISHED` `003.2` packages, all 4 required on save, `stalePackageWarning`, plus an alignment confirmation popup notification before editing), and add `description` in Create form; (3) switch customer ring design in `routes.jsx`, `useWorkshopDesignOptions.js`, `RingDesignEntryPage.jsx`, `RingModelSelectionPage.jsx`, `RingConfigurationPage.jsx`, `RingConfiguration3DPage.jsx`, and `DesignEvaluationPage.jsx` to the single package-free `/design/rings/*` flow (3 entry options: 2D suggested models / 2D from blank / 3D freestyle; redirect legacy `/workshops/:packageReference/design*` to `/design/rings`) and update `DesignEvaluationPage.jsx` to render dynamic `TIER_MAPPED` / `NO_MAPPED_PACKAGE` / `TOO_RISKY` outcomes using `003.2` package `description` without hardcoded `PKG-*` fallbacks; (4) remove `waxAbove` and `silverClayGemstonesAbove` inputs from `RingDifficultyPolicyPage.jsx` (`admin-ring-difficulty`); (5) fix `RingModelImage.jsx` to support `style`/`className` (`96x96` preview, loading & error fallback), disable Save/Create while `uploading`, and surface localized `vi`/`en` `503` Cloudinary errors; (6) label suggested models explicitly as `2D-only` on Manager, Entry, and Selection screens and block forwarding suggested models to `/configure-3d` *(superseded by `T041b`: `2D`/`3D` badges and 3D model hydration)*.
- [ ] T041b **(2026-12-12 Proposed — 3D Suggested Ring Models & Tabbed Entry)**:
  - **BE & Migration**: Add append-only migration adding `render_mode` (`'2D'` default, immutable) and `default_3d_config_json` (`JSON`, nullable) to `ring_catalogue_models` (no fake 3D seed rows); update `CreateRingModelRequest`, `UpdateRingModelRequest`, `ManagerRingModelDto`, `DesignOptionsResponse.models[]`, `ManagerRingModelService`, and `WorkshopRingDesignApplicationService` to support optional `?renderMode=2D|3D` filtering, immutable `renderMode` on models, 3D preset validation (`sectorCount` `1..8`, locked `1.8mm`/`3.5mm` per sector, `RingSurfaceMath3d` `>= 5.0mm` gemstone spacing, `PROFILE_3D`/`TEXTURE_3D`/`multiSectorBonus` scoring), and strict `renderMode` parity check on `PUBLISHED_MODEL` design creation (`422` on cross-mode mismatch).
  - **FE**: (1) Update Customer `/design/rings` to 3 tabs (`Chọn mẫu nhẫn gợi ý` with 2 sub-tabs `Mẫu 2D` and `Mẫu 3D` showing empty state when 0 active 3D models, `2D Design`, `3D Design`) synced with URL/query while keeping deep-links (`/design/rings/configure`, `/design/rings/configure-3d`, `/design/rings/:designId`); (2) enable `PUBLISHED_MODEL` hydration of `3D` suggested models into `RingConfiguration3DPage` with full customer customization freedom and block cross-mode hydration; (3) split `ManagerRingModelsPage.jsx` into 2 tabs (`Mẫu 2D` / `Mẫu 3D`) beneath the shared 4-tier mapping panel, embedding a dedicated 3D Configurator copy (size `8`, `1.8mm`, `3.5mm` locked, engraving hidden) with WebGL canvas auto-capture on explicit Save (`Create`/`Update`), 30s JSON-only auto-save draft, and `503` Draft fallback warning banner while blocking activation.
- [ ] T042 Retire static fallback `SUGGESTED_RING_MODELS` (`ppswbs_frontend/src/features/ringdesignconfiguration/domain/suggestedModels.js`) and remove hardcoded `MOD-WS-TRON-TRON-LAZER` exclusion from `useWorkshopDesignOptions.js` so `/api/v1/workshop-design-options` is the sole model source of truth.
- [ ] T043 Add Vitest tests for `ManagerRingModelsPage.jsx`, SSE lock state transitions, activation validation feedback, and retirement of `suggestedModels.js` in `ppswbs_frontend/src/features/ringdesignconfiguration/tests/`.
- [ ] T044 Run `ModulithArchitectureTests`, empty-DB Flyway migration check (`V220`), `npm test`, and `npm run build`, then hand off Manager model CRUD E2E scenarios to `ppswbs-testing/`.

## Phase 12 — Interactive 3D Configurator & 2D Parity Integration (2026-12-08 — Approved)

- [x] T045 Update Feature-012 specs, formulas, data model, OpenAPI contracts (`workshop-ring-design.openapi.yaml`, `admin-ring-difficulty.openapi.yaml`), and `frontend-handoff.md` for `renderMode: '3D'`.
- [x] T046 Create append-only Flyway migration `V221__ring_3d_configuration_and_policy_scores.sql` adding `multi_sector_bonus` and seeding policy `'2026.12-v2.0'` with `PROFILE_3D` (6) & `TEXTURE_3D` (7 incl. `ball-peen`).
- [x] T047 Implement `RingSurfaceMath3d.java`, extend `OptionScoreKind`, `RingDifficultyPolicyVersion`, Policy DTOs, `AdminRingDifficultyService`, `SaveDesignVersionRequest`, `ManagerDesignRuleAdapter`, `WorkshopRingDesignApplicationService`, and `WorkshopRingDesignFacadeImpl` (`toConsultationOption`, `getTechnicalProjection`).
- [x] T048 Add backend tests (`RingSurfaceMath3dTest`, `RingDesign3dRuleAndFacadeTest`, `RingDesign3dIntegrationTest`, `WorkshopRingDesign3dServiceUnitTest`) covering 3D mass, `multiSectorBonus`, `5.0 mm` spacing, `OUTER_BAND` engraving clearance, and `2D` non-regression.
- [x] T049 Install `three@^0.174.0` in `ppswbs_frontend` and build `engine3d/` (`profiles3d.js`, `ringGeometry3d.js`, `proceduralTextures3d.js`, `attachments3d.js`, `engraving3d.js`, `gemstones3d.js`, `RingSceneManager3d.js`).
- [x] T050 Implement `RingConfiguration3DPage.jsx`, `ui/threed/*` components, `designDraft.js`/`designPreview.js` 3D extensions, `/configure-3d` routes, 3-card `RingDesignEntryPage.jsx`, and update `DesignEvaluationPage.jsx` & `MemberDesignHistoryPage.jsx`.
- [x] T051 Update `admin-ring-difficulty` UI (`OPTION_KINDS`, `multiSectorBonus`, `policyValidation.js`, `RingDifficultyPolicyPage.jsx`, `messages.js`).
- [x] T052 Update downstream Feature-004 (`Design3dDetailModal.jsx`, `DesignWorkspacePage.jsx`, `DesignDetailPage.jsx`, `CustomOrderDetailPage.jsx`) and Feature-013 (`AttachedRingHoverRecap.jsx`) for `'3D'` snapshots.
- [x] T053 Add Vitest suites (`engine3d.test.js`, `screens3d.test.jsx`) & `npm run build` + complete 4-layer QA (Unit Tests `UTC-012-004..008`, Integration Tests `ITC-012-004..005`, E2E `E2E-012-027..032`, Strict Mock UAT `E2E-UAT-004`).

## Phase 13 — Member 2D/3D Cloudinary Image Storage Standardization (2026-12-11)

- [x] T054 Update `012-workshop-ring-design-configuration` specs (`spec.md`, `data-model.md`, `plan.md`, `tasks.md`) for Cloudinary storage via `SharedMediaFacade`.
- [ ] T055 Add `POST /api/v1/workshop-designs/media` & `GET /api/v1/workshop-designs/media/{mediaId}` (Owner/Staff/Manager) in `WorkshopRingDesignController`, attach/release media in `WorkshopRingDesignApplicationService`, and reject new `data:image/...` in `ManagerDesignRuleAdapter` (`400`/`422`).
- [ ] T056 Refactor FE `RingSceneManager3d.js`, `LaserEngravingImageCropper.jsx`, `EngravingControls3D.jsx`, and `useRingDesignStudio` / `designDraftCodec` to upload blobs to `/api/v1/workshop-designs/media`, verify `004`/`013` dual-read rendering, and handle `503` in `vi`/`en`.
- [ ] T057 Add/update backend & Vitest tests plus `browsermcp` E2E verification (`E2E-012-CLOUDINARY-01`, `E2E-CLOUD-FAIL-503`) and DB persistence check.


