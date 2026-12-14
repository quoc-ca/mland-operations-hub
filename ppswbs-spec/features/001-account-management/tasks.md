# Tasks: Account Management (FE-001)

**Date created**: 2026-11-01
**Date updated**: 2026-12-12
**Author**: Phan Sơn
**Last updated by**: Phan Sơn

**Input**: Design documents from `ppswbs-spec/features/001-account-management/`

**Prerequisites**: Historical baseline artifacts exist. Revision R-MGA in `approval.md` approves the 2026-11-14 Manager-global authorization revision in plan/spec/research/data-model/interfaces/design for T078–T081. Execute those tasks only within that approved scope.

**Tests**: Not requested in spec. Only integration evidence items from quickstart.md are required before handoff; no TDD task sequence included.

**Organization**: Tasks grouped by user story. Each story is independently implementable and testable. All task IDs are globally sequential in execution order.

## Format: `[ID] [P?] [Story] Description`

- **[P]**: Can run in parallel (different files, no dependencies on incomplete tasks)
- **[Story]**: US1–US6 maps to spec.md User Stories 1–6
- Paths are relative to the repository root

---

## Phase 1: Setup (Shared Infrastructure)

**Purpose**: Configuration, dependencies, and startup verification that must exist before any feature code.

- [x] T001 Verify `spring.jpa.hibernate.ddl-auto=validate` is set and no `update`/Flyway bypass exists in `ppswbs_backend/src/main/resources/application*.properties`
- [x] T002 Reserve the next repository-wide Flyway integer (check highest applied version) and create an append-only migration `V{N}__audit_outcome_varchar.sql` in `ppswbs_backend/src/main/resources/db/migration/` that changes `account_audit_events.outcome` from `ENUM('SUCCESS','FAILURE')` to `VARCHAR(16) NOT NULL` preserving existing rows
- [x] T003 Verify fresh-database Flyway startup (V1 → current) and upgrade-path startup (V5 baseline → current) both succeed and Hibernate validate passes; retain evidence in `ppswbs-spec/features/001-account-management/verification.md` (manual verification & environment exception documented)
- [x] T004 [P] Create `AuditOutcome` Java enum with exactly `SUCCESS` and `FAILURE` in `ppswbs_backend/src/main/java/.../features/accountmanagement/entity/AuditOutcome.java`
- [x] T005 [P] Confirm `ppswbs_frontend/` is a separate React + Vite project at `http://localhost:5173`; confirm `VITE_API_BASE_URL` and Firebase config are supplied via `.env.local` (not committed)
- [x] T053 [P] Configure system timezone to `Asia/Ho_Chi_Minh` (UTC+7) in `ppswbs_backend/src/main/resources/application.properties` (`connectionTimeZone=Asia/Ho_Chi_Minh&forceConnectionTimeZoneToSession=true`), and create `TimezoneConfiguration.java` to set JVM default timezone and Jackson mapper with `+07:00` offset
- [x] T054 [P] Create append-only Flyway migration `V89__member_shipping_addresses.sql` in `ppswbs_backend/src/main/resources/db/migration/` defining `member_addresses` table with columns for `account_id`, `recipient_name`, `phone_number`, `province_id`, `province_name`, `district_id`, `district_name`, `ward_id`, `ward_name`, nullable `hamlet_id`, `hamlet_name` (GHTK Level 4), `detail_address`, `address_type` (`HOME`/`OFFICE`), `is_default`, and `created_at`/`updated_at` in `DATETIME(6)`

**Checkpoint**: Backend starts successfully with Hibernate validate on fresh and upgrade MySQL; `AuditOutcome` enum exists; frontend dev server runs.

---

## Phase 2: Foundational (Blocking Prerequisites)

**Purpose**: Core shared infrastructure that MUST be complete before ANY user story work can begin.

**⚠️ CRITICAL**: No user story implementation can start until this phase is complete.

- [x] T006 Update `ppswbs_backend/.../entity/AccountAuditEvent.java` to map `outcome` column as `@Enumerated(EnumType.STRING)` using the `AuditOutcome` enum (replace free `String` field); verify Hibernate validate still passes after T003 migration
- [x] T007 [P] Update `ppswbs_backend/.../service/AuditService.java` signature: `recordEvent(...)` must accept `AuditOutcome`, not an arbitrary `String`; callers outside this phase are updated in their respective user-story tasks
- [x] T008 Implement/verify `ppswbs_backend/src/main/java/.../configuration/SecurityConfiguration.java`:
  - Exact CORS origin `http://localhost:5173`; `Access-Control-Allow-Credentials: false`
  - Allowed headers: `Authorization`, `Content-Type`, `Idempotency-Key`, `X-Correlation-ID`
  - No wildcard origin; no global CSRF disable; bearer transport CSRF scoping
  - Default-deny filter chain: only explicitly declared public routes skip auth
- [x] T009 Implement/verify `ppswbs_backend/.../service/IdentityGateFilter.java` (WF-01):
  - Calls `TokenVerificationService.verify` to check Firebase bearer and revocation
  - On success: calls `AccountFacade.resolveActor`; attaches `CurrentAccountActor` to request context
  - On failure: returns `401` with approved error envelope; no token/UID in response
  - Never resolves Workshop Location scope; scope-independent paths unaffected by Location outage
- [x] T010 [P] Define facade boundary types in `ppswbs_backend/.../facade/`:
  - `AccountId.java` — opaque wrapper for canonical positive-integer account ID
  - `CurrentAccountActor.java` — record: `accountId`, `role` (AccountRole), `status` (AccountStatus), `emailVerified` (boolean); no Workshop scope, no Firebase UID/token/email
  - `TargetAccountFacts.java` — FOUND value: `accountId`, `role`, `status`, `activeWorkshopLocationIds` (Set<Long>)
  - `TargetFactsOutcome.java` — sealed: `FOUND(TargetAccountFacts)` | `NOT_FOUND` | `UNAVAILABLE`
  - `InternalRosterEntry.java` — `accountId`, `displayName` (current Profile.full_name), `role`
  - `RosterOutcome.java` — sealed: `AVAILABLE(List<InternalRosterEntry>)` | `UNAVAILABLE`
- [x] T011 [P] Confirm Spring Modulith module detection for `accountmanagement` in `ppswbs_backend/src/test/`; verify the module boundary detects `features/accountmanagement` (not just the grouping package); record evidence in `verification.md`
- [x] T012 [P] Define shared error envelope in `ppswbs_backend/.../common/` (or equivalent shared kernel): `{ code, message, correlationId, timestamp, fieldErrors? }`; confirm no JPA entity, stack trace, secret, or PII may be included

**Checkpoint**: Backend starts, identity gate filters all protected routes, facade boundary types compile, Spring Modulith module boundary verified, AuditOutcome persisted as VARCHAR(16).

---

## Phase 3: User Story 1 — Register and use a personal account (Priority: P1) 🎯 MVP

**Goal**: A new or returning customer can register or sign in, reach Home, and bootstrap exactly one Account for their verified identity. Repeated bootstrap is idempotent.

**Independent Test**: New customer registers → one Account/Profile created → sent to Home. Returning customer bootstraps again → same Account returned; no role/status/data change. Different identity sharing the same-looking email does not merge accounts.

### Implementation for User Story 1

- [x] T013 [P] [US1] Implement `AccountBootstrapService.bootstrap` in `ppswbs_backend/.../service/AccountBootstrapService.java`:
  - Given verified UID (from `CurrentAccountActor`): find Account by `firebase_uid`
  - If found: return existing Account (no mutation of role/status/history)
  - If not found + valid identity email (verified or unverified): create one `MEMBER`/`ACTIVE` Account AND one AccountProfile atomically; `full_name` = email local part (before `@`)
  - If not found + UID owns a pending internal record: do NOT create Member Account; evaluate activation (Phase 5/T037)
  - If not found + no valid email claim: no Account/Profile created; return safe alternative-method/recovery response
  - Same-looking email for a different UID: no merge; safe guidance
- [x] T014 [P] [US1] Implement `AccountFacade.resolveActor` in `ppswbs_backend/.../facade/AccountFacadeImpl.java`:
  - Verifies Firebase bearer via `TokenVerificationService`; resolves `Account` by UID
  - Returns `CurrentAccountActor` (accountId, role, status, emailVerified); never includes Workshop scope
  - Returns typed failure outcome (not null) for missing/invalid/revoked bearer or missing/ineligible Account
- [x] T015 [P] [US1] Implement `AccountController.bootstrapOrGetCurrentAccount` in `ppswbs_backend/.../controller/AccountController.java`:
  - Route: `POST /accounts/me` (bootstrap) and `GET /accounts/me` (get current)
  - Public route for `POST /accounts/me`? No — bearer is required; identity gate resolves actor first
  - Response DTO: `accountId` (opaque string), `role`, `status`, `emailVerified`; no Firebase UID, email, or token
- [x] T016 [US1] [P] Implement `FirebaseAuthClient.ts` in `ppswbs_frontend/src/features/accountmanagement/auth/FirebaseAuthClient.ts`:
  - `register(email, password)`, `signIn(email, password)`, `signOut()`
  - `sendVerificationEmail()`, `sendPasswordReset(email)`
  - Optional: `signInWithGoogle()`, `signInWithFacebook()` — shown only when provider configured
  - Never makes role/permission decisions; no provider display name used as identity fact
- [x] T017 [US1] Implement `useCurrentAccount.ts` in `ppswbs_frontend/src/features/accountmanagement/hooks/useCurrentAccount.ts`:
  - On Firebase auth state change: calls `POST /accounts/me` with current bearer
  - Active account → navigate to Home
  - Historical error-state note superseded for shared recovery by R-SL and then by route masking: `401` → shared Home session-loss flow; role-denied internal route → `/404` before mount/request; post-entry API `403` → feature-owned safe recovery with retained session; `503` → explicit retry; never infer old role/scope
- [x] T018 [US1] Implement `AuthPage.tsx` in `ppswbs_frontend/src/features/accountmanagement/components/AuthPage.tsx`:
  - Email/password registration and sign-in forms; show configured provider buttons only when available
  - Duplicate-submit pending state; do not expose Account existence in error messages
  - Provider failure is distinct from invalid credentials; always explicit retry/alternative-method guidance
- [x] T019 [US1] Update all callers of `AuditService.recordEvent` in bootstrap path to pass `AuditOutcome.SUCCESS` or `AuditOutcome.FAILURE` (not String)

**Checkpoint**: New customer can register and reach Home. Returning customer bootstraps without data mutation. Email collision does not merge accounts. Audit records use `AuditOutcome` enum.

---

## Phase 4: User Story 2 — Account verification and self-service (Priority: P1)

**Goal**: A signed-in Account owner can see verification status, verify email, manage their own profile (full name, phone), and use supported credential recovery/change flows. The business system never receives their password.

**Independent Test**: Customer with unverified email can sign in but is blocked from verification-required functions; verified customer can update profile and credential info safely.

### Implementation for User Story 2

- [x] T020 [P] [US2] Implement `ProfileService.getProfile` and `ProfileService.saveProfile` in `ppswbs_backend/.../service/ProfileService.java`:
  - `getProfile(accountId)`: returns full_name and phone for the requesting owner
  - `saveProfile(accountId, fullName, phone)`: replaces full_name (required; 1–100 Unicode chars, no ISO control chars; outer-whitespace trimmed) and optional phone (trimmed; 7–30 chars when present; not normalized/OTP-verified/required-unique)
  - Owner check: actor must own the Account; profile save must NOT change role, status, login_email, identity, or location scope
  - Last-successful-commit wins (no version conflict on own profile save)
- [x] T021 [P] [US2] Implement `EmailSyncService.synchronizeEmail` in `ppswbs_backend/.../service/EmailSyncService.java`:
  - Accepts current verified identity email from the active Firebase token (never a browser-supplied value)
  - Updates `Account.login_email` when the email differs from the stored value; same account, same UID
  - Audit: `SUCCESS` on update; `FAILURE` on domain error
- [x] T022 [P] [US2] Add routes to `AccountController.java`:
  - `PUT /accounts/me/profile` — save own profile (owner only, verified-email check per FR-007 requirements)
  - `GET /accounts/me/profile` — get own profile
  - `PUT /accounts/me/email` — bodyless synchronization of the current verified Firebase identity after a fresh-token verification check
  - Credential recovery, password change, and Member verification/resend are direct Firebase Web SDK actions; no Mland route receives password or sends Member verification email
- [x] T023 [P] [US2] Implement `useProfile.ts` in `ppswbs_frontend/src/features/accountmanagement/hooks/useProfile.ts`:
  - Load profile, form state management, save with validation
  - Retain safe unsaved full name/phone after validation/dependency errors; never retain password/token
  - Success only after server response; `409` → reconcile current values; `401/403` → safe account recovery
- [x] T024 [US2] Implement `ProfilePage.tsx` in `ppswbs_frontend/src/features/accountmanagement/components/ProfilePage.tsx`:
  - Show verification banner (non-blocking) when email unverified; allow explicit resend
  - On Profile entry invoke the proposed verified-email gate before enabling save; its accessible-name/tooltip reload icon repeats the check, reloads Firebase user state, forces a fresh bearer and calls canonical `PUT /api/v1/accounts/me/email`
  - After Firebase resend succeeds, retain only Account-ID-keyed expiry in `localStorage` and disable resend for 90 seconds across browser restart; do not store email, UID, token or action code
  - Field inline validation: name length, phone length, control char
  - Credential sections: password change, email change through reauthenticated Firebase `verifyBeforeUpdateEmail`; do not persist proposed email while verification is pending
  - No password field value retained after submission
- [x] T051 [US2] Implement the proposed `useVerifiedEmailGate` in `ppswbs_frontend/src/features/accountmanagement/hooks/useVerifiedEmailGate.ts` and wire it through `AccountManagementApiClient.ts`:
  - Trigger only on Profile entry or the labelled/tooltip status-reload icon, never as a background job or poll.
  - Reload current Firebase user; if verified, force a fresh ID token and call bodyless `PUT /api/v1/accounts/me/email`; do not send email, boolean, UID, or `oobCode` in a request body.
  - If still unverified, present verification/resend guidance and do not start Profile save. For missing/expired session discard Profile draft and sign in; for `403` or `503`, retain safe input and offer explicit icon retry without automatically retrying a mutation.
- [x] T052 [P] [US2] Add frontend/API integration coverage in `ppswbs_frontend/src/features/accountmanagement/tests/verifiedEmailGate.test.tsx` for Profile entry (same-browser and other-device verification), stale/unverified token, expired session/draft discard, Firebase reload failure, and `PUT /accounts/me/email` `503`; test accessible reload icon, 90-second Account-ID-keyed `localStorage` resend expiry, `verifyBeforeUpdateEmail` old-email retention, and no poll/background retry/raw action-code persistence.

**Checkpoint**: Verified customer can update profile and trigger credential flows. Unverified email shows reminder but does not block Home. Verification-required functions deny with guidance.

---

## Phase 5: User Story 3 — Admin provision and maintain an internal account (Priority: P1)

**Goal**: An Admin creates Staff/Manager accounts with fixed role and valid Location assignments. Staff assignments define Staff scope; Manager assignments are organizational and do not narrow Manager-authorized operational scope. The invited person completes their own setup. Admin can edit profile, role/location, and status safely without accidentally touching security state. Duplicate create attempts are idempotent.

**Independent Test**: Admin creates one pending Staff/Manager; resend invitation works (with cooldown); activation occurs only after intended identity signs in with verified email and valid scope; duplicate create returns original result.

### Implementation for User Story 3

- [x] T025 [P] [US3] Implement `AdminAccountService.createInternalAccount` in `ppswbs_backend/.../service/AdminAccountService.java`:
  - Validates `role` ∈ {STAFF, MANAGER}; Staff: exactly one active `workshopLocationId`; Manager: one or more organizational assignments that do not limit Manager-authorized actions
  - Validates `workshopLocationId`(s) against authoritative Workshop Location facade (active IDs only)
  - Idempotency: stores key + normalized request digest; same key+digest → return preserved result; same key+changed digest → `409`
  - Creates `InternalAccountProvisioning` record; Firebase identity/action-link outside DB transaction (reconcilable)
  - Commits: one `PENDING_SETUP` Account, AccountLocationAssignment(s), `AccountAuditEvent (SUCCESS)`, `NotificationIntent`
  - Raw Firebase action link MUST NOT be in audit, log, or NotificationIntent
- [x] T026 [P] [US3] Implement `AdminAccountService.resendInvitation`:
  - Pending-only; five-minute resend cooldown enforced; fresh Firebase setup link; no raw link retained
  - Audit `SUCCESS`/`FAILURE`; NotificationIntent created post-commit
- [x] T027 [P] [US3] Implement PENDING_SETUP → ACTIVE activation in `AccountBootstrapService.bootstrap` (T013 extension):
  - Condition: intended UID signs in + email verified + effective Workshop scope valid for the assigned role rule
  - Activate the pending Account; never create/replace a Member Account; audit `ACTIVATION SUCCESS`
- [x] T028 [P] [US3] Implement `AdminAccountService.updateInternalProfile`, `assignRoleLocation`, and admin profile/role/location/status edit endpoints:
  - Each action is a separate command with expected `version` (conflict-safe)
  - `updateInternalProfile(accountId, fullName, phone, version)`: Staff/Manager only; does not change role/status/email/identity/scope
  - `assignRoleLocation(accountId, role, locationIds, version)`: validates assignments against Workshop Location facade; the Admin UI distinguishes Staff scope from Manager organizational assignments
  - Version mismatch → `409`; attempt audit `FAILURE`; UI must reload before retry
- [x] T029 [P] [US3] Add routes to `AdminAccountController.java`:
  - `POST /admin/accounts` — create internal account (ADMIN only, Idempotency-Key header required)
  - `GET /admin/accounts/{accountId}` — account detail (ADMIN only)
  - `POST /admin/accounts/{accountId}/resend-invitation` — resend (ADMIN only; pending only; cooldown enforced)
  - `PUT /admin/accounts/{accountId}/profile` — admin edit profile (ADMIN only; Staff/Manager targets only)
  - `PUT /admin/accounts/{accountId}/role-location` — admin assign role/location (ADMIN only; version required)
- [x] T030 [P] [US3] Implement `AccountFacade.findTargetFacts` and `findEligibleRoster` in `AccountFacadeImpl.java` (T010 types already defined):
  - `findTargetFacts(AccountId)`: read-only; resolves Account + effective `activeWorkshopLocationIds` for target or Staff location-scoped use; typed outcome; no audit event; it is not called to establish the current Manager's global authority
  - `findEligibleRoster(workshopLocationId)`: read-only; returns ACTIVE STAFF Accounts with effective scope; display name = Profile.full_name; no email/phone/UID/lifecycle; no audit event
  - Scope-dependent facade reads: if Account or Workshop Location scope cannot be verified → `UNAVAILABLE`; an active Manager action uses `CurrentAccountActor` instead of this scope path
- [x] T031 [US3] Implement `InternalAccountCreatePage.tsx` in `ppswbs_frontend/src/features/accountmanagement/components/InternalAccountCreatePage.tsx`:
  - Role selector (STAFF/MANAGER only); location picker from Workshop Location source; email input; explain that Manager assignments are organizational while Staff assignments limit Staff access
  - Generate and attach `Idempotency-Key` header on submit
  - Pending setup ≠ active access (UI must reflect PENDING_SETUP state)
  - Never display raw Firebase action link; repeat click/retry preserves one provisioning request
- [x] T032 [US3] Implement `useAdminAccounts.ts` (create/resend/detail portions) in `ppswbs_frontend/src/features/accountmanagement/hooks/useAdminAccounts.ts`:
  - `create`, `resend`, `loadDetail`; retain safe form data on `503`; reload on `409`

**Checkpoint**: Admin creates one pending internal account; resend works with cooldown; intended person activates; duplicate create is idempotent; profile/role/location edit is version-safe.

---

## Phase 6: User Story 4 — Admin protect the business from an unsafe account (Priority: P1)

**Goal**: An Admin can suspend an allowed account immediately (independent of delivery or revocation completion) and restore it only after sessions are invalidated. Restoration requires a fresh sign-in.

**Independent Test**: Suspended account's next protected request is denied immediately. Restoration is blocked until Firebase revocation completes. Restored user must sign in again.

### Implementation for User Story 4

- [x] T033 [P] [US4] Implement `SuspensionService.suspend` in `ppswbs_backend/.../service/SuspensionService.java`:
  - Targets: MEMBER, STAFF, or MANAGER only; Admin accounts cannot be suspended via this feature
  - `suspend(adminActorId, targetAccountId, reason, version)`:
    - Validates current target account status (`ACTIVE` or `PENDING_SETUP`) and version
    - Sets `status = SUSPENDED`, `resume_status = priorStatus`, `revocation_pending = true`
    - Commits in one transaction: Account update + `AccountAuditEvent(SUSPEND, SUCCESS, reason in safe metadata, no full_name/phone/token)` + `NotificationIntent`
    - Protected access is denied immediately via WF-01 identity gate (status check); does not depend on Firebase revocation completing
    - Firebase revocation is requested/reconciled outside the DB transaction as durable external progress
- [x] T034 [P] [US4] Implement `SuspensionService.restore` in `SuspensionService.java`:
  - `restore(adminActorId, targetAccountId, version)`:
    - Only allowed when `revocation_pending = false` (revocation complete)
    - Sets `status = resume_status`; clears `resume_status`; requires fresh sign-in
    - Commits: Account update + `AccountAuditEvent(RESTORE, SUCCESS)` + `NotificationIntent`
    - Attempt before revocation complete → `409` (not a bypass)
- [x] T035 [P] [US4] Implement `SuspensionService.reconcileRevocation` (durable reconciliation):
  - Retryable/idempotent update of Firebase revocation progress; sets `revocation_pending = false` on confirmed completion
  - Failure is durable reconciliation; a pending revocation does not silently make a suspended account usable
- [x] T036 [P] [US4] Add routes to `AdminAccountController.java`:
  - `PUT /admin/accounts/{accountId}/status` — suspend or restore (ADMIN only; version required; reason required for suspend)
- [x] T037 [US4] Implement `AdminAccountDetailPage.tsx` suspension/restoration UI in `ppswbs_frontend/src/features/accountmanagement/components/AdminAccountDetailPage.tsx`:
  - Explain impact; show current committed status/effective scope
  - Suspension requires non-empty reason; restoration shows revocation-pending state when blocked
  - Location deactivation does not claim role/lifecycle change in UI
  - Version conflict → reload before reapply; `503` → keep safe form data for explicit retry

**Checkpoint**: Suspended account denied on next protected request without waiting for Firebase or email. Restoration blocked until revocation complete. Restored user signs in again.

---

## Phase 7: User Story 5 — Understand fixed access without configuring permissions (Priority: P2)

**Goal**: An Admin can search/filter accounts and view the fixed role catalogue. Admin cannot create new roles, edit permissions, or manage Admin accounts.

**Independent Test**: Admin can filter account list and view static role descriptions. Every attempt to configure dynamic permissions, assign unsupported role, or manage Admin accounts is rejected.

### Implementation for User Story 5

- [x] T038 [P] [US5] Implement `AdminAccountService.listAccounts` and `AdminAccountService.getAccountDetail` in `AdminAccountService.java`:
  - `listAccounts(email?, role?, status?, page, size)`: paginated; ordered by recent change/creation first
  - Excludes credentials, Firebase UIDs, and unrelated business data from list/detail responses
  - Account ID in response as opaque positive-integer string
  - `getAccountDetail(accountId)`: returns safe profile summary, role, status, assignment summary; no credential/UID
- [x] T039 [P] [US5] Implement `RoleCatalogueService.listRoles` and the fixed role definitions:
  - Returns exactly MEMBER, STAFF, MANAGER, ADMIN with read-only descriptions of scope and constraints, including global Manager operational scope and Admin-only boundaries
  - No permission/role editing endpoints; no dynamic RBAC; no multiple-role assignment
- [x] T040 [P] [US5] Add routes to `AdminAccountController.java` and `RoleCatalogueController.java`:
  - `GET /admin/accounts` — list with filters and pagination (ADMIN only)
  - `GET /roles` — fixed role catalogue (ADMIN only)
- [x] T041 [P] [US5] Implement `AdminAccountListPage.tsx` in `ppswbs_frontend/src/features/accountmanagement/components/AdminAccountListPage.tsx`:
  - Search by email or full name; filter by role and status; paginated results
  - No credentials, provider identifiers, or unrelated business records shown
  - ADMIN accounts excluded from suspension/edit actions
- [x] T042 [P] [US5] Implement `RoleCataloguePage.tsx` in `ppswbs_frontend/src/features/accountmanagement/components/RoleCataloguePage.tsx`:
  - Read-only display of fixed role descriptions; loading/error state
  - No permission/role editing controls rendered
- [x] T043 [US5] Implement `useAdminAccounts.ts` (list/search portions) in `ppswbs_frontend/src/features/accountmanagement/hooks/useAdminAccounts.ts`:
  - `search(filters, page)`, `loadDetail(accountId)`
  - `updateProfile`, `assignRoleLocation`, `changeStatus` with version-safe retry on `409`

**Checkpoint**: Admin can filter and paginate account list. Fixed role catalogue displays without edit controls. Admin account management scope is enforced.

---

## Phase 7: User Story 6 — Manage personal shipping address book and select at checkout (Priority: P1)

**Goal**: A signed-in Member can view, add, edit, physically delete, and set a default shipping address from their profile or during checkout. Administrative levels are chosen from standard dropdowns compatible with GHTK. The checkout flow receives a stable address snapshot, so subsequent profile changes do not alter existing orders.

**Independent Test**: Member saves up to 10 addresses; exactly one default is maintained; deleting default while others exist is rejected; phone numbers with punctuation or international code are normalized to 10-digit Vietnamese format; and FE-008 checkout captures an immutable snapshot.

### Implementation for User Story 6

- [x] T055 [P] [US6] Create `AddressType` enum (`HOME`, `OFFICE`) and `MemberAddress` entity in `ppswbs_backend/src/main/java/.../entity/MemberAddress.java` mapping the `member_addresses` table with validation annotations
- [x] T056 [P] [US6] Create `MemberAddressRepository` in `ppswbs_backend/src/main/java/.../dao/MemberAddressRepository.java` with methods `countByAccountId`, `findAllByAccountIdOrderByIsDefaultDescUpdatedAtDesc`, `findByAccountIdAndId`, and `findByAccountIdAndIsDefaultTrue`
- [x] T057 [US6] Implement `AdministrativeDivisionService` and `AdministrativeDivisionController` in `ppswbs_backend/src/main/java/.../` providing cascading lookup endpoints for Provinces, Districts, Wards (and optional Hamlets) compatible with GHTK
- [x] T058 [US6] Implement `MemberAddressService` in `ppswbs_backend/src/main/java/.../service/MemberAddressService.java` enforcing max 10 quota (`409 ADDRESS_LIMIT_EXCEEDED`), phone normalization (`^0[35789]\d{8}$`), auto-default for first address, atomic default swapping, blocking deletion of default address if total count > 1, and physical Hard Delete
- [x] T059 [US6] Implement `AccountAddressController` in `ppswbs_backend/src/main/java/.../controller/AccountAddressController.java` exposing `GET/POST /api/v1/accounts/me/addresses`, `GET /default`, `PUT/DELETE /{addressId}`, `PATCH /{addressId}/default` with Bean Validation
- [x] T060 [US6] Implement `AccountFacade` methods `findDefaultShippingAddress(AccountId)` and `findShippingAddressById(AccountId, Long)` returning `Optional<MemberAddressSnapshot>` in `ppswbs_backend/src/main/java/.../facade/AccountFacadeImpl.java` for FE-008 checkout snapshotting
- [x] T061 [P] [US6] Implement `AddressApiClient.ts` and `useMemberAddresses.ts` in `ppswbs_frontend/src/features/accountmanagement/` for address state, phone formatting, cascading dropdowns, and pre-fill from Profile
- [x] T062 [P] [US6] Implement `AddressModal.tsx` and `AddressBookPage.tsx` in `ppswbs_frontend/src/features/accountmanagement/components/` with WCAG 2.2 AA accessibility, loading states, and error handling
- [x] T063 [US6] Write integration tests in `ppswbs_backend/src/test/.../MemberAddressIntegrationTest.java` verifying address CRUD, 10-quota rejection, default swapping, delete protection, and FE-008 facade snapshot

---

## Phase 9: Google Sign-In & Credential Re-authentication (Priority: P1)

**Goal**: Support Google OAuth sign-in via redirect (`signInWithRedirect`), in-place re-authentication for password change and email change, and defensive provider eligibility checks.

- [x] T064 [US1] [FE] Implement Google redirect authentication in `ppswbs_frontend/src/features/accountmanagement/auth/FirebaseAuthClient.ts`:
  - `signInWithGoogleRedirect()`: calls `signInWithRedirect(this.requireAuth(), new GoogleAuthProvider())`
  - `getRedirectAuthResult()`: calls `getRedirectResult(this.requireAuth())` returning `User | null`
  - `reauthenticateWithCredential(password)`: calls `reauthenticateWithCredential(user, EmailAuthProvider.credential(user.email, password))`
- [x] T065 [US1] [FE] Update `ppswbs_frontend/src/features/accountmanagement/components/AuthPage.tsx`:
  - Add "Đăng nhập với Google" button with Google icon on both `signin` and `register` modes
  - On component mount, call `firebaseAuthClient.getRedirectAuthResult()`; when authenticated user returned, bootstrap account via `accountManagementApiClient.bootstrapOwnAccount()` and navigate to `/`
  - Error mapping: map `auth/account-exists-with-different-credential` to "Email này đã được đăng ký bằng Mật khẩu. Vui lòng đăng nhập bằng Email và Mật khẩu gốc."
- [x] T066 [US2] [FE] Update `ProfilePage.tsx` for In-Place Password Re-authentication:
  - Form has 3 fields: `currentPassword`, `newPassword` ($\ge 6$ chars), `confirmPassword`
  - On submit: call `firebaseAuthClient.reauthenticateWithCredential(currentPassword)` before `firebaseAuthClient.updatePassword(newPassword)`
  - Provider check: hide password section and quick-action trigger if `!user.providerData.some(p => p.providerId === 'password')`
  - Error handling: on re-auth failure (wrong current password), clear only `currentPassword`, show inline error, retain `newPassword`/`confirmPassword` in React state; clear all fields on success
- [x] T067 [US2] [FE] Update `ProfilePage.tsx` for In-Place Email Change Re-authentication:
  - Form has 2 fields: `currentPassword`, `newEmail`
  - On submit: call `firebaseAuthClient.reauthenticateWithCredential(currentPassword)` before `firebaseAuthClient.verifyBeforeUpdateEmail(newEmail)`
  - Error handling: on re-auth failure, clear only `currentPassword`, show inline error, retain `newEmail` in React state; clear on success
- [x] T068 [US1/US2] [FE] Component and unit test coverage in `ppswbs_frontend/src/features/accountmanagement/tests/`:
  - Verify Google redirect initiation, redirect result bootstrap, collision error handling, and 3-field password re-authentication

---

## Phase 8: Polish & Cross-Cutting Concerns

**Purpose**: Items that span multiple user stories or require all previous phases to be complete.

- [x] T044 [P] Implement `AccountExceptionHandler.java` in `ppswbs_backend/.../controller/AccountExceptionHandler.java`:
  - Maps FE-001 validation/business exceptions to approved error envelope (`code`, `message`, `correlationId`, `timestamp`, optional `fieldErrors`)
  - No JPA entity, stack trace, Firebase UID, raw token, or unauthorized target detail in any response
  - FE-003 business outcomes are NOT converted to 500 by this handler
- [x] T045 [P] Validate all `AccountId` representations at controller and facade boundaries:
  - REST/UI input: reject non-positive, padded, signed, blank, provider-UID, or alternate-ID representations → `400`
  - Java facade: all boundary crossings use `AccountId` type; no raw `Long` or `String` at facade boundary
- [x] T046 [P] Wire `AccountManagementApiClient.ts` in `ppswbs_frontend/src/features/accountmanagement/api/AccountManagementApiClient.ts`:
  - Covers all approved routes from plan.md; attaches Firebase bearer via authenticated request client
  - `Idempotency-Key` and `X-Correlation-ID` headers included where required
  - No raw token/UID/password stored or logged by the client
- [ ] T047 [P] Accessibility baseline: run WCAG 2.2 AA scan against all FE-001 screens (AuthPage, ProfilePage, AdminAccountListPage, AdminAccountDetailPage, InternalAccountCreatePage, RoleCataloguePage) on Chrome, Edge, Firefox (2 latest desktop); record evidence in `verification.md`
- [x] T048 Revise `verification.md` to document acceptance evidence for all quickstart scenarios V-01 through V-12; mark each scenario's evidence status
- [x] T049 Execute all quickstart scenarios from `quickstart.md` locally; annotate evidence (screenshots or test output) and append to `verification.md` (all 46 backend tests & 31 frontend tests pass)
- [x] T050 [P] Final review: confirm no committed credential defaults, no raw SQL in feature code, no cross-module entity/DAO import outside facade boundary, no `ddl-auto=update` anywhere, no wildcard CORS origin

---

## Phase 10: Revision R-SL / R-404 — Shared session lifecycle, Google redirect-only and route masking handoff

**Scope guard**: These tasks implement FR-041 and the shared contract in `spec-general.md`. They must not change REST/OpenAPI, database schema, Firebase project, emulator/Hosting setup, or backend role/scope authorization. Existing `[x]` tasks do not evidence this phase.

- [x] T069 [P] [R-SL] Revise `AuthProvider` and the authenticated HTTP client so Firebase-null and `401` report normalized terminal outcomes, with `USER_SIGN_OUT` precedence and first-session-loss deduplication until a new signed-in state.
- [x] T070 [R-SL] Add the Router-level `SessionNavigationBoundary` and private-state cleanup registration. It alone clears drafts/private UI state and performs Home `replace` navigation/flash for user sign-out and session loss; sign-out failure remains retryable in place.
- [x] T071 [R-SL] Revise `RequireSession` and route configuration: neutral non-PII `loading`, non-redirecting `unconfigured`, guest private-route `replace('/login')`, `/sign-in` compatibility `replace('/login')`, and login success `replace('/')` without `returnTo`.
- [x] T072 [R-SL] Classify/apply guards to every Account/Profile/Address/Security canonical URL and alias, `/design-requests/new`, representative internal routes, while preserving public browsing, Basic AI, public review, and Feature-003.1 booking/lookup/access/payment-return routes.
- [x] T073 [P] [R-SL] Replace page-owned logout/session navigation in Topbar, Sidebar, Profile and feature hooks with the shared action/outcome boundary; add Home transient localized notice UI. Do not use browser storage for notices/drafts or retain passwords/tokens.
- [x] T074 [R-404] Implement `RouteAccessGuard`, exact FE-001 route allowlists and `/404` handling. It uses only existing Account bootstrap; technical resolution failure keeps the URL and offers retry; `SUSPENDED`, `PENDING_SETUP` or a role outside the allowlist replaces to `/404` before protected DOM/API work; `/404` has generic copy and only Home navigation. Do not alter post-entry API `403` recovery. (FR-046)
- [x] T075 [P] [R-SL] Remove Google popup helper/handler/UI/test coverage from supported code; retain and test only redirect initiation/result, collision password guidance, and generic redirect retry/Email-Password alternative.
- [x] T076 [R-404] Add router/component/E2E coverage for the FE-001 role × route matrix: allowed self-service for MEMBER/STAFF/MANAGER/ADMIN, CARRIER password-only, Admin routes, inactive Account `/404`, unavailable bootstrap retry, `/404` replace/no protected DOM or request/no disclosure, Guest `/login`, and post-entry API `403` recovery. Keep existing `401`, cleanup and logout coverage. (FR-046, V-15)
- [x] T077 [R-SL] Record manual local Firebase evidence in `verification.md`: browser/origin/outcome for real logout and Google redirect; collision only if a suitable test identity exists. Do not record token, secret, action code, or password.

**Checkpoint**: V-13 passes automated Router coverage and the required local Firebase evidence is recorded. Production Firebase Hosting/domain/`authDomain` remains a release decision and is not claimed by this checkpoint.

---

## Phase 11: Manager-global authorization alignment (COMPLETED)

**Scope guard**: This phase implements the 2026-11-14 Manager authorization
baseline in `spec-general.md` and FE-001. It does not create a new role,
dynamic RBAC, a new REST endpoint, or a Manager ability to perform an
Admin-only, ownership-only, or public action.

- [x] T078 Revise the Account facade boundary and its callers so an active
  Manager requester is authorized from `CurrentAccountActor` without resolving
  effective Workshop Location scope. Keep `findTargetFacts` for target and
  Staff location-scoped use, and revise `findEligibleRoster(workshopLocationId)`
  to return only active Staff candidates.
- [x] T079 Revise FE-003 consumer authorization and focused module/integration
  coverage: an active Manager assigned to Location A can perform an explicitly
  Manager-authorized action on Location B and while the Location-scope
  dependency is unavailable; an active Staff remains denied outside its scope
  and receives retryable unavailability when scope cannot be resolved.
- [x] T080 Revise Admin account create/detail/edit and role-catalogue UI with
  the approved wording: Manager Location assignments are organizational while
  Staff assignments limit Staff access. Add UI coverage for role transition,
  committed-state messaging, and conflict recovery.
- [x] T081 Record fresh V-04, V-06 and V-07 evidence for T078–T080; do not
  relabel historical evidence as coverage for the Manager-global behavior.

**Checkpoint**: An active Manager's explicitly Manager-authorized operational
action is independent of Location assignment and Location-scope availability;
Staff scope, Admin-only boundaries, target privacy, and safe failure recovery
remain enforced.

---

## Phase 12: Manager alert recipients internal facade (FR-045)

**Scope guard**: This phase implements the internal read-only `AccountFacade.listActiveManagerEmails()` contract per FR-045 for consumer 003.1 (FR-040a). It does not create a REST endpoint, audit events, schema changes, or broader PII access.

- [x] T082 [FR-045] Implement `listActiveManagerEmails()` in `AccountFacade`, `AccountFacadeImpl`, and `AccountRepository`, returning de-duplicated and sorted login emails for active Managers only.
- [x] T083 [FR-045] Add unit and integration tests verifying active Managers returned, ADMIN/STAFF/MEMBER and inactive Managers excluded, and empty list when no active Manager exists.

**Checkpoint**: `listActiveManagerEmails()` conforms to FR-045 and `interfaces.md`; unit and integration tests pass with zero PII exposure to logs, events, or audit records.

## Dependencies & Execution Order

### Phase Dependencies

```
Phase 1: Setup              → No dependencies; start immediately
Phase 2: Foundational       → Depends on Phase 1; BLOCKS all user story phases
Phase 3: User Story 1 (P1)  → Depends on Phase 2; no dependency on US2–US5
Phase 4: User Story 2 (P1)  → Depends on Phase 2; no dependency on US1/US3–US5
Phase 5: User Story 3 (P1)  → Depends on Phase 2 + T013/T014 (AccountFacade.resolveActor for admin auth)
Phase 6: User Story 4 (P1)  → Depends on Phase 2 + T013/T014 + T029 (AdminAccountController base)
Phase 7: User Story 5 (P2)  → Depends on Phase 2
Phase 8: Polish             → Depends on all user story phases complete
```

### User Story Dependencies

- **US1 (P1)**: Can start after Phase 2 — foundational bootstrap, self-service, identity gate
- **US2 (P1)**: Can start after Phase 2 — self-service profile/email; independent of US1 implementation (uses same entity/service layer)
- **US3 (P1)**: Can start after Phase 2; T030 (facade) can start after T010 (boundary types)
- **US4 (P1)**: Can start after Phase 2; suspension/restore service is standalone; T027 (activation) shares bootstrap from T013
- **US5 (P2)**: Can start after Phase 2; list/catalogue are read-only and independent

### Within Each User Story

- Backend service/entity changes before controller routes
- Controller routes before frontend hook consumption
- Foundation types (T010) before facade implementation (T030)
- Audit callers (T019) updated after T007 (AuditService signature)

### Parallel Opportunities

All `[P]`-marked tasks within the same phase can run in parallel (different files, no incomplete dependencies). Once Phase 2 completes, US1–US5 backend services can be developed in parallel across team members.

---

## Parallel Example: Phase 5 (User Story 3)

```
Parallel group A (all after T010 types defined):
  T025 AdminAccountService.createInternalAccount
  T026 AdminAccountService.resendInvitation
  T030 AccountFacade.findTargetFacts + findEligibleRoster

Parallel group B (after T025–T027 complete):
  T028 AdminAccountService profile/role/location edit
  T029 AdminAccountController routes

Parallel group C (frontend, after T029):
  T031 InternalAccountCreatePage.tsx
  T032 useAdminAccounts.ts (create/resend)
```

---

## Implementation Strategy

### MVP (User Stories 1–4, all P1)

1. **Phase 1** — Schema migration + AuditOutcome + startup verification
2. **Phase 2** — Identity gate, CORS, facade types, Spring Modulith boundary
3. **Phase 3** — Bootstrap + sign-in → customer can access Home ✅
4. **Phase 4** — Self-service profile/email/credential flows ✅
5. **Phase 5** — Internal account provisioning + activation ✅
6. **Phase 6** — Suspension/restoration ✅
7. **STOP and VALIDATE**: All quickstart scenarios V-01 through V-08 pass; evidence recorded

### Full Delivery

8. **Phase 7** — Admin list/filter + role catalogue (US5, P2)
9. **Phase 8** — Polish, accessibility baseline, full verification evidence

### Parallel Team Strategy (if staffed)

After Phase 2 completes:
- Developer A: US1 (bootstrap) + US2 (self-service)
- Developer B: US3 (internal provisioning) + US4 (suspension)
- Developer C: US5 (list/catalogue) + Phase 8 (accessibility/polish)

---

## Notes

- `[P]` tasks operate on different files and have no dependency on other incomplete tasks in the same group
- Story labels map directly to spec.md User Stories 1–5
- Each user story phase is independently completable and testable; validate each before moving to the next
- AuditOutcome migration (T002–T003) is a HARD prerequisite — any MySQL integration test will fail without it
- `findTargetFacts` and `findEligibleRoster` (T030) are Java-only module-boundary methods; no REST endpoint is created for them
- OpenAPI regeneration is a required pre-handoff step (see plan.md open blockers D02/D06); its tasks are tracked in `verification.md`, not here
- All quickstart scenarios in `quickstart.md` must be run and evidence retained before Tech Lead handoff (T048–T049)

- Code refactoring prerequisite: code-level `activeLocationIds` must be renamed to canonical `activeWorkshopLocationIds` across entities, DTOs, and facade types during implementation.
- OpenAPI contract: `contracts/account-management.openapi.yaml` has been regenerated to full OpenAPI 3.1.0 specification.

**Total tasks**: 83 (including Phase 6 US6 shipping addresses, Phase 9 Google/re-auth tasks, Manager-global alignment T078–T081, and Phase 12 alert recipients T082–T083)
**By story**: Setup 5 | Foundational 7 | US1 7 | US2 7 | US3 8 | US4 5 | US5 6 | Polish 7
**Parallel opportunities**: 32 tasks marked [P]
**MVP scope**: Historical phases retain their original scope. Revision R-SL is a separate approved frontend handoff: T069–T077 and V-13 must be completed before this session/navigation revision is accepted. Phase 7 US5 (T038–T043) and WCAG scan (T047) remain deferred to full release.
**Suggested MVP**: Complete US1 (Phase 3) alone first → validate independently → proceed to US2, US3, US4

---

## Phase 13: Convergence — CARRIER (GHTK) *(Superseded 2026-12-13 — Migration `V237`; historical record only)*

- [x] T084 Add `CARRIER` to the fixed role enum/catalogue and append-only Flyway role constraint migration; do not add a CARRIER enrollment table. (FR-009, FR-010)
- [x] T085 Extend the existing idempotent provisioning/reconciliation mechanism and Admin creation service to provision Firebase email/password then persist an ACTIVE CARRIER with its UID. Enforce write-only password handling, no location/invitation, duplicate-email rejection, and recovery from partial failure. (FR-011–014, FR-022)
- [x] T086 Extend Admin create/list/detail/profile/status contracts and UI: CARRIER requires immutable email, password, display name and phone; ADMIN may maintain only name/phone and suspend/restore it; CARRIER cannot transition roles or have a location. Covered by [E2E-001-025](test-results/E2E-001-025--admin-carrier-provisioning-and-form-guard.md) and [E2E-001-028](test-results/E2E-001-028--admin-carrier-lifecycle-governance-and-suspension.md). (FR-011–012, FR-016–019)
- [x] T087 Update shared session routing and role guards so a resolved CARRIER redirects to FE-08 `/carrier`, sees neither Member nor internal navigation, retains only eligible `/security/password` self-service, and unknown-role handling fails safely. Historical CARRIER routing evidence remains [E2E-001-026](test-results/E2E-001-026--carrier-signin-direct-routing-and-ui-isolation.md); the removed pre-R-404 route-denial evidence is replaced by V-15/T076. (FR-003, FR-013, FR-017, FR-025–027)
- [x] T088 Add migration, service, API and UI tests for V-14, including retries, duplicate/collision handling, no credential retention, provisioning reconciliation, direct CARRIER sign-in/routing, suspension and restoration; create the R-CAR demo/test fixture `ghtk.test@mland.vn` / `CarrierTest@123456` after Firebase issues its UID, then seed its Account/Profile without a location. (V-14, CarrierAccountIT, E2E-001-025..028)

## Phase 15: R-INV Staff/Manager provisioning and activation (2026-11-24)

**Status:** Scoped R-INV design approved 2026-11-25 for T106–T116. T106–T115 have historical completion markers; the 2026-11-27 happy-case correction is T120–T123. Configured end-to-end verification T116/T124 remains open. T117 MEMBER retirement still needs live source facts, an approved acceptance fence and separate approval; local demo inventory is preview/JSON only. The superseded T089–T104 proposal was removed from this task queue on 2026-11-24. T105 is earlier documentation-only completion. Source: [R-INV](design/revision-2026-11-24.md), FR-048–052 and FE-007 FR-030–034. Historical `[x]` tasks are not fresh end-to-end evidence.

- [x] T105 [US3] Reconcile FE-001/FE-007 requirements, design and OpenAPI/notification contracts for mandatory email invitation, MEMBER collision review and deferred retirement, optional JSON export, one-UID password/Google setup, creation-based 48-hour expiry, two SMTP attempts, ADMIN manual email-content retrieval, ADMIN isolation and catalogue removal. Documentation completion alone was not implementation evidence; scoped approval is recorded in both `approval.md` files on 2026-11-25.
- [x] T106 [US3] Design and append migrations for invitation secret digest/key version, `createdAt`/`expiresAt`/use state, provisioning reconciliation and review version; preserve old business/audit foreign keys and avoid modifying applied migrations. Quarantine pre-existing synthetic `internal-*` pending rows for ADMIN reconciliation, never auto-bind by email. Retirement schema/state belongs to deferred T117.
- [x] T107 [US3] Define FE-001 `RetailMemberReplacementReader` and `WorkshopMemberReplacementReader` interfaces/DTOs in `accountmanagement.facade`. Add local-only demo implementations in `readyringsales/facade/MockMemberReplacementRetailReader` and `workshopbooking/facade/MockMemberReplacementBookingReader`, each with a purpose comment before the class/method. For only a configured demo Account ID, return safe sample cart/orders or bookings labelled `dataOrigin=DEMO`, `status=UNAVAILABLE`, `sourceVersion=null`; all other IDs fail closed without sample data. FE-001 assembles ADMIN-only review/optional no-store JSON, visibly marks sample data, audits access, and imports no source-module Java types. This task does not authorize MEMBER retirement or claim FE-08/FE-003.1 live integration.
- [x] T108 [US3] Add ADMIN-only collision lookup and role-specific handling: STAFF/MANAGER maintenance, ADMIN/CARRIER rejection, Firebase-only deletion with separate confirmation, and MEMBER review/JSON. While either source is DEMO/UNAVAILABLE or the acceptance fence is absent, reject MEMBER retirement with safe 409 and never release its email or create a replacement STAFF/MANAGER. ADMIN receives no proxy payment/cancellation/fulfilment action. The live MEMBER retirement and reconciliation command is deferred to T117.
- [x] T109 [US3] Implement server-side normalized email/phone/name/role/Location validation, authoritative active Location checks, full-payload idempotency digest and real Firebase UID provisioning. CARRIER remains on its existing separate flow. Enforce no Member fallback for a reserved pending email.
- [x] T110 [US3] Implement one-time invitation issuance and resend (48 hours from creation, five-minute resend cooldown, previous link invalidated) with only secret digest/key version persisted. Persist the FE-001 invitation outbox event in the Account transaction, publish/replay it after commit, and expose FE-001 `accountmanagement :: invitationdelivery` materialization/status facade for FE-007. Distinguish queued, SMTP accepted, two-attempt FAILED and UNKNOWN_OUTCOME; reconcile provider/DB/mail partial outcomes. Do not import FE-007 Java types into FE-001.
- [x] T111 [US3] Implement authenticated setup exchange: valid invite produces short-lived custom-token sign-in for the bound Firebase UID; link either password or Google redirect to that UID; verify intended provider email, active scope and single-use state before PENDING_SETUP → ACTIVE. Wrong provider/UID, interrupted redirect and expired/used link remain pending with safe recovery. Direct `/login` or `/register` for a reserved pending identity is denied before Member bootstrap. Route successful setup to role home.
- [x] T112 [US3] Update ADMIN create/collision/review/export/confirm/setup/resend screens and API client. Remove notification opt-out and false sent copy; offer JSON only; display server-based creation/expiry countdown and safe error/retry states. After two definite SMTP failures, show ADMIN-only manual email-content copy action and the remaining link time; do not present outside delivery as SENT. Preserve safe form inputs on errors and use accessible confirmation/field errors.
- [x] T113 [US5] Remove role-catalogue page, menu, route and backend endpoint; remove its standalone spec acceptance and keep only short role guidance in create/edit controls. Make ADMIN navigation Account/eligible owner-only; add explicit pre-mount role guards to business routes and remove ADMIN-as-MANAGER UI predicates. Keep backend authorization checks.
- [x] T114 [US3] Add focused server/contract tests for collision role matrix, local demo Account-ID isolation, DEMO/UNAVAILABLE marker in review/JSON, refusal of MEMBER retirement/email release from mock data, Firebase-only handling, idempotency, Location validation, creation-based secret rotation/expiry, two-attempt mail states, manual-content authorization/no-store/audit, one UID across both setup choices, direct login/register denial and no Member fallback. Live source state/race/retirement cases belong to T117.
- [x] T115 [US3] Add frontend tests for form fields, collision review/JSON/confirmation, server-time expiry countdown, manual-content eligibility/copy, truthful delivery states, setup/password/Google redirect recovery, role routing and ADMIN navigation/route isolation. Include FE-007 worker tests proving transient link handling and no raw token in persistence/logs.
- [ ] T116 [US3] After scoped approval and implementation, run the invitation/ADMIN journey with configured Firebase test project and captured mail adapter; record revision/environment, demo-labelled review/JSON with MEMBER retirement denied, creation-based 48-hour/resend behavior, two failed sends followed by manual-content retrieval, both setup choices on the same UID for noncolliding email, delivery outcome and negative paths in `verification.md`. No live MEMBER-retirement claim or reused historical evidence.

- [ ] T117 [US3] **Deferred live MEMBER replacement:** After FE-08/FE-003.1 owners publish authoritative Account-ID-scoped providers, decide terminal obligations and agree on an acceptance/retirement fence, replace demo-only dependency for this path; implement staged old-MEMBER revocation, Firebase deletion, de-identification, email release, version/race checks, reconciliation and history preservation. Obtain scoped approval and fresh source/race/integration evidence before enabling this command. Local demo records can never satisfy this task.

**Order:** FE-001/FE-007 scoped approval → T106–T108 preview/collision gates and T109–T113 independent invitation/ADMIN work → T114–T116 scoped verification. FE-007 T038–T043 depend on T110/T115. T117 is a separate future gate requiring live FE-08/FE-003.1 providers, an agreed acceptance fence and new approval. Shared service/schema edits must be serialized; local mock code is not proof that T107 or T117 is complete.

## Phase 16: R-ACL access correction (2026-11-26)

Source: spec "R-ACL access correction", approved in session by Hồ Hoàng Quốc.

- [x] T118 [US4] Refuse `PENDING_SETUP` in the shared identity gate with `403 ACCOUNT_PENDING_SETUP`, keeping the four allowed routes; add gate tests. (FR-053)
- [x] T119 [US3] Limit the Manager Account list to `ACTIVE` `STAFF` without email or revocation status, update the Workshop Staff picker labels, and add API and UI tests. (FR-054)

## Phase 17: Invitation happy-case and shared navigation correction (2026-11-27)

The checked T110–T115 markers remain historical. This correction implements their missed URL, exchange, and setup details; the duplicate-email case, account deletion, and live MEMBER retirement remain outside scope. FE-001 T116 and FE-007 T045 still require configured end-to-end evidence.

- [x] T120 [US3] Build the transient setup URL from the configured frontend origin and canonical `/invitations/setup` route; align FE-007 test fixture with that route.
- [x] T121 [US3] Align the browser exchange/completion DTOs and public exchange request with `contracts/r-inv.openapi.yaml`; reject unavailable Firebase custom-token issuance instead of returning a placeholder.
- [x] T122 [US3] Keep password and Google setup on the bound UID, require method-specific Firebase proof before activation, and route the successful setup using `homeRoute`; cover public exchange, redirect resume, and provider-unavailable cases with focused tests.
- [x] T123 [US2] Route the CARRIER password-page heading to `/carrier`, send the mobile Guest Account entry directly to `/login`, and label the existing workshop lookup entry “Tra cứu” rather than “Vé QR”; cover the navigation changes with frontend tests.
- [ ] T124 [US3] Run configured Firebase/mail-adapter invitation journeys for STAFF and MANAGER with actual email links, password and Google setup on the same UID, and record results in FE-001 `verification.md` and FE-007 delivery evidence. This is part of T116/T045, not a separate acceptance claim.

---

## Phase 18: Revision 2026-11-29 (R-GRD) — Google Redirect-Only, Handled Collision Cleanup, Error Taxonomy & Vercel Proxy (`APPROVED FOR IMPLEMENTATION`)

**Goal**: Fix Google Sign-In redirect/COOP failures, spurious `"Phiên đã kết thúc"` redirects on password-account collision or `getIdToken()` errors, generic 401 error masking, and Vercel preview/staging `authDomain` proxy support (`spec.md` `FR-002`, `FR-046`, `FR-047`, Session `2026-11-29`; `spec-general.md` §2). No backend REST route, OpenAPI, or schema change is included.

**Implementation Gate**: **APPROVED FOR IMPLEMENTATION (`R-GRD`)** — Tech Lead approval by Phan Sơn recorded on `2026-11-29` in `ppswbs-spec/features/001-account-management/approval.md` for `T125`–`T130`.

- [ ] T125 [P] [US1] Remove `signInWithGooglePopup()` completely (redirect-only `signInWithRedirect` + `getRedirectResult`) and update `getIdToken()` to throw a typed `TOKEN_RETRIEVAL_FAILED` error instead of catching exceptions with silent `this.signOut()` + `return null` in `ppswbs_frontend/src/features/accountmanagement/auth/FirebaseAuthClient.ts`
- [ ] T126 [P] [US1] Keep browser session state in `loading` until `PUT /api/v1/accounts/me` resolves (`FR-047`) and expose `clearTransientAuthSession()` so transient Firebase collision/cleanup sign-out suppresses `SESSION_LOST` and Home redirect in `ppswbs_frontend/src/shared/auth/AuthProvider.jsx`
- [ ] T127 [US1] Wire Google sign-in strictly to redirect flow in `ppswbs_frontend/src/features/accountmanagement/components/AuthPage.tsx`, route `auth/account-exists-with-different-credential` and `providerData` containing `'password'` through `AuthProvider.clearTransientAuthSession()`, and keep the user on `/login` with the distinct collision message (no auto-merge/link; depends on T125, T126)
- [ ] T128 [P] [US1] Map backend/Firebase auth and bootstrap failures into cause-specific localized messages (`collision`, `TOKEN_EXPIRED`/`TOKEN_REVOKED`, `TOKEN_RETRIEVAL_FAILED`, `ACCOUNT_NOT_FOUND`, `403 SUSPENDED`/`PENDING_SETUP`, network/5xx) including `correlationId` in `ppswbs_frontend/src/features/accountmanagement/api/AccountManagementApiClient.ts` and `ppswbs_frontend/src/features/accountmanagement/messages.auth.js`
- [ ] T129 [P] [US1] Resolve `authDomain` to `window.location.host` on non-localhost browser origins when proxy/rewrite is enabled in `ppswbs_frontend/src/shared/auth/firebaseConfig.js`, and add `/__/auth/:path*` and `/__/firebase/:path*` rewrites before `/(.*)` (preserving `/api/:path*` and `/payment/:path*` for `ppswbs_frontend/scripts/inject-vercel-proxy.cjs`) in `ppswbs_frontend/vercel.json`
- [ ] T130 [US1] Add/update Vitest unit and router tests for redirect-only Google flow, `FR-047` loading gate through `PUT /api/v1/accounts/me`, `clearTransientAuthSession()` (`SESSION_LOST` suppression), `TOKEN_RETRIEVAL_FAILED` handling, distinct `correlationId` error taxonomy, and `firebaseConfig.js` `authDomain` resolution under `ppswbs_frontend/src/`; record automated and manual localhost + Vercel preview/staging Google Sign-In verification evidence in `ppswbs-spec/features/001-account-management/verification.md` (depends on T127, T128, T129)

---

## Phase 19: Revision 2026-11-30 (R-EVG) — Verification Gate Expansion & Registration Reminder (`APPROVED FOR IMPLEMENTATION`)

**Implementation Gate**: **APPROVED FOR IMPLEMENTATION (`R-EVG`, `T131`–`T134`)** — Tech Lead approval by Phan Sơn recorded on `2026-11-30` in `ppswbs-spec/features/001-account-management/approval.md`.

**Goal**: Enforce `emailVerified == true` (`403 EMAIL_NOT_VERIFIED`) on Member Address Book mutations (`FR-036`) and expose reusable frontend verification-required notification handling for consuming features (`003.1`, `004` custom, `008`, `012`, `013`), while removing silent swallowing of `sendEmailVerification` failures at registration and adding a non-blocking Global Unverified Reminder (`spec.md` `FR-004`, `FR-006`, Session `2026-11-30`).

- [ ] T131 [US2] Enforce `emailVerified == true` (`EmailNotVerifiedException` → `403 EMAIL_NOT_VERIFIED`) on `AccountAddressController` write endpoints (`POST`, `PUT`, `DELETE`, `PATCH .../default`) and add unit/integration tests verifying `403 EMAIL_NOT_VERIFIED` for unverified Members.
- [ ] T132 [US1] [US2] Stop swallowing `sendVerificationEmail()` errors in `ppswbs_frontend/src/features/accountmanagement/components/AuthPage.tsx`, pass explicit dispatch outcome (`verification.sent` / `verification.failed`) to Home, and render a non-blocking Global Unverified Reminder banner for signed-in unverified Members (`emailVerified === false`) with action to verify/resend in Profile.
- [ ] T133 [P] [US2] Provide a reusable frontend verification gate & notification helper in `accountmanagement` (or shared UI boundary) for `EMAIL_NOT_VERIFIED` action gating: when local `emailVerified === false` on action initiation, auto-recheck once (`reloadCurrentUser` + `getFreshIdToken` + `PUT /api/v1/accounts/me/email`) and proceed immediately if verified; if still unverified, keep pages viewable, block initiation, and show a verification-required notification with an inline "Gửi lại email xác thực" button (sharing the 90s `localStorage` cooldown) and a "Mở Hồ sơ" (`/profile`) link.
- [ ] T134 [US1] [US2] Verify Firebase Console Authorized Domains (matching `firebaseConfig.js` `resolveAuthDomain` proxy hosts) and record automated + manual verification evidence for registration mail dispatch, Global Unverified Reminder, and Address Book `403 EMAIL_NOT_VERIFIED` in `verification.md`.

---

## Phase 20: Revision 2026-12-11 (R-NAD-V2) — Post-Merger Administrative Directory `VN-2026-V2` (`APPROVED FOR IMPLEMENTATION`)

**Implementation Gate**: **APPROVED FOR IMPLEMENTATION (`R-NAD-V2`, `T135`–`T138`)** — Tech Lead approval by **Phan Sơn** recorded on `2026-12-11` in `ppswbs-spec/features/001-account-management/approval.md` (finalized JSON dataset confirmed; FE-008 aligned on separate branch).

**Goal**: Activate `VN-2026-V2` (34 post-merger provinces using 2-digit GSO numeric codes `01`–`96` and nationwide communes/wards/special zones) via append-only Flyway migration, archive `VN-2026-V1`, reset `member_addresses`, and remove remaining 4-level legacy aliases/fallbacks (`FR-041`, `FR-042` deferred).

- [ ] T135 [US6] Generate and add append-only Flyway migration `V<next>__vietnam_administrative_divisions_vn_2026_v2.sql` from the finalized JSON dataset: set `VN-2026-V1` to `ARCHIVED`, insert and activate `VN-2026-V2` (34 provinces `01`–`96` and all communes/wards/special zones), and truncate/reset `member_addresses`.
- [ ] T136 [US6] Update `AdministrativeDivisionService.java` (`DEFAULT_DIRECTORY_VERSION = "VN-2026-V2"`, remove legacy `normalizeProvinceCode` `HN`/`HCM`/`DN`/`BDG` mapping, and update in-memory fallback dataset to minimal `VN-2026-V2` entries `01`/`79`/`48`) and remove `/api/v1/addresses/districts` and `/api/v1/addresses/wards` from `AdministrativeDivisionController.java`.
- [ ] T137 [P] [US6] Remove legacy `provinceId`/`wardId` fallback reads from `ppswbs_frontend/src/features/accountmanagement/components/AddressModal.tsx` and update affected frontend tests.
- [ ] T138 [US6] Run backend/frontend test suites (`mvn test`, `npm test`), verify Flyway fresh + staging-upgrade migration with `ddl-auto=validate`, and record `V-15` evidence in `verification.md` (coordinate FE-008 `RetailDeliveryZoneService` province/commune code sync in FE-008).

---

## Phase 21: Revision 2026-12-12 (R-SEC-SYNC) — Security Filter-Chain & Public-Route Synchronization (`APPROVED FOR IMPLEMENTATION`)

**Implementation Gate**: **APPROVED FOR IMPLEMENTATION (`R-SEC-SYNC`, `T139`–`T142`)** — Tech Lead approval by **Phan Sơn** recorded on `2026-12-12` in `ppswbs-spec/features/001-account-management/approval.md`.

**Goal**: Eliminate drift between `SecurityConfiguration.permitAll()` and `IdentityGateFilter.shouldNotFilter()` (which caused `IdentityGateFilter` to reject `POST /api/v1/integrations/ghtk/shipment-updates` with `401 MISSING_BEARER_TOKEN` and left `GET /api/v1/workshop-packages` / `/*` out of sync). Aligns with `plan.md`, `design/architecture.md`, and `design/workflows.md` (`WF-01`).

- [ ] T139 [P] Create `IntegrationSecurityConfiguration.java` in `ppswbs_backend/.../configuration/` with `@Order(Ordered.HIGHEST_PRECEDENCE + 30)` using `OrRequestMatcher` on exact method+path (`POST /api/v1/integrations/ghtk/shipment-updates` and `GET /api/v1/integrations/payments/vnpay/events` only; other `/api/v1/integrations/**` paths fall through to `SecurityConfiguration`): `STATELESS`, CORS disabled, CSRF disabled, `.authorizeHttpRequests(auth -> auth.anyRequest().permitAll())`, no `IdentityGateFilter`; remove those two paths from `SecurityConfiguration` and `IdentityGateFilter.shouldNotFilter()`.
- [ ] T140 Create `PublicEndpointPolicy.java` in `ppswbs_backend/.../features/accountmanagement/facade/` as a pure stateless/utility Java class (no `@Component`, avoiding `@WebMvcTest` slice failures and keeping 1-way `configuration -> accountmanagement.facade` dependency, no cycle) using exact `AntPathRequestMatcher`s (`HttpMethod` + pattern) directly on `HttpServletRequest` (100% parity, no trailing-slash drift) separating `alwaysPublic` (includes `/api/v1/integrations/payments/simulator/*`, `GET /api/v1/workshop-packages`, `GET /api/v1/workshop-packages/*`, etc.) vs `guestOptionalBearer` (`.permitAll()` in `SecurityConfiguration`, bypassed in `IdentityGateFilter` only when `Authorization` header is absent), plus `OPTIONS` bypass; keep separate from `CatalogueSecurityConfiguration`, `LoyaltySecurityConfiguration`, and `ManagementSecurityConfiguration`, and audit/synchronize 100% of existing `.permitAll()` routes in `SecurityConfiguration`.
- [ ] T141 Refactor `SecurityConfiguration.java` and `IdentityGateFilter.java` to consume `PublicEndpointPolicy` instead of maintaining two separate hardcoded lists; remove the redundant `isAiSupportMessage` special-case inside `IdentityGateFilter.doFilterInternal` (covered by `PublicEndpointPolicy.guestOptionalBearer`) while preserving `?token=` query parameter handling for filtered routes.
- [ ] T142 Add full `SecurityFilterChain` (`MockMvc` + `springSecurity()`) tests covering `IntegrationSecurityConfiguration` (verifying unauthenticated `POST /api/v1/integrations/ghtk/shipment-updates` and `GET /api/v1/integrations/payments/vnpay/events` reach controllers without `IdentityGateFilter` or CSRF 403, while unmapped `/api/v1/integrations/**` routes fall through to `SecurityConfiguration`), `PublicEndpointPolicy` (`alwaysPublic` vs `guestOptionalBearer` with/without `Authorization` header, including `simulator/*` and `workshop-packages`), and `ModulithArchitectureTests`; record results in `verification.md`.

---

## Phase 22: Revision 2026-12-13 (R-CAR-RET) — Retire `CARRIER` Role & Frontend Cleanup (`APPROVED FOR IMPLEMENTATION`)

**Implementation Gate**: **APPROVED FOR IMPLEMENTATION (`R-CAR-RET`, `T143`)** — Tech Lead approval by **Phan Sơn** recorded on `2026-12-13` in `ppswbs-spec/features/001-account-management/approval.md`.

- [ ] T143 [P] Remove remaining `CARRIER` leftovers in `ppswbs_frontend/src/features/accountmanagement/` (`accountmanagement.css` lines 827–829, `messages.profile.js` line 140, and `tests/routeAccessGuard.test.tsx` line 185), run focused frontend unit/router tests verifying `/carrier*` resolves to `/404` for all roles, and record results in `verification.md`.

---

## Phase 23: Revision 2026-12-14 (`R-INT-ROLE`) — Internal Provisioning Out-of-Scope Role Validation (`APPROVED FOR IMPLEMENTATION`)

**Implementation Gate**: **APPROVED FOR IMPLEMENTATION (`R-INT-ROLE`, `T144`)** — Tech Lead approval by **Phan Sơn** recorded on `2026-12-14` in `ppswbs-spec/features/001-account-management/approval.md`.

- [ ] T144 [US3] Align `POST /api/v1/internal-accounts` and `POST /api/v1/admin/accounts/internal` with `InternalProvisionableRole` (`STAFF`, `MANAGER` only): reject `MEMBER`, `ADMIN`, retired `CARRIER`, unknown enum values, empty string, and `null` at request validation/deserialization with `400 VALIDATION_ERROR` (handling `HttpMessageNotReadableException` in `AccountExceptionHandler` to return `400 VALIDATION_ERROR` with optional/`null` `fieldErrors`, instead of `500 INTERNAL_ERROR`; keep default Spring MVC `@Valid`/deserialization order before `verifyAdmin()` `403`), verify zero idempotency/Firebase/Account/audit side effects, add API/integration tests (`AdminAccountController` / `MockMvc`), and record results in `verification.md` (`V-04`).


