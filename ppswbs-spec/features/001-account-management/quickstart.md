# Quickstart Validation Guide: Account Management (FE-001)

> **R-INV validation plan for approved scoped design; not executed:** After implementation, use a configured Firebase test project and captured mail adapter to create STAFF and MANAGER from ADMIN; inspect 48-hour expiry from invitation creation, two definite SMTP attempts, ADMIN manual-content retrieval after FAILED, five-minute resend rotation and accurate server-based countdown. Complete one setup through password and one through Google redirect; assert the same issued UID/Account ID and correct ACTIVE role home. Separately exercise MEMBER collision review/optional JSON export with visibly labelled DEMO data, verify MEMBER retirement and occupied-email release are denied, then cover Firebase-only collision, blocked-role collisions, direct login/register before setup, wrong provider email, stale review and provider/mail failures. Live MEMBER retirement with preserved history is deferred to T117 and requires authoritative providers plus an approved acceptance/retirement fence. Record environment/revision and actual results in `verification.md`; this paragraph is a plan, not executed evidence. See [R-INV](design/revision-2026-11-24.md).

**Date created**: 2026-10-26
**Date updated**: 2026-11-29
**Author**: Phan Sơn
**Last updated by**: Phan Sơn

**Purpose**: Runnable local validation scenarios that prove FE-001 works end-to-end. This is a validation guide, not implementation instructions. Implementation tasks are in [tasks.md](tasks.md).

**Scope**: Local (`http://localhost:5173`) and supported Vercel preview/staging deployments (`https://<vercel-host>` with `/__/auth/*` and `/__/firebase/*` rewrites and matching Firebase Authorized Domain), backed by Spring Boot API and MySQL. Production custom-domain release remains a separate release scope.

---

## Prerequisites

1. **Backend**: Spring Boot application started with valid local configuration (no committed credential defaults).
   - MySQL running and migrated (all Flyway migrations applied, including the `AuditOutcome`/`VARCHAR(16)` migration)
   - `spring.jpa.hibernate.ddl-auto=validate` passes on startup
   - Firebase Admin SDK initialized with a test service account credential (via approved environment/secret channel)
2. **Frontend**: React + Vite dev server running at `http://localhost:5173`
3. **Firebase**: Test project configured; at least one email/password account available for test identity
4. **Admin account**: At least one `ADMIN` account bootstrapped via the operations procedure (outside web UI)
5. **Workshop Location**: At least one active `workshopLocationId` available from FE-003.1 for location-scoped tests

Refer to [data-model.md](data-model.md) for entity invariants and [contracts/interfaces.md](contracts/interfaces.md) for facade types.

---

## Scenario V-01: Email/password registration and bootstrap (US1)

**Covers**: FR-001, FR-002, FR-003, FR-007, SC-001

**Setup**: No existing Account for the test email.

```
1. Open http://localhost:5173/register
2. Enter a new valid email and password → submit
3. Firebase completes registration → backend /accounts/me (POST) is called
```

**Expected outcomes**:
- Exactly one Account row created; `firebase_uid` matches the Firebase UID; `role = MEMBER`; `status = ACTIVE`
- Exactly one AccountProfile row: `full_name` equals the email local part (before `@`); `phone` is null
- Browser navigates to Home (`/`)
- Repeated bootstrap (refresh / recall `/accounts/me`) returns the same Account without changing role, status, or profile

**Negative cases**:
- Submit without password → inline validation error; no Firebase or backend call
- Submit with malformed email → inline validation error; no Firebase or backend call

---

## Scenario V-02: Unverified email sign-in and verification gate (US2)

**Covers**: FR-004, FR-005, FR-006, SC-001

**Setup**: Account bootstrapped in V-01; email not yet verified in Firebase.

```
1. Sign in with the test email/password
2. Observe Home after bootstrap
```

**Expected outcomes**:
- Non-blocking verification reminder is visible on Home
- The user can navigate to `/profile`
- Opening Profile automatically enters a neutral checking state; Profile save is disabled while verification remains unverified or synchronization is unavailable
- No role/status change occurs

**Verification-required capability check (same browser)**:
```
3. Verify the email using Firebase's default verification-email handler
4. Enter /profile
5. FE reloads the current Firebase user and forces a fresh ID token
6. FE calls PUT /api/v1/accounts/me/email with the fresh bearer before enabling profile save
```
**Expected**:
- The server, not a browser-supplied boolean, observes `emailVerified=true` from the verified Firebase token and updates the Account verification snapshot
- Profile save can proceed only after that sync succeeds
- No Mland action-handler route, Firebase callback/webhook, polling job, raw action code, or automatic retry of profile save is used

**Resend and reload-icon behavior**:
```
7. While unverified, select resend from Profile and observe Firebase accepts it
8. Restart the browser and return to the same Account's Profile within 90 seconds
9. Activate the verification-status reload icon using mouse and keyboard
```
**Expected**: Resend remains disabled until its 90-second Account-specific `localStorage` expiry, with no email/UID/token/action code stored. The icon exposes a readable accessible name/tooltip, shows loading/failure state, and repeats only the Profile check.

**Different browser/device recovery**:
```
10. Repeat setup, but complete the Firebase verification link in a browser/device without the Member's active session
11. Sign in again in the original application browser and enter /profile
```
**Expected**: Firebase verification remains valid; entry check reloads the signed-in Firebase user, forces a fresh bearer, synchronizes the same Account, and then allows profile save.

**Invalid state**: If `reload` still reports unverified, Firebase is unavailable, or synchronization returns 403/503, profile save does not start; safe unsaved form input remains and the Member can resend or explicitly retry with the icon. If no Firebase user exists or the session is expired, the draft is discarded and the user is directed to sign in.

---

## Scenario V-03: Profile save and email sync (US2)

**Covers**: FR-006, FR-007, FR-008, SC-002

**Setup**: An `ACTIVE` account with a verified email.

```
1. Navigate to /profile
2. Enter a valid full name (1–100 Unicode chars, no ISO control chars) and optional phone (7–30 chars)
3. Submit
```

**Expected outcomes**:
- PUT `/accounts/me/profile` returns the updated profile; page shows committed values
- `Account.login_email`, `role`, `status`, and location scope are unchanged
- Inline validation rejects: empty name, name > 100 chars, name with ISO control chars, phone < 7 or > 30 chars

**Email change and sync**:
```
1. Reauthenticate, then request change from old email to new email with Firebase `verifyBeforeUpdateEmail`
2. Before the new email is verified, confirm Firebase and Account still show the old email; no pending email is persisted in Mland
3. Verify the new email through Firebase's default handler
4. Return to /profile; automatic reload and forced-fresh bearer call PUT /accounts/me/email
```
**Expected**: `Account.login_email` changes only after Firebase verifies the new email and the Profile gate syncs it; browser-supplied email is never accepted. An inaccessible/expired new-email link leaves the old email current; repeat `verifyBeforeUpdateEmail` to retry or propose another address.

---

## Scenario V-04: Admin creates and activates a Staff account (US3)

**Covers**: FR-011, FR-012, FR-013, FR-014, FR-015, SC-003

**Setup**: Admin signed in; one active `workshopLocationId` available.

```
1. Navigate to /admin/accounts/new
2. Select role = STAFF, enter intended email, select one active workshopLocationId
3. Submit (with a fresh Idempotency-Key header)
4. POST /admin/accounts returns 201; one PENDING_SETUP Account created
```

**Expected outcomes**:
- Account: `status = PENDING_SETUP`; `role = STAFF`; one active AccountLocationAssignment
- FE-001 invitation/outbox version created with `expiresAt = createdAt + 48 hours`; FE-007 delivery is separate and may remain queued
- AccountAuditEvent: `action = CREATE_INTERNAL_ACCOUNT`; `outcome = SUCCESS`

**Idempotency**:
```
5. Retry the exact same request body with the same Idempotency-Key
```
**Expected**: Original result returned; no second Account or invitation

**Changed request retry**:
```
6. Retry with the same Idempotency-Key but different email
```
**Expected**: `409` conflict; no new Account

**Activation**:
```
7. The intended person opens the current unexpired FE-001 setup link and exchanges it for a bound-UID setup session
8. Link a password or Google identity to that same Firebase UID; complete setup with backend UID, email and active-scope verification
```
**Expected**: Account transitions to `ACTIVE` on the original Account ID/UID; no Member Account created; audit records `ACTIVATION`. Direct `/login` or `/register` while pending is refused before Member bootstrap.

**Resend (5-min cooldown)**:
```
9. Admin navigates to /admin/accounts/{accountId}
10. POST /admin/accounts/{accountId}/resend-invitation
```
**Expected**: A new invitation version rotates the old link and starts its own 48-hour window at creation. FE-007 receives the new outbox event; `SENT` is shown only after definite SMTP acceptance. No raw link in audit or notification persistence. After two definite failures, only an active ADMIN may copy the current unexpired pinned message for outside delivery; state remains `FAILED`.
**After 5 min**: Second resend succeeds; within 5 min: `429` or cooldown error

---

## Scenario V-05: Account suspension and restoration (US4)

**Covers**: FR-019, FR-020, FR-021, SC-004

**Setup**: An `ACTIVE` Member or Staff account.

```
1. Admin navigates to /admin/accounts/{accountId}
2. Submit suspension with a non-empty reason
3. PUT /admin/accounts/{accountId}/status → Account status = SUSPENDED
```

**Expected outcomes**:
- `Account.status = SUSPENDED`; `resume_status` = `ACTIVE` (prior state)
- `AccountAuditEvent`: `action = SUSPEND`; `outcome = SUCCESS`; `reason` in safe metadata; no full_name/phone/token
- Next protected request from the suspended account → `403` (immediate, independent of Firebase revocation or email delivery)

**Restoration guard**:
```
4. Attempt POST /admin/accounts/{accountId}/status (restore) before Firebase revocation completes
```
**Expected**: `409` or `503` — restoration blocked until revocation complete

**Restoration**:
```
5. Firebase revocation completes (reconciled)
6. Admin submits restore
```
**Expected**: `Account.status = ACTIVE` (restored prior state); owner must sign in again; prior sessions are invalid

---

## Scenario V-06: Admin list, filter, and fixed-role guidance (US5, R-INV)

**Covers**: FR-016, FR-010, SC-006

```
1. GET /admin/accounts?email=&role=STAFF&status=ACTIVE&page=0
```
**Expected**:
- Paginated list, ordered by recent change/creation
- No credentials, Firebase UIDs, or unrelated business data in response
- `accountId` is opaque positive-integer string

```
2. Open the ADMIN create/edit controls; inspect role-selection help and navigation
```
**Expected**:
- Short fixed-role guidance appears in the form only; there is no `/roles` or `/admin/roles` page/API/menu item
- ADMIN sees Account management and eligible owner self-service navigation only; business routes deny ADMIN before page mount/request

---

## Scenario V-07: Workshop facade — target facts and roster (FR-028–FR-032)

**Covers**: FR-027–FR-032; requires FE-003 integration test

> These are Java module-boundary calls, not REST endpoints. Validate via integration test or a controlled FE-003 stub.

**findEligibleRoster**:
```java
RosterOutcome result = accountFacade.findEligibleRoster(
    workshopLocationId,   // canonical active location ID
    AccountRole.STAFF
);
// AVAILABLE: entries contain {accountId, displayName (= Profile.full_name), role}
// No email, phone, provider UID, or lifecycle detail
```
**Expected**: `AVAILABLE` with ACTIVE Staff accounts whose effective scope includes the location

**findTargetFacts**:
```java
TargetFactsOutcome result = accountFacade.findTargetFacts(AccountId.of(42L));
// FOUND: {accountId, role, status, activeWorkshopLocationIds}
// NOT_FOUND: account conclusively absent
// UNAVAILABLE: Account or required Workshop Location scope cannot be verified
```

**Manager authorization isolation**:

1. Resolve an `ACTIVE` Manager through `CurrentAccountActor`; do not call either
   scope facade method.
2. Invoke an action that its owning Workshop feature explicitly authorizes to
   Manager against a resource in a Location outside the Manager's assignments.
3. Repeat while the Workshop Location scope dependency is unavailable.

**Expected**: both Manager attempts are decided from current `MANAGER` role and
status plus the owning feature's resource rule, not from Location assignment or
Location availability. In contrast, an `ACTIVE` Staff account assigned only to
a different Location is denied, and a Staff location-scoped action is retryable
when effective scope is unavailable.
**Expected on UNAVAILABLE**: consumer does not start/commit mutation; returns `503`; safe input preserved

---

## Scenario V-08: Identity gate and security boundaries

**Covers**: FR-026, FR-027; WF-01, WF-06

```
1. Call any protected route without Authorization header → 401
2. Call with a revoked/expired Firebase token → 401
3. Call from http://localhost:3000 → CORS blocked (not allowed origin)
4. Call with a valid token for a SUSPENDED account → 403
5. Suspended account attempts a previously rendered page action → 403 (no stale UI bypass)
```

---

## Scenario V-09: Schema startup validation (WF-07)

**Covers**: Constitution §IV; data-model.md §Audit outcome

```
1. Start backend on a fresh MySQL database (all Flyway migrations applied from V1)
   → Application starts successfully; Hibernate validate passes
2. Start backend on a V5-migrated database (upgrade path)
   → Application starts successfully; existing rows preserved; AuditOutcome column = VARCHAR(16)
```

**Expected**: Both fresh and upgrade startup succeed. If either fails, the audit-outcome migration is incorrect.

---

## Scenario V-10: Member shipping address book management (US6)

**Covers**: FR-036, FR-037, FR-038, FR-039, FR-040, SC-008

**Setup**: Authenticated Member signed in.

```
1. Open http://localhost:5173/profile/addresses
2. Click "Thêm địa chỉ mới" (Add new address)
   → Recipient name and phone pre-filled from AccountProfile
3. Select Province/City -> Commune/Ward/Special Zone from progressive two-level controls (`VN-2026-V2`)
4. Enter phone with punctuation/delimiters (e.g. "+84 901-234-567")
5. Save address
   → System auto-normalizes phone to "0901234567"
   → First address automatically marked is_default = true
6. Add a second address and mark it as default
   → Second address becomes is_default = true; first address loses default flag atomically
7. Attempt to delete the second (default) address while first address exists
   → Request rejected with error requiring user to change default address first
8. Add addresses up to 10
9. Attempt to add an 11th address
   → 409 ADDRESS_LIMIT_EXCEEDED returned; user advised to delete or edit existing address
10. Delete a non-default address
   → Row physically removed from member_addresses (Hard Delete)
11. Simulate FE-08 checkout using AddressFacade:
   → Address snapshot captured into order record; later profile edits do not alter the order
```

---

## Scenario V-11: System timezone standardization to UTC+7 (FR-035, SC-009)

**Covers**: FR-035, SC-009

**Setup**: Backend connected to MySQL with `connectionTimeZone=Asia/Ho_Chi_Minh`.

```
1. Insert or update an Account or MemberAddress via API
2. Query MySQL directly:
   SELECT created_at, updated_at, NOW() FROM member_addresses;
3. Verify that timestamps in MySQL match current Vietnam local time (UTC+7)
4. Verify GET API responses format timestamps in ISO-8601 with "+07:00" offset
```

---

## Scenario V-12: Google Redirect Sign-In, Collision Guard, Error Taxonomy & In-Place Re-authentication (FR-002, FR-005, FR-047, US1, US2)

**Covers**: FR-002, FR-005, FR-046, FR-047, US1, US2

**Setup**: Local (`http://localhost:5173`) or supported Vercel preview (`authDomain` = current Vercel host + `/__/auth/*` rewrite + Authorized Domain in Firebase); test Google account and existing password account available.

```
1. Open /login in browser:
   → Verify "Đăng nhập với Google" button is displayed prominently
2. Click "Đăng nhập với Google":
   → Browser initiates signInWithRedirect ONLY (no popup window opens; no COOP window.closed error)
   → AuthProvider remains in 'loading' while mland_google_redirect_pending is active
3. Complete Google sign-in:
   → Browser redirects back to /login
   → getRedirectResult (or fallback waitForAuthState under FR-047) resolves authenticated user
   → PUT /api/v1/accounts/me bootstraps Account and Profile BEFORE AuthProvider broadcasts 'signed-in'
   → No background /api/v1/accounts/me/profile 401 ACCOUNT_NOT_FOUND occurs
   → Browser navigates to Home (/) (or /carrier for CARRIER)
4. Attempt Google sign-in with email already registered via password:
   → Either auth/account-exists-with-different-credential OR providerData containing 'password' is detected
   → AuthProvider cleans up transient Firebase state WITHOUT emitting SESSION_LOST
   → User stays on /login (NOT bounced to / with "Phiên đã kết thúc")
   → Distinct message displayed: "Email này đã được đăng ký bằng Mật khẩu. Vui lòng đăng nhập bằng Email và Mật khẩu gốc."
   → No account overwrite or automatic merge occurs
5. Simulate bootstrap / token error cases:
   → TOKEN_EXPIRED / TOKEN_REVOKED, getIdToken failure, ACCOUNT_NOT_FOUND, 403 SUSPENDED, and 503/network error each display a distinct cause-specific message (with correlationId when from BE) instead of collapsing into a generic session-expired message; getIdToken failure does NOT silently sign out.
6. Open Profile (/profile) with password-authenticated account:
   → Verify 3-field Password Change form is displayed (Current, New, Confirm)
   → Submit with incorrect current password:
     → In-place re-auth fails with auth/invalid-credential or wrong-password
     → Current password field is cleared; inline error shown; new password retained in form memory
   → Submit with valid current password and matching new password (>= 6 chars):
     → In-place re-auth succeeds; updatePassword succeeds without auth/requires-recent-login
     → All fields cleared; green success alert displayed
7. Open Profile (/profile) with Google-authenticated account:
   → Verify Password Change section is hidden (providerData lacks "password")
```

---

## Error Presentation Spot-Checks

| Trigger | Expected response |
|---------|-------------------|
| Malformed `accountId` in URL (non-positive, padded, blank) | `400` with stable error code; no stack trace |
| Profile save with stale Admin version | `409` with reload guidance; no data overwrite |
| Location becomes unavailable during location-scoped action | `503`; no partial mutation; safe input preserved |
| Duplicate account create for existing identity | Safe guidance to use original sign-in method; no 2nd Account |
| Password reset for non-existent email | Response does not reveal whether email account exists |

---

## Acceptance Evidence Required

Before handoff, retain evidence for:

1. Flyway fresh-database migration (V1 to current) — startup log screenshot or CI run
2. Flyway upgrade migration (V5 baseline → current `AuditOutcome`/`VARCHAR(16)`) — startup log + sample query
3. Spring Modulith boundary verification — test output confirming `accountmanagement` module detects correctly
4. Historical scenarios V-01 through V-12 retain only their actual recorded evidence. R-INV revisions to V-04/V-06 and the new R-INV journey require fresh results after implementation; previous runs are not evidence for the amended steps.
5. WCAG 2.2 AA baseline — accessibility scan output for all FE-001 screens (frontend foundation owner)

---

## Scenario V-15: Browser route masking

1. For each of MEMBER, STAFF, MANAGER and ADMIN, open every FE-001 Profile, Address, Email and Password canonical route and alias. → each allowed self-service screen loads only after Account bootstrap resolves.
2. Sign in as CARRIER and open `/security/password`. → password flow loads. Open any Profile, Address or Email route/alias. → exact URL becomes `/404` by replace; no protected page DOM or request occurs.
3. Sign in as any non-ADMIN role and open `/admin/accounts`; denied actor reaches generic `/404`, while ADMIN reaches the Account page. Open retired `/admin/roles` as any role, including ADMIN; no role-catalogue page mounts.
4. Use a `SUSPENDED` or `PENDING_SETUP` Account against an internal FE-001 route. → exact URL becomes `/404`; no protected request starts.
5. Simulate Account-bootstrap technical unavailability after valid Firebase session. → keep the original URL, show non-PII unavailable state and explicit retry; do not use stale role data or route to `/404`.
6. From an allowed page, make an authorized request return `403`. → session remains active and feature-owned recovery runs; it is not a route-mask redirect.

---

## Scenario V-14: CARRIER (GHTK) Admin email/password provisioning

**Demo/test fixture**: create the Firebase identity first, then seed the resulting UID with `ghtk.test@mland.vn` / `CarrierTest@123456`, display name `Đối tác vận chuyển (GHTK)`, phone `0900000000`, and no location. This is an R-CAR-approved demo/test exception matching existing fixtures; do not reuse it in production. Runtime/API password secrecy, audit, and logging rules still apply.

1. ADMIN creates CARRIER with valid email, password, display name and 7–30-character phone, no location. → exactly one ACTIVE CARRIER and Firebase email/password identity, with no invitation or location.
2. Retry unchanged idempotency key. → original CARRIER returns; changed payload conflicts; no password is returned.
3. Submit a location, missing phone/password, weak password, or an existing Mland/Firebase email. → reject with no Account mutation; reconciliation leaves no secret in persistence, audit, or logs.
4. Sign in through the standard email/password UI with the provisioned credential. → existing CARRIER resolves, redirects to `/carrier`, and no Member Account is created.
5. Wrong password, different identity, or suspended account. → safe denial with no business-data mutation.
6. Suspend then restore CARRIER. → protected access is denied then fresh sign-in is required after restore.
