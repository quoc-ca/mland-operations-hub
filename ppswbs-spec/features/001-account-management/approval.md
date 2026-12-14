# Tech Lead Approval Record: Account Management (FE-001)

## Revision R-INT-ROLE — 2026-12-14 Internal Provisioning Out-of-Scope Role Validation (`T144`)

**Decision state:** **APPROVED FOR SCOPED IMPLEMENTATION of `T144`**. **Approved by (Tech Lead):** **Phan Sơn**. **Approval date:** `2026-12-14`. **Authority/evidence:** explicit Tech Lead instruction in this specification session on `2026-12-14` (“kiểm tra lại nốt nếu ko còn vấn đề thì approve - Phan Sơn”) after resolving `400 VALIDATION_ERROR`, no Account audit (`FR-023` malformed-input boundary), Spring MVC `@Valid`/deserialization order before `verifyAdmin()`, and optional/`null` `fieldErrors` on `HttpMessageNotReadableException`. Does not assert backend code or runtime tests are complete yet.

**Approved revision and paths:**
- `ppswbs-spec/features/001-account-management/contracts/account-management.openapi.yaml` (`InternalProvisionableRole` enum `[STAFF, MANAGER]`, `InternalAccountCreateRequest.role`, `'400'` contract on `/api/v1/internal-accounts` and `/api/v1/admin/accounts/internal`, updated 2026-12-14)
- `ppswbs-spec/features/001-account-management/spec.md` (`FR-048` and Edge Cases for out-of-scope/invalid role rejection, updated 2026-12-14)
- `ppswbs-spec/features/001-account-management/design/workflows.md` (`WF-03` step 1 & failure branch 4, updated 2026-12-14)
- `ppswbs-spec/features/001-account-management/design/revision-2026-11-24.md` (typed error outcomes, updated 2026-12-14)
- `ppswbs-spec/features/001-account-management/tasks.md` (`Phase 23`, `T144`, updated 2026-12-14)
- `ppswbs-spec/features/001-account-management/verification.md` (`V-04` marked `PARTIAL (T144 PENDING)` until `T144` evidence is recorded, updated 2026-12-14)

**Approved scope:**
- Restrict `POST /api/v1/internal-accounts` and `POST /api/v1/admin/accounts/internal` request role to `InternalProvisionableRole` (`STAFF`, `MANAGER` only).
- Reject any role outside `{STAFF, MANAGER}` (`MEMBER`, `ADMIN`, retired `CARRIER`, unknown string, empty string, or `null`) at request validation/deserialization with `400 VALIDATION_ERROR` (handling `HttpMessageNotReadableException` in `AccountExceptionHandler` with optional/`null` `fieldErrors`, instead of `500 INTERNAL_ERROR`), keeping default Spring MVC `@Valid`/deserialization order before `verifyAdmin()` (`403`).
- Guarantee zero idempotency, Location, Firebase, Account, invitation, or Account audit side effects, and verify via `MockMvc`/integration tests (`V-04`).

---

## Revision R-CAR-RET — 2026-12-13 Retirement of `CARRIER` Role (Migration `V237`)

**Decision state:** **APPROVED FOR SCOPED IMPLEMENTATION of `T143`** (and spec/design retirement alignment with `V237`). **Approved by (Tech Lead):** **Phan Sơn**. **Approval date:** `2026-12-13`. **Authority/evidence:** explicit Tech Lead instruction in this specification session on `2026-12-13` following pre-approval review (“review nốt trước khi approve... còn ko thì approve”). Does not assert frontend cleanup `T143` or runtime tests are complete yet.

**Proposed revision and paths:**
- `ppswbs-spec/features/001-account-management/spec.md` (removed `CARRIER` from US1, US3, `FR-002`, `FR-003`, `FR-009`, `FR-011`, `FR-012`, `FR-013`, `FR-017`, `FR-019`)
- `ppswbs-spec/features/001-account-management/plan.md` (removed `CARRIER` / `/carrier` routing; marked Revision `2026-11-20` superseded)
- `ppswbs-spec/features/001-account-management/research.md` (marked `D-24` superseded by `V237`)
- `ppswbs-spec/features/001-account-management/quickstart.md` (removed `/carrier` redirect and `CARRIER` route-masking step; marked `V-14` superseded)
- `ppswbs-spec/features/001-account-management/contracts/r-inv.openapi.yaml` (removed `CARRIER` from `create-internal-account` description)
- `ppswbs-spec/features/001-account-management/design/architecture.md` (removed `CARRIER` redirect and marked `R-CAR` boundary retired)
- `ppswbs-spec/features/001-account-management/design/workflows.md` (removed `CARRIER` / `/carrier` routing; marked `WF-12` superseded)
- `ppswbs-spec/features/001-account-management/design/ui-flow.md` (removed `CARRIER` actor/route-category/redirect; marked `Revision CARRIER UI` superseded)
- `ppswbs-spec/features/001-account-management/design/revision-2026-11-24.md` (removed `CARRIER` references in R-INV provisioning/collision rules)
- `ppswbs-spec/features/001-account-management/tasks.md` (marked `Phase 13` superseded; added `Phase 22` / `T143` for FE cleanup & `/carrier*` → `/404` verification)
- `ppswbs-spec/features/001-account-management/verification.md` (marked `4.9 Revision R-CAR` superseded)

**Handoff note for code persona (outside `ppswbs-spec` scope):**
- Backend `V237__remove_carrier_role.sql` and `features/accountmanagement` Java sources already have `CARRIER` removed, whereas frontend `ppswbs_frontend/src/features/accountmanagement/` still retains `CARRIER` leftovers in `accountmanagement.css` (lines 827–829), `messages.profile.js` (line 140), and `tests/routeAccessGuard.test.tsx` (line 185) for cleanup under the frontend code persona.

---

## Revision R-SEC-SYNC — 2026-12-12 Security Filter-Chain & Public-Route Synchronization

**Decision state:** **APPROVED FOR SCOPED IMPLEMENTATION of `T139`–`T142`**. **Approved by (Tech Lead):** **Phan Sơn**. **Approval date:** `2026-12-12`. **Authority/evidence:** explicit Tech Lead instruction in this specification session on `2026-12-12` following pre-approval review (“Có — cập nhật nốt 2 chi tiết vừa chốt vào T140/T141 và ghi nhận Tech Lead approval (Phan Sơn, 2026-12-12) cho R-SEC-SYNC (T139–T142) vào approval.md, gỡ nhãn DRAFT ở tasks.md Phase 21”). Does not assert production code or runtime tests are complete yet.

**Approved revision and paths:**
- `ppswbs-spec/features/001-account-management/plan.md` (`R-SEC-SYNC` architecture/structure update, updated 2026-12-12)
- `ppswbs-spec/features/001-account-management/design/architecture.md` (`IntegrationSecurityConfiguration` and `facade/PublicEndpointPolicy`, updated 2026-12-12)
- `ppswbs-spec/features/001-account-management/design/workflows.md` (`WF-01` `R-SEC-SYNC` admission split, updated 2026-12-12)
- `ppswbs-spec/features/001-account-management/tasks.md` (`Phase 21`, `T139`–`T142`, updated 2026-12-12)

**Approved scope:**
- Isolate pure server-to-server callbacks (`POST /api/v1/integrations/ghtk/shipment-updates` and `GET /api/v1/integrations/payments/vnpay/events`) into `configuration/IntegrationSecurityConfiguration` (`@Order(Ordered.HIGHEST_PRECEDENCE + 30)`, exact `OrRequestMatcher`, `STATELESS`, CORS/CSRF disabled, no `IdentityGateFilter`; unmapped `/api/v1/integrations/**` paths fall through to `SecurityConfiguration`).
- Extract a pure stateless `features/accountmanagement/facade/PublicEndpointPolicy` (no `@Component`, preserving `@WebMvcTest` slices and 1-way `configuration -> accountmanagement.facade` dependency) using exact `AntPathRequestMatcher`s directly on `HttpServletRequest` for `alwaysPublic` (including `/api/v1/integrations/payments/simulator/*`, `GET /api/v1/workshop-packages`, `GET /api/v1/workshop-packages/*`) vs `guestOptionalBearer` (bypass `IdentityGateFilter` only when `Authorization` header is absent) plus `OPTIONS` bypass, separate from `CatalogueSecurityConfiguration`, `LoyaltySecurityConfiguration`, and `ManagementSecurityConfiguration`.
- Refactor `SecurityConfiguration` and `IdentityGateFilter` to consume `PublicEndpointPolicy`, remove redundant `isAiSupportMessage` special-case in `IdentityGateFilter.doFilterInternal` (preserving `?token=` handling for filtered routes), and add full `SecurityFilterChain` (`MockMvc` + `springSecurity()`) and `ModulithArchitectureTests` verification (`T142`).

---

## Revision R-NAD-V2 — 2026-12-11 Post-Merger Two-Level Administrative Directory

**Decision state:** **APPROVED FOR SCOPED IMPLEMENTATION of `T135`–`T138`**. **Approved by (Tech Lead):** **Phan Sơn**. **Approval date:** `2026-12-11`. **Authority/evidence:** explicit Tech Lead instruction in this specification session on `2026-12-11` confirming that the JSON dataset (`local-notes/vn_provinces.json`) is finalized, FE-008 is being updated on another branch to use the new administrative directory (`VN-2026-V2`), and `R-NAD-V2` is approved. Supersedes the pre-merger 63-province `VN-2026-V1` data scope in `R-NAD`.

**Approved revision and paths:**
- `ppswbs-spec/features/001-account-management/spec.md` (`In scope`, `Decisions`, `FR-038`, `FR-041` updated to `VN-2026-V2` 34 provinces with 2-digit GSO codes `01`–`96` and nationwide communes/wards/special zones; `FR-042` deferred to migration-managed seed; `Key Entities` `Member Address` cleaned up to 2-level)
- `ppswbs-spec/features/001-account-management/data-model.md` (`VN-2026-V2` entity descriptions and Stage 2 migration/reset decision)
- `ppswbs-spec/features/001-account-management/design/workflows.md` (`WF-09`, `WF-10` cleaned up from 4-level `district`/`hamlet` to 2-level `provinceCode`/`communeCode`)
- `ppswbs-spec/features/001-account-management/contracts/interfaces.md` (`MemberAddressSnapshot` aligned to 2-level fields)
- `ppswbs-spec/features/001-account-management/quickstart.md` (`Scenario V-10` updated to 2-level `VN-2026-V2`)
- `ppswbs-spec/features/001-account-management/verification.md` (`V-15` added for `VN-2026-V2`)
- `ppswbs-spec/features/001-account-management/plan.md` (`Revision 2026-12-11`)
- `ppswbs-spec/features/001-account-management/tasks.md` (`Phase 20`, `T135`–`T138`)

**Approved scope & cross-feature note:**
- Activate `VN-2026-V2` via append-only Flyway migration from the finalized JSON dataset, archive `VN-2026-V1`, and reset `member_addresses` (leaving historical FE-008 `address_snapshot_json` untouched).
- Update `AdministrativeDivisionService` (`DEFAULT_DIRECTORY_VERSION = "VN-2026-V2"`, remove `normalizeProvinceCode`, update in-memory fallback to `01`/`79`/`48`) and remove legacy 4-level aliases/fallbacks (`/api/v1/addresses/districts`, `/api/v1/addresses/wards`, FE `provinceId`/`wardId`).
- FE-008 is being updated independently on another branch to align with `VN-2026-V2`.

---

## Revision R-EVG — 2026-11-30 Email Verification Gate Expansion & Registration Reminder

**Decision state:** **APPROVED FOR SCOPED IMPLEMENTATION of `T131`–`T134`**. **Approved by (Tech Lead):** **Phan Sơn**. **Approval date:** `2026-11-30`. **Authority/evidence:** explicit Tech Lead instruction in this specification session (“Approve & cập nhật approval.md + gỡ nhãn DRAFT/PENDING tại đây”). Does not alter open external/verification gates (`T047`, `T116`, `T117`, `T124`, `T130`) and does not claim production code or runtime tests are complete yet.

**Approved revision and paths:**
- `ppswbs-spec/spec-general.md` (§2 Post-authentication routing, §3 Verified-email gate baseline, updated 2026-11-30)
- `ppswbs-spec/features/001-account-management/spec.md` (`Session 2026-11-03` updated, `Session 2026-11-30`, `FR-004`, `FR-006`, `FR-036`)
- `ppswbs-spec/features/001-account-management/plan.md` (updated 2026-11-30)
- `ppswbs-spec/features/001-account-management/design/{workflows,ui-flow}.md` (updated 2026-11-30)
- `ppswbs-spec/features/001-account-management/contracts/account-management.openapi.yaml` (`403 EMAIL_NOT_VERIFIED` on Member address write endpoints)
- `ppswbs-spec/features/001-account-management/tasks.md` (`Phase 19`, `T131`–`T134`)

**Approved scope:** enforce `emailVerified == true` (`403 EMAIL_NOT_VERIFIED`) on `AccountAddressController` mutations (`POST`, `PUT`, `DELETE`, `PATCH .../default`) and expose reusable frontend verification gating (`T133`: auto-recheck once on action initiation via `reloadCurrentUser` + `getFreshIdToken` + `PUT /api/v1/accounts/me/email`, proceeding immediately if verified; otherwise keeping pages viewable, blocking initiation, and presenting a verification-required notification with inline 90s-cooldown resend button and `/profile` link); stop silently swallowing `sendVerificationEmail()` errors at registration (`AuthPage.tsx`) and display a persistent non-blocking Global Unverified Reminder (`T132`).

---

## Revision R-GRD — 2026-11-29 Google Redirect-Only, Handled Collision Cleanup, Error Taxonomy & Vercel Proxy

**Decision state:** APPROVED FOR SCOPED IMPLEMENTATION of `T125`–`T130` only. **Approved by (Tech Lead):** Phan Sơn. **Approval date:** 2026-11-29. **Authority/evidence:** explicit Tech Lead instruction in this specification session (“các tài liệu đang proposed? hãy approve nó tôi cho phép”). This supersedes the `PROPOSED` gate on Revision `2026-11-29` (`T125`–`T130`); it does not alter open gates on `T047`, `T116`, `T117`, or `T124` and does not assert implementation or verification is already complete.

**Approved revision and paths:**
- `ppswbs-spec/spec-general.md` (§2 Google local & Vercel scope & Bootstrap synchronization, updated 2026-11-29)
- `ppswbs-spec/features/001-account-management/spec.md` (`Session 2026-11-29`, `FR-002`, `FR-047`)
- `ppswbs-spec/features/001-account-management/plan.md` (`Revision 2026-11-29`)
- `ppswbs-spec/features/001-account-management/research.md` (`D-25`)
- `ppswbs-spec/features/001-account-management/quickstart.md` (Vercel preview/staging Google redirect verification updates)
- `ppswbs-spec/features/001-account-management/design/{architecture,workflows,ui-flow}.md` (`Revision 2026-11-29`)
- `ppswbs-spec/features/001-account-management/tasks.md` (`Phase 18`, `T125`–`T130`)

**Approved scope:** remove `signInWithGooglePopup()` completely (`signInWithRedirect` + `getRedirectResult` only); hold `AuthProvider` status in `loading` until `PUT /api/v1/accounts/me` resolves (`FR-047`); expose `clearTransientAuthSession()` so transient Firebase cleanup on password collision does not emit `SESSION_LOST` or leave `/login`; stop silent `this.signOut()` + `return null` inside `FirebaseAuthClient.getIdToken()` and propagate typed `TOKEN_RETRIEVAL_FAILED`; display distinct cause-specific error messages (`collision`, `TOKEN_EXPIRED`/`TOKEN_REVOKED`, `TOKEN_RETRIEVAL_FAILED`, `ACCOUNT_NOT_FOUND`, `403 SUSPENDED`/`PENDING_SETUP`, network/5xx) with `correlationId`; resolve `authDomain` dynamically to `window.location.host` on supported non-localhost browser origins (`firebaseConfig.js`) with `/__/auth/:path*` and `/__/firebase/:path*` rewrites in `vercel.json` (preserving `/api/:path*` and `/payment/:path*`). Creates no REST route, OpenAPI, or DB migration change.

**Implementation condition:** execute `T125`–`T130` with focused Vitest unit/router tests plus manual localhost & Vercel staging/preview Google Sign-In verification (noting Firebase Console requires explicit non-wildcard Authorized Domains for Vercel hosts) and record results in `verification.md`.

---

## R-INV — 2026-11-24 Admin internal-account repair

**Decision state:** APPROVED FOR SCOPED IMPLEMENTATION of T106–T116 only. **Approved by (Tech Lead):** Phan Sơn. **Approval date:** 2026-11-25. **Authority/evidence:** the decision owner reviewed the amended FE-001/FE-007 plan and explicitly instructed “oke có vẻ ổn r, hãy chuyển thành approve cho tôi” in this specification session. This replaces the earlier “chờ chốt” state for the scope below; it does not approve T117 or claim implementation/verification is complete.

**Approved revision and paths:** `design/revision-2026-11-24.md` (R-INV, amended 2026-11-25 for demo preview); `spec.md` (FR-048–052 and related US3/US5 reconciliation); `plan.md` (R-INV section); `research.md` (R-INV decision); `data-model.md` (R-INV model); `design/architecture.md`, `design/workflows.md`, `design/ui-flow.md` (R-INV sections); `contracts/interfaces.md`, `contracts/account-management.openapi.yaml`, `contracts/r-inv.openapi.yaml` (R-INV paths and types); `tasks.md` (T105–T116; T117 deferred and excluded); `quickstart.md` and `verification.md` (R-INV acceptance plan). The companion FE-007 scope is recorded in its own `approval.md`.

**Approved scope:** required STAFF/MANAGER email and invitation for non-colliding email; MEMBER-only collision review and optional JSON with clearly labelled DEMO inventory; deny MEMBER retirement and occupied-email release while sources are DEMO/UNAVAILABLE or the acceptance fence is absent; Firebase-only deletion with separate confirmation; one bound UID with password or Google setup; 48 hours from invitation creation and five-minute rotating resend; two definite SMTP attempts followed by ADMIN-only manual email-content retrieval; safe partial-failure recovery; ADMIN navigation and route isolation; removal of role catalogue. Retail's server-stored cart is included in preview; browser-only unconfirmed workshop cart is excluded. This approval does not assert production code, tests or SMTP delivery are complete.

**Excluded and deferred:** FE-001 owns two consumer read interfaces for ADMIN MEMBER review/JSON. Local-only source-package mocks return visibly labelled DEMO/UNAVAILABLE records and never authorize retirement. The previously proposed FE-08 FR-08-053/T088–T090 and FE-003.1 FR-059/T174–T176 artifact edits were withdrawn from their feature packs; the two `local-notes` handoffs ask their owners for future live data. T117 MEMBER retirement, email release, live source classification and the cross-feature acceptance/retirement fence require separate owner decisions and a new scoped approval. FE-007's invitation contract is approved in its own record. Neither this mock nor this approval authorizes the full MEMBER replacement flow.

---

## Revision R-404 — Browser route masking and five-role baseline *(CARRIER role superseded 2026-12-13 — Migration `V237`)*

**Revision date**: 2026-11-20
**Approved by (Tech Lead)**: **Phan Sơn**
**Authority/evidence**: explicit approval in this specification session on 2026-11-20.
**Decision**: **APPROVED FOR IMPLEMENTATION OF RE-OPENED T074 AND T076 ONLY**.

This approval covers:

- The five fixed roles `MEMBER`, `STAFF`, `MANAGER`, `ADMIN`, and `CARRIER`; CARRIER inherits neither Member commerce/history nor internal operational authority.
- The FE-001 self-service allowlist: MEMBER/STAFF/MANAGER/ADMIN may use Profile, Address, Email and Password; CARRIER may use Password only.
- Existing account bootstrap is the sole role/status source for browser route masking. Technical resolution failure remains at the current URL with unavailable/retry; no role cache or new REST endpoint is introduced.
- A signed-in actor outside an internal route allowlist, or with `SUSPENDED`/`PENDING_SETUP` status, is replaced to `/404` before protected page render/request. `/404` is generic and has only Home navigation. Post-entry API `403` remains feature-owned.
- The approved revision artifacts are `spec-general.md`, `route-access-matrix.md`, and FE-001 `spec.md`, `plan.md`, `research.md`, `quickstart.md`, `tasks.md`, `verification.md`, and `design/{architecture,workflows,ui-flow}.md`.

**Implementation condition**: T074/T076 must produce fresh V-15 evidence. The removed pre-R-404 `403 → Home` evidence must not be reused. This approval does not authorize REST/OpenAPI, schema, backend authorization, Firebase project or Hosting changes.

---

## Revision R-CAR — CARRIER (GHTK) account and demo fixture *(Superseded 2026-12-13 — Migration `V237`)*

**Revision date**: 2026-11-20
**Approved by (Tech Lead)**: **Phan Sơn**
**Authority/evidence**: explicit Tech Lead decisions in this specification session: approve the CARRIER proposal and align its demo account with the existing repository demo-account pattern.
**Decision**: **APPROVED FOR IMPLEMENTATION OF T084–T088 ONLY**.

This approval covers:

- Fixed role `CARRIER`, display name `Đối tác vận chuyển (GHTK)`, Admin-only provisioning, no Workshop Location assignment, and no transition to or from another role.
- Immediate `ACTIVE` CARRIER creation through Firebase email/password identity provisioning; normal runtime password input remains write-only and is excluded from persistence, logs, audit records, and API responses.
- Admin list/detail/filter/maintenance, immutable CARRIER email, Admin-only display-name/phone edit, standard suspension/restoration, and CARRIER password change through the eligible password-owner flow.
- Shared sign-in routing/guards that send a resolved CARRIER to FE-08-owned `/carrier` without Member or internal navigation; FE-08 owns delivery behavior and enforces `CARRIER` plus `ACTIVE` through the Account facade.
- The demo/test fixture `ghtk.test@mland.vn` / `CarrierTest@123456`, display name `Đối tác vận chuyển (GHTK)`, phone `0900000000`, and Firebase-issued UID. This credential is an explicit demo/test-only exception permitted in the existing seed/test documentation pattern; it is not a production credential policy.

**Implementation condition**: create the Firebase demo identity first and use its issued UID in the append-only database seed/migration. Fresh V-14 evidence must prove the fixture sign-in and direct `/carrier` routing; production credential handling must retain the normal write-only rule.

---

## Revision R-NAD — Nationwide Administrative Divisions, 401 Orphan Token Handling & Google Redirect Synchronization

**Revision date**: 2026-11-16
**Approved by (Tech Lead)**: **Phan Sơn**
**Authority/evidence**: explicit Tech Lead update in session on 2026-11-16 adding requirements FR-041 (Directory VN-2026-V1 covering all 63 provinces and WARD/COMMUNE/SPECIAL_ZONE nationwide), FR-046 (401 ACCOUNT_NOT_FOUND terminal failure handling without retry storm), and FR-047 (Google Redirect Sign-In & Bootstrap Synchronization).
**Decision**: **APPROVED FOR SPECIFICATION & ARCHITECTURE DESIGN**.

This approval covers:
- Administrative Directory Version `VN-2026-V1` expansion to all 63 provinces and nationwide communes/wards/special zones (including Hoàng Sa, Trường Sa, Phú Quốc, Côn Đảo, Lý Sơn, Cô Tô, Cát Hải, Bạch Long Vĩ, Cồn Cỏ, Phú Quý...).
- Terminal session handling for `401 ACCOUNT_NOT_FOUND` without forced token refresh retries.
- Google Redirect Sign-In synchronization ensuring account bootstrap (`PUT /api/v1/accounts/me`) completes before global session readiness.

---

## Revision R-MAR — Internal Alert Recipients Facade (FR-045)

**Revision date**: 2026-11-14
**Approved by (Tech Lead)**: **Phan Sơn**
**Authority/evidence**: explicit Tech Lead update in commit `6c3a2985` and session prompt on 2026-11-14 adding requirement FR-045 and its facade contract in `contracts/interfaces.md`.
**Decision**: **APPROVED FOR IMPLEMENTATION OF T082–T083 ONLY**.

This approval covers the addition of `AccountFacade.listActiveManagerEmails()` per FR-045, serving consumer Feature 003.1 (FR-040a internal late-payment alert recipients).

**Approved behavior and boundary**:
- Internal read-only facade method returning de-duplicated, sorted list of login emails for Accounts with `role = MANAGER` and `status = ACTIVE`.
- `ADMIN` accounts are excluded. Returns empty list when none qualifies.
- Read-only; creates no Account audit event.
- Approved PII exception: caller MUST use only inside own transaction to address internal alerts; MUST NOT appear in domain events, audit records, logs, or consumer persistence.

---

## Revision R-MGA — Manager-global authorization alignment

**Revision date**: 2026-11-14
**Approved by (Tech Lead)**: **Phan Sơn**
**Authority/evidence**: explicit Tech Lead decisions in this specification session on 2026-11-14: (1) an active Manager has global operational authority for actions explicitly authorized to Manager; (2) Manager Location assignments are organizational while Staff remains Location-scoped; and (3) the Staff-only roster contract change is approved.
**Decision**: **APPROVED FOR IMPLEMENTATION OF T078–T081 ONLY**.

This approval covers the 2026-11-14 Manager-global authorization revision in
`spec.md`, `plan.md`, `research.md` (D-23), `data-model.md`,
`contracts/interfaces.md`, `design/{architecture,workflows,ui-flow}.md`,
`tasks.md`, and `verification.md`.

**Approved behavior and boundary**:

- An `ACTIVE` Manager is authorized from `CurrentAccountActor` for an action
  that the owning feature explicitly authorizes to Manager. The authorization
  path neither resolves Location scope nor fails because that dependency is
  unavailable.
- A Manager retains one or more Location assignments as organizational data;
  those assignments do not narrow Manager-authorized operations. Staff remains
  Location-scoped and still depends on current effective Location scope.
- `findEligibleRoster(workshopLocationId, role)` is replaced by
  `findEligibleRoster(workshopLocationId)`. It returns only active eligible
  Staff and is not a Manager directory or Manager authorization mechanism.

**Implementation condition**: implementation may now execute T078–T081 in
dependency order. It must create fresh V-04, V-06 and V-07 evidence; historical
evidence is not evidence for this revision. This approval does not authorize a
new role, dynamic RBAC, a REST endpoint, or Manager authority over Admin-only,
ownership-only, or public actions.

---

## Revision R-SL — Shared Session Lifecycle & Google Redirect

**Revision date**: 2026-11-06
**Approved by (Tech Lead)**: **Phan Sơn**
**Authority/evidence**: explicit user approval in this specification session on 2026-11-06.
**Decision**: **APPROVED FOR THE SCOPED FRONTEND IMPLEMENTATION HANDOFF ONLY**.

This approval is a new, traceable revision for the following artifact paths and scope:

| Artifact | Approved revision scope |
| --- | --- |
| `ppswbs-spec/spec-general.md` | Canonical shared browser session/navigation lifecycle matrix, route inventory, flash/data rules, and local Google redirect boundary. |
| `ppswbs-spec/features/001-account-management/spec.md` | FR-041 plus session clarifications and the revised Profile session-loss recovery. |
| `ppswbs-spec/features/001-account-management/plan.md` | R-SL frontend units, boundaries, data flow and handoff gate. |
| `ppswbs-spec/features/001-account-management/research.md` | D-21/D-22 decisions and production Firebase open item. |
| `ppswbs-spec/features/001-account-management/design/{architecture,workflows,ui-flow}.md` | Shared boundary architecture, WF-11, route/UI state inventory. |
| `ppswbs-spec/features/001-account-management/tasks.md` | Unstarted T069–T077 implementation tasks. |
| `ppswbs-spec/features/001-account-management/verification.md` | V-13 automated/manual evidence requirements. |

**Included behavior**: user sign-out and session loss/`401` use Home `replace`; direct Guest/private access uses `/login` `replace`; login always Home; `403` retains session and safely returns Home; loading/unconfigured behavior, alias compatibility, transient flash, draft cleanup, race precedence, and Google redirect-only handling are exactly as stated in `spec-general.md`.

**Explicit exclusions**: REST/OpenAPI, database/migrations, backend authorization/RBAC, Firebase project/emulator/Hosting configuration, production domain and `authDomain` decisions. Feature-003.1 keeps ownership of booking contact-proof/Magic-Link mechanics. A `403` notice does not create a cross-feature authorization rule.

**Implementation condition**: A frontend implementation persona may execute only T069–T077 within this scope and must add V-13 evidence. This approval does not assert that code/tests have already been changed, nor does it supersede outstanding production/release gates.

---

## Historical approval record (2026-11-03)

**Dự án**: PPSWBS / Mland
**Feature**: FE-001 Account Management
**Branch**: `son`
**Ngày phê duyệt**: 2026-11-03
**Người phê duyệt (Tech Lead)**: Phan Sơn

---

## 1. Quyết định phê duyệt thiết kế

Theo thẩm quyền Tech Lead dự án PPSWBS/Mland và căn cứ quy định tại [AGENT.md](../../AGENT.md) §5, tôi xác nhận phê duyệt toàn bộ bộ tài liệu đặc tả và thiết kế (Specification & Design Pack) của Feature **FE-001 Account Management** để chuyển giao sang giai đoạn triển khai (Implementation Phase).

Mọi blocker thiết kế (Gate D01 đến D20) đã được rà soát và giải quyết dứt điểm cho cả phạm vi bổ sung:
- **Chuẩn hóa Timezone UTC+7 (`Asia/Ho_Chi_Minh`)**: Đã chuẩn hóa toàn diện cấu hình JDBC, JVM và Jackson; DB `DATETIME` phản ánh trực tiếp giờ Việt Nam.
- **Sổ địa chỉ nhận hàng Member (Shopee model) & Tích hợp FE-08**: Đã chốt trọn vẹn hợp đồng REST API, Modulith Facade (`MemberAddressSnapshot`), quy tắc nghiệp vụ (giới hạn 10 địa chỉ, địa chỉ mặc định, chuẩn hóa SĐT, danh mục hành chính GHTK cấp 1-4, Hard Delete).
1. **OpenAPI 3.1.0** đã được sinh đầy đủ tại `contracts/account-management.openapi.yaml`, phản ánh chính xác các route và DTOs đã duyệt.
2. **Kế hoạch kiểm chứng** tại `verification.md` đã được chuẩn hóa đầy đủ từ V-01 đến V-09, phân định rõ bằng chứng thiết kế (Design-level) và bằng chứng chạy thực tế (Implementation-level).
3. **Cơ chế lưu trữ AuditOutcome** đã chốt Option B (`AuditOutcome` Java enum + `VARCHAR(16) NOT NULL` append-only migration).
4. **Phạm vi MVP** được xác định rõ ràng: Phase 1–6 (T001–T037) cùng các task polish bắt buộc (T044–T046, T048–T050). US5 (T038–T043) và quét WCAG 2.2 AA (T047) được hoãn sang đợt bàn giao hoàn chỉnh (Full Delivery).

---

## 2. Danh mục tài liệu và phiên bản được phê duyệt

| STT | Tài liệu | Đường dẫn | Trạng thái phê duyệt |
|---|---|---|---|
| 1 | Feature Specification | `ppswbs-spec/features/001-account-management/spec.md` | **APPROVED** (FR-001–FR-040, SC-001–SC-009, US1–US6) |
| 2 | Implementation Plan | `ppswbs-spec/features/001-account-management/plan.md` | **APPROVED** (React 19, Spring Modulith, Route groups, Timezone UTC+7, Member Addresses) |
| 3 | Physical Data Model | `ppswbs-spec/features/001-account-management/data-model.md` | **APPROVED** (7 entities including MemberAddress, Timezone contract) |
| 4 | Internal Facade Contracts | `ppswbs-spec/features/001-account-management/contracts/interfaces.md` | **APPROVED** (TargetFactsOutcome, RosterOutcome, CurrentAccountActor, MemberAddressSnapshot) |
| 5 | REST Transport Contract | `ppswbs-spec/features/001-account-management/contracts/account-management.openapi.yaml` | **APPROVED** (OpenAPI 3.1.0 production specification with /accounts/me/addresses and /addresses endpoints) |
| 6 | Architecture Design | `ppswbs-spec/features/001-account-management/design/architecture.md` | **APPROVED** (Production unit blueprint, CORS, Bearer policy, Address & Timezone components) |
| 7 | Workflow Design | `ppswbs-spec/features/001-account-management/design/workflows.md` | **APPROVED** (WF-01 đến WF-10, gồm WF-09 Address Book và WF-10 FE-08 Order Snapshot) |
| 8 | UI Flow Design | `ppswbs-spec/features/001-account-management/design/ui-flow.md` | **APPROVED** (Route authorization, AddressBookPage, AddressModal, screen states) |
| 9 | Task Breakdown | `ppswbs-spec/features/001-account-management/tasks.md` | **APPROVED** (63 tasks, including US6 T055–T063 and Timezone T053–T054) |
| 10 | Verification Report & Plan | `ppswbs-spec/features/001-account-management/verification.md` | **APPROVED** (V-01 đến V-11 matrix, acceptance evidence placeholders) |
| 11 | Phase 0 Research Log | `ppswbs-spec/features/001-account-management/research.md` | **APPROVED** (Decisions D-01 đến D-19) |
| 12 | Specification Checklist | `ppswbs-spec/features/001-account-management/checklists/requirements.md` | **APPROVED** (Audited 16/16 pass) |

---

## 3. Điều kiện tiên quyết & Hướng dẫn cho Persona Triển khai (Implementation Persona)

Khi persona triển khai code tiếp nhận tài liệu để lập trình:

1. **Thực thi và lưu bằng chứng cho T003 & T005 trước tiên**:
   - `T003`: Chạy migration và kiểm tra `spring.jpa.hibernate.ddl-auto=validate` trên MySQL (cả database mới và upgrade từ V5). Ghi log kiểm chứng vào Section 4.1 của `verification.md`.
   - `T005`: Chạy `npm run dev` trên `ppswbs_frontend/` và xác nhận dev server hoạt động tại `http://localhost:5173`.
2. **Refactor đồng bộ thuật ngữ trong Code**:
   - Đổi tên `activeLocationIds` trong code backend (entity, DTO, facade) thành `activeWorkshopLocationIds` để khớp hoàn toàn với spec FR-028/029 và contracts.
3. **Triển khai Frontend tuần tự theo MVP**:
   - Bắt đầu với US1 (T016, T017, T018: Auth client, current account hook, AuthPage).
   - Tiếp tục với US2 (T023, T024, T051, T052: Profile, email sync gate, 90s cooldown).
   - Tiếp tục với US3 & US4 (T031, T032, T037: Admin internal create, resend, suspend/restore).
   - T046: Hoàn thiện `AccountManagementApiClient.ts` bám sát `account-management.openapi.yaml`.
4. **Không thay đổi các quyết định đã duyệt**:
   - Không chuyển sang dùng session/cookie; chỉ dùng bearer Firebase ID token.
   - Không tự động sync quyền qua event hoặc cache scope Workshop.
   - Không bắt raw password hoặc link kích hoạt Firebase vào database hay log.

---

**Xác nhận phê duyệt bàn giao**:
*Tech Lead*: **Phan Sơn**
*Ngày*: 2026-11-03
*Kết luận*: **ĐỦ CHI TIẾT ĐỂ BÀN GIAO TRIỂN KHAI (READY FOR IMPLEMENTATION)**
