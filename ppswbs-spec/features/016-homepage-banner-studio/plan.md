# Implementation Plan: Homepage Banner Studio

**Date created**: 2026-12-05
**Date updated**: 2026-12-08
**Author**: Phan Sơn
**Last updated by**: Phan Sơn

**Branch**: `016-homepage-banner-studio` (spec only; no git branch was created for it) | **Spec**: [spec.md](spec.md)

**Input**: Feature specification from `ppswbs-spec/features/016-homepage-banner-studio/spec.md`

**Status**: `APPROVED FOR IMPLEMENTATION` — Tech Lead Phan Sơn approved on 2026-12-08 in [approval.md](approval.md).

## Summary

Deliver a full-stack **Homepage Banner Studio** allowing an active Manager (on `≥ 768px` viewports) to author, preview across Laptop/Tablet/Phone, draft (creator-locked via `draftOwnerId`), discard, and publish `1..5` two-layer hero slides (`80vh`) for the public homepage, while replacing hardcoded `HERO_SLIDES_META` on `/` and `/home` with a 5-second splash loader (awaiting payload + Slide #1 image preload), 24-hour TTL `localStorage` cache with `404` auto-recovery, and 3-slide static fallback. Layer 1 images reuse `002-product-management`'s `SharedMediaFacade` (Cloudinary private objects streamed via public/authenticated backend endpoints).

## Technical Context

**Language/Version**: Java 21 / Spring Boot 3 (Spring Modulith) on backend; JavaScript / React 19 + Vite on frontend (matching existing stack).

**Primary Dependencies**: Existing only (`Spring Web`, `Spring Data JPA`, `Flyway`, `Bean Validation`, `Jackson`, `react-router`, shared `useHttp` client, `I18nProvider`). Reuse `productmanagement.facade.SharedMediaFacade`, `productmanagement.facade` product lookup, and `workshopoperations.facade` package lookup. No new external FE/BE libraries.

**Storage**: MySQL 8+ with Flyway append-only migration `V217__homepage_banner_studio.sql` (`homepage_banner_sets`, `homepage_banner_slides`, `homepage_banner_audit_events`); image binaries stored on Cloudinary via `SharedMediaFacade`; client-side `localStorage` cache (`24h` TTL) strictly for published homepage banner JSON.

**Testing**: JUnit 5 + MockMvc / MySQL integration tests + `ModulithArchitectureTests` on backend; Vitest + React Testing Library (`npm test` + `npm run build`) on frontend; Browser MCP E2E verification under `ppswbs-testing/` upon delivery.

**Target Platform**: Spring Boot REST backend + Vite/React SPA (`Phone ≤ 767px`, `Tablet 768px–1023px`, `Laptop ≥ 1024px`).

**Project Type**: Web application (separated React SPA frontend + Spring Boot Modulith backend).

**Performance Goals**: Homepage first-visit splash resolves within `≤ 5000ms` (API + Slide #1 image preload); returning visits within `24h` TTL open at `0ms` splash delay.

**Constraints**: Single creator-locked Draft (`draftOwnerId`), `1..5` active published slides, contiguous rectangular `≤ 8×8` Layer 2 regions without overlap, `fontSizePx` `12..72`, `#RRGGBB`, mandatory `vi`/`en` copy on populated blocks, allowlisted internal/published CTAs only, and zero impact on Size Guide, Auth banner, `og:image`, or Brand logo.

**Scale/Scope**: 1 singleton Published set (`1..5` slides) + 1 optional singleton Draft set (`0..5` slides), 1 new Manager screen (`system/banners`), and homepage hero replacement in `features/landing/HomePage.jsx`.

## Constitution Check

*Gate before Phase 0 research and re-checked after Phase 1 design.*

| Principle | Status | Note |
| --- | --- | --- |
| I. Spring Modulith modular monolith, one-way dependencies, facades only | Pass | New module `features.homepagebanners` owns all banner tables/repositories and calls only exported facades (`productmanagement.facade`, `workshopoperations.facade`). |
| I. Append-only Flyway migrations, no raw SQL | Pass | Append-only `V217__homepage_banner_studio.sql` via JPA/Spring Data. |
| II. Firebase identity + MySQL server-side authorization | Pass | `draftOwnerId` and `MANAGER` role verified server-side on every `/api/v1/banner-management/**` call; Draft media stays private. |
| III. Versioned REST, plural kebab-case, DTOs, Bean Validation, typed errors | Pass | `/api/v1/homepage-banners/**` & `/api/v1/banner-management/**` defined in `contracts/homepage-banner-studio.openapi.yaml`. |
| III. Frontend vertical slice (`JavaScript/JSX`), boundary mapping, no unapproved global cache | Pass (Explicit Exception) | Slice `src/features/homepage-banners/` in JS/JSX; `localStorage` 24h TTL cache is explicitly scoped, bounded, hard-reload bypassable, and self-recovers on `404` ([research.md](research.md#d-03-homepage-first-load-splash-24h-ttl-cache--recovery)). |
| IV. Evidence-based verification (`ModulithArchitectureTests`, migration, FE/BE tests) | Pass | Covered in [quickstart.md](quickstart.md) and `tasks.md`. |
| V. Simplicity & explicit decisions | Pass | No new frameworks/libraries; all 17 requirements clarified prior to planning. |

## Project Structure

### Documentation (this feature)

```text
ppswbs-spec/features/016-homepage-banner-studio/
├── spec.md                                      # Clarified feature specification
├── checklists/requirements.md                   # Spec quality checklist (16/16 pass)
├── plan.md                                      # This file
├── research.md                                  # Phase 0 architecture & media/cache research
├── data-model.md                                # Phase 1 schema & invariants
├── quickstart.md                                # Phase 1 end-to-end validation guide
├── contracts/
│   └── homepage-banner-studio.openapi.yaml      # Phase 1 REST contract (proposed)
├── design/                                      # Full-stack design pack ($feature-design)
│   ├── architecture.md
│   ├── workflows.md
│   ├── ui-flow.md
│   └── readiness-review.md
└── tasks.md                                     # Phase 2 dependency-ordered tasks ($speckit-tasks)
```

### Source Code (repository root)

```text
ppswbs_backend/src/main/java/edu/fpt/sep490_g22/ppswbs_backend/features/
├── homepagebanners/                             # [proposed] new Spring Modulith module
│   ├── controller/                              # PublicHomepageBannerController, BannerManagementController
│   ├── dto/                                     # BannerStudioDtos, PublicBannerDtos
│   ├── dao/                                     # HomepageBannerSetRepository, HomepageBannerSlideRepository, HomepageBannerAuditRepository
│   ├── entity/                                  # HomepageBannerSet, HomepageBannerSlide, HomepageBannerAuditEvent
│   ├── facade/                                  # PublicHomepageBannerFacade (if needed)
│   └── service/                                 # BannerStudioService, PublicBannerQueryService, BannerValidationService
└── resources/db/migration/
    └── V217__homepage_banner_studio.sql         # [proposed] append-only DDL

ppswbs_frontend/src/
├── features/homepage-banners/                   # [proposed] new vertical slice (JS/JSX)
│   ├── api/                                     # bannerStudioApi.js, useBannerApi.js
│   ├── application/                             # useBannerStudio.js, useHomepageBanners.js, bannerCache.js
│   ├── domain/                                  # gridRules.js, ctaAllowlist.js, defaultFallbackSlides.js
│   ├── ui/                                      # BannerStudioPage.jsx, Layer2GridEditor.jsx, SlidePreviewFrame.jsx, HomepageSplashGate.jsx, BannerCarousel.jsx, messages.js
│   ├── routes.jsx                               # Manager route `/operations/banners` (masked to /404 for non-Manager)
│   └── tests/                                   # Vitest unit & component tests
└── features/landing/HomePage.jsx                # [existing -> update] consume HomepageSplashGate + BannerCarousel
```

**Structure Decision**: Create an isolated Spring Modulith feature `homepagebanners` on backend and vertical slice `src/features/homepage-banners/` on frontend. Expose only exported facade additions (if `productmanagement` / `workshopoperations` need a lightweight active-item summary read for the CTA allowlist picker) without creating bidirectional dependencies.

## Complexity Tracking

| Exception / Complexity | Why Needed | Simpler Alternative Rejected Because |
| --- | --- | --- |
| Explicit 24h TTL `localStorage` cache on homepage banner payload (Constitution §III) | Business requirement: avoid repeating the 5-second full-screen splash loader for returning visitors within 24h | Uncached fetch on every visit forces the splash screen on every reload; indefinite `localStorage` without TTL/recovery causes `404` broken banners after Cloudinary 30-day orphan cleanup |
| Cross-feature read-only lookup for CTA allowlist (`002`, `003.2`) | Prevent external links and broken CTAs when products/packages are unpublished | Static hardcoded route list cannot link specific published products or workshop packages |
