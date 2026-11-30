# Feature-013 Approval Record

**Date created**: 2026-11-18  
**Date updated**: 2026-11-30  
**Author**: Ngô Tiến Đạt  
**Last updated by**: Phan Sơn

Status: `APPROVED`

The feature specification and implementation plan have been reviewed and approved:

- **Approved spec & contracts**: `spec.md`, `data-model.md`, and `contracts/staff-consultation-chat.openapi.yaml` (Revision 1.0).
- **Access control**: Authenticated Member only for customer chat; Staff scoped to active `Workshop Location`; Manager global scope (read, claim, reply, and assign); Admin denied (`403 CHAT_ACCESS_DENIED`).
- **Context projection facades**: Approved `WorkshopRingDesignFacade` and `DesignRequestConsultationFacade` ports with immutable server-built JSON snapshot.
- **Unassigned-context routing**: Manager-visible by default; Manager assigns to active branch location before Staff claim.
- **Flyway migration**: Approved `V183__staff_consultation_chat.sql` following `V182`.
- **Retention & Audit**: 3-year transcript retention; metadata-only audit logging without raw message text.
- **Tech Lead Approver**: Ngô Tiến Đạt
- **Approval Date**: 2026-11-18

---

## Revision 2026-11-30 (v1.5) — Email Verification Gate & Smart Auto-Scroll / Continuous Chat UX (`T013-063`, `T013-075`–`T013-077`)

- **Decision state:** **APPROVED FOR IMPLEMENTATION of `T013-063` (revised) and `T013-075`–`T013-077`**.
- **Approved by (Tech Lead):** **Phan Sơn**
- **Approval date:** `2026-11-30`
- **Approved paths & scope:** `ppswbs-spec/features/013-staff-consultation-chat/{spec.md,plan.md,tasks.md}`, `design/{ui-flow,workflows}.md`, and `contracts/staff-consultation-chat.openapi.yaml`.
- **Approved behavior:** propagate `actor.emailVerified()` through `AccountActorAdapter → CallerActor` and enforce `emailVerified == true` (`403 EMAIL_NOT_VERIFIED`) for `MEMBER` callers on `POST /api/v1/consultations` and `POST /api/v1/consultations/{conversationReference}/messages`; keep Member consultation pages viewable and apply `001` auto-recheck + verification-required notification on action initiation; replace stable-scroll no-scroll rule in §12 with **Smart Auto-Scroll** inside the inner message container (open/switch, explicit send, and near-bottom inbound SSE/polling messages comparing count/`messageReference`, plus icon-only Google Icons `arrow_downward` ↓ jump button when scrolled up); restore composer `textarea.focus()` after send. Does not assert code or tests are complete yet.
