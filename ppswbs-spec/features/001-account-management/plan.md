# Implementation Plan: Account Management (FE-001)

**Date created**: 2026-10-26
**Date updated**: 2026-12-12
**Author**: Phan Sơn
**Last updated by**: Phan Sơn

**Branch**: `son` | **Spec**: [spec.md](spec.md)

**2026-11-27 implementation correction:** Execute T120–T123 for the independent invitation happy case and shared navigation; retain T116/T124 and FE-007 T045 for configured Firebase/mail end-to-end evidence. The setup URL uses `FRONTEND_BASE_URL` and `/invitations/setup`; exchange is public, while completion requires bound-UID authentication and method proof. Duplicate-email collision, account deletion, and T117 MEMBER retirement remain outside this correction.

**Input**: Historical approved design artifacts plus the 2026-11-14 Manager-global authorization revision in spec.md, data-model.md, contracts/interfaces.md, design/architecture.md, design/workflows.md, and design/ui-flow.md. Revision R-MGA in `approval.md` approves this revision for T078–T081; it supersedes no other approval record. This plan otherwise supersedes the legacy Member Profile plan entirely.

---

## Summary

FE-001 delivers the Mland account lifecycle: email/password and Google redirect sign-in, in-place credential re-authentication, profile/credential self-service, Admin provisioning and maintenance of internal Staff/Manager accounts, account suspension/restoration, a shared backend identity gate, a typed internal facade for Workshop consumers, and member shipping address book management (Shopee model) with GHTK-compatible administrative divisions and order snapshot facade for FE-008 Retail Order & Fulfillment. It also establishes system-wide timezone standardization to Vietnam local time (`Asia/Ho_Chi_Minh`, UTC+7) for MySQL persistence, JDBC connection, and API responses. Email verification is enforced server-side (`403 EMAIL_NOT_VERIFIED`) for Profile save, Member Address Book mutations, and protected Member operations in consuming features (`003.1`, `004` custom design/order, `008`, `012`, `013`), while AI Chat (`/ai-support`) and Guest flows remain open; on registration, FE reports verification-email dispatch outcome without swallowing failures and displays a persistent non-blocking Global Unverified Reminder, while protected business pages remain viewable and show a verification-required notification when an unverified Member attempts to initiate a gated action. On Profile entry or reload icon action, the frontend reloads Firebase user state, forces a fresh bearer, synchronizes the Account snapshot, and the backend still decides the command. No Firebase callback/webhook, custom action handler, or background verification job is part of V1. This plan reflects every clarification session through 2026-11-30, including the R-SL browser-session revision.

**Technical approach**: React + Vite SPA (client-side); Java 21 / Spring Boot REST / Spring Modulith backend; Firebase Authentication for identity/credential management; MySQL + Flyway migrations; JPA/Spring Data persistence; FE-07 (Notification) and FE-003 (Workshop) as downstream consumers.

---

## Technical Context

**Language/Version**: Java 21 (backend); TypeScript / React 19 + Vite (frontend)

**Primary Dependencies**:
- Backend: Spring Boot (latest approved), Spring Modulith, Spring Data JPA, Flyway, Firebase Admin SDK, Spring Security
- Frontend: React 19, Vite, Firebase Web SDK, React Router

**Storage**: MySQL (authoritative business state — Account, Profile, MemberAddress, Assignment, Provisioning, Audit, NotificationIntent; all `DATETIME(6)` values standardized on `Asia/Ho_Chi_Minh` UTC+7); Firebase Authentication (credentials, bearer tokens, session invalidation)

**Testing**: JUnit 5 / Spring Boot Test / Spring Modulith module verification (backend); Vitest / React Testing Library (frontend). No TDD mandate in spec; tests are required only for integration evidence items listed in `verification.md`.

**Target Platform**: Local development environment (`http://localhost:5173` frontend, Spring Boot backend). Staging/production is a separate approved release scope.

**Project Type**: Full-stack web service — separate React SPA + Spring Boot REST API modular monolith (Spring Modulith)

**Performance Goals**: Standard SPA/REST latency for a small-to-medium business; no explicit throughput target in V1 spec.

**Constraints**:
- Bearer-only credential transport; no browser auth cookie, server session, app JWT, or refresh-token system (V1)
- Local CORS origin is exactly `http://localhost:5173`; no wildcard; `Access-Control-Allow-Credentials: false`
- `spring.jpa.hibernate.ddl-auto=validate`; no `update`, Flyway bypass, or test-only schema workaround
- Flyway migrations use repository-wide append-only integer sequence; no editing of applied migrations; new `member_addresses` table created via append-only migration
- System timezone is strictly standardized to `Asia/Ho_Chi_Minh` (UTC+7): JDBC URL enforces `connectionTimeZone=Asia/Ho_Chi_Minh&forceConnectionTimeZoneToSession=true`, application default timezone is `Asia/Ho_Chi_Minh`, and Jackson serializers output ISO-8601 with `+07:00` offset
- `AccountAuditEvent.outcome` must use Java `AuditOutcome` enum (`SUCCESS`/`FAILURE`) persisted as `VARCHAR(16)`; append-only migration from V5 is required before any MySQL integration test
- No cache, event replication, cross-module transaction, or Workshop Location scope in the identity gate actor
- Member verification email is sent by Firebase Web SDK on the signed-in owner’s explicit request; V1 uses Firebase’s default action handler and does not persist email action codes

**Scale/Scope**: 6 user stories; 40 functional requirements; 10 workflows; 7 backend entity types; 4 facade methods (2 for Workshop consumers, 2 for FE-008 shipping address snapshot); local-only acceptance

---

## Constitution Check

*GATE: Must pass before Phase 0. Re-checked after Phase 1 design.*

| Principle | Status | Evidence |
|-----------|--------|----------|
| I — Module Integrity | ✅ MET | FE-001 owns all Account entities/DAOs/services; only `facade/` is exposed cross-feature. Spring Modulith package structure enforced: `features/accountmanagement/{controller,dto,dao,entity,service,facade}`. No raw SQL; Flyway append-only. `workshopLocationId` is canonical Workshop scope identifier; no Branch ID or mapping. |
| II — Identity & Sensitive Data | ✅ MET | Firebase verifies identity only; MySQL is authoritative for roles/status/audit. No password/token capture or storage. Credentials via approved environment/secret channel. Audit records are redacted. |
| III — Contract & Separate Frontend | ✅ MET | Versioned OpenAPI governs REST; separate React + Vite SPA. CORS exact-origin; CSRF scoped to bearer transport. Every route has a security policy; deny-by-default identity gate. |
| IV — Evidence-Based Verification | ⚠️ PARTIAL | Design artifacts complete; implementation evidence pending. Flyway fresh/upgrade validation, Spring Modulith boundary verification, and UI/API integration tests are required before handoff. `verification.md` must be revised. |
| V — Simplicity & Explicit Decisions | ✅ MET | Smallest approved scope (fixed roles, 3 statuses, no RBAC, no caching, no cross-module lock). All open decisions recorded in architecture.md and workflows.md. Non-local origins/operations explicitly deferred. |

**Complexity Tracking** (Constitution §V — items requiring justification):

| Item | Why Needed | Simpler Alternative Rejected Because |
|------|------------|--------------------------------------|
| Firebase Admin SDK (external) | Identity/credential management is outside Mland domain; Firebase owns revocation, verification links, and session invalidation | Building in-house credential store conflicts with Principle II and is out of scope |
| FE-07 notification boundary | Account owns business decision/audit; delivery ownership must be separate to avoid coupling commitment to delivery outcome | Direct email delivery would couple Account transaction to mail SMTP availability |
| Workshop Location facade dependency | FE-001 must validate canonical location IDs and resolve effective scope; it must not own location data | Owning a duplicate location record or branch mapping violates Constitution §I |

---

## Project Structure

### Documentation (this feature)

```text
ppswbs-spec/features/001-account-management/
├── spec.md                    # Approved specification (pass 16/16)
├── plan.md                    # This file (speckit-plan output)
├── research.md                # Phase 0 decisions (speckit-plan output)
├── data-model.md              # Approved data model (speckit-plan output)
├── quickstart.md              # Validation guide (speckit-plan output)
├── contracts/
│   ├── interfaces.md          # Internal facade contract (speckit-plan output)
│   └── account-management.openapi.yaml  # REST transport contract (regeneration required)
├── design/
│   ├── architecture.md        # Architecture design (source)
│   ├── workflows.md           # Workflow design (source)
│   └── ui-flow.md             # UI flow design (source)
├── checklists/
│   └── requirements.md        # Spec quality checklist (pass 16/16)
├── tasks.md                   # Dependency-ordered tasks (speckit-tasks output)
└── verification.md            # Verification plan (revision required)
```

### Source Code (repository root)

```text
ppswbs_frontend/src/features/accountmanagement/
├── api/
│   └── AccountManagementApiClient.ts      # REST routes per OpenAPI; bearer attachment
├── auth/
│   └── FirebaseAuthClient.ts              # Firebase registration/sign-in/out; never role decision
├── hooks/
│   ├── useCurrentAccount.ts               # Bootstrap/load current Account; safe recovery
│   ├── useProfile.ts                      # Own-profile form state/validation/retry
│   └── useAdminAccounts.ts               # Admin list/detail/form state/version recovery
└── components/
    ├── AuthPage.tsx                        # Sign-in / registration
    ├── ProfilePage.tsx                     # Own profile and security
    ├── AdminAccountListPage.tsx            # Admin account list/filter
    ├── AdminAccountDetailPage.tsx          # Admin account detail/actions
    ├── InternalAccountCreatePage.tsx       # Admin create/resend internal account
    └── RoleCataloguePage.tsx              # Fixed role catalogue (read-only)

ppswbs_backend/src/main/java/.../
└── features/accountmanagement/
    ├── controller/
    │   ├── AccountController.java          # /accounts/me — bootstrap, profile, email sync
    │   ├── AdminAccountController.java     # /admin/accounts — list, detail, create, resend, update
    │   └── RoleCatalogueController.java    # /roles — fixed role catalogue
    ├── controller/
    │   └── AccountExceptionHandler.java    # FE-001 validation/business error mapping
    ├── dto/
    │   ├── request/                        # Input DTOs per OpenAPI
    │   └── response/                       # Response DTOs per OpenAPI
    ├── service/
    │   ├── IdentityGateFilter.java         # Bearer verify → actor resolve → default deny
    │   ├── TokenVerificationService.java   # Firebase Admin SDK verification adapter
    │   ├── AccountBootstrapService.java    # Find/create Account + Profile from verified identity
    │   ├── ProfileService.java             # Own profile get/save
    │   ├── EmailSyncService.java           # Verified identity email sync
    │   ├── AdminAccountService.java        # Provision/invite/edit/list/detail
    │   ├── SuspensionService.java          # Suspend/restore/revocation reconciliation
    │   └── AuditService.java              # Best-effort redacted audit; safe operational signal
    ├── facade/
    │   ├── AccountFacade.java             # Interface: resolveActor, findTargetFacts, findEligibleRoster
    │   ├── AccountFacadeImpl.java         # Implementation
    │   ├── CurrentAccountActor.java       # Boundary record: accountId, role, status, emailVerified
    │   ├── AccountId.java                 # Opaque canonical positive-integer boundary type
    │   ├── TargetAccountFacts.java        # FOUND value: accountId, role, status, activeWorkshopLocationIds
    │   ├── TargetFactsOutcome.java        # Sealed: FOUND | NOT_FOUND | UNAVAILABLE
    │   ├── InternalRosterEntry.java       # accountId, displayName, role (STAFF only)
    │   ├── RosterOutcome.java             # Sealed: AVAILABLE(entries) | UNAVAILABLE
    │   └── PublicEndpointPolicy.java      # [PROPOSED R-SEC-SYNC] Shared RequestMatcher policy for alwaysPublic vs. guestOptionalBearer routes
    ├── dao/
    │   ├── AccountRepository.java
    │   ├── AccountProfileRepository.java
    │   ├── AccountLocationAssignmentRepository.java
    │   ├── InternalAccountProvisioningRepository.java
    │   └── AccountAuditEventRepository.java
    └── entity/
        ├── Account.java                    # firebase_uid, login_email, role, status, resume_status, version
        ├── AccountProfile.java             # account_id (PK/FK), full_name, phone
        ├── AccountLocationAssignment.java  # account_id, location_id, active flag
        ├── InternalAccountProvisioning.java # idempotency key, digest, lifecycle progress
        └── AccountAuditEvent.java          # actor/target, action, AuditOutcome, correlation_id

ppswbs_backend/src/main/java/.../configuration/
├── SecurityConfiguration.java             # Default-deny filter chain, exact-origin CORS, bearer CSRF
└── IntegrationSecurityConfiguration.java  # [PROPOSED R-SEC-SYNC] @Order(+30) OrRequestMatcher chain for GHTK/VNPay callbacks (CORS/CSRF off, no IdentityGateFilter)
```

**Structure Decision**: Web application (Option 2) — separate React + Vite frontend and Spring Boot backend. Backend is a Spring Modulith modular monolith; FE-001 is one module under `features/accountmanagement/`. Dependency direction: UI component → hook → API/Firebase client → controller → service → repository or named facade.

---

## Phase 0: Research Summary

> Resolved during clarification sessions 2026-10-24 to 2026-11-01. See [research.md](research.md) for full decision records.

| Unknown / Risk | Resolution |
|----------------|------------|
| Account identity vs. email ownership | Verified Firebase UID is the identity key; email is a current snapshot. No merge by email alone. |
| Bootstrap behavior for unverified / missing email | Unverified email → create Account+Profile, apply verification gates. No email claim → no Account/Profile; safe recovery guidance. |
| PENDING_SETUP activation rule | Requires intended UID sign-in + verified email + valid active Workshop scope. Never creates a Member Account. |
| Workshop scope in identity gate | Gate resolves current actor WITHOUT Workshop scope. An active Manager's Manager-authorized action uses current role/status without a Location lookup; a Staff location-scoped action resolves effective scope per action via facade immediately before mutation. |
| Target facts facade typed contract | `findTargetFacts(AccountId)` → `TargetFactsOutcome` for targets/Staff scope; `findEligibleRoster(workshopLocationId)` → Staff-only `RosterOutcome`. Named types in contracts/interfaces.md. |
| Audit outcome schema conflict | Approved baseline: Java `AuditOutcome` enum + `VARCHAR(16)` via append-only migration; `V5` must not be edited. |
| Idempotency for internal account create | Idempotency key + normalized digest; same key + same digest returns preserved result; same key + different digest → 409. |
| CORS and credential transport | Exact local origin `http://localhost:5173`; `Authorization: Bearer`; no cookies; `Allow-Credentials: false`. |
| Member verification synchronization | Only on Profile entry or its accessible verification-status reload icon: `reload` Firebase user → forced-fresh bearer → bodyless `PUT /accounts/me/email` → enable Profile save. Resend cooldown is 90 seconds in account-scoped `localStorage`; Firebase remains quota authority. Email change uses `verifyBeforeUpdateEmail`; no custom handler, callback/webhook, or background job. |
| Flyway version convention | Repository-wide append-only integer sequence; reserve next number before creating migration. |

---

## Phase 1: Design & Contracts

> All Phase 1 artifacts are generated/approved. See source documents for authoritative content.

### Data Model

See [data-model.md](data-model.md) — authoritative physical schema design for all entities.

Key invariants:
- `Account.firebase_uid` unique; account IDs are opaque positive integers (canonical string in REST/UI)
- `AccountProfile` created atomically with bootstrap when verified UID has valid email; `full_name` from email local part
- `AuditOutcome` enum: exactly `SUCCESS` and `FAILURE`; persisted as `VARCHAR(16)` (append-only migration required)
- `AccountLocationAssignment`: no local location entity; validates against authoritative Workshop Location facade
- `resume_status` populated on suspension of `ACTIVE` or `PENDING_SETUP`; consumed on successful restoration

### Internal Interface Contracts

See [contracts/interfaces.md](contracts/interfaces.md) — named facade types for cross-feature boundaries.

Facade methods (Java module boundary only — no REST endpoints):

| Method | Inputs | Typed result |
|--------|--------|--------------|
| `resolveActor(bearerToken)` | Firebase ID token | `CurrentAccountActor` or typed identity outcome |
| `findTargetFacts(AccountId)` | Opaque canonical Account ID | `TargetFactsOutcome`: FOUND / NOT_FOUND / UNAVAILABLE |
| `findEligibleRoster(workshopLocationId)` | Canonical location ID | Staff-only `RosterOutcome`: AVAILABLE(entries) / UNAVAILABLE |

External boundaries:
- Firebase adapter: bearer verify/revocation, identity create/setup links, session invalidation
- Workshop Location facade: active location ID validation and display summary (owned by FE-003.1)
- FE-07 boundary: post-commit notification intent delivery

### REST Transport Contract

**Status**: `contracts/account-management.openapi.yaml` regenerated to full OpenAPI 3.1.0 specification (2026-11-03). It defines all request/response DTOs, parameters, error schemas, headers (Idempotency-Key, X-Correlation-ID), and security schemes matching the backend implementation and approved plan.

Approved route groups:
- `POST /accounts/me` — bootstrap current identity
- `GET /accounts/me`, `PUT /accounts/me/profile`, `PUT /accounts/me/email` — self-service; the email route has no body and synchronizes only current verified Firebase identity
- Credential recovery, password change, and Member verification/resend are Firebase Web SDK actions; FE-001 exposes no backend credential-flow or Member-email-delivery route
- `GET /admin/accounts`, `POST /admin/accounts`, `GET /admin/accounts/{accountId}` — Admin list/detail/create
- `PUT /admin/accounts/{accountId}/profile`, `PUT /admin/accounts/{accountId}/role-location`, `PUT /admin/accounts/{accountId}/status` — Admin maintenance (version-safe)
- `POST /admin/accounts/{accountId}/resend-invitation` — pending-only resend with 5-min cooldown
- `GET /roles` — fixed role catalogue (Admin only)

All routes use `Authorization: Bearer`; public-route allowlist is explicit in `SecurityConfiguration`. Error envelope: `code`, `message`, `correlationId`, `timestamp`, optional `fieldErrors`.

> **[APPROVED 2026-12-12 — R-SEC-SYNC, Tech Lead: Phan Sơn]**: Server-to-server integration callbacks (`POST /api/v1/integrations/ghtk/shipment-updates` and `GET /api/v1/integrations/payments/vnpay/events`) are isolated into `IntegrationSecurityConfiguration` (`@Order(Ordered.HIGHEST_PRECEDENCE + 30)`, `OrRequestMatcher` on exact method+path, CORS/CSRF disabled, `STATELESS`, no `IdentityGateFilter`; any other `/api/v1/integrations/**` route falls through to `SecurityConfiguration`). Remaining `alwaysPublic` (including `/api/v1/integrations/payments/simulator/*`) and `guestOptionalBearer` routes are declared once via shared `AntPathRequestMatcher`s in `accountmanagement/facade/PublicEndpointPolicy` (pure stateless class, no `@Component`) and consumed by both `SecurityConfiguration` and `IdentityGateFilter` (one-way dependency `configuration -> accountmanagement.facade`, no cycle).

### Validation Guide

See [quickstart.md](quickstart.md) — runnable local validation scenarios proving end-to-end behavior.

---

## Libraries and Integrations

| Layer | Library / version | Status | Purpose |
|-------|-------------------|--------|---------|
| Frontend | React 19 + Vite | approved — Constitution | Client application |
| Frontend identity | Firebase Web SDK | approved baseline; config dependency | Client identity flows |
| Frontend router | React Router | approved | Client-side routing |
| Backend | Java 21, Spring Boot | approved — Constitution | REST service |
| Backend modulith | Spring Modulith | approved | Module boundary enforcement |
| Backend persistence | JPA/Spring Data, Flyway, MySQL | approved — Constitution | ORM, migrations, storage |
| Backend identity | Firebase Admin SDK | existing integration; config dependency | Bearer/revocation verify |
| Notification | FE-07 boundary | dependency; contract absent | Post-commit delivery request |
| Workshop Location | FE-003.1 facade | dependency; contract must be cited | Active location validation |

No cache, event replication, personnel identifier, generic RBAC store, app session store, or cross-module transaction is approved for V1.

---

## Open Blockers & Gate Status

| Gate | Status | Resolution / Action |
|------|--------|---------------------|
| D01 | MET | Spec purpose, scope, stories, acceptance scenarios defined |
| D02 | MET | `contracts/account-management.openapi.yaml` regenerated to full OpenAPI 3.1.0 |
| D03 | MET | Spring Modulith module structure verified in backend code |
| D04 | MET | Workflows WF-01 through WF-08 defined in `design/workflows.md` |
| D05 | MET | Server-side authorization & denial behavior specified |
| D06 | MET | Full OpenAPI 3.1 + facade contract in `contracts/interfaces.md` |
| D07 | PENDING EVIDENCE | Append-only migration V{N} exists; T003 fresh+upgrade MySQL evidence must be run by implementation persona |
| D08 | MET | Lifecycle states & resume_status semantics specified |
| D09 | MET | Bearer-only transport, no server session |
| D10 | R-INV SCOPED DESIGN APPROVED; IMPLEMENTATION OPEN | FE-001 outbox and FE-007 two-attempt delivery/manual-content boundary are approved for the scoped invitation flow; implementation evidence remains. |
| D11 | MET | Concurrency (version) & idempotency (key + digest) defined |
| D12 | R-INV SCOPED DESIGN APPROVED; IMPLEMENTATION OPEN | UID-bound password/Google setup, creation-based expiry and FE-007 invitation contract are approved for scoped implementation; verification remains. |
| D13 | MET | Sensitive data minimization & audit redaction specified |
| D14 | OPEN | WCAG 2.2 AA scan (Phase 8 T047, deferred for MVP) |
| D15 | PENDING EVIDENCE | T003 fresh/upgrade MySQL evidence required |
| D16 | OUT OF SCOPE | Non-local origins explicitly deferred to production release scope |
| D17 | OUT OF SCOPE | Observability & rollout deferred to production release scope |
| D18 | MET | `tasks.md` regenerated and aligned with plan |
| D19 | MET | `verification.md` revised to comprehensive verification plan |
| D20 | SCOPED R-INV HANDOFF APPROVED | FE-001 T106–T116 and FE-007 T038–T045 have scoped approval. Local MEMBER preview may use marked DEMO data but cannot authorize retirement; live source verdicts and an acceptance/retirement fence need owner decisions and separate T117 approval. |

**Implementation gate for R-INV**: Scoped Tech Lead approval for FE-001 T106–T116 and FE-007 T038–T045 is recorded on 2026-11-25 in both approval files. Implementation must still satisfy the documented contracts and produce fresh verification evidence. T117 remains blocked on live owner data, an acceptance/retirement fence and a new approval.

---

## Revision 2026-11-06 — shared browser-session implementation handoff

This revision adds the frontend-only shared lifecycle required by FR-041 and `spec-general.md`; it creates no REST route, OpenAPI change, database change, Firebase project, emulator, Hosting configuration, or backend authorization change.

| Proposed frontend unit | Responsibility and public use | Boundary/invariant |
| --- | --- | --- |
| `shared/auth/AuthProvider` (revised) | Publishes the authoritative Firebase session state (`loading`, `unconfigured`, `signed-out`, `signed-in`) and emits an explicit terminal outcome for user sign-out or session loss. | Does not navigate or own account/role data. A user-sign-out outcome wins its matching Firebase-null observation. |
| `shared/auth/SessionNavigationBoundary` (new) | Consumes the provider outcome once; clears registered private UI/draft state; invokes Router navigation and Home flash state. | The only client unit permitted to execute terminal session navigation. First `SESSION_LOST` wins until a new signed-in session; it does not handle route-role denial or API `403`. |
| `shared/auth/RequireSession` (revised) | Guards declared authenticated routes after `AuthProvider` resolves. | `loading` renders neutral non-PII UI; `unconfigured` renders unavailable with no redirect; signed-out uses `/login` with `replace`. |
| `shared/auth/RouteAccessGuard` (new) | Obtains the current role/status only from existing account bootstrap, applies the exact route allowlist before child mount/request. | Bootstrap technical failure renders unavailable + retry at current URL; inactive/out-of-allowlist Account replaces to `/404`; no role cache or new REST API. |
| `app/NotFoundPage` (revised) | Renders generic `/404` with one Home link. | No attempted URL, role, Account status or authorization explanation; no Back action or automatic redirect. |
| Router route configuration (revised) | Declares public/Member/internal/CARRIER route categories, canonical login and Account URLs, compatibility aliases, and the explicit role allowlist for each internal route. | `/sign-in` replaces to `/login`; a resolved CARRIER replaces to `/carrier`; aliases keep the same guard; a signed-in actor outside an internal route's allowlist replaces to `/404`; public Feature-003.1 booking routes remain public. |
| `Home` session notice presentation (new/revised) | Reads transient `location.state` session notice, renders localized safe notice, lets user dismiss it. | No browser storage; clear on dismiss/leave; never render token/provider detail. |
| `FirebaseAuthClient` / `AuthPage` (revised) | Supports Google `signInWithRedirect` and `getRedirectResult`; maps redirect errors. | Popup APIs, popup handlers and popup acceptance are removed from supported scope. Collision directs to Email/Password; other errors offer safe retry/alternative method. |

**Data flow:** UI sign-out / Firebase observer / authenticated HTTP client → `AuthProvider` outcome → `SessionNavigationBoundary` → registered private-state cleanup → `navigate('/', { replace: true, state: { sessionNotice } })` → Home notice. A guest route resolution flows `Router → RequireSession → navigate('/login', { replace: true })`; after Account resolution, successful authentication flows `AuthPage → navigate('/carrier', { replace: true })` for CARRIER or `navigate('/', { replace: true })` for every other role. A resolved signed-in actor outside an internal route allowlist flows `Router → RouteAccessGuard → navigate('/404', { replace: true })` before the page mounts or requests data. An API `403` after a permitted route/action is feature-owned, retains the session, and does not call Firebase sign-out or cause shared Home navigation.

**Revision-specific gate:** implementation starts only after the approval revision in `approval.md` is present. Completion requires the new unstarted tasks and V-13 verification evidence; historical task checkmarks and V-12 evidence do not prove FR-041 or redirect-only scope.

---

## Revision 2026-11-20 — CARRIER (GHTK) approved boundary

Add fixed `CARRIER` to Admin catalogue/create/list/detail/status contracts. CARRIER is ACTIVE on ADMIN creation with immutable email, required password/display name/phone, no location, no invitation, and no role transition. ADMIN provisions a Firebase email/password identity before the Account commit; the runtime password is write-only and never stored, logged, audited, or returned. Reuse the existing idempotent internal-provisioning/reconciliation mechanism without adding an enrollment table. Existing UID-first ownership and Member bootstrap remain unchanged; CARRIER gains no logistics or FE-001 profile/email self-service capability and may use the existing password-change flow. For demo/test only, seed `ghtk.test@mland.vn` / `CarrierTest@123456` after Firebase issues its UID; this explicit fixture exception does not alter runtime or production credential handling. Revision R-CAR authorizes T084–T088.

## Historical 2026-11-23 US3 gap review (superseded)

The static code observations from 2026-11-23 informed R-INV, but its proposed decisions, implementation outline and T089–T104 queue were superseded on 2026-11-24 and removed from the active artifacts. No historical task marker or V-04 label proves the R-INV journey implemented.

## R-INV reconciliation (2026-11-25, scoped design approved)

**Cross-feature inventory boundary (revised 2026-11-25):** FE-001 owns two consumer read interfaces and typed retail/workshop review DTOs in `contracts/r-inv.openapi.yaml`. Local-only mock implementations live in the two source modules' `facade` folders and return DEMO/UNAVAILABLE for a configured demo Account ID; other IDs have no sample data. FE-001 uses Spring DI by its own interface and imports no source-module Java type, preserving the existing `readyringsales/workshopbooking -> accountmanagement` dependency direction. Only review/JSON export can use demo records. Live classification, source versions and a cross-feature acceptance/retirement fence are future owner work; no FE-003.1/FE-08 specification is amended here. FE-007 has no inventory role.

The conversation resolved mandatory invitation, MEMBER-only collision preview, optional JSON export, Firebase-only identity deletion, password-or-Google setup on one UID, 48 hours from invitation creation, two definite SMTP attempts followed by ADMIN manual email-content retrieval, FE-007 ownership, ADMIN isolation and removal of the standalone role catalogue. [R-INV design](design/revision-2026-11-24.md) is approved for the scoped T106–T116 and FE-007 T038–T045 implementation in the two [approval records](approval.md). T089–T104 were removed from the active queue; T117 live MEMBER replacement is separately deferred. FE-007 T038–T045 are the companion delivery tasks.

Implementation sequence: (1) reconcile T105/T044 contract and obtain scoped Tech Lead approval; (2) add Account-owned reader interfaces and local-only preview mocks, then FE-001 ADMIN collision preview/JSON with explicit DEMO/UNAVAILABLE state; (3) implement independent UID-bound provisioning, invitation/outbox, FE-007 two-attempt delivery/manual-content API, setup and ADMIN route isolation under their approvals; (4) separately obtain live source verdicts and an approved acceptance/retirement fence before implementing MEMBER retirement and email release; (5) record fresh verification evidence for each approved scope. Provider, database and SMTP cannot participate in one atomic transaction; persisted progress, retry keys and operational reconciliation are required. The preview mock is not implementation evidence for live source integration or retirement.

---

## Revision 2026-11-29 — Google Redirect-Only, Handled Collision Cleanup, Error Taxonomy & Vercel Proxy (`approved — Revision R-GRD`)

This revision reconciles `FR-002`, `FR-046`, and `FR-047` with the 2026-11-29 clarification session (`spec.md` §Clarifications Session 2026-11-29, `spec-general.md` §2). It creates **no REST route, OpenAPI change, database schema change, or backend authorization change**; all changes are frontend/deployment-configuration scoped and **approved on 2026-11-29 by Tech Lead Phan Sơn in `approval.md` (Revision `R-GRD`, `T125`–`T130`)**.

| Unit | Status | Planned change & boundary |
| --- | --- | --- |
| `ppswbs_frontend/src/features/accountmanagement/components/AuthPage.tsx` | `approved (R-GRD)` | Remove `signInWithGooglePopup()` branch entirely; execute `signInWithRedirect` + `getRedirectResult` only. On `providerData` containing `password` or `auth/account-exists-with-different-credential`, invoke `AuthProvider` handled-cleanup path (never raw `firebaseAuthClient.signOut()` before `SESSION_LOST` check) and stay on `/login` displaying the distinct collision message. |
| `ppswbs_frontend/src/shared/auth/AuthProvider.jsx` | `approved (R-GRD)` | Expose `clearTransientAuthSession()` (or equivalent handled sign-out path) that sets `isUserSigningOutRef` / suppresses `SESSION_LOST` when auth-page collision/cleanup clears a transient Firebase user, preventing spurious navigation to `/` with `"Phiên đã kết thúc"`. |
| `ppswbs_frontend/src/features/accountmanagement/auth/FirebaseAuthClient.ts` | `approved (R-GRD)` | Remove `signInWithGooglePopup`. Stop catching `user.getIdToken()` failures with silent `this.signOut()` + `return null`; throw typed `TOKEN_RETRIEVAL_FAILED` error so UI surfaces explicit cause & retry without silent session loss. |
| `ppswbs_frontend/src/features/accountmanagement/api/AccountManagementApiClient.ts` & `messages.auth.js` | `approved (R-GRD)` | Map auth/bootstrap failures into distinct cause-specific localized messages (`collision`, `TOKEN_EXPIRED`/`TOKEN_REVOKED`, `TOKEN_RETRIEVAL_FAILED`, `ACCOUNT_NOT_FOUND`, `403 SUSPENDED`/`PENDING_SETUP`, network/5xx with `correlationId`) instead of collapsing all 401s into `"Thông tin đăng nhập không hợp lệ hoặc phiên đã hết hạn."`. |
| `ppswbs_frontend/src/shared/auth/firebaseConfig.js` & `ppswbs_frontend/vercel.json` | `approved (R-GRD)` | Support Vercel preview/staging deployments (`mland-operations-hub-git-develop-mland-team.vercel.app`, etc.) with `authDomain` defaulting to `window.location.host` on non-localhost browser hosts (when `VITE_FIREBASE_AUTH_DOMAIN` is unset or proxy-enabled) and `vercel.json` rewrites `/__/auth/:path*` and `/__/firebase/:path*` to `https://mland-operation-hub.firebaseapp.com/...` (matching `vite.config.js` local proxy). |

---

## Revision 2026-12-11 — Post-Merger Two-Level Administrative Directory `VN-2026-V2` (`approved — Revision R-NAD-V2`)

This revision updates `FR-041` and `FR-042` (`spec.md`), `data-model.md`, `design/workflows.md`, and `contracts/interfaces.md` to transition from the pre-merger 63-province directory (`VN-2026-V1`) to the post-merger 34-province two-level directory (`VN-2026-V2`), using standardized 2-digit GSO numeric province codes (`01`–`96`), migration-managed JSON seeding (deferring `FR-042` Admin UI/API CRUD), resetting staging `member_addresses`, and removing remaining 4-level legacy aliases/fallbacks.

| Unit / Artifact | Status | Planned change & boundary |
| --- | --- | --- |
| `ppswbs_backend/src/main/resources/db/migration/V<next>__vietnam_administrative_divisions_vn_2026_v2.sql` | `approved (R-NAD-V2)` | Append-only Flyway migration: archive `VN-2026-V1`, insert and activate `VN-2026-V2` (34 provinces with 2-digit GSO codes + nationwide communes/wards/special zones from curated JSON), and reset `member_addresses` (leaving historical FE-008 `address_snapshot_json` untouched). |
| `ppswbs_backend/.../service/AdministrativeDivisionService.java` | `approved (R-NAD-V2)` | Update `DEFAULT_DIRECTORY_VERSION` to `"VN-2026-V2"`, remove `normalizeProvinceCode` legacy `HN`/`HCM`/`DN`/`BDG` mapping, and update in-memory fallback dataset to minimal `VN-2026-V2` entries (`01`, `79`, `48`...) for resilience/unit tests. |
| `ppswbs_backend/.../controller/AdministrativeDivisionController.java` | `approved (R-NAD-V2)` | Remove legacy 4-level compatibility alias endpoints (`/api/v1/addresses/districts`, `/api/v1/addresses/wards`). |
| `ppswbs_frontend/src/features/accountmanagement/components/AddressModal.tsx` | `approved (R-NAD-V2)` | Remove legacy `provinceId`/`wardId` fallback reads on edit. |
| Cross-feature sync (FE-008) | `external (other branch)` | FE-008 is being updated on another branch to align with `VN-2026-V2`. |

**Affected gates (Revision 2026-11-29 / R-GRD)**: `D04`, `D05`, `D09`, `D14`, `D16` are **APPROVED FOR `T125`–`T130`** in `approval.md` (Phan Sơn, 2026-11-29); implementation requires fresh test & verification evidence in `verification.md`.
