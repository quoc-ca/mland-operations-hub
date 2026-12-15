# Data Model: Workshop Booking Core

> **OTA đã bị loại 2026-11-25** (chưa có tài khoản/sandbox đối tác): feature 003.4 và mọi hành vi OTA không còn hiệu lực. Phần còn nhắc OTA/003.4 bên dưới (Clarifications, câu "superseded") chỉ là lịch sử. Xem [quyết định loại OTA](../ota-removal-2026-11-25.md).

**Date created**: 2026-10-07
**Date updated**: 2026-12-07
**Author**: Hồ Hoàng Quốc
**Last updated by**: Hồ Hoàng Quốc

**Status**: Updated 2026-11-14 to the implemented group/ticket model (migrations
V113–V133); approved by Hồ Hoàng Quốc 2026-11-15 together with spec.md. *(Previous status: "Draft design — schema
names and migrations require approval before implementation".)* The current
direct-booking model is the section "Booking group and ticket bookings" below;
the single-`WorkshopBooking` sections that follow it here are history. *(Their last user, OTA bookings, was removed 2026-11-25.)*

## Ownership and aggregate *(single `WorkshopBooking`: superseded for direct bookings by FR-044, 2026-11-13; history only)*

`WorkshopBooking` is one direct-Mland commercial aggregate for one package. It
is not a cart and does not own session configuration, check-in, attendance,
settlement, refund, or reschedule facts.

```text
WorkshopBooking (1) ── (1) BookingInvoice
        ├── (0..N) MemberBookingQuote (single-use acceptance proof)
        │             └── (N) PaymentAttempt / (N) PaymentEventReceipt
         ├── (Package-required set) BookingSessionCommitment ── WorkshopSession (003.2)
        ├── (N) BookingTicket ── (1..2) TicketSessionEntitlement
        └── (0..N) NotificationIntent / (0..N) MagicLinkAccess
```

## Entities and invariants

| Entity | Owned data | Required invariant |
| --- | --- | --- |
| WorkshopBooking | booking code; frozen Package selection snapshot; contact email/phone snapshot; optional Member owner reference; participant count; service/financial status; expiry | Exactly one Package and one contact. The snapshot comes only from 003.2's published-Package boundary; `participant_count` is positive and determines ticket count. |
| MemberBookingQuote | quote reference; owning Member; package ID/name/price snapshot; ordered session UUID references with location/date facts; participant count; requested benefit selection; Loyalty terms digest and amount breakdown; `expiresAt`; acceptance state and accepted booking reference | A quote is bound to its authenticated Member and exact selection and expires 30 minutes after preview. The preview exposes `expiresAt` and reserves no capacity, voucher quota, or points. Acceptance at or after expiry returns `409 QUOTE_EXPIRED` without creating a booking or reserving capacity/benefits. Before expiry, acceptance reloads authoritative Operations facts and Loyalty revalidates terms in the same transaction that reserves all session capacity and held benefits. A quote is single-use; changed terms require a fresh preview and explicit customer confirmation. |
| BookingSessionCommitment | booking; opaque UUID `sessionReference`; chronological display ordinal; canonical location snapshot; held/committed seat count | The accepted commitment set is decided atomically by 003.2 from the selected Package rules. Booking does not retain a numeric session ID or independently authorize session count, location or slot gap. |
| CapacityHold | 003.2 capacity-facade hold reference and safe outcome snapshot for a booking-session commitment | 003.2 is authoritative for the hold. Booking retains only the reference/status needed for its own pending, expiry and release behavior; one requested set is reserved/released atomically and exactly once. |
| BookingInvoice | booking; frozen package price/participant count; frozen post-promotion amount; deposit; remaining amount | `package_total = participant_count × price_per_participant`; `deposit = ceil(post_promotion_amount / 2)` and `remaining = post_promotion_amount − deposit`. All three monetary snapshots are whole VND and immutable after acceptance. |
| PaymentAttempt / PaymentEventReceipt | booking/invoice; safe provider references; attempt outcome; unique provider event identity | Only valid, matching, non-duplicate provider evidence settles the invoice. `FAILED` belongs to an attempt, not booking state. |
| BookingTicket | booking; delivery-safe ticket identity/QR reference and ticket code received from `WorkshopOperationsFacade`; delivery state | A booking-side delivery projection, not the authoritative Operations ticket. Exactly N tickets are available only after confirmation; no participant identity/contact is stored. |
| TicketSessionEntitlement | `WorkshopOperationsFacade` delivery-safe view; booking-session commitment | A booking-side delivery view of each 003.2 ticket/session entitlement. A multi-session ticket (currently Wax Casting) has one entitlement for each required session; 003.2 owns entitlement validation and check-in/attendance state on that set. Customer reads obtain the current projection from 003.2, so this copy never becomes the authority for a replacement/refund schedule. |
| MagicLinkAccess | booking; protected token hash; issued/expiry/revocation lifecycle state; delivery-value scrub timestamp | The hash is used for lookup and lifecycle enforcement. The raw bearer URL is the sole persistence exception and may exist only in the protected render-ready notification snapshot for the matching handoff. When expired or revoked, the URL is scrubbed from all associated snapshots by the one-minute cleanup sweep and `delivery_value_scrubbed_at` records completion. Access is reusable until the latest required-session end or revocation; rotation revokes the old link and creates its replacement for the stored booking-contact email. |
| NotificationIntent | booking; immutable notification reference, kind, correlation reference, and render-ready delivery snapshot | Created transactionally with confirmed booking delivery, accepted resend, or accepted Magic-Link rotation. Its post-commit event carries references only; Feature 007 may retrieve one payload only through the internal facade after the matching handoff. The raw bearer URL is scrubbed from every snapshot no later than the next one-minute cleanup sweep after expiry/revocation; the remaining snapshot is immutable. The URL is excluded from events, business audit, and application/provider logs. Feature 007 owns delivery attempts/retries as operational logs. Delivery failure cannot reverse the accepted Booking outcome. |
| BookingAuditEvidence | safe actor type or identity reference when available; booking code; applicable canonical location; action; outcome; correlation reference; timestamp; action reason where required; separate Manager reason where required | Covers customer pending-hold release, accepted self-service resend, every internal resend, Magic-Link revoke/rotate, and Manager late-payment `RECORD`/`ESCALATE` follow-up. Customer release stores the required reason in `action_reason`; Manager-only reasons remain in `manager_reason`. It excludes contact proof, raw Magic Link, QR, token material and unnecessary PII. |
| BookingLatePaymentEvidence | booking reference/code, immutable merchant reference, verified evidence reference, optional provider transaction reference, exact VND amount, verification timestamp | One deduplicated row for signed/verified deposit success received after capacity release. It is reconciliation evidence only; it does not confirm the booking, reserve capacity, issue tickets, or retain raw provider payload/checksum. |
| BookingDepositReconciliation | one row per deposit attempt; lifecycle status, next/last QueryDR time, short verified evidence reference | Durable post-expiry QueryDR candidate. The scheduler runs outside the original booking hold, never reopens it, and exposes unresolved rows older than 24 hours in a daily Manager list. No gateway payload, signature, secret, or contact data is stored. |

## Lifecycle

```text
PENDING_PAYMENT + UNPAID
  ├─ verified deposit event → CONFIRMED + DEPOSIT_PAID
  ├─ hold expiry → EXPIRED + UNPAID (its unfinished `INITIATED`/`PENDING` payment attempts → `EXPIRED`, same transaction)
  └─ customer release while active → CANCELLED + UNPAID

CONFIRMED + DEPOSIT_PAID
  ├─ idempotent final-balance-resolved conclusion from 003.3 → financial status FULLY_PAID
  ├─ RecordBookingRefundStatusCommand(REFUND_PENDING) from 003.3 (Mland remedy) → REFUND_PENDING
  └─ RecordBookingRefundStatusCommand(REFUNDED) from 003.3 → REFUNDED

CONFIRMED (service status), on RecordBookingServiceOutcomeCommand from 003.3 (D13)
  ├─ folio FINALIZED → COMPLETED
  ├─ folio CLOSED by customer cancellation or Mland remedy → CANCELLED
  └─ folio CLOSED by full no-show → NO_SHOW
```

Each conclusion changes only the named Booking status, exactly once and
idempotently. Booking retains a safe correlation/reference and does not receive
raw VNPay/final-payment detail, calculate final balance, or decide attendance,
cancellation or refund outcomes. It becomes `FULLY_PAID` only after 003.3 has
verified the complete final balance; this feature has no deferred-payment
exception. A post-`FINALIZED` overcharge correction changes no Booking status.

Only the listed transitions belong to 003.1. Final payment, refund execution,
reschedule, `CHECKED_IN`, no-show determination, and attendance finalization are
outside it (owner decisions D13/D14, 2026-11-05).

## Validation and concurrency

- Booking obtains the frozen published-Package selection snapshot and sale
  eligibility only through `WorkshopOperationsFacade`; no direct access to
  003.2 persistence is permitted. It sends `packageReference`, the complete
  UUID session-reference set and participant count to the atomic reserve
  command; Operations returns the safe Package/capacity refusal outcome.
- Member preview calls Loyalty `previewBenefits` using Package price and all
  authoritative selected-session facts, then persists the immutable quote
  selection and returned `termsDigest`. Guest booking remains available without
  Loyalty benefits. Member accept sends only `quoteRef` plus contact details;
  the server binds the quote to the authenticated Member and does not accept
  client-supplied prices, discounts, point amounts or session facts.
- In Member accept, Booking revalidates the stored quote against current
  Operations facts, reserves capacity for the complete session set, then calls
  `reserveAcceptedTransaction` in the same MySQL transaction. The returned
  `postPromotionAmount` is frozen into the invoice; Booking computes
  `deposit = ceil(post / 2)` and `remaining = post - deposit`. A failure in
  either boundary rolls back both capacity and Loyalty holds.
- A verified deposit settles held benefits. Earned points are granted only
  after every required session is completed and the invoice is fully paid.
  Expiry releases held benefits; an eligible cancellation restores benefits;
  a final no-show finishes earn eligibility without reversing consumed
  benefits. These calls use the source outcome version and proof references
  from Booking/Operations/Settlement, never raw gateway payloads.
- 003.2 atomically reserves the requested participant count in every selected
  session or creates no hold. It commits the complete active set or commits
  none, and releases active holds idempotently; `SALES_PAUSED` rejects new holds
  while preserving unexpired existing holds to their deadline.
- Booking preserves chronological display ordinals only after Operations accepts
  the selected set. Operations owns enforcement of the Package's distinctness,
  location, same-day slot-gap and foundry-working-date rules. Wax Casting
  requires at least two Monday–Friday local dates strictly between its sessions;
  Saturday/Sunday are excluded and slot/time does not affect the calculation.
- All packages consume the one shared capacity pool per session. A multi-session
  booking consumes N seats in every selected session.
- Create, capacity reservation and expiry/release have one all-or-nothing
  business outcome through the synchronous 003.2 `WorkshopOperationsFacade`. Each
  booking-critical command shares one local MySQL transaction across Booking's
  own writes and that capacity call; gateway communication is outside it. Only
  after a successful commit does Booking call the separate ticket-projection
  facade. Provider-event receipt uniqueness and command idempotency prevent
  duplicate confirmation or release. Events may run only after a local Booking
  state transition and cannot determine capacity or confirmation.
- Before internal resend, Magic-Link incident handling, or late-payment follow-up,
  Mland rechecks canonical active account facts and booking's own support-action
  rule against booking-location scope, using the same `workshop_location.id` as Account `activeLocationIds`.
  A failed check has no booking/payment/ticket/capacity side effect and records
  only the required minimal denied-attempt audit evidence.

## Booking group and ticket bookings (decision 2026-11-12, spec FR-030–FR-043)

~~Planned model, not yet implemented (tasks Phase 8).~~ *(updated 2026-11-14)*
Implemented by T089–T105 in migrations V113–V128 and V132/V133 (table list
below, confirmed against the migration files). It replaces "one booking = one
package with `participant_count` tickets and one invoice" for every direct
booking (FR-044).

```text
BookingGroup (1) ── (1..N) TicketBooking ── (1..2) TicketSessionEntitlement
     │                     ├── (1) TicketPriceSnapshot (allocations, collection kind)
     │                     ├── (0..1) TicketRecipient (+ change history)
     │                     └── (1) OPEN folio in 003.3
     ├── (1) GroupQuote (cart lines, recorded Loyalty policy, voucher use)
     ├── (N) GroupPaymentAttempt / receipt (one VNPay payment for the group)
     └── (0..N) LatePaymentReview
```

| Entity | Owned data | Required invariant |
| --- | --- | --- |
| BookingGroup | group code; buyer (Member account or Guest contact); shared contact snapshot; group status (`PENDING_PAYMENT`, `CONFIRMED`, `EXPIRED`, `CANCELLED`); one `holdExpiresAt` (12 min); payment link expiry (`holdExpiresAt − 2 min`); group collection amount and mode (`VNPAY`, `INTERNAL_FREE`, `INTERNAL_DEFERRED`); voucher use reference | All tickets are held, confirmed, expired or released together until confirmation; afterwards each ticket has its own lifecycle. One voucher use per group. Group collection = sum of ticket collections; VNPay only when ≥ 5,000 VND. |
| TicketBooking | ticket booking code; group; package and session-set snapshot; service/financial status; QR/Magic Link reference; one-change counter used by 003.3 | One person per ticket. A multi-session package is one ticket. Cancel/change/refund of one ticket never changes another ticket implicitly. |
| TicketPriceSnapshot | package price; voucher allocation; allocated points and point discount; final price; collected at booking; collection kind (`FREE`, `FULL`, `DEPOSIT`, `DEFERRED_BELOW_VNPAY_MINIMUM`); remaining; disclosed non-refundable condition; recorded Loyalty policy revision | Immutable after confirmation. Allocations use largest remainder in whole VND / whole points (ties: higher price, then cart order); voucher allocation ≤ ticket price; ticket at 0 after voucher gets no points. Collection: 0 → 0; 1–200,000 → full; > 200,000 → 200,000; whole group 1–4,999 → all deferred to checkout. |
| TicketRecipient | ticket; recipient email (encrypted or masked in reads); active QR generation; change count; change history (old/new masked email, actor, channel, time) | Optional. A recipient change revokes the old QR and issues a new one; ~~same-email resend keeps the QR~~. No change after check-in; at most 3 online changes per ticket. Only the buyer or Staff after verifying the buyer may change it. *(2026-11-30, spec FR-041b–FR-041h)* Holder = recipient if set, else buyer (group contact email). Every online send to a new person, the first included, rotates the QR and counts (max 3); the holder's email is refused. Resend (same QR, not counted, ≥ 60 s apart per ticket) and revoke (QR rotated, recipient cleared, count kept, not counted) are separate commands; Staff/Manager at the shop are never counted. A revoked recipient is "no recipient" for every reader; the buyer projection shows the QR only while there is no recipient. |
| LatePaymentReview | group; verified evidence reference; arrival time; evaluated conditions (capacity, start ≥ 2 h, recomputed amount, ≤ 60 min, no duplicate booking: same Member account or normalized email with a `CONFIRMED` or `PENDING_PAYMENT` booking whose hold still runs, FR-040 condition 5); outcome (`AUTO_RECONFIRMED`, `PENDING_MANAGER`, `MANAGER_CONFIRMED`, `REFUND_REQUESTED`) | One review per verified evidence. Auto re-confirmation is atomic for the whole group and idempotent across IPN/QueryDR. Manager confirmation is allowed only when only the 60-minute or duplicate-booking condition failed. |

`BookingInvoice` keeps its meaning for single-ticket history; for new bookings
the per-ticket `TicketPriceSnapshot` and the 003.3 folio replace the group-level
`deposit = ceil(post / 2)` invariant.

### Implemented tables (V113–V128, verified 2026-11-14 against `ppswbs_backend/src/main/resources/db/migration`)

| Table (migration) | Key columns | Constraints / notes |
| --- | --- | --- |
| `booking_groups` (V113) | `group_code` (unique), `buyer_member_account_id` (null for a Guest), `contact_email`, `contact_phone`, `group_status`, `payment_mode`, `group_collection_vnd`, `hold_expires_at`, `payment_deadline_at`, `voucher_use_reference`, `loyalty_policy_revision`, `confirmed_at`, `version` | `group_status` ENUM `PENDING_PAYMENT`, `CONFIRMED`, `EXPIRED`, `CANCELLED`; `payment_mode` ENUM `VNPAY`, `INTERNAL_FREE`, `INTERNAL_DEFERRED`; `ck_bg_vnpay_floor` (VNPAY only when collection ≥ 5,000), `ck_bg_internal_zero` (internal modes collect 0). |
| `booking_group_lines` (V114) | `group_id`, `line_index`, `line_reference` (unique), `package_id`, `package_name_snapshot`, `price_per_participant_vnd`, `ticket_count` | Unique (`group_id`, `line_index`); `ticket_count ≥ 1`. |
| `booking_group_line_sessions` (V114) | `line_id`, `ordinal`, `session_reference` (UUID), `location_reference`, `scheduled_start`, `hold_reference`, `hold_status` | `hold_status` ENUM `RESERVED`, `COMMITTED`, `RELEASED`; the hold belongs to the line (every ticket of the line takes one seat in each session). *(Added 2026-11-17, proposed, spec FR-053)* `location_reference` and `scheduled_start` are booking-time values copied when the group is held; a ticket change never updates them and no second copy is added. The location of a confirmed ticket is read from its current Operations session. |
| `workshop_cart_quotes` (V114, V118) | `quote_ref` (unique), `buyer_member_account_id`, `lines_json`, `gross_vnd`, `voucher_discount_vnd`, `points_used`, `point_discount_vnd`, `final_total_vnd`, `group_collection_vnd`, `payment_mode`, `quote_state` (`OPEN`/`ACCEPTED`), `accepted_group_code`, `expires_at`; V118 adds `benefit_selection_json`, `eligible_ticket_indexes_json`, `point_value_vnd`, `terms_digest`, `loyalty_policy_revision` | `ck_wcq_amounts` (final = gross − voucher − points discount; collection ≤ final), same VNPay floor/internal-zero checks as groups, `ck_wcq_point_value` (points used ⇒ point value > 0). Holds no capacity. |
| `ticket_bookings` (V113, V115) | `ticket_code` (unique), `group_id`, `line_index`, `participant_ordinal`, `package_id`, `package_name_snapshot`, `ticket_status`, `financial_status`, `customer_changes_used`; V115 adds `operations_ticket_reference`, `qr_reference` (both unique), `confirmed_at` | `ticket_status` ENUM `PENDING_PAYMENT`, `CONFIRMED`, `EXPIRED`, `CANCELLED`, `COMPLETED`, `NO_SHOW`; `financial_status` ENUM `UNPAID`, `DEPOSIT_PAID`, `FULLY_PAID`, `REFUND_PENDING`, `REFUNDED`; `ck_tb_qr_pairing` (Operations reference and QR set together). |
| `ticket_price_snapshots` (V113) | `ticket_id` (unique), `package_price_vnd`, `voucher_discount_vnd`, `points_used`, `point_discount_vnd`, `final_price_vnd`, `collected_at_booking_vnd`, `collection_kind`, `remaining_vnd`, `non_refundable_disclosed`, `loyalty_policy_revision` | `collection_kind` ENUM `FREE`, `FULL`, `DEPOSIT`, `DEFERRED_BELOW_VNPAY_MINIMUM`; `ck_tps_amounts` (final = price − discounts; collected + remaining = final) and `ck_tps_kind` (FR-035 bands: FREE 0; FULL 1–200,000 collects all; DEPOSIT ≥ 200,001 collects 200,000; DEFERRED collects 0). |
| `ticket_recipients` (V113) | `ticket_id` (unique), `recipient_email`, `change_count`, `qr_generation` | `change_count ≥ 0`, `qr_generation ≥ 1`. *(V214, proposed 2026-11-30)* `recipient_email` becomes NULL-able: NULL = revoked, the row keeps `change_count` (online deliveries used) and `qr_generation`. |
| `ticket_recipient_changes` (V113, V127) | `ticket_id`, `old_email_masked`, `new_email_masked`, `actor_type`, `actor_reference`, `channel`, `changed_at`; V127 adds `change_kind`, `qr_rotated`, `counted_online`, `reason`, `correlation_reference`, `idempotency_key` (unique) | `change_kind` `FIRST_SEND`/`CHANGE`; `actor_type` `MEMBER`/`GUEST`/`STAFF`/`MANAGER`; `channel` `ONLINE`/`SHOP`. Emails stored masked. *(V214, proposed 2026-11-30)* `ck_trc_kind` re-added with `FIRST_SEND`/`CHANGE`/`RESEND`/`REVOKE`; `new_email_masked` NULL-able, NULL exactly for `REVOKE` (new check); `FIRST_SEND` and `CHANGE` online rows have `counted_online = 1` and `qr_rotated = 1`; `RESEND` and `REVOKE` rows `counted_online = 0`. Existing rows unchanged. |
| `booking_buyer_verifications` (V127) | `verification_reference` (unique), `group_id`, `status`, `otp_hash`, `otp_salt`, `failed_attempts`, `otp_expires_at`, `buyer_verification_reference` (unique), `reference_expires_at`, `consumed_at` | `status` `PROOF_MISMATCH`, `PENDING`, `VERIFIED`, `CONSUMED`, `LOCKED`, `SUPERSEDED`; `failed_attempts` 0–5; only a salted OTP hash is stored. Limits (FR-041a): OTP 10 min, 5 wrong entries then `LOCKED`, resend ≥60 s apart and ≤5 per hour per group, reference single-use 15 min. |
| `group_payment_attempts` (V113) | `group_id`, `attempt_reference`, `merchant_reference` (both unique), `amount_vnd`, `provider_create_date`, `payment_url_snapshot`, `attempt_status`, `expires_at` | `attempt_status` ENUM `INITIATED` *(in code; added to this list 2026-11-15)*, `PENDING`, `SUCCESS`, `FAILED`, `EXPIRED` (there is no `UNKNOWN` attempt status; FR-012a); at most one live (`INITIATED`/`PENDING`) attempt per group, enforced under the group lock; `FAILED` is set only by a signature- and amount-verified IPN with `vnp_ResponseCode` in {`09`,`10`,`11`,`12`,`13`,`24`,`51`,`65`,`79`} or `vnp_TransactionStatus=02` (explicit list, FR-032; decided 2026-11-19, Hồ Hoàng Quốc); a new attempt needs every earlier attempt `FAILED`/`EXPIRED`; hold expiry sets unfinished attempts to `EXPIRED` (FR-032) and a verified late payment may still move `EXPIRED` to `SUCCESS` (FR-040), no attempt-count limit; `ck_gpa_amount` (≥ 5,000). |
| `booking_group_magic_links` (V115) | `group_id`, `token_hash` (unique), `lifecycle_status`, `expires_at`, `revoked_at` | `lifecycle_status` ENUM `ACTIVE`, `REVOKED`, `EXPIRED`; one group link, expiring with the last session. |
| `booking_group_notification_intents` (V127) | `notification_reference` (unique), `group_id`, `ticket_id` (nullable), `notification_kind`, `correlation_reference`, `delivery_snapshot`, `snapshot_expires_at` | Feature 007 pulls the snapshot through `WorkshopBookingNotificationFacade`; snapshots holding an OTP are scrubbed at expiry. |
| `late_payment_reviews` (V113, V128) | `group_id`, `verified_evidence_reference` (unique), `amount_vnd`, `arrived_at`, `failed_conditions`, `outcome`, `decided_by_account_id`, `decision_reason`, `decided_at`, `result_due_at`; V128 adds `review_reference` (unique), `earliest_session_at`, `decision`, `refund_request_reference`, `correlation_reference`, `version` | `outcome` ENUM `AUTO_RECONFIRMED`, `PENDING_MANAGER`, `MANAGER_CONFIRMED`, `REFUND_REQUESTED`; `decision` `CONFIRM`/`REFUND`; queue index (`outcome`, `earliest_session_at`, `result_due_at`). |

Related tables owned by other features: `ticket_qr_generations` (V126, 003.2,
revoked QRs on recipient change) and `settlement_final_bills.group_reference`
(V116, 003.3 per-ticket folio).

**Programme discount on the quote (T105, 2026-11-14).** `voucher_discount_vnd`
on `workshop_cart_quotes` and `ticket_price_snapshots` keeps its name but
carries whichever programme discount applied — the automatic workshop discount
or the Member's voucher (006 FR-015: one or the other). No column was added;
the quote response reports the programme in `appliedDiscount`
(`NONE`/`AUTO`/`VOUCHER`). A cart with no applicable automatic discount keeps an
empty benefit snapshot and reserves nothing. Consequence: late-payment
condition 3 passes for an automatic discount, which is recomputed; only a voucher or points fail it (spec FR-040, decided 2026-11-14; the former "open owner decision" is closed).

### Excess or duplicate payment on a `CONFIRMED` group *(~~proposed 2026-11-15, not yet approved;~~ decided 2026-11-15 by Hồ Hoàng Quốc, owner Feature 003; FR-013a, CHK001, T124)*

**Decided 2026-11-15 (CHK001):** the table `group_excess_payments` and the port
`ExcessPaymentRefundPort.openExcessPaymentRefund(...)` below are approved as
the design; the exact column types are fixed by the Flyway migration of T124.
The Manager alert follows spec FR-040a (active Managers only, never an Admin).
The design below is decided; the exact column types are fixed by the migration.

The rule is decided (FR-013a): a second verified success with a **different**
provider transaction or merchant reference on a `CONFIRMED` group is recorded
in full and refunded 100% through 003.3; a replay of the same event settles
nothing. Where it is recorded and how it reaches 003.3 is decided:

- **Where.** No implemented table holds it today: `late_payment_reviews` is for
  evidence on a group that was *not* confirmed (its outcomes and conditions do
  not fit), and `group_payment_attempts` holds attempts, not evidence. Decided:
  a new append-only table (working name `group_excess_payments`, Flyway after
  the current latest migration) with `group_id`, `verified_evidence_reference`
  (unique), `merchant_reference`, `provider_transaction_reference` (nullable),
  `amount_vnd` (> 0), `received_at` (time Mland received the verified
  evidence), `refund_request_reference` (nullable until 003.3 accepts),
  `refund_outcome` (`ACCEPTED`/`PRIOR_EQUIVALENT`/`REJECTED`),
  `correlation_reference`. No raw provider payload, signature or contact data.
  The group, tickets, snapshots, capacity and benefits are not touched.
- **Link to 003.3.** In the same evidence transaction Booking calls the
  decided `ExcessPaymentRefundPort.openExcessPaymentRefund(OpenExcessPaymentRefundCommand(groupCode,
  evidenceReference, amountVnd, operationReference, correlationReference))`
  (`../contracts/workshop-interfeature-facades.md`, "Late-payment review and
  bank refund"), propagation `MANDATORY`. 003.3 opens one refund request with
  reason `EXCESS_OR_DUPLICATE_MONEY` and source reference =
  `evidenceReference`, idempotent on `(reason, source_reference)`; the returned
  `refundRequestReference` is stored on the row. A failure rolls back both, so
  the evidence is never recorded without a durable refund request.
- **Idempotency.** The unique `verified_evidence_reference` makes an IPN/QueryDR
  replay of the same excess evidence a no-op that returns the stored row.
- ~~**Open before code (T124):** table name and columns, port name and shape,
  and whether the Manager alert reuses the FR-040a recipient source.~~
  *(superseded 2026-11-15: all decided; the alert reuses the FR-040a Manager
  recipient source)*

### Confirmation retry after a dependency failure *(~~proposed 2026-11-15, not yet approved;~~ decided 2026-11-15 by Hồ Hoàng Quốc, owner Feature 003; FR-038, FR-039, FR-040, CHK013, T145)*

**Decided 2026-11-15 (CHK013):** `group_confirmation_retries` below is the
decided store; the exact column types are fixed by the Flyway migration of
T145. The retry runs every 1 minute while the hold is active (about 10
attempts, so `retries_made` stays small), with no separate alert; at
`holdExpiresAt` the late-payment review is created first, then the group is
released. The design below is decided.

The rule is decided (spec FR-038): verified evidence for a `PENDING_PAYMENT`
group whose confirmation fails because 003.2 (hold commit) or 006 (benefit
settlement) is unavailable is kept, the group stays `PENDING_PAYMENT`, and the
confirmation is retried while the hold is active; at `holdExpiresAt` the
evidence goes to the late-payment review. How it is stored is decided:

- **Today.** The verified evidence of an in-time payment is persisted only as
  the shared `payment_ingress_receipts` row (paymentintegration) and
  `group_payment_attempts.attempt_status = SUCCESS`, both in the evidence
  transaction; Booking keeps no evidence reference for it, and
  `late_payment_reviews.verified_evidence_reference` exists only for an
  expired group. A dependency failure inside confirmation rolls both back.
- **Mismatched evidence (decided 2026-11-16, F14, FR-010f).** Verified evidence with a wrong amount, reference or currency adds no table or column: it is the `payment_ingress_receipts` row plus an audit entry with the reason and a WARN log. At `holdExpiresAt` the late-payment review created for it uses that receipt as `verified_evidence_reference`. The `group_confirmation_retries` table below is only for evidence that matched but whose confirmation failed on a dependency.
- **Table.** A new table (working name
  `group_confirmation_retries`, Flyway after the current latest migration;
  no applied migration is edited) with `group_id`, `attempt_id`,
  `verified_evidence_reference` (unique), `merchant_reference`,
  `provider_transaction_reference` (nullable), `amount_vnd` (> 0),
  `received_at` (time Mland received the verified evidence, used as the
  FR-040 arrival time), `retry_status` (`WAITING`, `CONFIRMED`,
  `HANDED_TO_LATE_REVIEW`), `retries_made` (≥ 0), `next_retry_at`
  (nullable), `last_failure_code` (safe code only, e.g.
  `DEPENDENCY_UNAVAILABLE` with the failing feature `OPERATIONS`/`LOYALTY`),
  `late_payment_review_reference` (nullable until handover),
  `correlation_reference`, `version`. No raw provider payload, signature or
  contact data. At most one `WAITING` row per group.
- **No new group status.** The group keeps `group_status = PENDING_PAYMENT`;
  "waiting for confirmation retry" is the existence of a `WAITING` row with
  the attempt in `SUCCESS`. Nothing is added to the `booking_groups` or
  `ticket_bookings` ENUMs.
- **Transitions.** `WAITING` → `CONFIRMED` when a retry (or a replayed IPN /
  QueryDR) confirms the group once (FR-038); `WAITING` →
  `HANDED_TO_LATE_REVIEW` at `holdExpiresAt`, in the same transaction that
  creates the one `late_payment_reviews` row for that evidence. Both are final.
- **Expiry interaction (FR-039).** `GroupHoldExpiryScheduler` releases
  nothing for a group with a `WAITING` row before `holdExpiresAt`; at expiry it
  hands the row over, then releases the group as any expired group.
- **Attempt status (closed 2026-11-15, analyze M1; decision of Hồ Hoàng Quốc, "làm theo đề xuất"):** attempt `SUCCESS` means only "VNPay evidence verified for this attempt", whether or not the group is yet `CONFIRMED`. The wait for a confirmation retry is the `WAITING` row of `group_confirmation_retries`, not an attempt or group status; no new status is added. T145 asserts this.

**Implemented 2026-11-16 (T144, T145; owner Hồ Hoàng Quốc chose "A: F14 in full", ERROR-LOG BE-DESIGN-0013).**

- **Mismatched evidence (F14).** Only signed `00`/`00` evidence of a group payment (a `DEPOSIT` owner whose merchant reference is a group attempt) with a wrong amount or currency is recorded. The IPN answer stays `04`. The `payment_ingress_receipts` row has `delivery_reference` = `merchant|transaction|00|00`, the received amount and currency, `terminal_outcome` true; a replay finds the receipt and records nothing more. The audit entry is `booking_audit_evidence` with `action = GROUP_PAYMENT_EVIDENCE_MISMATCH`, `outcome = RECORDED`, `actor_type = SYSTEM`, `location_id = 0` and `action_reason = reason=...;merchant=...;evidence=<delivery reference>;amount=...;currency=...`; one WARN is logged once. At `holdExpiresAt` (at once if it arrives later) the evidence is handed to `LatePaymentReviewService.receive` with the delivery reference as `verified_evidence_reference`, the amount condition fails and only the 100% bank refund remains. Still no new table or column.
- **V158 `group_confirmation_retries`.** Columns as in the Table bullet: `id`, `group_id` (FK, cascade), `attempt_id` (FK, cascade), `verified_evidence_reference` (unique), `merchant_reference`, `provider_transaction_reference`, `amount_vnd` (> 0), `received_at`, `retry_status` (`VARCHAR(24)`, checked to `WAITING`/`CONFIRMED`/`HANDED_TO_LATE_REVIEW`), `retries_made` (>= 0), `next_retry_at`, `last_failure_code` (`DEPENDENCY_UNAVAILABLE:OPERATIONS` or `:LOYALTY`), `late_payment_review_reference`, `correlation_reference`, `version`, `created_at`, `updated_at`. "At most one `WAITING` row per group" is enforced by the service, not by a unique key. Retry every 1 minute, at most 10 retries; the hand-over to the late review keeps `received_at` as the arrival time.
- **V156, V157 (earlier, recorded here for completeness).** V156 `group_excess_payments` (second verified payment on a `CONFIRMED` group, refunded 100%); V157 adds `late_payment_reviews.result_delivery_state` (`PENDING`, `RESEND_SCHEDULED`, `MANUAL_CONTACT_REQUIRED`).

## FE-001 MEMBER replacement inventory (decision 2026-11-25)

No table, column or migration is added. The inventory is a read-only projection of existing rows by `buyer_member_account_id` (spec FR-059–FR-061); `sourceVersion` is derived from the `version` of the groups read.

## Configurable deposit and booking window (2026-12-07, FR-065–FR-069, proposed)

The settings record `workshop_booking_settings` belongs to 003.2
([data-model](../003.2-workshop-operations/data-model.md)); 003.1 stores no copy.

One new append-only migration replaces `ck_tps_kind` of V113 on
`ticket_price_snapshots` (drop the check, add it again under the same name):

| `collection_kind` | Rule |
| --- | --- |
| `FREE` | `final_price_vnd = 0` and `collected_at_booking_vnd = 0` (unchanged) |
| `FULL` | `final_price_vnd BETWEEN 1 AND 10000000` and collected = final |
| `DEPOSIT` | `collected_at_booking_vnd BETWEEN 5000 AND 10000000` and `final_price_vnd > collected_at_booking_vnd` |
| `DEFERRED_BELOW_VNPAY_MINIMUM` | unchanged |

Every existing row satisfies the new rule, so no data change or backfill. The
database no longer proves which `D` applied; the allocator and its tests do. The
amount a ticket recorded is its `collected_at_booking_vnd`; no column is added.
`ck_tps_amounts` is unchanged. Rollback: restoring the V113 check is possible only
while no row used another `D`.

## Migration boundary

**Update 2026-11-12:** only dev/test data exists, so the group/ticket model is
introduced by a schema migration plus reseed; no booking conversion is needed.

**Update 2026-11-13 (spec FR-051, tasks T101).** A direct booking is only a
booking group, so the tables of the removed single direct flow go in two
append-only migrations:

- **V132** deletes every non-OTA `workshop_bookings` row (its cascading rows,
  plus `booking_late_payment_evidence` and `booking_deposit_reconciliations`
  first, whose keys do not cascade) and every `member_workshop_booking_quotes`
  row. OTA bookings (`booking_code LIKE 'OTA-%'`) are kept.
- **V133** drops the tables no entity maps any more:
  `booking_ticket_session_entitlements`, `booking_tickets`,
  `booking_capacity_holds`, `booking_magic_links`,
  `booking_notification_intents`, `booking_deposit_reconciliations`.
- **Kept with their tables:** `workshop_bookings` and
  `booking_session_commitments` (an OTA booking is still one of these);
  `booking_invoices`, `booking_payment_attempts`, `booking_payment_receipts`,
  `booking_late_payment_evidence` and `member_workshop_booking_quotes`, which
  the 003.3 booking-wide settlement and the Loyalty single-booking source read
  until the open 003.3 decision of 2026-11-13; `booking_audit_evidence` and
  `booking_idempotency_records`, shared with the group flow.

*(2026-11-25: OTA bookings are removed. Flyway V203 deletes no `workshop_bookings`
row and keeps these tables, which the 003.3 booking-wide settlement, the Loyalty
single-booking source, reporting and reviews still read; it refuses to run while an
`OTA-` booking row exists.)*

~~This document does not authorize a migration.~~ *(updated 2026-11-14: the group
migrations V113–V128 and V132/V133 are already applied in dev/test, FR-043/FR-051;
this document records them and authorizes no further migration.)* Existing applied migrations stay
unchanged. Dev/test reset requires a preflight confirming no booking/customer
data needs retention. Staging, production, or any data-bearing environment needs
an append-only preservation migration and upgrade/recovery evidence.
