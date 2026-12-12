# Quickstart Validation Guide: Homepage Banner Studio (016)

**Date created**: 2026-12-05
**Date updated**: 2026-12-05
**Author**: Phan Sơn
**Last updated by**: Phan Sơn

**Prerequisites**: Feature-016 `approval.md` signed by Tech Lead, Flyway migration `V217__homepage_banner_studio.sql` applied, and `SharedMediaFacade` (Cloudinary) configured.

## 1. Automated Verification Targets (To run after implementation)

- Backend Modulith & Unit/Integration tests (`ppswbs_backend/`):
  - `mvn test -Dtest=ModulithArchitectureTests`
  - `mvn test -Dtest="*Banner*Test"`
- Frontend unit/component tests & build (`ppswbs_frontend/`):
  - `npm test -- src/features/homepage-banners/`
  - `npm run build`

## 2. End-to-End Validation Scenarios

1. **First-time Empty Draft & Static Fallback (`US2`, `FR-002`, `FR-010`)**:
   - Clear browser `localStorage` (`mland:homepage-banner:v1`) on a DB with `publishedRevision = 0`.
   - Open `/` → verify full-screen splash spinner renders, completes within `≤ 5s`, fades out to the 3 default static hero slides.
   - Sign in as **Manager A** on Laptop (`≥ 1024px`) and open `/operations/banners` (`system/banners`). Confirm Draft starts empty (`0` slides).
2. **Two-Layer Studio, Creator Lock & Overflow Guard (`US1`, `FR-004`–`FR-008`)**:
   - Manager A uploads primary image + optional phone image (`POST /api/v1/banner-management/media-uploads`), defines a `4×3` Layer 2 grid, selects contiguous rectangular cells, places Heading + Description + CTA Group (`fontSizePx` `12..72`, `#RRGGBB`), and saves Draft (`PUT /api/v1/banner-management/draft`).
   - Sign in as **Manager B** in another browser → open `/operations/banners` → confirm Manager B sees Manager A's Draft in read-only mode (`editableByCaller: false`) and cannot save, discard, or publish (`409 BANNER_DRAFT_LOCKED_BY_OTHER`).
   - Manager A verifies Laptop/Tablet/Phone previews; confirm Publish is rejected when English text is empty or when text overflows the `80vh` preview frame.
3. **Publish, Public Splash + Slide #1 Preload, 24h Cache & 404 Recovery (`US2`, `FR-010`, `FR-011`)**:
   - Manager A publishes 2 valid slides (`POST /api/v1/banner-management/draft/publish`).
   - Visitor with empty `localStorage` opens `/` → full-screen splash waits for payload + Slide #1 image preload (≤ 5s), displays checkmark, fades out, and caches payload with `24h` TTL.
   - Normal reload within `24h` skips splash (`0ms` wait).
   - Simulate `404` on cached `primaryImageUrl` → confirm cache invalidates and page recovers cleanly without a broken image.
4. **Stale CTA Safety & Access Masking (`US3`, `FR-001`, `FR-009`)**:
   - Unpublish a product referenced by Slide 1's CTA in `002` → visitor homepage hides that stale CTA button; Manager Studio shows `staleWarnings`.
   - Sign in as Staff/Admin/Member/Carrier → navigate directly to `/operations/banners` → confirm route masks to `/404` without data leak; API calls return `403`.
   - Open `/operations/banners` as Manager on Phone (`≤ 767px`) → confirm editing is disabled with a screen-size notice.
