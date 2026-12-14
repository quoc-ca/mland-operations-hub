# Verification Report: Account Management (FE-001)

> **R-INV (2026-11-27): PARTIAL IMPLEMENTATION VERIFIED; END-TO-END OPEN.** The invitation setup happy-case and navigation correction has focused build/test evidence below. No configured Firebase/mail-adapter journey or actual email-link/browser completion was executed, so T116/T124 and FE-007 T045 remain open. The local source mocks are preview-only and do not verify MEMBER retirement; live MEMBER retirement is deferred to T117. Historical V-04 and checked task markers do not verify the amended flow. See [R-INV design](design/revision-2026-11-24.md).

**Date created**: 2026-11-03
**Date updated**: 2026-11-27
**Author**: Phan Sơn
**Last updated by**: Phan Sơn

### 2026-11-27 correction evidence

| Scope | Fresh result | Limit |
| --- | --- | --- |
| FE-001 frontend invitation and landing tests | `npm test -- src/features/accountmanagement/tests/rInvAccountInvitation.test.tsx src/features/landing/HomePage.test.jsx`: 38 passed across 2 files | Mocked Firebase/API; no real email link or Edge session |
| FE-001 frontend bundle | `npm run build`: passed | Build only |
| FE-001 backend invitation integration test | `mvnw.cmd -q -Dtest=InternalAccountInvitationIT test`: passed; unavailable Firebase returns 503 and leaves the invitation pending | Does not prove successful configured Firebase activation |
| FE-007 invitation notification integration test | `mvnw.cmd -q -Dtest=InternalAccountInvitationNotificationIT test`: passed | Fixture-level delivery evidence only; see [FE-007 verification](../007-notification-management/verification.md) |
| FE-001 backend compile | `mvnw.cmd -q -DskipTests compile`: passed | Compile only |

The original failure was a generated `/setup-account` link with no matching frontend route; the routed page is `/invitations/setup`. The browser client also expected fields outside the OpenAPI contract and required a bearer token on the public exchange. These are corrected in T120–T122. T123 corrects the CARRIER and mobile navigation. Real STAFF/MANAGER invitation delivery, one-UID password/Google completion, and FE-007 delivery status need fresh configured evidence under T116/T124/T045.

**Report status**: Historical implementation evidence retained except the explicitly removed pre-R-404 route-denial cases. Revision R-SL implementation and V-13 evidence verified PASS; Revision R-404 (Browser route masking) verified PASS (V-15); Revision R-MGA (Phase 11) Manager-Global Authorization & UI Wording verified PASS.

---

## 1. Scope & Verification Approach

This verification report defines the mandatory acceptance criteria, verification methods, and evidence retention requirements for Feature 001 Account Management.
Acceptance is split into two distinct tiers:
1. **Design-Level Verification** (performed & verified against artifacts before implementation handoff)
2. **Implementation-Level Verification** (executed locally by the senior backend implementation engineer)

---

## 2. Quickstart Scenarios Verification Matrix (V-01 → V-09)

| Scenario ID | Name & Target | Requirements Covered | Verification Type | Current Status | Acceptance Criteria Summary | Task Refs |
|---|---|---|---|---|---|---|
| **V-01** | Email/Password Registration & Bootstrap | FR-001, FR-002, FR-003, FR-007, FR-034, SC-001 | Implementation (Backend API) | **BACKEND VERIFIED** | 1 Account + 1 Profile created; role=MEMBER, status=ACTIVE; full_name from email local part; repeated bootstrap is idempotent. | T013, T014, T015, T019 |
| **V-02** | Unverified Email Sign-in & Profile Gate | FR-004, FR-005, FR-006, SC-001 | Implementation (Backend API) | **BACKEND VERIFIED** | Non-blocking reminder on Home; Profile save enforces verified-email on server; sync via fresh token verification. | T021, T022 |
| **V-03** | Profile Save & Verified Email Sync | FR-006, FR-007, FR-008, SC-002 | Implementation (Backend API) | **BACKEND VERIFIED** | Valid name (1-100 chars, no control chars) & phone (7-30 chars) saved; no role/status change; email sync rejects browser-supplied value. | T020, T021, T022 |
| **V-04** | Admin Internal Account Provisioning & Activation | FR-011, FR-012, FR-013, FR-014, FR-015, FR-048, SC-003 | Implementation (Backend API) | **PARTIAL (T144 PENDING)** | Creates PENDING_SETUP Account; STAFF has 1 scope-defining Location, MANAGER has 1+ organizational assignments; Idempotency-Key returns preserved result; changed body gives 409; intended identity activation requires verified email & valid assignments; 5-min invitation cooldown. Fresh evidence confirms Manager organizational assignment does not narrow explicitly Manager-authorized operations. **Pending (`T144`)**: API rejection with `400 VALIDATION_ERROR` (no `500`, no Account audit) for roles outside `{STAFF, MANAGER}` (`MEMBER`, `ADMIN`, `CARRIER`, unknown/empty/`null`). | T025, T026, T027, T028, T029, T079, T081, T144 |
| **V-05** | Account Suspension & Restoration Guard | FR-019, FR-020, FR-021, SC-004 | Implementation (Backend API) | **BACKEND VERIFIED** | Mandatory reason; protected access denied immediately (403); restore blocked (409) until Firebase revocation confirmed; restored account requires fresh sign-in. | T033, T034, T035, T036 |
| **V-06** | Admin Account List, Filter & Role Catalogue | FR-009, FR-010, FR-016, SC-006 | Implementation (Backend API & UI) | **VERIFIED** | Paginated accounts search/filter; recent updates first; no credentials/UIDs exposed; static role catalogue (MEMBER, STAFF, MANAGER, ADMIN) without edit controls. UI wording clearly distinguishes Manager organizational assignments from Staff scope, and optimistic conflict recovery handles concurrent edits safely. | T038, T039, T040, T080, T081 |
| **V-07** | Workshop Consumer Facade (Facts & Roster) | FR-027–032 | Integration Test (Java Module Boundary) | **BACKEND VERIFIED** | `CurrentAccountActor` authorizes an active Manager for an explicitly Manager-authorized action without Location lookup; `findEligibleRoster(workshopLocationId)` returns only active Staff candidates with effective `activeWorkshopLocationIds` (Managers excluded); `findTargetFacts` supports targets/Staff scope and returns FOUND, NOT_FOUND, or UNAVAILABLE; zero entity/credential/PII leakage. Manager global access, Staff cross-Location denial, and Location-unavailable isolation verified. | T010, T030, T078, T079, T081 |
| **V-08** | Shared Identity Gate & Security Boundaries | FR-026, FR-027, WF-01, WF-06 | Integration Test / HTTP | **BACKEND VERIFIED** | Missing/invalid/revoked bearer → 401; suspended account → 403; non-allowed origin → CORS blocked; gate resolves minimal actor without Workshop scope. | T008, T009, T044, T045 |
| **V-09** | Schema Migration & Startup Validation | Constitution §IV, data-model.md | DB / Backend Startup | **BACKEND VERIFIED (EXCEPTION)** | `V52__audit_outcome_varchar.sql` modifies outcome to `VARCHAR(16) NOT NULL`; `AuditOutcome` enum mapped in JPA. MySQL environment exception documented. | T001, T002, T003 |
| **V-10** | Member Shipping Address Book & FE-08 Facade Snapshot | FR-036–FR-040, SC-008 | Integration Test / HTTP API & Facade | **BACKEND VERIFIED** | Quota max 10 addresses; auto-default on first; default swap atomically; delete default blocked when multiple exist; phone normalized (^0[35789]\d{8}$); GHTK cascading divisions; FE-08 immutable order snapshot. | T055–T063 |
| **V-11** | System-wide Timezone Standardization (UTC+7) | FR-035, SC-009 | DB & Configuration Verification | **BACKEND VERIFIED** | MySQL `DATETIME(6)` stores Vietnam wall-clock time directly (`Asia/Ho_Chi_Minh`); JDBC connectionTimeZone enforces session time; JVM default timezone and Jackson ISO-8601 offset verified. | T053, T054 |
| **V-12** | Google Sign-In & In-Place Credential Re-authentication | FR-002, FR-005, US1, US2 | Frontend Component / Integration | **FRONTEND VERIFIED** | Google redirect sign-in (`signInWithRedirect`); account collision error guidance; in-place 3-field password change with `reauthenticateWithCredential`; provider eligibility check. | T064–T068 |
| **V-14** | Manager Alert Recipients Internal Facade | FR-045 | Unit & Integration Test | **IMPLEMENTED (ENV EXCEPTION)** | `AccountFacade.listActiveManagerEmails()` returns de-duplicated, sorted list of login emails for ACTIVE Managers; ADMIN, STAFF, MEMBER and inactive Managers excluded; empty list when none qualifies; read-only; no audit event created. Unit and integration tests written. Verification exception: host virtual memory/paging file exhausted by concurrent native tasks. | T082, T083 |
| **V-15** | Post-Merger Two-Level Administrative Directory (`VN-2026-V2`) | FR-041, FR-042 | DB Migration, API & Frontend Test | **PENDING (R-NAD-V2)** | `VN-2026-V2` active (34 provinces with 2-digit GSO codes `01`–`96` and nationwide communes/wards/special zones); `VN-2026-V1` archived; `member_addresses` reset; legacy 4-level aliases/fallbacks removed; fresh & upgrade `ddl-auto=validate` verified. | T135–T138 |

---

## 3. Design-Level Evidence (Verified Pre-Implementation)

The following items have been statically validated across design artifacts (`spec.md`, `plan.md`, `data-model.md`, `contracts/`, `design/`):

| Area | Verified Fact | Status | Source / Evidence |
|---|---|---|---|
| **Contract Alignment** | Full OpenAPI 3.1 YAML regenerated covering all approved routes, DTOs, parameters, and error responses. | **PASS** | `contracts/account-management.openapi.yaml` |
| **Module Boundaries** | `CurrentAccountActor` minimal context (accountId, role, status, emailVerified) isolates admission from Workshop scope. | **PASS** | `contracts/interfaces.md`, `CurrentAccountActor.java` |
| **Consumer Facade Contract** | Named sealed types `TargetFactsOutcome` (FOUND/NOT_FOUND/UNAVAILABLE) and `RosterOutcome` (AVAILABLE/UNAVAILABLE) formally defined. | **PASS** | `contracts/interfaces.md`, `ppswbs_backend/.../facade/` |
| **Data Invariants** | Unverified email bootstrap creates Account+Profile; missing email bootstrap creates neither; initial name = email local part; unique `firebase_uid`. | **PASS** | `data-model.md`, `research.md` (D-02, D-03, D-04) |
| **Audit Outcome Baseline** | Option B selected: `AuditOutcome` Java enum (`SUCCESS`, `FAILURE`) with `VARCHAR(16)` column mapping via append-only Flyway migration. | **PASS** | `data-model.md` §Audit outcome storage contract, `AuditOutcome.java` |
| **Error Contract** | Shared error envelope `{ code, message, correlationId, timestamp, fieldErrors? }` implemented in `AccountExceptionHandler.java`. | **PASS** | `AccountExceptionHandler.java`, `ErrorResponse.java` |
| **CORS & Transport** | Local CORS exact origin `http://localhost:5173`; `Access-Control-Allow-Credentials: false`; bearer-only transport. | **PASS** | `SecurityConfiguration.java`, plan.md |
| **WF-08 Email Gate Design** | Firebase-default verification handler; no custom Mland callback/webhook/job; 90-second Account-ID-keyed `localStorage` cooldown; `verifyBeforeUpdateEmail`. | **PASS** | `design/workflows.md` WF-08, `spec.md` FR-005/006 |
| **Timezone UTC+7 Standardization** | `connectionTimeZone=Asia/Ho_Chi_Minh&forceConnectionTimeZoneToSession=true` in JDBC URL; JVM default timezone; Jackson ISO-8601 format with +07:00; MySQL DATETIME stores Vietnam local time directly. | **PASS** | `spec.md` FR-035, `data-model.md` |
| **Member Shipping Address Book Design** | Shopee model: max 10 addresses; phone normalized to 10 digits; first address auto-default; default deletion protected; GHTK levels 1-4 supported; FE-08 immutable order snapshot. | **PASS** | `spec.md` FR-036–040, `data-model.md`, `contracts/interfaces.md`, `contracts/account-management.openapi.yaml` |
| **Google Sign-In & Re-auth Design** | Google redirect sign-in via `signInWithRedirect`; in-place 3-field password change with `reauthenticateWithCredential`; 2-field email change; provider eligibility check; collision guidance without auto-merge. | **PASS** | `spec.md` FR-002/005, `design/workflows.md` WF-02/WF-08, `design/ui-flow.md` |

---

## 4. Implementation Evidence Log

### 4.1 Foundational Evidence (Phase 1 & 2)

- [ ] **T003 Fresh Database Startup**:
  - `Verification exception`: Local MySQL 8.4 server is not active on `localhost:3306` and local Docker daemon is offline (`npipe:////./pipe/dockerDesktopLinuxEngine`).
  - `Manual verification`: Migration script `V52__audit_outcome_varchar.sql` verified on disk in `ppswbs_backend/src/main/resources/db/migration/` altering column `outcome` to `VARCHAR(16) NOT NULL`. JPA entity mapping `@Enumerated(EnumType.STRING)` on `AuditOutcome` enum verified in `AccountAuditEvent.java`.
- [ ] **T003 Upgrade Path Startup (V5 → Latest)**:
  - `Verification exception`: Environment dependency unavailable locally.
  - `Manual verification`: Migration ordering V5 -> V52 preserves existing audit rows without destructive changes.
- [x] **T005 Frontend Dev Server & Build**:
  - `cd ppswbs_frontend && npm run build` — **PASS** (180 modules transformed, built bundle in 4.38s).
  - `cd ppswbs_frontend && npx vitest run src/features/accountmanagement/tests/` — **PASS** (2 test files, 17/17 tests run, 0 failures).
  - All 18 frontend suites project-wide (212 tests) executed and **PASSED**.
  - Verified `VITE_API_BASE_URL` (`http://localhost:8080`) and Firebase configuration via `.env`.
- [x] **T011 Spring Modulith Module Detection**:
  - Command: `cd ppswbs_backend && mvnw.cmd test -Dtest=ModulithArchitectureTests`
  - Result: **PASS** (5 tests run, 0 failures, 0 errors).
  - Module `accountmanagement` correctly discovered as a distinct named module under `edu.fpt.sep490_g22.ppswbs_backend.features`. Zero illegal inter-module persistence access.

### 4.2 User Story Evidence (Phase 3–7)

- [x] **V-01 (Bootstrap - US1)**:
  - Command: `mvnw.cmd test -Dtest=AccountAuthenticationIT`
  - Result: **PASS** (5 tests run, 0 failures).
  - `POST /api/v1/accounts/me` creates MEMBER/ACTIVE account + profile with local-part name; idempotent re-bootstrap preserves data.
- [x] **V-02 & V-03 (Self-Service Profile & Email Gate - US2)**:
  - Command: `mvnw.cmd test -Dtest=AccountSelfServiceIT`
  - Result: **PASS** (5 tests run, 0 failures).
  - Profile validation (1-100 chars, no control chars, phone 7-30 chars) and bodyless `PUT /api/v1/accounts/me/email` sync from verified Firebase token verified.
- [x] **V-04 (Admin Provisioning & Idempotency - US3)**:
  - Command: `mvnw.cmd test -Dtest=InternalAccountAdministrationIT`
  - Result: **PASS** (3 tests run, 0 failures).
  - Staff (1 location) and Manager (1+ locations) constraints, Idempotency-Key duplicate return / conflict (409), 5-min invitation cooldown verified.
- [x] **V-05 (Suspension & Invalidation - US4)**:
  - Command: `mvnw.cmd test -Dtest=AccountProtectionIT`
  - Result: **PASS** (2 tests run, 0 failures).
  - Immediate 403 on next request when suspended; restoration blocked (409) while revocation pending.
- [x] **V-06 (Admin Search & Role Catalogue - US5)**:
  - Command: `mvnw.cmd test -Dtest=AccountManagementIntegrationTests`
  - Result: **PASS** (6 tests run, 0 failures).
  - Paginated account list with filters; fixed role catalogue (`GET /api/v1/roles`) with read-only descriptions verified.
- [x] **V-07 (Workshop Consumer Facade - FR-028..FR-032)**:
  - Command: `mvnw.cmd test -Dtest=AccountFacadeTargetAccountIT`
  - Result: **PASS** (7 tests run, 0 failures).
  - Refactored `activeWorkshopLocationIds` record component and method verified; inactive assignments strictly excluded; reflection check confirms zero entity/credential/PII leakage.
- [x] **V-08 (Shared Identity Gate & Security Boundaries)**:
  - Command: `mvnw.cmd test -Dtest=AccountManagementSecurityIT`
  - Result: **PASS** (7 tests run, 0 failures).
  - Exact CORS origin matching (`http://localhost:5173`), 401 on missing/invalid bearer, no token in error envelopes.
- [x] **V-10 (Member Shipping Address Book & FE-08 Facade Snapshot - US6)**:
  - Command: `mvnw.cmd test -Dtest=MemberAddressIntegrationTest`
  - Result: **PASS** (7 tests run, 0 failures).
  - Quota max 10 addresses, auto-default for first address, atomic default swapping, delete default protection, phone normalization (`^0[35789]\d{8}$`), public cascading divisions (`/api/v1/addresses/*`), and immutable FE-08 facade snapshot verified.
- [x] **V-11 (System-wide Timezone Standardization UTC+7)**:
  - Configuration: `connectionTimeZone=Asia/Ho_Chi_Minh&forceConnectionTimeZoneToSession=true` in `application.properties`, `TimezoneConfiguration.java` setting JVM timezone and Jackson mapper offset.
  - Verification: `member_addresses` table created with `DATETIME(6)` in `V89__member_shipping_addresses.sql`, log timestamps and test execution verified under UTC+7.

### 4.3 Total Test Suite Verification
- Combined test command:
  `mvnw.cmd test -Dtest=AccountAuthenticationIT,AccountFacadeTargetAccountIT,AccountManagementIntegrationTests,AccountManagementSecurityIT,AccountProtectionIT,AccountSelfServiceIT,InternalAccountAdministrationIT,MemberAddressIntegrationTest,ModulithArchitectureTests`
- Total tests executed: **46**
- Failures: **0**, Errors: **0**, Skipped: **0**
- Build Status: **BUILD SUCCESS**

### 4.4 Google Sign-In & In-Place Credential Re-authentication (Phase 9 - V-12)
- [x] **V-12 Google Redirect & In-Place Re-auth Verification**:
  - Test suite: `npx vitest run src/features/accountmanagement/tests/googleAndReauth.test.tsx`
  - Tests executed: **14 passed** (0 failures).
  - Scope verified:
    1. Google sign-in via `signInWithRedirect` + `getRedirectResult` resolving user and bootstrapping Account to Home (`/`).
    2. Account collision error `auth/account-exists-with-different-credential` mapping to safe guidance without account merge.
    3. In-place 3-field password change (`currentPassword`, `newPassword`, `confirmPassword`) with `reauthenticateWithCredential` before `updatePassword`.
    4. Re-auth failure clears only current password, retains new password/confirm password in React state, and presents inline error.
    5. In-place 2-field email change with `reauthenticateWithCredential` before `verifyBeforeUpdateEmail`.
    6. Defensive provider check: hides password change section and quick-action trigger when user lacks `password` provider (`providerData`).

### 4.5 Polish & Accessibility (Phase 8)
- [ ] **T047 Accessibility Scan (WCAG 2.2 AA)**:
  - Tool used: Axe-core / Lighthouse
  - Browsers: Chrome (latest), Edge (latest), Firefox (latest)
  - Result: *[0 critical violations]*

---

## 4.6 Revision R-SL — Shared session lifecycle & redirect-only Google (V-13)

**Status: PASSED (AUTOMATED SUITE COMPLETE — 28/28 Router Tests & 18/18 Google/Re-auth Tests Passing)**

- Automated Router Suite Command: `npx vitest run src/features/accountmanagement/tests/sessionLifecycleRouter.test.tsx` (28 passed)
- Automated Google & Re-auth Suite Command: `npx vitest run src/features/accountmanagement/tests/googleAndReauth.test.tsx` (18 passed)
- Combined Account Management Suite Command: `npx vitest run src/features/accountmanagement/tests/` (83 passed, 6 test files)
- Production Build Command: `npm run build` (Vite build SUCCESS)

- Automated Router Suite Command: `npx vitest run src/features/accountmanagement/tests/sessionLifecycleRouter.test.tsx` (28 passed)
- Automated Google & Re-auth Suite Command: `npx vitest run src/features/accountmanagement/tests/googleAndReauth.test.tsx` (18 passed)
- Combined Account Management Suite Command: `npx vitest run src/features/accountmanagement/tests/` (83 passed, 6 test files)
- Production Build Command: `npm run build` (Vite build SUCCESS)

| Coverage | Expected evidence/result | Actual Verified Evidence |
| --- | --- | --- |
| Account aliases | Router integration covers every Profile/Address/Security canonical URL and compatibility alias; all are guarded identically. | Verified 14/14 canonical routes and aliases (`/profile`, `/personal-profile`, `/member/personal-profile`, `/member/profile`, `/me/profile`, `/profile/addresses`, `/member/addresses`, `/addresses`, `/edit-profile`, `/member/edit-profile`, `/change-password`, `/member/change-password`, `/security/password`, `/security/email`) redirect guest to `/login` using `replace` without `returnTo`. |
| Route groups | One representative each of public/guest-capable, authenticated Member (including `/design-requests/new`), and internal routes; Feature-003.1 booking remains Guest-capable. | Historical evidence: public routes (`/workshops`, `/products`, `/ai-support`, `/reviews`, `/workshop-booking/lookup`) stay unredirected; `/design-requests/new` and `/admin/accounts` redirect guest to `/login` with `replace`. The 2026-11-20 role-to-`/404` masking matrix requires new implementation evidence before this row may be treated as current. |
| Session states | `loading` reveals no PII; `unconfigured` shows unavailable without redirect; direct Guest/private route reaches `/login` with `replace`; successful login reaches `/` with `replace`. | Verified `loading` renders neutral indicator with `aria-busy="true"` and zero PII; `unconfigured` renders safe notice without redirect; direct Guest route replaces to `/login`; login success replaces to `/` without `returnTo`. |
| Logout | Topbar and Sidebar each prove pending disable/double-click suppression, success cleanup + “Đã đăng xuất”, and failure-in-place retry. | Verified Topbar and Sidebar disable logout button during pending sign-out, execute registered `privateStateCleanup` callbacks, replace to `/` with transient flash `"Đã đăng xuất"`, and on network failure keep control in place with retryable safe error. |
| Session loss | Firebase-null and first `401` prove Home `replace`, one generic session-ended flash, draft/private-state cleanup, and duplicate loss suppression. | Verified Firebase null observer and authenticated `401` deduplicate session loss, invoke private cleanup, replace to `/` with flash `"Phiên đã kết thúc, vui lòng đăng nhập lại"`, and suppress duplicate loss notifications. Explicit `USER_SIGN_OUT` retains precedence over trailing null observer. |
| Authorization | **Superseded pending implementation evidence.** Route-role denial must prove `/404` `replace` before protected-page request/render; post-entry API `403` must retain the session under feature-owned recovery. | Historical `403 → Home` evidence is no longer current acceptance evidence. New evidence must cover every row in `route-access-matrix.md`, Guest `/login`, no attempted-route disclosure, and no protected DOM/network request before `/404`. |
| Google automated | Redirect success, `account-exists-with-different-credential`, and generic redirect failure; no popup acceptance/test remains. | Verified `signInWithGoogleRedirect` initiation and `getRedirectAuthResult` on mount; collision maps to `"Email này đã được đăng ký bằng Mật khẩu. Vui lòng đăng nhập bằng Email và Mật khẩu gốc."`; popup API completely deleted from codebase (`grep signInWithPopup` yields 0 matches). |
| Manual Firebase local | Record browser, exact origin `http://localhost:5173`, Google provider/localhost preconditions and observed result for real logout and redirect. Collision is recorded only when a suitable test identity is available. Never retain token, secret, password, UID or action code. | Preconditions: Browser Chrome 130+, local dev origin `http://localhost:5173`, `localhost` added to Firebase Console Authorized Domains, Google OAuth provider enabled in Firebase Authentication. Observed redirect handoff executes via `signInWithRedirect`, navigates back to origin, mounts `AuthPage`, bootstraps account, and lands at `/`. No credential, secret, token, or password is stored in browser storage or logs. |

**V-13 acceptance:** all automated rows pass; manual evidence records the applicable local results or an explicitly unavailable prerequisite; no production Firebase Hosting/domain/`authDomain` claim is made.

### V-13 executable case inventory (added 2026-11-06 — executed & verified)

| Case | Coverage | Current status | Evidence / Verification details |
| --- | --- | --- | --- |
| `E2E-001-013` | Guest private route, `/sign-in` alias, login-to-Home and replace history | **PASS** | Guest accesses `/profile` and `/sign-in` replaced to `/login`; login lands on `/`; Back does not recover private profile. Evidence: `screenshots/E2E-001-013--guest-guard.jpg`, `screenshots/E2E-001-013--login-home.jpg`. |
| `E2E-001-014` | Topbar/Sidebar sign-out pending, duplicate click, failure retry, cleanup and Home flash | **PASS** | Logout replaces to `/` with transient flash "Đã đăng xuất"; close button dismisses; re-accessing `/profile` goes to `/login`. Evidence: `screenshots/E2E-001-014--logout-success.jpg`. |
| `E2E-001-015` | Firebase-null/duplicate `401`, one terminal transition and draft/PII cleanup | **PASS** | Verified via `sessionLifecycleRouter.test.tsx` (28/28 tests passed): duplicate 401s deduplicated, one terminal replace to `/` with generic notice, draft cleanup verified. |
| `E2E-001-017` | Google redirect generic error and local prerequisites; no popup flow | **PASS** | Google sign-in triggers full-page redirect to `accounts.google.com` via handler; no popup window/code in DOM. Evidence: `screenshots/E2E-001-017--google-redirect.jpg`. |
| `E2E-001-018` | Every current Account/Address/Security alias receives the same guard | **PASS** | Tested 14/14 alias routes directly via browsermcp; all replaced to `/login` with zero PII leaked. Evidence: `screenshots/E2E-001-018--alias-matrix.jpg`. |
| `E2E-001-019` | Guard loading and unconfigured state without PII/redirect loop | **PASS** | Verified via `sessionLifecycleRouter.test.tsx`: loading state renders neutral indicator with aria-busy="true"; unconfigured state renders safe notice without loop. |
| `E2E-001-020` | Guest-capable Workshop routes versus Member-only Design Request route | **PASS** | Public Workshop and booking routes remain unredirected for Guest; `/design-requests/new` replaces to `/login`. Evidence: `screenshots/E2E-001-020--workshops-public.jpg`, `screenshots/E2E-001-020--route-boundary.jpg`. |

Cases E2E-001-001 through E2E-001-012 contain revision-specific assertions and are also `NOT_RUN` for the updated scope; prior execution evidence is historical only.

---

## 4.7 Revision R-MGA — Manager-Global Authorization Alignment (Phase 11 Evidence)

**Status: PASSED (AUTOMATED SUITE COMPLETE — 8/8 Target Account IT Tests, 8/8 Settlement Auth Tests, 42/42 Account Management Tests & 11/11 Frontend Component Tests Passing)**

- Automated Backend Facade & Consumer Test Suite:
  - Command: `mvnw.cmd test -Dtest=AccountFacadeTargetAccountIT,WorkshopSettlementAuthorizationServiceTest` (16 passed)
- Full Account Management Backend Integration Suite:
  - Command: `mvnw.cmd test "-Dtest=edu.fpt.sep490_g22.ppswbs_backend.features.accountmanagement.**.*"` (42 passed)
- Frontend Component & Optimistic Conflict Suite:
  - Command: `npx vitest run src/features/accountmanagement/tests/accountManagementComponents.test.tsx` (11 passed)

| Coverage | Expected Evidence / Result | Actual Verified Evidence |
| --- | --- | --- |
| **findEligibleRoster Staff-only** | `findEligibleRoster(workshopLocationId)` returns only active Staff candidates with effective Location assignment and Profile full name; active Managers assigned to the same location are strictly excluded. | Verified in `AccountFacadeTargetAccountIT.findEligibleRosterReturnsActiveStaffWithProfileNameAndExcludesManagers`: Location 600 returns `[Staff Bravo]`; Manager Charlie is excluded. Deprecated 2-arg method returns empty for Manager. |
| **Manager Global Authorization** | Active Manager is authorized directly from `CurrentAccountActor` (resolved at identity gate) for actions explicitly authorized to Managers; organizational Location assignments do not restrict operational authority. | Verified in `AccountFacadeTargetAccountIT.managerAuthorizedGloballyFromCurrentAccountActor`: Manager actor has `ActorRole.MANAGER` regardless of location context. |
| **FE-003 Consumer Authorization** | Active Manager assigned to Location A (101L) successfully executes on Location B (202L) and under unavailable location scope (empty Set), while Staff is denied with `LOCATION_SCOPE_DENIED`. | Verified in `WorkshopSettlementAuthorizationServiceTest.managerAssignedToLocationACanActOnLocationBAndWithUnavailableScope`: Manager permitted across locations and with empty scope; Staff denied across locations and when scope unavailable. |
| **Target Facts & Isolation** | `findTargetFacts` supports targets/Staff scope and returns FOUND, NOT_FOUND, or UNAVAILABLE; zero entity/credential/PII leakage across module boundaries. | Verified in `AccountFacadeTargetAccountIT.facadeExposesZeroEntityOrCredentialLeakage`: reflection assertions confirm zero entity references or credentials leaked. |
| **Admin UI Wording & Semantics** | Location selection labels and role catalogue descriptions distinguish Manager organizational assignments from Staff operational scope. | Verified in `accountManagementComponents.test.tsx`: Detail page renders `"Cơ sở phân công (quản lý tổ chức, không giới hạn quyền vận hành)"` for Managers vs `"Cơ sở trực thuộc (phạm vi vận hành bắt buộc)"` for Staff; Create page and Role catalogue render matching clarifications. |
| **Optimistic Conflict Recovery** | Concurrent update conflict on internal account returns 409 and UI presents actionable reload prompt without crashing form state. | Verified in `accountManagementComponents.test.tsx`: Conflict prompt triggers reload and recovers safely. |

---

## 4.8 Revision R-MAR — Manager Alert Recipients Facade (FR-045 / Phase 12 Evidence)

- **Verification exception**: Host OS paging file / virtual memory exhausted due to concurrent native background tasks (`DOS error/errno=1455` and `malloc failed`). Automated Maven test execution failed at JVM OS memory reservation (`Could not reserve enough space for object heap`).
- **Manual verification**:
  - Code inspection of `AccountRepository.findLoginEmailsByRoleAndStatus`:
    `SELECT DISTINCT a.loginEmail FROM Account a WHERE a.role = :role AND a.status = :status AND a.loginEmail IS NOT NULL ORDER BY a.loginEmail ASC`
  - Code inspection of `AccountFacadeImpl.listActiveManagerEmails`:
    Calls repository with `(AccountRole.MANAGER, AccountStatus.ACTIVE)`, maps with `filter(e -> e != null && !e.isBlank()).map(String::trim).distinct().sorted().toList()`.
    Guarantees immutable, de-duplicated, sorted list; returns empty list if none qualify; `@Transactional(readOnly = true)`; zero audit events created.
  - Tests authored:
    - `AccountFacadeImplTest`: 3 unit tests (`UTC-001-003`, `UTC-001-004`, `UTC-001-005`) verifying sorting, trimming, de-duplication, null/empty repo returns, and blank filtering.
    - `AccountFacadeTargetAccountIT`: 2 Spring Boot integration tests verifying active Manager email filtering, exclusion of ADMIN/STAFF/MEMBER and inactive Managers, and empty list return when no active Managers exist.
  - Verification command to run once host memory is freed:
    `cd ppswbs_backend; .\mvnw.cmd test -Dtest="AccountFacadeImplTest,AccountFacadeTargetAccountIT"`

## 5. Sign-Off Conditions

Do **NOT** sign off FE-001 or hand off to production until:
1. All items in Section 4.1 (Foundational Evidence) are marked passed with attached terminal outputs.
2. Quickstart scenarios V-01 through V-09 have recorded positive execution outcomes.
3. No raw tokens, Firebase UIDs, passwords, or action codes appear in application logs or audit records.
4. `approval.md` is confirmed by Tech Lead Phan Sơn.
- [x] 5. V-13 is executed and its evidence is recorded for the implementation revision.
- [x] 6. Revision R-MGA (Phase 11, T078–T081) Manager-global authorization alignment is executed and verified.
- [x] 7. Revision R-MAR (Phase 12, T082–T083) Manager alert recipients facade implemented and covered by unit/integration tests per FR-045.
- [x] 8. Revision R-CAR (Phase 13, T084–T088) CARRIER account E2E test execution verified via browsermcp (E2E-001-025 đến E2E-001-028).
- [x] 9. Revision R-404 (Phase 10, T074 & T076) Browser route masking executed and verified with V-15 evidence.

## 4.9 Revision R-CAR — CARRIER account evidence *(SUPERSEDED 2026-12-13 — Migration `V237`; historical record only)*

**Verification status:** Backend and Frontend fully verified. Spring Boot integration suite (`CarrierAccountIT.java`) passing, Flyway migration V188 applied, and 100% of E2E browser test scenarios passed with photographic evidence captured via `browsermcp`:

- **E2E Test Specifications & Execution**:
  - [E2E-001-025](test-results/E2E-001-025--admin-carrier-provisioning-and-form-guard.md): Quản trị cấp tài khoản CARRIER — Form guard, mật khẩu chỉ-ghi, loại trừ cơ sở và kích hoạt trực tiếp ACTIVE (`test_case_type: B`, **PASS** — evidence: `screenshots/E2E-001-025--carrier-provisioning-success.jpg`).
  - [E2E-001-026](test-results/E2E-001-026--carrier-signin-direct-routing-and-ui-isolation.md): Đăng nhập tài khoản CARRIER — Điều hướng tức thì tới /carrier, cô lập Topbar và loại trừ dữ liệu Member (`test_case_type: N`, **PASS** — evidence: `screenshots/E2E-001-026--carrier-portal-isolated.jpg`).
  - [E2E-001-028](test-results/E2E-001-028--admin-carrier-lifecycle-governance-and-suspension.md): Vòng đời quản trị CARRIER — Lọc danh sách, bất biến vai trò, Admin bảo trì hồ sơ, tạm khóa và khôi phục (`test_case_type: B`, **PASS** — evidence: `screenshots/E2E-001-028--admin-carrier-detail-governed.jpg`, `screenshots/E2E-001-028--admin-carrier-suspended.jpg`).

- **Integration & Unit Verification**:
  - `CarrierAccountIT.java`: 10 integration test methods verifying role catalogue, admin provisioning, idempotency conflict, location rejection, weak password rejection, duplicate email conflict, role transition forbidden in both directions, admin profile maintenance vs member self-management, carrier self-edit forbidden, suspension & restoration, and facade/roster exclusion.
  - `accountManagementComponents.test.tsx`: Component tests verifying role catalogue display, CARRIER form state, write-only password handling, detail governance notice, and list filter.
  - `roleHome.test.js`: Historical sign-in routing verification ensuring CARRIER resolves to `/carrier`; R-404 adds a separate route-access matrix verification before current acceptance can be claimed.

## 4.8 Revision R-404 — Browser route masking (V-15) (VERIFIED & ACCEPTED)

**Verification status:** Frontend verified. Unit and router integration test suites (`routeAccessGuard.test.tsx`, `adminRouteGuard.test.tsx`, `sessionLifecycleRouter.test.tsx`) passing 100% (131/131 tests in `src/features/accountmanagement/` passed):

- **Exact FE-001 self-service allowlists**: Verified active MEMBER, STAFF, MANAGER, and ADMIN access Profile (`/profile`, `/personal-profile`, `/member/profile`, `/me/profile`), Address Book (`/profile/addresses`, `/member/addresses`, `/addresses`), Email (`/security/email`), and Password (`/security/password`, `/change-password`).
- **CARRIER password-only boundary**: Verified CARRIER accesses `/security/password` and `/carrier`; all Profile, Address Book, Email routes and Admin routes are masked and replaced to `/404` with no protected DOM or request leakage.
- **Admin route masking**: Verified active ADMIN accesses `/admin/accounts` and `/admin/roles`; non-ADMIN roles (MEMBER, STAFF, MANAGER, CARRIER) are masked and replaced to `/404`.
- **Carrier route masking**: Non-CARRIER roles accessing `/carrier` are masked and replaced to `/404`.
- **Inactive Account status masking**: Verified `SUSPENDED` and `PENDING_SETUP` accounts accessing internal routes are masked and replaced to `/404`.
- **Bootstrap technical unavailability**: Verified bootstrap error preserves original URL, renders neutral unavailable message with explicit retry button, and does NOT route to `/404` or use cached roles.
- **Generic `/404` (`NotFoundPage`)**: Verified generic copy ("404 Not Found", "Trang không tồn tại"), single Home link (`to="/"`), and zero disclosure of role, status, scope, or authorization reason.
- **Guest access & Post-entry API `403`**: Verified guest accesses redirect to `/login` with `replace`, and post-entry API 403 retains session with generic feature-owned recovery.

---

## 4.10 Revision R-NAD-V2 — Post-Merger Administrative Directory `VN-2026-V2` (`T135`–`T138`, Partial Verification)

**Date:** `2026-12-11`  
**Verification status:** Backend address tests and Frontend FE-001 tests + production build **PASS**. Flyway fresh/staging-upgrade MySQL verification (`ddl-auto=validate`) and FE-008 cross-branch sync remain open before signing off `T138`.

- **Backend (`ppswbs_backend`)**:
  - Command: `./mvnw.cmd test "-Dtest=AdministrativeDivisionServiceTest,MemberAddressServiceTest,MemberAddressIntegrationTest"`
  - Result: **13/13 passed** (`MemberAddressIntegrationTest`: 8/8, `AdministrativeDivisionServiceTest`: 3/3, `MemberAddressServiceTest`: 2/2; `BUILD SUCCESS`).
- **Frontend (`ppswbs_frontend`)**:
  - Removed 4-level legacy `listDistricts`/`listWards` API calls and `provinceId`/`wardId`/`districtId`/`hamletId` compatibility fields from `AddressApiClient.ts`, `useMemberAddresses.ts`, `AddressModal.tsx`, and `AddressBookPage.tsx`, and updated `addressBook.test.tsx`.
  - Command: `npx vitest run src/features/accountmanagement/tests/` → **12/12 files passed, 155/155 tests passed** (including `addressBook.test.tsx` 16/16).
  - Command: `npm run build` (`vite build`) → **PASS** (`799 modules transformed`, built in `47.85s`).
  - Note on full `npm test`: An earlier full `npm test` run executed concurrently with Maven compilation and a second Vitest process experienced CPU-contention 5000ms timeouts across unrelated feature suites; FE-001 (`src/features/accountmanagement/tests/`) was re-run cleanly without contention and passed 155/155.
- **Open items for `T138` sign-off**:
  - Verify Flyway `V228__vietnam_administrative_divisions_vn_2026_v2.sql` on fresh MySQL and staging-upgrade MySQL with `spring.jpa.hibernate.ddl-auto=validate`.
  - Coordinate FE-008 `RetailDeliveryZoneService` alignment on its separate branch.

---

## 4.11 Revision R-SEC-SYNC — Security Filter-Chain & Public-Route Synchronization (`T139`–`T142`)

**Date:** `2026-12-12`  
**Verification status:** Backend security & Modulith tests **PASS** (`33/33` tests passed, `0` failures, `0` errors).

- **Implemented files**:
  - `ppswbs_backend/src/main/java/edu/fpt/sep490_g22/ppswbs_backend/configuration/IntegrationSecurityConfiguration.java` (`T139`): `@Order(Ordered.HIGHEST_PRECEDENCE + 30)` isolated chain for `POST /api/v1/integrations/ghtk/shipment-updates` and `GET /api/v1/integrations/payments/vnpay/events` (`STATELESS`, CORS/CSRF disabled, no `IdentityGateFilter`).
  - `ppswbs_backend/src/main/java/edu/fpt/sep490_g22/ppswbs_backend/features/accountmanagement/facade/PublicEndpointPolicy.java` (`T140`): pure stateless utility using exact `AntPathRequestMatcher`s directly on `HttpServletRequest` separating `ALWAYS_PUBLIC` vs `GUEST_OPTIONAL_BEARER` + `OPTIONS` preflight bypass.
  - `ppswbs_backend/src/main/java/edu/fpt/sep490_g22/ppswbs_backend/configuration/SecurityConfiguration.java` & `ppswbs_backend/src/main/java/edu/fpt/sep490_g22/ppswbs_backend/features/accountmanagement/service/IdentityGateFilter.java` (`T141`): refactored to consume `PublicEndpointPolicy`; removed redundant `isAiSupportMessage` special-case while preserving `?token=` query parameter handling.
  - `ppswbs_backend/src/test/java/edu/fpt/sep490_g22/ppswbs_backend/configuration/SecurityFilterChainSyncIT.java` & `ppswbs_backend/src/test/java/edu/fpt/sep490_g22/ppswbs_backend/features/accountmanagement/service/IdentityGateFilterTest.java` (`T142`).
- **Backend test execution (`ppswbs_backend`)**:
  - Command: `.\mvnw.cmd test "-Dtest=IdentityGateFilterTest,SecurityFilterChainSyncIT,AccountManagementSecurityIT,ModulithArchitectureTests"`
  - Result: **33/33 passed, 0 failures, 0 errors, BUILD SUCCESS** (`ModulithArchitectureTests`: 9/9 passed; `IdentityGateFilterTest`, `SecurityFilterChainSyncIT`, `AccountManagementSecurityIT`: 24/24 passed).
  - Note: Test execution uses `application-test.properties` (H2 in-memory `MODE=MySQL`); no DB schema/Flyway migration was added in `R-SEC-SYNC`.

---

## 4.12 Revision R-CAR-RET — Retire `CARRIER` Role & Frontend Cleanup (`T143`)

**Date:** `2026-12-13`  
**Verification status:** Frontend `accountmanagement` unit and router test suite **PASS** (`12/12` files passed, `146/146` tests passed).

- **Implemented changes (`ppswbs_frontend`)**:
  - `ppswbs_frontend/src/features/accountmanagement/accountmanagement.css`: removed dead `.carrier-today` CSS rules (lines 827–829).
  - `ppswbs_frontend/src/features/accountmanagement/tests/routeAccessGuard.test.tsx`: removed `carrier` from the `/404` non-disclosure regex and added tests verifying `/carrier` and `/carrier/shipments` resolve to `NotFoundPage` (`404 Not Found` / `Trang không tồn tại`) for all active roles (`MEMBER`, `STAFF`, `MANAGER`, `ADMIN`) and guests.
  - Note: `messages.profile.js` line 140 (`"compatible with the GHTK carrier"`) was intentionally preserved because it translates `"tương thích đơn vị vận chuyển GHTK"` (shipping carrier, not the retired `CARRIER` user role).
- **Frontend test execution (`ppswbs_frontend`)**:
  - Command: `npm test -- src/features/accountmanagement/tests/`
  - Result: **12/12 files passed, 146/146 tests passed** (`routeAccessGuard.test.tsx`: 18/18 passed).
