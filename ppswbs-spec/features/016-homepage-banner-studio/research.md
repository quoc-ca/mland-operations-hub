# Research: Homepage Banner Studio (016)

**Date created**: 2026-12-05
**Date updated**: 2026-12-08
**Author**: Phan Sơn
**Last updated by**: Phan Sơn

## D-01: Storage & Media Lifecycle Integration

- **Decision**: Reuse `productmanagement` `SharedMediaFacade` (Cloudinary `authenticated` private storage + `catalogue_media_objects` + `catalogue_media_references`) under owner module `"homepagebanners"`, and extend `SharedMediaFacade` with `upload(actorId, idempotencyKey, contentType, bytes)` (running non-transactionally outside any caller DB transaction with UUID `idempotencyKey`, matching `CatalogueMediaService.upload`) followed by transactional `attachOwned(actorId, "homepagebanners", "DRAFT", mediaId)`, while Published images are attached under `ownerRecordRef = "PUBLISHED"`.
- **Rationale**: Keeps `016`'s own upload endpoint boundary cleanly separated from `002` (same approach chosen for `012`), prevents `CatalogueMediaCleanupService`'s 24-hour unattached `STAGED` cleanup job from deleting Draft uploads, guarantees Draft-only images stay inaccessible on public endpoints, and matches `MediaReferenceService.attachOwnedMedia`'s `uploadedBy == actorId` invariant (using canonical decimal MySQL `accountId`) because the active Draft is locked to `draftOwnerId`.
- **Alternatives considered**: Reusing `POST /api/v1/catalogue-management/media-uploads` directly on FE (like `003.2` `packageApi.js`) — rejected by user preference to isolate `016` and `012` upload endpoints behind an extended `SharedMediaFacade.upload(...)`.

## D-02: Public Media Streaming & Browser Cache Compatibility

- **Decision**: Serve published Layer 1 images through `/api/v1/homepage-banners/media/{mediaId}` (which verifies that `mediaId` is actively referenced by `"PUBLISHED"` via `SharedMediaFacade.open("homepagebanners", "PUBLISHED", mediaId)` and returns `Cache-Control: public, max-age=604800` because `mediaId` is an immutable UUID per upload). Serve Draft images only through authenticated Manager `/api/v1/banner-management/media/{mediaId}` with `Cache-Control: no-store` (read via `blob` + object URL). Both public GET endpoints must be allowlisted in BOTH `SecurityConfiguration.java` and `IdentityGateFilter.isPublicRoute(...)`.
- **Rationale**: Keeps `authenticated` Cloudinary assets private until published, avoids exposing Draft images publicly, and leverages `002`'s 30-day unreferenced grace period so a visitor holding a 24-hour `localStorage` banner cache does not immediately hit `404` after a Manager publishes a replacement image.
- **Alternatives considered**: Returning signed Cloudinary URLs directly to the browser — rejected by `constitution.md` and `002` media boundary rules.

## D-03: Homepage First-Load Splash, 24h TTL Cache & Recovery

- **Decision**: Scope client-side `localStorage` caching strictly to the published homepage banner JSON payload (key `mland:homepage-banner:v1`, storing `{ cachedAt, expiresAt, data }`, `TTL = 24 hours`) on `/`. Normal reloads (`F5`) within `24h` serve immediately from `localStorage` (`0ms` splash); when missing, expired (`> 24h`), or explicitly opened with `?refreshBanner=1`, render a full-screen splash spinner (max `5000ms` timeout) awaiting BOTH `GET /api/v1/homepage-banners` AND Slide #1 background image preload (`new Image()`), then display checkmark, fade out, and persist cache. If payload arrives within `5s` and only Slide #1 image download exceeds `5s`, reveal the homepage with the published slides over the dark scrim while continuing image load; on API error, API timeout `> 5s`, or `404` image error, invalidate cache and fall back to the 3 static slides (`HERO_SLIDES_META`).
- **Rationale**: Explicitly authorized Product/Constitution §III cache exception with bounded freshness (`24h`), explicit ownership (`features/homepage-banners`), hard-reload bypass, and automatic `404` recovery.
- **Alternatives considered**: Indefinite `localStorage` without TTL — rejected during `/fomo-cc` review because post-30-day Cloudinary cleanup would cause permanent `404` hero images.

## D-04: Draft Lock (`draftOwnerId`) & Optimistic Concurrency

- **Decision**: Maintain a single system-wide Draft workspace (`banner_sets` row or singleton draft record) carrying `draft_owner_id`, `draft_owner_name`, and `@Version` optimistic lock column. Only one active Draft may exist at a time; creating/saving locks it to `draftOwnerId` (who alone may edit, save, discard, or publish). Other Managers receive read-only projection with `editableByCaller = false`.
- **Rationale**: Satisfies business policy ("shared visibility, single creator lock, creator-only publish") while aligning with `SharedMediaFacade.attachOwnedMedia(actorId, ...)` ownership rules.
- **Alternatives considered**: Multi-Manager simultaneous Draft editing — rejected by business policy decision (2026-12-05).

## D-05: CTA Allowlist & Stale-Target Resolution

- **Decision**: Persist structured `ctaTargetType` (`PAGE`, `PRODUCT`, `WORKSHOP_PACKAGE`) + `ctaTargetRef` (route path or opaque product/package ID) instead of raw arbitrary URLs. Expose read-only `CatalogueSalesFacade.listPublishedProducts()` (`002`) and `WorkshopOperationsFacade.listPublishedPackages()` (`003.2`) returning `{ id, name }`. At runtime when serving `GET /api/v1/homepage-banners`, verify `PRODUCT` and `WORKSHOP_PACKAGE` targets via those read-only facades; omit stale targets from public CTA output, while `GET /api/v1/banner-management/studio` flags `staleWarnings` for Manager.
- **Rationale**: Prevents dead `404` buttons on the homepage without blocking `002` or `003.2` from unpublishing products/packages.
- **Alternatives considered**: Blocking product/package unpublish in `002`/`003.2` — rejected to keep cross-module coupling minimal and one-way (`016` → `002`, `003.2`).

## D-06: Studio Preview Overflow & Responsive Layout Verification

- **Decision**: Implement `8×8` CSS Grid overlay inside `80vh` preview containers at `Laptop (1280px+)`, `Tablet (768px–1023px)`, and `Phone (≤ 767px)` scales in Studio. Contiguous rectangular validation (`rowStart..rowEnd`, `colStart..colEnd`, disjoint cells, at most 1 block per `EYEBROW|HEADING|DESCRIPTION|CTA_GROUP`) is enforced both client-side and server-side on Draft save/Publish. Overflow beyond `80vh` bounds is checked on the live DOM preview (`scrollHeight > clientHeight` / `scrollWidth > clientWidth`) across all 3 viewports and blocks the Publish button cleanly; live Phone homepage uses `min-height: 80vh`.
- **Rationale**: Exact visual text wrapping depends on font metrics and viewport width, so DOM measurement in Studio preview is authoritative for overflow detection while server-side validation enforces grid geometry, styling bounds (`fontSizePx` `12..72`, `#RRGGBB`), bilingual non-empty checks, and slide count (`1..5`).
- **Alternatives considered**: Server-side headless browser rendering for overflow checks — rejected as unnecessary operational complexity (`constitution.md` §V).
