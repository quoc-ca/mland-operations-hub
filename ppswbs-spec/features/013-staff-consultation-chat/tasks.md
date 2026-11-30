# Feature-013 Tasks

## Phase 2026-11-22 — Guest extension retired

- [x] Retire Guest opaque consultation sessions and tracking lifecycle.
- [x] Retire Guest contextless and Feature-012 design-context conversations.
- [ ] Add saved-design CTA integration and safe context projection.
- [ ] Preserve Staff/Manager participation and existing close/reopen rules.
- [ ] Add Guest, Staff and Manager E2E scenarios for context ownership,
  unauthorized access, closure and UTF-8 rendering.

**Date created**: 2026-11-18  
**Date updated**: 2026-11-30
**Author**: Ngô Tiến Đạt  
**Last updated by**: Phan Sơn

## Specification and approval

- [x] T013-001 Review research, scope and actor matrix.
- [x] T013-002 Approve Feature-004 context projection facade.
- [x] T013-003 Approve Feature-012 context projection facade.
- [x] T013-004 Approve unassigned-context Manager routing policy.
- [x] T013-005 Approve data model, retention and audit policy.
- [x] T013-006 Verify Flyway baseline and approve next migration version.
- [x] T013-007 Complete `approval.md` with revision, approver and date.

## Backend

- [x] T013-010 Create Modulith module boundary and package structure.
- [x] T013-011 Implement context-options facade adapter and ownership checks.
- [x] T013-012 Implement conversation create and immutable snapshot.
- [x] T013-013 Implement message validation, NFC normalization and UTF-8 persistence.
- [x] T013-014 Implement idempotent message command.
- [x] T013-015 Implement rolling 30-message/minute Member rate limit.
- [x] T013-016 Implement scoped inbox and safe projections.
- [x] T013-017 Implement claim/release/Manager assignment with optimistic locking.
- [x] T013-018 Implement read state and polling-compatible list/detail responses.
- [x] T013-019 Implement close/reopen state transitions.
- [x] T013-020 Implement audit metadata without raw message logging.
- [x] T013-021 Create and test approved Flyway migration after V182.

## Frontend

- [x] T013-030 Create feature routes, API adapter and bilingual messages.
- [x] T013-031 Build context selector and preview integrity confirmation.
- [x] T013-032 Build Member list/detail/composer flow.
- [x] T013-033 Build Staff/Manager inbox and conversation detail.
- [x] T013-034 Build claim/release/assign and close/reopen controls.
- [x] T013-035 Add visible-tab polling and unread badge.
- [x] T013-036 Add validation, 401/403/404/409/429/503 states and retry.
- [x] T013-037 Verify Vietnamese text rendering and safe text-only output.

## Tests and E2E

- [x] T013-040 Add backend authorization and ownership tests.
- [x] T013-041 Add context reference/version integrity tests.
- [x] T013-042 Add Unicode, length, rate-limit and XSS-safe rendering tests.
- [x] T013-043 Add idempotency, concurrency and stale-version tests.
- [x] T013-044 Add audit/log redaction tests.
- [x] T013-045 Add frontend API/screen tests.
- [x] T013-046 Prepare E2E-013-001 through E2E-013-005 with isolation/cleanup.
- [x] T013-047 Execute Browser MCP scenarios and archive screenshots.

## Version 1.1 — Sidebar and Member lifecycle

- [x] T013-050 Add cursor pagination and `hasMore` response contract.
- [x] T013-051 Allow contextless Member conversation creation.
- [x] T013-052 Add Member-only closed-conversation soft hide and audit action.
- [x] T013-053 Allow Staff/Manager close with scope and optimistic locking.
- [x] T013-054 Add fixed-width loading and empty sidebar states.
- [ ] T013-055 Add backend unit/integration tests for pagination, soft hide and close scope.
- [ ] T013-056 Add frontend component tests for pagination, confirmation and layout states.
- [ ] T013-057 Execute Browser MCP E2E-013-006 through E2E-013-013.
- [ ] T013-058 Validate V184 on clean and existing databases.

## Version 1.3 — frontend redesign and regression coverage

- [ ] T013-060 Implement approved Figma layout for Member contextual chat.
- [ ] T013-061 Apply one shared outer width and spacing contract to general and
  design-context chatboxes.
- [ ] T013-062 Keep sidebar width stable across loading, empty, error and loaded
  states.
- [ ] T013-063 *(Superseded 2026-11-30)* Implement Smart Auto-Scroll inside the inner message container in `MemberConsultationPage.jsx` and `StaffConsultationInboxPage.jsx` (scroll to bottom on conversation open/switch, explicit send, and inbound SSE/polling messages when near bottom, comparing message count/`messageReference` rather than polling array identity; preserve scroll position with a visible icon-only jump button using Google Icons `arrow_downward` ↓ via `Material Symbols Outlined` in `index.html` or Google Material SVG and accessible `aria-label`/`title` when scrolled up).
- [ ] T013-064 Add Member/Staff/Manager E2E for Smart Auto-Scroll (open, send, near-bottom, scrolled-up jump button), continuous composer focus retention, polling, send/retry, and UTF-8 Vietnamese rendering.
- [ ] T013-065 Attach screenshots and close the defect only after desktop and
  mobile visual consistency checks pass.

## Version 1.4 — Rich Hover Recap & Claim Visibility (2026-11-28)

- [ ] T013-070 [P] Implement rich contextual ring design popover in `AttachedRingHoverRecap.jsx` with 2D dual-view SVG (top & side profile) and technical specifications (material, shape, finger size, thickness, band width, stones, engraving, attachments, valuation).
- [ ] T013-071 [P] Update navigation rail route to `/operations/consultations?status=OPEN` so all open consultations load by default.
- [ ] T013-072 [P] Maintain claimed conversation visibility in Staff inbox list with clear claimant badge ("Đã tiếp nhận" / "Đang phụ trách") and read-only mode for non-claimants.
- [ ] T013-073 [P] Enforce non-claimant read-only composer block ("Cuộc trò chuyện đang được phụ trách bởi nhân viên khác") while retaining Manager release authority.
- [ ] T013-074 Verify component tests and Browser MCP scenarios for rich design hover and cross-staff claim visibility.

## Version 1.5 — Email Verification Gate & Continuous Chat UX (2026-11-30 — APPROVED FOR IMPLEMENTATION `T013-063`, `T013-075`–`T013-077`, Tech Lead: Phan Sơn)

- [ ] T013-075 Propagate `actor.emailVerified()` through `AccountActorAdapter` → `CallerActor` and enforce `emailVerified == true` (`ConsultationException.forbidden("EMAIL_NOT_VERIFIED", ...)`) for `MEMBER` callers on `POST /api/v1/consultations` and `POST /api/v1/consultations/{conversationReference}/messages` in `ConsultationController` / `ConsultationApplicationService`, with unit/integration tests.
- [ ] T013-076 Keep Member consultation views readable for unverified Members, block new-conversation/send-message initiation with a verification-required notification, and handle `403 EMAIL_NOT_VERIFIED` gracefully.
- [ ] T013-077 Restore focus to the composer `textarea` after sending in `MemberConsultationPage.jsx` and `StaffConsultationInboxPage.jsx` so users can type continuously without re-clicking the chat bar.

