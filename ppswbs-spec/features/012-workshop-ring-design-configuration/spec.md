# Feature-012 — Workshop Ring Design Configuration

**Date created**: 2026-11-01
**Date updated**: 2026-12-11
**Author**: Ngô Tiến Đạt
**Last updated by**: Ngô Tiến Đạt

Status: `APPROVED — MEMBER-ONLY REBASELINE + ADMIN DIFFICULTY POLICY APPROVED (Ngô Tiến Đạt, 2026-11-26); MANAGER SUGGESTED-MODEL CRUD EXTENSION APPROVED (Phan Sơn, 2026-12-08); 3D CONFIGURATOR INTEGRATION APPROVED (Ngô Tiến Đạt, 2026-12-08)`

## 1. Purpose and boundary

Feature-012 lets an authenticated, active Member configure and save one or more
workshop-ring designs from catalogue-controlled parameters. It supports
published models, blank designs, shape, material, ring size, gemstones,
components, attachments and engraving. The backend validates compatibility and
calculates advisory estimate/difficulty values through its own server-owned rule
boundary. Only an authorized Admin may configure and publish difficulty policy
values; Manager retains only separately authorized non-difficulty catalogue work.

Guest users may see the configurator entry point, catalogue options, preview
explanation and the sign-in CTA. A Guest may change parameters in a local,
unsaved preview, but may not create a draft, evaluate, save, archive, restore,
view a private design, or invoke a design API. The first protected interaction
opens sign-in and sends no protected command. No Guest design session is part of
the current contract. Local preview changes are discarded when the preview is
abandoned.

Feature-012 does not attach designs to workshop tickets or bookings. After a
Member saves a design, the system may show an advisory workshop recommendation;
all other workshop discovery actions remain visible. Feature-012 does not create
booking, payment, quote, custom order, or ticket records.

## Clarifications

### Session 2026-11-26

- Q: How is a new Manager-added ring option shown before Admin publishes its difficulty score? → A: Visible but disabled for customer selection.
- Q: How long are superseded policy versions and publication audit retained? → A: Audit for at least five years; versions longer while referenced by a saved design.
- Q: What must remain true for an active published model after an Admin policy change? → A: Its complete default configuration remains valid, fully scored and below or at the too-risky cutoff; customer-edited variants are evaluated separately.
- Q: How is the Signature Silver 925 3g allowance treated? → A: 3g is included, not a hard design limit; excess mass is an advisory surcharge, not an automatic workshop charge.
- Q: How does the ring configurator assist members with ring sizing and laser engraving? → A: Sizing includes an interactive size guide popup with standard conversion table (sizes 6–29), measurement reference image (`/size-guide/bang-size.jpg`), and optional image reference upload; laser engraving offers quick preset symbols (🍀, ❤️, ☀️, 🌙, ⭐, ♾️) in addition to custom crop/upload.

### Session 2026-12-05 (Manager Suggested-Model CRUD — proposed, pending approval)

- Q: Who manages suggested ring models (`ring_catalogue_models`) and their images? → A: Manager owns full CRUD for suggested ring models, including uploading/replacing model images through shared media management (`002` `SharedMediaFacade`). Admin does not score individual models manually; Admin configures only the difficulty formula parameters (`009`/`012`).
- Q: Which fields are Manager-editable on a suggested model, and what about dimensions/price? → A: Manager edits the existing `ring_catalogue_models` columns (`modelCode` immutable after creation, `name`, `description`, `packageReference`, `materialReference`, `shapeReference`, `defaultComponents` for gemstones/attachments, `isActive`, and model image). `thicknessMm` (`1.8mm`), `bandWidthMm` (`3.5mm`), and default size stay system defaults (no schema expansion), while estimated price and difficulty score/level are always computed by the server.
- Q: How are Admin difficulty rules, image requirements, and package compatibility enforced when Manager creates or edits a suggested model? → A: On save/preview, the backend automatically computes and returns the model's difficulty score and level using the active Admin difficulty policy (evaluating estimated price at default size `8` with `1.8mm` thickness / `3.5mm` band width, and enforcing `012` component limits: `≤ 10` total gemstones, per-gemstone `maxQuantity`, valid placements). Manager may save a model as Inactive/Draft (`isActive = false`) even without an image or while unscored/`TOO_RISKY`; activating (`isActive = true`) requires a valid uploaded image, active options (if `packageReference` is supplied, it only needs to reference an existing workshop package via `003.2` facade — no material-to-package restriction), full policy scoring, and score at or below `TOO_RISKY`. Later Admin policy changes continue to be guarded by §4.1.
- Q: How are concurrent Manager edits, legacy seeded images, and deletion handled? → A: Editing an existing model uses a pessimistic **Confirm Edit lock** (`UPDATING` state + `lockedBy` Manager ID) with **no TTL**, pushed in real time via **SSE** so other Managers' UIs immediately show who holds the lock; all update endpoints verify `UPDATING` state and `lockedBy == callerManagerId`. On tab close with unsaved edits, prompt Manager to save or cancel; on browser close while holding a lock, in-progress edits are preserved and the `UPDATING` lock remains held until Manager resumes to save or cancel (meanwhile customers still see the last saved active version). Deactivation (`isActive = false`) is always allowed; hard deletion is allowed only when zero saved Member designs reference the model. Legacy seeded `img_url` values are migrated to `002` `SharedMediaFacade` where matching `catalogue_media_objects` exist, or left `NULL` + `is_active = false` on unseeded/empty DBs (never fabricated mock UUIDs) until Manager uploads real images; `SUGGESTED_RING_MODELS` and hardcoded FE exclusions (`MOD-WS-TRON-TRON-LAZER`) are retired (`is_active = false` in DB). Every model CRUD/lock action emits an audit entry.

## 2. Actors and permissions

| Action | Guest | Member | Staff | Manager | Admin |
|---|---|---|---|---|---|
| See entry/options/preview explanation | Allow | Allow | Allow | Allow | Allow |
| Start or change configuration | Deny; prompt sign-in | Own account | Deny as customer | Deny as customer | Deny |
| Create/save/evaluate version | Deny | Own designs | Deny | Deny | Deny |
| View design/history | Deny private data | Own designs only | Deny by default | Approved operational projection | Technical/audit projection |
| Archive/restore | Deny | Own unsubmitted design | Deny | Deny | Deny |
| View workshop recommendation | Public explanation | Own saved design | Deny | Business context | Deny |
| Change non-difficulty ring-catalogue fields | Deny | Deny | Deny unless separately granted | Allow where the catalogue contract grants it | Deny |
| Manage suggested ring models (CRUD, media, activation; proposed 2026-12-05) | Deny | Deny | Deny | Allow for an active authorized Manager only | Deny |
| Preview/publish difficulty policy | Deny | Deny | Deny | Deny | Allow for an active authorized Admin only |

Member identity, account status, and **verified email (`emailVerified == true` for create, save version, evaluate, archive, restore — returning `403 EMAIL_NOT_VERIFIED` when unverified)** are checked by the backend on every protected operation. On the frontend, an unverified Member may still open the configurator and adjust local preview parameters, while initiating Save/Evaluate/Archive/Restore is blocked with a clear verification-required notification. The client cannot supply owner, role, price, difficulty or rule version to obtain access.

## 3. Configuration flow

```text
Guest/Member sees design entry
  → Guest protected action prompts sign-in
  → Member selects a published model or a blank design, from general discovery or a compatible workshop page
  → selects parameters and sees local preview
  → Save/Evaluate with Idempotency-Key and If-Match-Version when applicable
  → server validates active options and any selected package context, then calculates an advisory result
  → Member sees saved version, summary and recommendation
```

Options are returned by the backend and are never hard-coded as authoritative
frontend data. The preview is local and clearly marked as a preview until the
server accepts the version. The general design catalogue includes all active
published models; a workshop page shows only models compatible with that
package. A general-catalogue design has no selected package until the Member
chooses one explicitly; a recommendation never silently selects it. The four
currently seeded Copper/Steel models remain in general discovery and lead to
consultation rather than an incompatible Silver workshop package.

### 3.1 Parallel 3D Mode (`renderMode: '2D' | '3D'`)

- The Entry Screen presents three cards in parallel: (1) Published Workshop Models (`MODEL` / 2D), (2) Blank 2D Design (`BLANK` / 2D), and (3) Interactive 3D Ring Designer (`BLANK_3D` / 3D).
- A persisted design is strictly either `'2D'` or `'3D'`; no cross-mode conversion (`2D ↔ 3D`) is permitted. Editing a saved design routes directly to its matching configurator (`configure` vs `configure-3d`).

## 4. Parameters and validation

The backend validates active options, package compatibility when a package was
explicitly selected, ring size,
dimensions, gemstone/component quantities, attachment placement, engraving
limits and image preprocessing bounds. The current UI rules include a maximum
aggregate of 10 gemstones, at most 2 text engravings, 2 symbol engravings and
2 custom laser images. Contrast and sharpness are each 0..100.

The server-owned evaluation result may contain safe validation reasons,
estimated price, currency, difficulty score, warnings, evaluation timestamp and
`rules_version`. Estimate and difficulty are advisory only; they do not change
workshop package price, payment or manufacturing quote. The Signature Silver
925 workshop includes 3g of silver. A heavier design remains valid and shows
the estimated excess-material amount; the workshop process confirms any amount
actually payable.

### 4.2 Interactive 3D Parameters & 2D Parity Boundaries

When `renderMode == '3D'`, the configurator shares active materials (`MAT-SILVER-925`, `MAT-COPPER`, `MAT-STAINLESS-STEEL`), VN ring sizes (`6..29`, $P = \text{size} + 40\text{ mm}$, $R_{\text{inner}} = P / 2\pi$), physical bounds per sector (`thicknessMm: 1.0..3.0`, `bandWidthMm: 1.5..6.0`), the 4 gemstone SKUs (`GEM-CZ-*-2MM` rendered at `2.0 mm`, `GEM-MOISSANITE-3MM` at `3.0 mm`), and all 3 catalogue attachments (`ATT-BEAD-EDGE`, `ATT-SATIN-FINISH`, `ATT-HEART-EMBOSS`), with the following 3D-specific rules:

1. **Sectors (`1..8`)**: The ring circumference divides cleanly into `sectorCount` equal angular segments (`1..8`) with $C^1$ smoothstep blending (`BLEND_HALF = 0.18`).
2. **2D ↔ 3D Scope Boundary**:
   - Supported in 3D: 6 cross-section profiles (`flat`, `domed`, `comfort`, `beveled`, `knife-edge`, `concave`) and 7 procedural PBR surface textures (`polished`, `matte`, `brushed`, `hammered`, **`ball-peen`**, `knurled`, `ribbed`), plus real 3D geometry/material rendering for all 3 attachments (`ATT-BEAD-EDGE` milgrain bead rim via instanced spheres, `ATT-SATIN-FINISH` satin metal brush shader modifier, `ATT-HEART-EMBOSS` 3D extruded heart relief on the outer band).
   - Retained in 2D only: Wave/twist shapes (`SHP-TWISTED`, `SHP-SINGLE-TWIST`, `SHP-WAVE`) remain 2D-only to avoid structural multi-sector mesh distortion.
3. **3D Gemstone Spacing & Limits**: Enforces both aggregate quantity `<= 10` (plus per-type `maxQuantity`) AND minimum `5.0 mm` 3D Euclidean center-to-center distance between any two gemstones on the outer surface. Interactive dragging uses hard-freeze collision rejection.
4. **3D Laser Engraving Transform, Auto-Resize & Clearance**:
   - Retains the 2D quota limits (`<= 2 TEXT`, `<= 2 SYMBOL`, `<= 2 CUSTOM_IMAGE` at `160×160` monochrome B&W with `contrast`/`sharpness` in `0..100`).
   - Adds per-item 3D surface placement controls (`theta`, `vOffset`, `rotationDeg`, `scale`) to move, rotate, and resize directly on either `INNER_BAND` or `OUTER_BAND`.
   - Enforces **single-face isolation and automatic downscaling**: the projected bounding height $H_{\text{proj}} = w_s |\sin\alpha| + h_s |\cos\alpha|$ automatically scales down to fit within $0.78 \cdot H(\theta)$ and `vOffset` is clamped so `|v| <= 0.40`, preventing any overflow onto the opposite ring face.
   - **Relaxed Outer Engraving with Gemstones (3D only)**: Unlike 2D (which blocks all `OUTER_BAND` engraving when `totalGemstones > 0`), 3D permits `OUTER_BAND` engraving alongside gemstones provided every point on a `3×3` grid across the fitted engraving quad keeps a 3D Euclidean distance `>= 5.0 mm` from every gemstone center.
   - **Rough-Texture Technical Warning**: Placing any `OUTER_BAND` engraving on a ring where at least one sector uses `hammered`, `ball-peen`, `knurled`, or `ribbed` emits an advisory technical surface warning.
5. **Thumbnail Snapshot & Custom Laser Image Storage (Cloudinary Policy Sync 2026-12-11)**:
   - Both the 3D `320×240` WebP/PNG thumbnail snapshot (`previewImageUrl`) and Member-uploaded custom laser engraving images (`customEngraving.items[].imageUrl` / `processedPreviewReference`) MUST be uploaded beforehand via `POST /api/v1/workshop-designs/media` (Member-only, `Idempotency-Key` UUID) to Cloudinary (`type=authenticated` via `002` `SharedMediaFacade`).
   - `SaveDesignVersionRequest` / `EvaluateDesignRequest` accept only canonical `/api/v1/workshop-designs/media/{mediaId}` (or `https://`) references; any new `data:image/...` base64 payload in `previewImageUrl` or `customEngraving` is rejected (`400`/`422`).
   - `GET /api/v1/workshop-designs/media/{mediaId}` authorizes only the owning `MEMBER`, `STAFF`, or `MANAGER` (for `004` Design Review and `013` Consultation Chat inspection); Guest receives `401`, non-owner Members receive `403`. Storage failures fail closed with `503`.
   - Legacy `data:image/...` rows already stored in DB remain readable (dual-read fallback), while detail modals continue using live interactive `<RingCanvas3D readOnly />` when `sectors` are present.

### 4.1 Admin-owned difficulty policy — proposed 2026-11-26

The configurable values are the difficulty contribution for each material,
shape, gemstone/component and attachment reference; the one-time standard
engraving coefficient; the per-image coefficient; the ordered difficulty-level
cutoffs; the Wax Casting difficulty cutoff; and the Silver Clay total-gemstone
cutoff. The additive formula, quantity multiplication, four-decimal `HALF_UP`
rounding and recommendation precedence are fixed by this feature, not editable
formula text. Ring size, dimensions, price, density and placement are outside
this difficulty policy.

An Admin reviews a before/after preview on representative, non-personal
designs, then confirms one atomic publication of a complete policy version.
Invalid values, an incomplete option-score set, stale publication version or
storage failure leave the previously effective version unchanged. The published
version is immutable and auditable with Admin actor, time and old/new values;
reverting means publishing another version. New catalogue options cannot become
evaluable until an Admin-supplied difficulty score is published. A newly active
option without a score remains visible in customer options with
`selectable: false` and `unavailableReason: DIFFICULTY_SCORE_PENDING`; the UI
disables selection and explains why. It cannot enter a new draft or evaluation.
Manager catalogue commands must not accept or overwrite difficulty fields.
An active published model is stronger than an ordinary selectable option:
its complete default material, shape, components and attachments must remain
active, compatible with its publication context, fully scored and at or below
the candidate too-risky cutoff. Preview reports every active model and its
before/after eligibility; publish
rejects the whole candidate with model-specific reasons if any active model
would fail. Model publication and catalogue option retirement apply the same
invariant against the effective policy; they cannot silently disable or hide an
already published model. Deliberate model retirement is a separate catalogue
action. Newly active unscored options may still appear disabled when no active
published model depends on them.

Preview always compares the current and candidate policy on server-owned
standard non-personal examples spanning a basic design, gemstone and engraving
cases, threshold boundaries and overlapping recommendation conditions. An Admin
may add non-personal examples; no saved Member design or identity is accepted.
If a valid catalogue example cannot realize a standard case, the response marks
that case unavailable rather than inventing a score. No publication proof is
issued if every standard example is unavailable. A preview with any blocking
model returns the impact table but no publication proof. An eligible preview
stores only an opaque proof reference, Admin account reference, digest of the
exact candidate, expected active and catalogue versions and 15-minute expiry.
It stores no example
contents or Member data. Publication requires matching, unexpired server-side
proof and revalidates the complete candidate and every active published model
within the publication transaction. A concurrent catalogue change invalidates
the proof and requires a new preview. Missing, expired or mismatched
proof cannot publish; a completed identical idempotent retry still replays its
original result after proof expiry.

Publication audit retains actor, time and old/new values for at least five
years under Report 3 DBR-36. An inactive policy version remains available while
any retained design references it, even beyond five years. Neither period is
borrowed from the three-year Member design-history rule.

Each successful new evaluation uses exactly one effective policy version.
Previously saved design versions retain their original score, level,
recommendation outcome and rules version; viewing them does not silently
re-evaluate under current policy. Older records with only score/version retain
those stored fields and receive a historical level/recommendation only when the
corresponding legacy policy and input are reconstructible. A score can exceed
10; no customer UI may append `/10`.

### 4.2 Manager-owned suggested ring model CRUD — proposed 2026-12-05

An active authorized **Manager** may create, inspect, update, activate, deactivate,
and (when unreferenced) delete suggested ring models (`ring_catalogue_models`)
without modifying Admin-owned difficulty policy parameters or scores.

- **Editable model fields**: `modelCode` (unique and **immutable after creation**), `name`, `description`, `packageReference` (nullable for general-discovery models, or referencing either one of the 4 canonical `012` design-package contexts `PKG-COUPLE-SILVER | PKG-SIGNATURE-BRASS | PKG-SILVER-CLAY | PKG-WAX-CASTING` or an existing published `003.2` workshop package ID via `WorkshopOperationsFacade.listPublishedPackages()` without imposing material-to-package restriction), `materialReference`, `shapeReference`, `defaultComponents` (default gemstones and attachments obeying `012` limits: total gemstones `≤ 10`, per-gemstone `maxQuantity`, valid placements), active status (`isActive`), and model image managed exclusively through `002` `SharedMediaFacade` (`upload` non-transactional with UUID `Idempotency-Key`, then transactional `attachOwned`, `release`, `open`) rather than hardcoded UUIDs or raw file paths. Default physical dimensions (`thicknessMm = 1.8mm`, `bandWidthMm = 3.5mm`, evaluation default `ringSize = 8`) remain system defaults (no new columns added for dimensions/size), and price/difficulty are always server-calculated.
- **Automatic difficulty feedback, stale-package warning & activation guard**: Whenever Manager creates, edits, or activates a suggested model, the server evaluates its complete default configuration against the currently effective Admin difficulty policy and returns the calculated difficulty score, difficulty level, estimated price, and workshop recommendation eligibility to Manager.
  - Manager may save a model **in Inactive/Draft state (`isActive = false`)** even if no image is uploaded yet, or if any default option lacks a published difficulty score, or if the calculated score exceeds the `TOO_RISKY` cutoff.
  - Activating (`isActive = true`) a suggested model MUST require: (1) a valid uploaded image, (2) active material/shape/components/attachments (and a valid `packageReference` matching one of the 4 canonical `012` contexts or an existing `003.2` package if supplied), (3) complete policy scoring, and (4) difficulty score at or below the active `TOO_RISKY` cutoff. Violating any of these MUST reject activation with an actionable validation error.
  - Symmetrically, §4.1 remains enforced: subsequent Admin difficulty-policy publications are blocked if they would render any currently active suggested model unscored or `TOO_RISKY` until Manager updates or deactivates that model. Admin preview/publish evaluates the committed active fields (ignoring unsubmitted `UPDATING` drafts), while Commit Save re-evaluates against the latest effective policy.
  - If a numeric `003.2` workshop package linked via `packageReference` is later unpublished in `003.2`, `003.2` is NOT blocked; Manager's model-management screen surfaces a `stalePackageWarning` to update/clear `packageReference`, while general discovery continues functioning normally.
- **Pessimistic Edit Lock (`UPDATING`), SSE notification & Customer isolation**:
  - Before mutating an existing suggested model, Manager MUST confirm edit to acquire an exclusive pessimistic lock (`editStatus = UPDATING`, `lockedBy = callerManagerId`) with **no TTL**.
  - Acquiring, saving, or cancelling the edit lock MUST broadcast an **SSE event** (`fetch` streaming with `Authorization: Bearer` header — never passing raw JWTs in URL query strings) to active Manager sessions so UIs update immediately to show who is editing and disable conflicting edit actions.
  - Every update/save/status-change API MUST validate server-side that the model is in `UPDATING` state and `lockedBy == callerManagerId`, rejecting locked or unlocked-bypass requests. New draft images uploaded during `UPDATING` attach under `model-draft:<modelCode>` and promote to `model:<modelCode>` (releasing prior image ref) only on Commit Save.
  - Working edits auto-save periodically (every 30s) or manually to `pending_draft_json` with a per-user browser `localStorage` fallback; closing a tab with unsaved changes prompts confirmation to save or cancel; closing the browser while holding the lock preserves the Manager's draft edits and keeps the `UPDATING` lock until that Manager resumes and saves or cancels. While `UPDATING`, public `/api/v1/workshop-design-options` continues serving the last saved active configuration without interruption.
- **Deactivation, hard deletion, legacy migration & audit**:
  - Deactivating (`isActive = false`) an existing suggested model is always allowed (and immediately removes it from public `GET /api/v1/workshop-design-options` customer suggestions while preserving historical saved designs).
  - Hard-deleting a suggested model is allowed **only** when zero saved Member design records reference that `modelCode` (and the model is not locked by another Manager). If any saved Member design references the model, hard deletion MUST be rejected with a clear conflict response directing Manager to deactivate instead. Deleting/replacing a model image releases unreferenced media through `SharedMediaFacade`.
  - Migration from legacy `img_url` must link real existing `catalogue_media_objects` records when matching UUIDs exist, or set `image_media_id = NULL` and `is_active = false` on unseeded/empty DBs (never fabricating fake/mock media UUIDs) until Manager uploads real images. Static frontend fallback model arrays (`SUGGESTED_RING_MODELS`) and hardcoded exclusions (`MOD-WS-TRON-TRON-LAZER`) MUST be retired (`MOD-WS-TRON-TRON-LAZER` set to `is_active = false` in DB). Every CRUD and lock/unlock action emits an audit record.

## 5. Lifecycle and persistence

```text
DRAFT → SAVED → ARCHIVED
```

Each successful Save/Evaluate creates an immutable design-version row. Member
history retains prior versions for three years. Archive is soft-delete and no
history is hard-deleted. A saved design can be opened for editing by its Member
according to optimistic-version rules.

The former Guest session, booking attachment, `VALIDATED`, `LOCKED`, and
`ATTACHED_TO_BOOKING` paths are legacy-only and must not be created by the
current flow. Existing legacy rows may remain readable only through an approved
compatibility projection; they do not authorize new Guest actions.

## 6. Workshop recommendation

Recommendation is calculated on the server from the same effective difficulty
policy used for the saved evaluation, in this precedence:

1. Above the configured too-risky cutoff, return `TOO_RISKY` and no workshop
   recommendation. Explain the consultation/custom-design path without creating
   a request or hiding general workshop discovery.
2. Otherwise, above the configured Wax Casting difficulty cutoff, recommend Wax
   Casting only when the selected material is supported; explain its two
   sessions separated by at least two foundry working dates.
3. Otherwise, above the configured total-gemstone cutoff, recommend Silver Clay
   for the silver material family only. For a saved S925 design, explicitly
   disclose that the suggested Silver Clay workshop uses S999; the saved S925
   material does not change.
4. Otherwise use the approved material/category mapping for the applicable
   Signature workshop. If no compatible package exists, return no package
   recommendation and show consultation and general discovery.

The starting cutoffs correspond to the current observed behavior: level
boundaries `3/6/9/11`, Wax Casting `>9`, Silver Clay `>5` gemstones. They are
seed values for the proposed policy, not evidence of accuracy. Classification
and recommendation thresholds change only through Admin publication.

The recommendation is advisory. It does not force a package, hide other
workshops, create a booking, or mutate payment. The saved-design page displays
`Recommended`, a link to the suggested workshop detail, and the approved reason
text while keeping the general workshop discovery action visible.
The material-compatibility check applies before returning any suggested
package. Copper and Steel 316L currently have no approved compatible workshop
package and therefore receive no package recommendation at any score.

## 7. Member-only API baseline *(plus proposed 2026-12-05 Manager model-CRUD scope)*

Approved Member-only design APIs:

```text
GET  /api/v1/workshop-design-options          # public general options, optional package filter
GET  /api/v1/workshop-designs                 # Member only
POST /api/v1/workshop-designs                 # Member only
GET  /api/v1/workshop-designs/{designId}      # owner/authorized projection
POST /api/v1/workshop-designs/{designId}/versions
POST /api/v1/workshop-designs/{designId}/evaluate
POST /api/v1/workshop-designs/{designId}/archive
POST /api/v1/workshop-designs/{designId}/restore
```

*(Proposed 2026-12-05 — pending contract design in `plan.md`/`contracts/`)* Manager suggested-model CRUD operations (list including inactive models, create, update, activate/deactivate, delete when unreferenced, and upload/preview model media via `SharedMediaFacade`) are Manager-only and keep `Idempotency-Key` / optimistic concurrency rules on mutations.

All mutations require `Idempotency-Key`; versioned mutations require
`If-Match-Version`. There is no current `attach-to-booking` command,
`X-Guest-Design-Session` or `X-Guest-Session` authorization path.

## 8. Security, privacy and integration

- Public option DTOs contain only catalogue data approved for browsing.
- Member DTOs contain only the Member's own design data.
- No raw internal ID, session value, private identity, payment data or audit
  evidence is exposed to a Guest.
- Feature-004 may consume an immutable Member-owned design snapshot through an
  approved facade; it cannot access Feature-012 repositories.
- Feature-013 consultation may receive a safe Member design context; this is not
  an approval or booking attachment.

## 9. Errors and concurrency

| Condition | Response |
|---|---|
| Missing/invalid Member identity | `401 DESIGN_MEMBER_AUTH_REQUIRED` |
| Authenticated non-Member/inactive account | `403 DESIGN_MEMBER_ACCESS_DENIED` |
| Invalid field/option | `400/422 DESIGN_INPUT_INVALID` or `DESIGN_OPTION_INVALID` |
| Incompatible package/rule | `422 DESIGN_PACKAGE_INCOMPATIBLE` |
| Wrong ownership | `403 DESIGN_ACCESS_DENIED` |
| Stale version | `409 DESIGN_VERSION_CONFLICT` |
| Duplicate command | Existing result or `409 IDEMPOTENCY_CONFLICT` |
| Rule service unavailable | `503 DESIGN_RULES_UNAVAILABLE` |
| *(Proposed 2026-12-05)* Non-Manager on model CRUD | `403 DESIGN_MODEL_MANAGEMENT_DENIED` |
| *(Proposed 2026-12-05)* Duplicate `modelCode` or hard-delete referenced model | `409 DESIGN_MODEL_CONFLICT` |
| *(Proposed 2026-12-05)* Edit/save/delete blocked because model is not locked in `UPDATING` by caller (or locked by another Manager) | `409 DESIGN_MODEL_LOCK_CONFLICT` |
| *(Proposed 2026-12-05)* Activate model missing image, unscored, `TOO_RISKY`, invalid components, or non-existent package | `422 DESIGN_MODEL_ACTIVATION_INVALID` |

Retries reuse the same idempotency key and preserve the Member's local form
state. No unauthenticated retry may create or mutate a design.

## 10. Explicit non-goals

- Guest design persistence or Guest session storage. Local Guest preview changes
  are allowed only in memory and are not a design lifecycle state.
- Booking/ticket attachment or per-ticket design assignment.
- Retail product customization.
- AI image analysis or AI price suggestion.
- Custom-order creation, quote, payment or fulfilment.
- Direct catalogue-table mutation outside Manager CRUD of `ring_catalogue_models` proposed in §4.2 (materials, shapes, gemstones, attachments, and workshop packages remain read-only dependencies in this feature).
- Public sharing or marketplace publishing of Member designs.

## 11. Acceptance scenarios

1. Guest sees the design entry, can browse public options and can change local
   preview parameters, but the first configure/save/evaluate action opens sign-in
   and makes no protected API call.
2. Active Member can create and save a model-based or blank design from general
   discovery or a compatible workshop page. Published-model evaluation includes
   every default component and attachment, not only material and shape.
3. Member can view only own designs and history; another Member receives a safe
   authorization error.
4. Invalid/inactive/incompatible options are rejected before version creation.
5. The 10-gemstone and engraving limits are enforced by frontend feedback and
   backend validation.
6. Save/Evaluate creates immutable versions and stale updates return `409`.
7. Archive preserves history and does not hard-delete rows.
8. Server-owned policy classifies and recommends in the precedence above,
   including no workshop recommendation beyond the too-risky cutoff; threshold
   equality follows the documented strict `>` rule.
9. Recommendation never hides other workshops or changes booking/payment state.
10. Feature-012 never creates or locks a booking/ticket design attachment.
11. Feature-004 can consume only an immutable Member-owned snapshot.
12. Active Admin can preview and publish a complete policy; Manager and all
    other actors cannot read its private administration API or mutate any
    difficulty value through catalogue commands.
13. A new policy affects only later evaluations. Historical design reads retain
    their prior score and version, and simultaneous/stale Admin publications
    cannot partially replace the effective policy.
14. Admin preview lists every active published model's before/after score and
    eligibility. Publish is rejected atomically when a model would lose a
    required score, become invalid or exceed the candidate too-risky cutoff;
    catalogue activation/retirement cannot bypass this guard.
15. A 3.5g Silver 925 design remains valid and shows an advisory excess-material
    amount. Copper/Steel designs remain scoreable without a false workshop
    recommendation; Silver Clay advice for S925 discloses S999.
16. *(Proposed 2026-12-05)* An active Manager can create a suggested ring model
    with an uploaded image via shared media, see its live server-computed
    difficulty score under the active Admin policy, save an unscored or `TOO_RISKY`
    configuration only as Inactive (`isActive = false`), and activate it once
    revised within valid limits.
17. *(Proposed 2026-12-05)* Editing an existing model requires acquiring the
    `UPDATING` lock (broadcast via SSE to other Managers), rejects API updates
    unless `UPDATING` and locked by the caller, preserves in-progress edits and
    lock across browser close, keeps the last saved active version visible to
    customers until Save completes, allows deactivation at any time, permits hard
    deletion only when unreferenced by Member designs, and denies all non-Manager
    roles.

## 12. Technical Projection for Admin & Audit (C7 Compliance)

> [!IMPORTANT]
> **Đồng bộ mã nguồn & Kiến trúc cho Agent/Lập trình viên tiếp theo:**
> - **Endpoint:** `GET /api/v1/workshop-designs/{designId}/technical-projection`
> - **Quyền truy cập (Authorized Roles):** `ADMIN`, `MANAGER` (Guest, Member, Staff: `403 FORBIDDEN` / `401 UNAUTHORIZED`).
> - **DTO phía Backend:** `WorkshopRingDesignTechnicalProjectionDto` (`edu.fpt.sep490_g22.ppswbs_backend.features.ringdesignconfiguration.dto.WorkshopRingDesignTechnicalProjectionDto`).
> - **Nguyên lý Phân tách Trách nhiệm (Separation of Duties):**
>   - Admin có nhiệm vụ kiểm toán kỹ thuật, giám sát cấu hình nhẫn và đối soát quy tắc (rule version, độ khó difficulty score), nhưng **tuyệt đối không được can thiệp thương mại** hoặc xem thông tin cá nhân khách hàng.
>   - Do đó, Technical Projection **loại bỏ/mask** toàn bộ: giá ước tính thương mại (`estimatedPrice`, tiền tệ), thông tin người sở hữu (`ownerReference`, `ownerType`), ảnh `previewImageUrl` có thể chứa khắc cá nhân, và dữ liệu nhạy cảm khắc laser của khách (base64 hình ảnh hoặc text khắc riêng tư).
>   - Technical Projection **chỉ cung cấp** các thông số kỹ thuật phục vụ kiểm toán: `designId`, `packageReference`, `designVersion`, `designType`, `renderMode`, `sectorCount`, `status`, `materialReference`, `shapeReference`, `ringSize`, `difficultyScore`, `rulesVersion`, `isLocked`, `createdAt`, `updatedAt`.
> - **Khi tích hợp Frontend Admin/Audit:** Khi phát triển màn hình kiểm toán mẫu nhẫn cho Admin, frontend gọi trực tiếp endpoint `GET /api/v1/workshop-designs/{designId}/technical-projection`, không gọi endpoint thương mại `/api/v1/workshop-designs/{designId}`.
