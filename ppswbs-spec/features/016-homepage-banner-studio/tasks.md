# Tasks: Homepage Banner Studio (016)

**Date created**: 2026-12-05
**Date updated**: 2026-12-08
**Author**: Phan Sơn
**Last updated by**: Phan Sơn

**Input**: Design documents from `ppswbs-spec/features/016-homepage-banner-studio/`
**Prerequisites**: [plan.md](plan.md), [spec.md](spec.md), [research.md](research.md), [data-model.md](data-model.md), [contracts/homepage-banner-studio.openapi.yaml](contracts/homepage-banner-studio.openapi.yaml), [design/architecture.md](design/architecture.md), [design/workflows.md](design/workflows.md), [design/ui-flow.md](design/ui-flow.md)

**Organization**: Tasks are grouped by user story (`US1`, `US2`, `US3`) so each increment is independently implementable and testable. **All code tasks remain blocked until T001 (Tech Lead approval in `approval.md`) is completed.**

## Format: `[ID] [P?] [Story?] Description`

- **[P]**: Can run in parallel (different files, no dependencies on incomplete tasks)
- **[Story]**: `US1`, `US2`, or `US3` matching [spec.md](spec.md)

---

## Phase 1: Design Gate & Setup

- [x] T001 Design approval gate (no production code before completion): review `spec.md`, `plan.md`, `data-model.md`, `contracts/homepage-banner-studio.openapi.yaml`, `design/*`, and cross-feature facade additions on `002`/`003.2`/`014`, then obtain named Tech Lead approval recorded in `ppswbs-spec/features/016-homepage-banner-studio/approval.md`. *(Approved 2026-12-08 by Tech Lead Phan Sơn)*
- [ ] T002 [P] Create Spring Modulith package skeleton `ppswbs_backend/src/main/java/edu/fpt/sep490_g22/ppswbs_backend/features/homepagebanners/` (`package-info.java`, `controller/`, `dto/`, `dao/`, `entity/`, `service/`) per `design/architecture.md`.
- [ ] T003 [P] Create frontend vertical slice folders `ppswbs_frontend/src/features/homepage-banners/{api,application,domain,ui,tests}/` and `routes.jsx` per `design/architecture.md`.

---

## Phase 2: Foundational (Blocking Prerequisites)

- [ ] T004 Create append-only Flyway migration `ppswbs_backend/src/main/resources/db/migration/V217__homepage_banner_studio.sql` defining `homepage_banner_sets` (`workspace_role` unique in `{DRAFT, PUBLISHED}`, `version`, `draft_owner_id`, `draft_owner_name`, `published_revision`), `homepage_banner_slides` (`slide_key` CHAR(36), `display_order`, `is_active`, `primary_media_id`, `phone_media_id`, `scrim_opacity` 0..80, `layout_mode` in `{SHARED, PER_DEVICE}`, `grid_config_json` JSON, `content_json` JSON), and `homepage_banner_audit_events`.
- [ ] T005 [P] Implement JPA entities (`HomepageBannerSet.java`, `HomepageBannerSlide.java`, `HomepageBannerAuditEvent.java`) with `@Version` optimistic lock and Spring Data repositories in `ppswbs_backend/src/main/java/edu/fpt/sep490_g22/ppswbs_backend/features/homepagebanners/{entity,dao}/`.
- [ ] T006 [P] Extend `SharedMediaFacade` (`ppswbs_backend/.../productmanagement/facade/SharedMediaFacade.java`) with non-transactional `upload(String actorId, UUID commandId, String contentType, byte[] bytes)` delegating to `CatalogueMediaService.upload` (so `016` and `012` keep isolated upload endpoints with UUID `Idempotency-Key`), and add read-only `CatalogueSalesFacade.listPublishedProducts()` (`productmanagement/facade/`) and `WorkshopOperationsFacade.listPublishedPackages()` (`workshopoperations/facade/`) returning `{ id, name }` without exposing repositories.
- [ ] T007 Implement `BannerValidationService.java` in `ppswbs_backend/src/main/java/edu/fpt/sep490_g22/ppswbs_backend/features/homepagebanners/service/BannerValidationService.java` enforcing: grid `1..8 × 1..8`, contiguous rectangular disjoint regions, `<= 1` block per `{EYEBROW, HEADING, DESCRIPTION, CTA_GROUP}` (all optional), `fontSizePx` `12..72`, `colorHex` `^#[0-9A-Fa-f]{6}$`, `align` in `{left,center,right}`, `1..5` active slides on publish, mandatory `vi` and `en` non-blank copy on populated blocks, and allowlisted `PAGE|PRODUCT|WORKSHOP_PACKAGE` CTA targets.
- [ ] T008 Configure Spring Security public permit AND `IdentityGateFilter.isPublicRoute(...)` (`ppswbs_backend/.../accountmanagement/service/IdentityGateFilter.java`) for `GET /api/v1/homepage-banners` & `GET /api/v1/homepage-banners/media/*`, and Manager-only bearer auth for `/api/v1/banner-management/**` in `SecurityConfiguration.java` and `HomepageBannerExceptionHandler.java`.
- [ ] T009 [P] Implement `bannerStudioApi.js`, `useBannerApi.js`, `gridRules.js`, `ctaAllowlist.js`, and `messages.js` (`vi`/`en`) in `ppswbs_frontend/src/features/homepage-banners/` sending `Idempotency-Key` and `If-Match-Version` via shared `useHttp`.

**Checkpoint**: Database schema, validation rules, security, facades, and API client ready; US1/US2/US3 can proceed.

---

## Phase 3: User Story 1 - Author, Preview, and Publish Homepage Banner Slides (Priority: P1) 🎯 MVP

**Goal**: Manager authors 2-layer slides (`≤ 8×8` grid, optional phone image, custom styling, bilingual copy, allowlisted CTAs) in a creator-locked Draft, verifies 3-viewport previews without overflow, and publishes or discards Draft.

**Independent Test**: Sign in as Manager A on `≥ 768px`, upload primary/phone images, place non-overlapping rectangular Layer 2 regions, save Draft (verify Manager B sees read-only lock), preview Laptop/Tablet/Phone without overflow, and publish `1..5` slides.

- [ ] T010 [US1] Implement Draft/Publish/Discard & media ownership orchestration in `ppswbs_backend/src/main/java/edu/fpt/sep490_g22/ppswbs_backend/features/homepagebanners/service/BannerStudioService.java`: initialize empty Draft (`0` slides) when no publication exists, enforce creator lock `draftOwnerId` (`Long.toString()` MySQL `accountId`) + `@Version`, run `SharedMediaFacade.upload(...)` outside transaction before opening transaction for `SharedMediaFacade.attachOwned("homepagebanners", "DRAFT")`, stream authenticated Manager previews (`Cache-Control: no-store`), promote refs to `"PUBLISHED"` and release orphaned refs on Publish/Discard, and emit `HomepageBannerAuditEvent`.
- [ ] T011 [US1] Implement `BannerManagementController.java` and `BannerStudioDtos.java` in `ppswbs_backend/src/main/java/edu/fpt/sep490_g22/ppswbs_backend/features/homepagebanners/` matching `contracts/homepage-banner-studio.openapi.yaml` (`GET /studio`, `POST /media-uploads`, `GET /media/{mediaId}`, `PUT /draft`, `DELETE /draft`, `POST /draft/publish`) with `MANAGER` active role checks.
- [ ] T012 [P] [US1] Add backend unit & MockMvc integration tests for `BannerValidationService`, `BannerStudioService` (creator lock, version conflict, idempotency, media attach/release), and `BannerManagementController` in `ppswbs_backend/src/test/java/edu/fpt/sep490_g22/ppswbs_backend/features/homepagebanners/`.
- [ ] T013 [P] [US1] Implement `useBannerStudio.js` and `BannerMediaImage.jsx` (authenticated blob object URL preview with cleanup on unmount) in `ppswbs_frontend/src/features/homepage-banners/`.
- [ ] T014 [US1] Implement `Layer2GridEditor.jsx` in `ppswbs_frontend/src/features/homepage-banners/ui/Layer2GridEditor.jsx` supporting `1..8 × 1..8` grid ratio input, contiguous rectangular cell selection (blocking L-shapes/overlaps), optional block assignment (`EYEBROW|HEADING|DESCRIPTION|CTA_GROUP`), `fontSizePx` (`12..72`), `#RRGGBB` color picker, alignment, `PER_DEVICE` per-viewport (`laptop|tablet|phone`) `fontSizePx`/`align` overrides (`deviceStyleOverrides`), `vi`/`en` copy inputs, and allowlist CTA selector (fixed site theme: button 1 primary accent, button 2 secondary ghost).
- [ ] T015 [US1] Implement `SlidePreviewFrame.jsx` in `ppswbs_frontend/src/features/homepage-banners/ui/SlidePreviewFrame.jsx` rendering `80vh` aspect previews for Laptop (`≥ 1024px`), Tablet (`768px–1023px`), and Phone (`≤ 767px`), supporting `SHARED` (vertical reading-order stacking on Phone with proportional mobile font scaling) and `PER_DEVICE` modes (applying per-viewport grid + `deviceStyleOverrides`), optional Phone Layer 1 image fallback, and DOM overflow detection reporting per viewport.
- [ ] T016 [US1] Implement `BannerStudioPage.jsx` in `ppswbs_frontend/src/features/homepage-banners/ui/BannerStudioPage.jsx` (Draft workspace, creator-lock read-only banner, phone-viewport `≤ 767px` editing restriction notice, Publish blocked on preview overflow, Discard Draft confirmation, `beforeunload` dirty guard).
- [ ] T017 [P] [US1] Add Vitest tests for `gridRules.js`, `Layer2GridEditor.jsx`, `SlidePreviewFrame.jsx`, and `BannerStudioPage.jsx` in `ppswbs_frontend/src/features/homepage-banners/tests/`.

**Checkpoint**: Manager can author, preview, draft, discard, and publish homepage banners end-to-end.

---

## Phase 4: User Story 2 - Public Homepage Splash Loader, Cache & Fallback (Priority: P1)

**Goal**: Visitors on `/` and `/home` see a `≤ 5s` full-screen splash waiting for published banner payload + Slide #1 image preload, cache for `24h` TTL with `404` auto-recovery, and fall back to the 3 static slides on error/timeout.

**Independent Test**: Clear `localStorage`, load `/` (verify splash → Slide #1 preload → checkmark → fade-out → `24h` cache), reload within `24h` (verify `0ms` splash), inject `404` image error (verify cache invalidation & recovery), and simulate `> 5s` delay (verify 3 static slides).

- [ ] T018 [US2] Implement `PublicBannerQueryService.java` and `PublicHomepageBannerController.java` in `ppswbs_backend/src/main/java/edu/fpt/sep490_g22/ppswbs_backend/features/homepagebanners/` serving `GET /api/v1/homepage-banners` (returning `hasPublished=false` when never published, or `1..5` active slides with stale product/package CTAs omitted) and `GET /api/v1/homepage-banners/media/{mediaId}` (streaming only `"PUBLISHED"` media with `Cache-Control: public, max-age=604800` and `X-Content-Type-Options: nosniff`).
- [ ] T019 [P] [US2] Implement `defaultFallbackSlides.js`, `bannerCache.js` (`mland:homepage-banner:v1`, `24h` TTL, `?refreshBanner=1` query trigger, `invalidateBannerCache`), and `useHomepageBanners.js` (`5000ms` timeout gating API + Slide #1 `Image` preload, progressive render on slow Slide #1 if JSON arrived `< 5s`, fallback 3 slides on API error/timeout/404, `handleImageError` recovery) in `ppswbs_frontend/src/features/homepage-banners/`.
- [ ] T020 [US2] Implement `HomepageSplashGate.jsx` (full-screen spinner → checkmark → fade-out) and `BannerCarousel.jsx` (`1` slide hides arrows/dots/auto-loop; `2..5` slides use `10s` loop + arrows + dots; Phone uses `min-height: 80vh`; renders Layer 1 primary/phone images + scrim + Layer 2 grid/stacked blocks) and integrate into `ppswbs_frontend/src/features/landing/HomePage.jsx` (keeping `AuthPage`, `og:image`, `brand-logo.png`, and `bang-size.jpg` untouched).
- [ ] T021 [P] [US2] Add Vitest tests for `bannerCache.js`, `useHomepageBanners.js` (5s timeout, Slide #1 preload, 24h TTL hit/expiry, 404 recovery), `BannerCarousel.jsx` (1 vs 2+ slides), and Backend `PublicHomepageBannerControllerTest`.

**Checkpoint**: Public homepage delivers published banners with deterministic splash, 24h cache, and fallback.

---

## Phase 5: User Story 3 - Slide Ordering, Visibility, Stale CTAs & Access Masking (Priority: P2)

**Goal**: Support slide reordering, active toggling, slide deletion within `1..5` active guard, Studio stale-CTA warnings, and `/404` route masking for non-Manager actors.

**Independent Test**: Reorder and toggle visibility across 3 slides; confirm deleting/hiding the final active slide is blocked; verify stale CTA warnings appear in Studio after unpublishing a linked product; verify non-Manager direct access to `/operations/banners` masks to `/404`.

- [ ] T022 [US3] Implement slide reorder, visibility toggle, delete guard (`1 <= activeCount <= 5`), and Studio `staleWarnings` detection (checking linked `PRODUCT` / `WORKSHOP_PACKAGE` targets against `002`/`003.2` facades) across `BannerStudioService.java` and `BannerStudioPage.jsx`.
- [ ] T023 [US3] Register `/operations/banners` route in `ppswbs_frontend/src/features/homepage-banners/routes.jsx` and `ppswbs_frontend/src/app/router.jsx` with strict `MANAGER` role guard masking non-Manager authenticated users to `/404` before data fetch (syncing `system/banners` tab with `014-navigation-shell`).
- [ ] T024 [P] [US3] Add route-masking Vitest tests and backend stale-CTA / slide-limit tests across `ppswbs_frontend/src/features/homepage-banners/tests/` and `ppswbs_backend/src/test/.../homepagebanners/`.

---

## Phase 6: Polish & Cross-Cutting Verification

- [ ] T025 Run `ModulithArchitectureTests` in `ppswbs_backend/` to verify one-way dependencies (`homepagebanners` → `accountmanagement`, `productmanagement`, `workshopoperations`) and zero package boundary violations.
- [ ] T026 Run full frontend build & unit tests (`npm test`, `npm run build` in `ppswbs_frontend/`), empty-DB Flyway migration verification for `V217__homepage_banner_studio.sql`, and hand off `quickstart.md` E2E scenarios to `ppswbs-testing/` (`$e2e-test-specify`).

---

## Dependencies & Execution Order

- **Phase 1 (`T001`–`T003`)**: `T001` blocks all code tasks; `T002`, `T003` can run immediately after `T001` in parallel.
- **Phase 2 (`T004`–`T009`)**: `T004` blocks `T005`; `T005`, `T006`, `T009` run in parallel; `T007` and `T008` complete the foundation.
- **Phase 3 (`US1`, `T010`–`T017`)**: Depends on Phase 2; delivers complete Manager Studio MVP.
- **Phase 4 (`US2`, `T018`–`T021`)**: Depends on Phase 2 (and `T010` data structure); can run in parallel with Phase 3 UI tasks.
- **Phase 5 (`US3`, `T022`–`T024`)**: Depends on `T011`, `T016`, and `014` navigation alignment.
- **Phase 6 (`T025`–`T026`)**: Final cross-cutting verification and testing handoff.

## Implementation Strategy

- **MVP First**: Complete Phase 1–2 → Phase 3 (`US1`) + Phase 4 (`US2`) so Manager can publish banners and visitors receive them with splash/cache/fallback, then layer Phase 5 (`US3`) polish, stale-CTA warnings, and final Modulith/E2E verification.
