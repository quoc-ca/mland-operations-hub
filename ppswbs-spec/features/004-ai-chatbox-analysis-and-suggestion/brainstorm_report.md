# FE-004 Member Transactional Emails — Brainstorm Report

**Date created**: 2026-11-30
**Date updated**: 2026-11-30
**Author**: Phan Sơn
**Last updated by**: Phan Sơn

**Decision state**: Requester retained three decision-result emails and removed the payment-deadline reminder on 2026-11-30; Tech Lead Phan Sơn approved FE-004 T036–T038 and FE-007 T046–T047 for implementation on 2026-11-30 in the respective `approval.md` records. Implementation remains open.

## Problem-first framing

Member needs timely, actionable notice when their custom design request reaches a decision. Without email, the Member must revisit the order page to learn of a Staff rejection or clarification request. The existing FE-004 approval workflow already records a `CUSTOM_ORDER_QUOTE_APPROVED` notification intent, but FE-007 has no registered template for it; the two Staff outcomes lack an email requirement.

## Requirements and scope

- Send transactional email to the owning Member account after Manager quote approval/CO creation, Staff DR rejection, and Staff clarification request. Include approved manufacturing price/deadline/CO link in the approval email; include the Member-visible reason and DR link in Staff emails.
- Use FE-007's ordinary initial SMTP attempt plus at most two retries after definite failure. Keep DR/CO decisions valid when notification preparation or delivery fails; avoid duplicate original requests and leakage of internal review data.
- No email for Manager rejection of an internal Staff quote or for an approaching payment deadline. No new marketing channel, public link/token, new DR/CO state, or special cancellation of an approval email already queued when the CO later expires.

## Approaches considered

| Approach | Benefit | Cost / risk |
|---|---|---|
| FE-004 sends SMTP directly | Small local change for one event | Duplicates templates, delivery retries, diagnostics and failure handling; hard to cover all four events consistently. |
| FE-004 submits intents to FE-007 (chosen) | Reuses durable requests, template governance, deduplication, retry and operational failure records | Requires three registered templates and FE-004/FE-007 design/approval coordination. |
| Show updates only on the Member order page | No mail integration | Does not notify an absent Member of a rejection or clarification request. |

## Chosen design and validation

FE-004 owns event eligibility, stable event identity, the owning Member account email and safe business snapshot. FE-007 owns template registration, delivery and diagnostics. Staff decision identity distinguishes repeated clarification cycles; quote identity distinguishes approval. The email request is part of the successful business transaction and becomes deliverable only after commit. The previously proposed five-hour reminder, scheduler and durable once-per-CO claim are retired by the requester's later decision.

Validate the three triggers, correct recipient/content, rollback and replay, repeated clarification, absence of a payment reminder, missing recipient/template, definite SMTP retries, `UNKNOWN_OUTCOME`, and privacy. `SENT` means SMTP acceptance, not inbox delivery or reading.

## Dependencies and next steps

The FE-004 and FE-007 spec extensions, workflow and tasks received separate Tech Lead approval on 2026-11-30. The existing 2026-11-29 FE-004 approval covers T001–T035 only. Implement FE-007 template registration and safe rendition before enabling FE-004 email intents; then run integration and fresh/upgrade migration verification.
