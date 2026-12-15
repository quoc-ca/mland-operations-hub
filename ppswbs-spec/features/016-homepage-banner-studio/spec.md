# Feature Specification: Homepage Banner Studio

**Date created**: 2026-12-05
**Date updated**: 2026-12-08
**Author**: Phan Sơn
**Last updated by**: Phan Sơn

**Feature Branch**: `016-homepage-banner-studio` (spec only; no git branch was created for it)

**Status**: `APPROVED FOR IMPLEMENTATION (Phan Sơn, 2026-12-08)`

**Input**: User description: "Manager quản lý (CRUD) banner trang chủ dưới dạng studio trực quan trên laptop/tablet gồm 2 layer (ảnh nền và bố cục lưới nội dung/nút bấm), xem trước trên laptop/tablet/phone, quy trình nháp và xuất bản, hỗ trợ song ngữ vi/en, cùng cơ chế tải và fallback trên trang chủ."

## Scope and Clarifications

### Scope Boundaries

**In scope:**
- Manager authoring, previewing, drafting, publishing, discarding drafts, reordering, hiding/activating, and deleting slides of the public homepage hero carousel (`80vh` full-width baseline presentation).
- Public delivery of the published hero slide set to visitors on the homepage, including first-visit full-screen loading transition, time-bounded browser caching with error recovery, and static default fallback.

**Out of scope / Deferred:**
- Ring size guide image or measurement copy management (used in product catalogue and ring design configuration; remains static for now).
- Sign-in / sign-up decorative split banner, social sharing metadata preview images (`og:image` / `twitter:image`), and brand logos/favicons (all remain static default assets).
- Scheduled campaign start/end dates or historical version rollback beyond reverting an active draft to the currently published set.
- Arbitrary external hyperlink destinations on banner buttons.

### Clarifications — Session 2026-12-05

- Q: Which public image slots belong in Feature 016? → A: Homepage hero carousel slides only. Size guide management is deferred; authentication banner, social sharing metadata images, and brand logos remain static.
- Q: How does Manager edit banner slides in the studio? → A: Manager uses an interactive two-layer studio on laptop and tablet viewports (`≥ 768px`, matching homepage breakpoints: Phone `≤ 767px`, Tablet `768px–1023px`, Laptop `≥ 1024px`; Phone viewports block studio editing). Layer 1 holds the primary background image plus an optional phone-specific background image (falling back to primary if omitted) and a contrast scrim; Layer 2 uses a configurable grid (up to 8×8) where Manager selects contiguous rectangular cell regions and assigns at most one content block per type (eyebrow, heading, description, CTA group of 1–2 buttons) per slide without overlap. All Layer 2 blocks are optional (pure-image slides are permitted), and Manager can customize `fontSizePx` (`12..72`), validated `#RRGGBB` text color, and alignment per block; CTA button 1 uses fixed site primary accent theme styling and optional button 2 uses fixed secondary ghost/outline theme styling.
- Q: How do responsive layouts work across laptop, tablet, and phone? → A: Live preview supports Laptop (`≥ 1024px`), Tablet (`768px–1023px`), and Phone (`≤ 767px`). Manager may choose either `SHARED` layout (laptop and tablet use the same grid; phone stacks non-empty content regions vertically in top-to-bottom, left-to-right reading order and proportionally scales large `fontSizePx` values safely for mobile width) or `PER_DEVICE` layout (sharing `vi`/`en` copy, `#RRGGBB` color, and CTA targets while allowing per-viewport grid regions plus per-viewport `fontSizePx` and alignment overrides for Laptop, Tablet, and Phone). On Phone, the live hero frame maintains at least `80vh` height (`min-height: 80vh`) so stacked text is never clipped if taller, while the studio flags `80vh` overflow warnings before publish.
- Q: How are bilingual texts, CTA destinations, and single-slide carousels handled? → A: Both Vietnamese and English copy are required for every populated text block and button label before a slide can be published. CTA buttons target only allowlisted public site pages or active published products/workshop packages; if a linked product/package is later unpublished or retired, the homepage omits/hides that stale CTA (avoiding 404s) and the studio warns Manager. When 1 active slide is published, prev/next arrows, dot indicators, and auto-loop are hidden; 2–5 active slides keep the 10-second loop, arrows, and dots.
- Q: How do initial draft, multi-Manager draft locking, media isolation, homepage splash loading, cache TTL, and fallback work? → A: Before any publication exists in DB, Studio initializes an empty Draft (`0` slides) while the homepage keeps showing the 3 default static slides. Only one system-wide Draft may exist at a time, **locked to the Manager who created it (`draftOwnerId`, canonical decimal account ID)**: other Managers can view that Draft read-only and cannot create a new Draft, edit, discard, or publish it. Draft images are uploaded via an extended `002` `SharedMediaFacade.upload(...)` and attached immediately under Draft ownership (preventing 24h unattached cleanup and keeping them private to authenticated Manager reads); publishing promotes references to Published (served publicly with 7-day HTTP cache headers), releases orphaned images for 30-day cleanup, and writes an audit record. On the public homepage (`/`), when cache is missing, past its **24-hour TTL**, or explicitly refreshed via `?refreshBanner=1`, a full-screen splash loading indicator waits up to **5 seconds** for BOTH the published banner payload AND Slide #1 background image preload, then shows a checkmark and fades out before caching for 24h (normal reloads including `F5` within 24h TTL skip the splash; slides 2..5 load asynchronously). If payload arrives within 5s and only Slide #1 image download exceeds 5s, the homepage reveals the published slides over the dark scrim while continuing image load; API error, missing publication, API timeout `>5s`, or `404` image failure falls back to the 3 default static slides (invalidating any stale cache).

## User Scenarios & Testing *(mandatory)*

### User Story 1 - Author, Preview, and Publish Homepage Banner Slides (Priority: P1)

A Manager opens the Homepage Banner Studio on a laptop or tablet, creates or edits slides in a draft workspace (uploading a primary Layer 1 background image and optionally a phone-specific Layer 1 image, defining a Layer 2 grid ratio up to 8×8, selecting contiguous rectangular cell regions to place optional text/CTA blocks with custom `px` font size and `#RRGGBB` color without overlap, entering required Vietnamese and English copy for populated blocks, and linking CTA buttons to published internal pages/items), previews laptop, tablet, and phone viewports, and explicitly publishes the draft to update the public homepage.

**Why this priority**: Replaces hardcoded hero visuals and copy with Manager-controlled merchandising while keeping live storefront changes atomic and preview-verified.

**Independent Test**: Sign in as an active Manager on a laptop-width screen, create a draft with 2 slides (one pure-image or minimal-text slide and one full bilingual grid slide with primary + phone images), verify overflow-free previews across laptop, tablet, and phone modes, publish, and confirm the homepage displays the published slides.

**Acceptance Scenarios**:

1. **Given** an active Manager in the Banner Studio on a laptop or tablet, **When** they upload a primary Layer 1 image (and optionally a phone Layer 1 image) and define a Layer 2 grid (1×1 to 8×8), **Then** they can select a contiguous rectangular range of unused cells, assign one content block (eyebrow, heading, description, or CTA group of 1–2 buttons), customize its font size (`px`), color (`#RRGGBB`), and alignment, and are prevented from creating non-rectangular selections, overlapping regions, or duplicate blocks of the same type on the same slide.
2. **Given** a Manager configuring Layer 2 layout, **When** they choose shared layout mode, **Then** laptop and tablet previews show the configured grid while the phone preview stacks populated regions vertically in top-to-bottom, left-to-right reading order; **When** they choose per-device layout mode, **Then** each viewport renders and persists its own cell arrangement.
3. **Given** a draft slide with missing Vietnamese or English text on a populated block, `0` or `>5` active slides, an unlinked/unpublished CTA target, or content overflowing the `80vh` preview bounds, **When** Manager attempts to publish, **Then** publication is rejected with actionable field/viewport feedback and the currently live homepage slides remain unchanged.
4. **Given** a Manager with unpublished draft edits (including newly uploaded draft images), **When** they discard the draft, **Then** draft changes are dropped, the studio restores the currently published configuration, and unused draft-only image references are released.

---

### User Story 2 - Public Homepage Loading Splash, Cached Delivery, and Fallback (Priority: P1)

A visitor opens the public homepage (`/` or `/home`). If their browser has no valid cached banner configuration (first visit or cached entry older than the 24-hour TTL), a full-screen splash screen shows a loading spinner for up to 5 seconds while fetching the published slides; on timely response, the spinner stops with a completion checkmark and fades out to reveal the homepage, caching the configuration for 24 hours so subsequent visits open immediately without the splash screen.

**Why this priority**: Guarantees visitors see either up-to-date published banners or a deterministic fallback within 5 seconds, without blank hero states or broken cached images.

**Independent Test**: Clear browser storage, open the homepage under normal latency, verify the full-screen spinner → checkmark → fade-out transition and confirm a normal reload within 24 hours skips the splash; simulate an expired 24-hour TTL or a `404` cached image URL and confirm recovery; simulate a >5-second server delay/error on empty cache and confirm the 3 default static slides render.

**Acceptance Scenarios**:

1. **Given** a visitor opening the homepage with empty or expired (`> 24h`) browser banner cache and a responsive server, **When** the server responds within 5 seconds, **Then** the full-screen splash spinner stops, shows a checkmark, fades out to reveal the full homepage with published slides (`1` to `5`), and stores the banner payload with a 24-hour TTL in persistent browser storage.
2. **Given** a visitor returning to the homepage within the 24-hour cache TTL, **When** opening the homepage normally, **Then** the homepage renders immediately from cache with zero splash delay; **When** a cached slide image fails to load (`404`/network error), **Then** the browser invalidates the stale cache, attempts a fresh fetch or falls back to the 3 default static slides, and never leaves a broken image.
3. **Given** a visitor with empty/expired cache when the server fails or exceeds 5 seconds, **When** the 5-second limit expires, **Then** the splash completes/fades out into the homepage displaying the 3 default static hero slides.
4. **Given** a visitor viewing the homepage carousel, **When** `1` active slide is published, **Then** prev/next arrows, pagination dots, and auto-loop are disabled; **When** `2` to `5` active slides are published, **Then** the 10-second loop, prev/next arrows, and dots work normally, and on Phone viewports the hero expands beyond `80vh` (`min-height: 80vh`) if needed so stacked text is never clipped.

---

### User Story 3 - Slide Ordering, Visibility, Stale-CTA Protection, and Access Boundaries (Priority: P2)

A Manager reorders slides, toggles slide visibility, or deletes slides within the 1–5 active slide range; stale CTA targets are flagged in the studio and safely omitted on the public homepage; and unauthorized roles or phone-width studio visits are blocked safely.

**Why this priority**: Keeps ongoing campaign rotation safe against accidental empty hero states, dead product links, or unauthorized access.

**Independent Test**: Reorder 3 slides and hide 1; attempt to hide/delete the last active slide (verify blocked); unpublish a linked product in `002` and verify its CTA disappears cleanly on the homepage while showing a warning in the studio; verify Staff/Admin/Member/Carrier/Guest are denied studio access.

**Acceptance Scenarios**:

1. **Given** a draft with 3 active slides, **When** Manager reorders them or hides up to 2 and publishes, **Then** the homepage renders only active slides in published order; **When** trying to hide or delete the sole remaining active slide, **Then** the action is blocked with an explanation.
2. **Given** a published slide whose CTA targets a specific product or workshop package that is later unpublished or deactivated, **When** a visitor views the homepage, **Then** that stale CTA button is omitted/hidden so no 404 navigation occurs; **When** Manager opens the studio, **Then** a clear warning identifies the stale CTA target.
3. **Given** a Manager opening the studio on a phone-sized viewport (`< tablet width`) or a non-Manager user (Staff, Admin, Member, Carrier, Guest) on any device, **When** attempting to open or call Banner Studio operations, **Then** phone viewports show a screen-size restriction notice blocking layout edits, and non-Manager direct route navigation is masked to `/404` while API calls return authorization failure.

### Edge Cases

- **Deep links vs homepage splash**: Visitors navigating directly to non-homepage routes (e.g., `/workshops`, `/products/...`) are not gated by the homepage splash loader.
- **Draft media privacy**: Newly uploaded Layer 1 images in an unpublished draft are accessible only via authenticated Manager preview requests and MUST NOT be exposed on unauthenticated public media routes until published.
- **Orphaned media cleanup**: When a Manager replaces an image and publishes (or discards a draft), media references no longer used by either Draft or Published are released so `002`'s shared media cleanup policy reclaims unused assets.
- **Image validation failure**: Uploading an unsupported format or oversized file preserves the prior draft image and Layer 2 edits while displaying an actionable error.
- **Concurrent Manager edits (Draft Lock)**: Only one Draft workspace may exist at a time, locked to its creating Manager (`draftOwnerId`). Another Manager opening the studio sees the active Draft in read-only mode (identifying the lock owner) and is prevented from creating a competing Draft or mutating/publishing/discarding until the lock owner publishes or discards it.
- **Cache bypass & recovery**: Cached banner data in browser storage skips the 5-second loading gate on normal visits and `F5` reloads within the 24-hour TTL; adding `?refreshBanner=1` (e.g., from Studio's post-publish preview button) or clearing browser storage triggers a fresh splash fetch, and any `404` on a cached image invalidates cache automatically.

## Requirements *(mandatory)*

### Functional Requirements

- **FR-001** *(Access control & studio viewport gate)*: Only active, authorized **Manager** accounts may access Banner Studio, upload banner images, create/save drafts, discard drafts, or publish homepage banners. Non-Manager authenticated roles navigating directly to the Banner Studio route MUST be masked to `/404` before issuing data requests, and all draft/mutation endpoints MUST enforce Manager authorization server-side. Consistent with homepage viewport tiers (`Phone ≤ 767px`, `Tablet 768px–1023px`, `Laptop ≥ 1024px`), studio editing MUST be enabled on `≥ 768px` and disabled on `≤ 767px` with an explanatory notice.
- **FR-002** *(Draft & Publish lifecycle with creator lock)*: When no published banner exists yet, Studio initializes an empty Draft (`0` slides) while the public homepage continues rendering the 3 default static slides. All Manager edits MUST operate on the single system-wide **draft** workspace without altering the live homepage until published. Once a Manager creates/saves a Draft, it is **locked to that creator (`draftOwnerId`)**: only the lock owner may edit, save, discard, or publish that Draft, while other Managers may view it read-only and MUST NOT create a second Draft or mutate it. Publishing or discarding releases the Draft lock and emits an audit record.
- **FR-003** *(Slide quantity invariants)*: A published banner set MUST contain between **1 and 5** active slides inclusive. The system MUST reject any save/publish/delete/hide action that would yield `0` or `> 5` active slides in a published set.
- **FR-004** *(Two-layer slide model)*: Each slide MUST consist of:
  - **Layer 1 (Visual background)**: A required primary background image plus an optional phone-specific background image (falling back to primary on Phone if omitted), stored via the shared media service (JPEG/PNG/WebP within size limits), and a configurable readability scrim/overlay.
  - **Layer 2 (Grid content & actions)**: A configurable rectangular grid with dimensions from **1×1 up to 8×8** (rows × columns).
- **FR-005** *(Contiguous rectangular regions & block uniqueness)*: In Layer 2, Manager MUST select a contiguous rectangular group of unused cells before assigning a content block. Each slide MAY contain at most **1** Eyebrow, **1** Heading, **1** Description, and **1** CTA group (1–2 buttons), all optional (pure-image slides permitted). Regions MUST NOT overlap. Each text/CTA block MAY specify integer `fontSizePx` within `12..72`, validated `#RRGGBB` text color, and alignment (`left`/`center`/`right`), with no raw CSS allowed; inside `CTA_GROUP`, button 1 MUST use fixed primary accent site theme styling and optional button 2 MUST use fixed secondary ghost/outline site theme styling (no arbitrary button background/border color pickers).
- **FR-006** *(Responsive layout modes & 3-viewport preview)*: The studio MUST render live `80vh` previews for **Laptop (`≥ 1024px`)**, **Tablet (`768px–1023px`)**, and **Phone (`≤ 767px`)** viewports. Manager MUST be able to choose per slide either:
  - **Shared layout mode (`SHARED`)**: Laptop and Tablet share one Layer 2 grid; Phone automatically stacks non-empty content regions vertically in top-to-bottom, left-to-right reading order and proportionally scales oversized `fontSizePx` values safely for mobile width.
  - **Per-device layout mode (`PER_DEVICE`)**: Sharing `vi`/`en` copy, `#RRGGBB` color, and CTA targets while allowing independent Layer 2 grid placements plus independent `fontSizePx` (`12..72`) and alignment overrides for Laptop, Tablet, and Phone.
- **FR-007** *(Pre-publish overflow & Phone min-height)*: Before permitting publication, the studio MUST verify Layer 2 content fits without overlapping or overflowing `80vh` preview bounds across Laptop, Tablet, and Phone previews. On the live homepage, Phone viewports MUST use `min-height: 80vh` so vertically stacked content is never clipped.
- **FR-008** *(Mandatory bilingual content)*: Every populated text block and CTA button label on an active slide MUST contain non-empty Vietnamese (`vi`) and English (`en`) copy prior to publication.
- **FR-009** *(Allowlisted CTA targets & stale-target safety)*: Each CTA button MUST target only an allowlisted internal public page (Workshops, Ring Design, Products, Promotions, Ticket Lookup) or an active published product/workshop package; external URLs MUST be rejected. At public runtime, any CTA pointing to a no-longer-published product/package MUST be omitted/hidden rather than linking to a 404, while the studio warns Manager to update it.
- **FR-010** *(Public homepage splash loader, Slide #1 image preload, 24h TTL cache & fallback)*:
  - On public homepage visits (`/`) with missing cache, expired (`> 24 hours`) cache, or explicit `?refreshBanner=1`, the homepage MUST show a full-screen loading splash spinner waiting up to **5 seconds** for BOTH the published banner payload AND Slide #1 background image preload.
  - On timely completion within 5 seconds, the spinner MUST stop, show a completion checkmark, fade out to reveal the homepage, and store the payload with a **24-hour TTL** in persistent browser storage (slides 2..5 continue loading asynchronously).
  - Visits (including normal `F5` reloads) within the 24-hour TTL without `?refreshBanner=1` MUST render the cached homepage immediately without the splash loader.
  - If the payload arrives within 5 seconds and only Slide #1 image download exceeds 5 seconds, the splash MUST complete at 5 seconds and reveal the published slides over the dark scrim while the image finishes loading; if the API fails, no publication exists, API exceeds 5 seconds, or Slide #1 image returns `404`/error, the splash MUST reveal the **3 default static hero slides**.
  - If any cached Layer 1 image fails to load (`404`/error), the browser MUST invalidate the cached entry and recover via server re-fetch or the 3 static slides.
- **FR-011** *(Carousel controls for 1 vs multiple slides)*: When `1` active slide is published, prev/next arrows, dot indicators, and auto-advance MUST be hidden/disabled. When `2` to `5` active slides are published, the 10-second auto-advance loop, prev/next arrows, and dot indicators MUST remain active.
- **FR-012** *(Draft/Published media isolation, audit & scope preservation)*: Uploaded Layer 1 images MUST be attached immediately under Draft ownership via `002` `SharedMediaFacade` (preventing 24h unattached cleanup while keeping Draft-only images private to authenticated Managers); publishing MUST bind active references to Published and release unreferenced media for shared 30-day cleanup (`002`). Draft save, discard, and publish actions MUST emit audit trail entries. Sign-in/sign-up decorative banners, social `og:image`, brand logos, and ring size guide assets MUST remain unaffected by Feature 016.

### Key Entities

- **Banner Set (Draft / Published)**: Aggregate holding the live published slide list, an optional isolated draft slide list, `draftOwnerId` lock owner (null when no active draft), publication version/optimistic lock metadata, and audit metadata (creator/publisher, timestamp).
- **Banner Slide**: Ordered slide belonging to a Banner Set, carrying active flag, display order, Layer 1 primary media reference, optional phone media reference, scrim setting, Layer 2 layout mode (`SHARED` vs `PER_DEVICE`), per-target grid dimensions (up to `8×8`), contiguous rectangular content regions, styling (`fontSizePx`, `#RRGGBB` color, alignment), bilingual (`vi`/`en`) copy, and allowlisted CTA target definitions.
- **Layer 2 Grid Region**: A contiguous rectangular cell range (`rowStart..rowEnd`, `colStart..colEnd`) mapped to a single content block type (`EYEBROW`, `HEADING`, `DESCRIPTION`, `CTA_GROUP`) without cell overlap.

## Success Criteria *(mandatory)*

### Measurable Outcomes

- **SC-001**: An active Manager can author or edit a 2-slide bilingual banner (Layer 1 primary/phone images + Layer 2 grid layout), verify laptop/tablet/phone previews, and publish it to the homepage in under 5 minutes without code deployment.
- **SC-002**: 100% of publish attempts with `< 1` or `> 5` active slides, missing Vietnamese/English text on populated blocks, invalid CTA targets, overlapping/non-rectangular cells, or preview overflow are blocked before mutating the live homepage.
- **SC-003**: First-time or cache-expired homepage visitors see the complete homepage (with either published banners or the 3-slide static fallback) within at most **5 seconds** in 100% of load scenarios, with zero broken images (`404`) even after media cleanup.
- **SC-004**: Returning homepage visitors within the 24-hour cache TTL experience `0 ms` splash loader delay on normal visits.
- **SC-005**: 100% of non-Manager roles and Guests are blocked from viewing drafts, reading draft-only media, or performing banner mutations.

## Assumptions

- Layer 1 images reuse `002-product-management`'s shared media storage and cleanup lifecycle (`SharedMediaFacade`), exposing public media reads only for images attached to Published slides and authenticated reads for Draft previews.
- A single global Manager draft workspace exists at a time (no per-branch homepage banner variants in V1), locked to its creating Manager (`draftOwnerId`) with optimistic version checks to prevent stale mutations.
- Client-side `24-hour TTL` caching is an explicit Product/Constitution §III exception scoped strictly to the public homepage hero banner payload, with bounded freshness (`24h`), explicit `?refreshBanner=1` / storage-clear refresh, and automatic invalidation on `404` image error.
