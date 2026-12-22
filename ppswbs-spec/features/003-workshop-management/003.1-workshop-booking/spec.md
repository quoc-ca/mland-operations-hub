# Feature Specification: Customer Workshop Booking Core

> **OTA đã bị loại 2026-11-25** (chưa có tài khoản/sandbox đối tác): feature 003.4 và mọi hành vi OTA không còn hiệu lực. Phần còn nhắc OTA/003.4 bên dưới (Clarifications, câu "superseded") chỉ là lịch sử. Xem [quyết định loại OTA](../ota-removal-2026-11-25.md).

> **Đổi 2026-12-09** (Hồ Hoàng Quốc): thanh toán trễ không đủ điều kiện tự xác nhận lại (FR-040) được **tự động mở yêu cầu hoàn 100%**, không còn chờ Manager. Bỏ hàng chờ, quyết định CONFIRM/REFUND và email báo Manager (FR-040a). Các đoạn cũ nhắc những việc này không còn hiệu lực.

**Date created**: 2026-10-06
**Date updated**: 2026-12-09
**Author**: Hồ Hoàng Quốc
**Last updated by**: Hồ Hoàng Quốc

**Feature Branch**: `003.1-workshop-booking`
**Status**: Approved 2026-11-15 by Hồ Hoàng Quốc (owner Feature 003) for the
spec as clarified in Session 2026-11-15; external implementation dependencies
are recorded in `tasks.md`; the approval applies to all items
~~except items marked proposed (FR-031 503)~~ *(503 decided 2026-11-15)*. *(Updated 2026-11-15: the FR-012a error code, FR-017a 400, FR-013a
port and FR-038 confirmation-retry storage are decided in "Checklist follow-up,
final decisions"; the FR-040a Admin source is withdrawn because an Admin receives
no business alert. Earlier list ~~FR-012a error code, FR-017a 400, FR-031 503,
FR-013a port, FR-040a Admin source, FR-038 confirmation-retry storage~~
*(superseded 2026-11-15)*.)* *(Earlier label "Draft — design-ready" is history.)*
**Input**: Customer-facing workshop booking lifecycle; the current aggregate
model is defined in [REBASE-NOTES.md](REBASE-NOTES.md).
**Governing baseline**: [spec-general.md](../../../spec-general.md) and the
project constitution. The React + Vite frontend consumes versioned REST APIs;
the Java backend does not render application UI.

## Feature 003 authorization decision (2026-10-29)

Every active canonical `MANAGER` has global location scope for Manager-authorized
actions throughout Feature 003, including booking support, operations,
settlement/changes. Manager authorization does not depend
on `activeLocationIds`. Staff actions that are assigned to Staff remain scoped
to their active locations; Member ownership checks and explicitly Admin-only
technical actions remain unchanged. There is no Central Manager tier.

## Loyalty workshop booking decision (2026-10-29)

Members may preview workshop voucher/point benefits before booking. Booking
persists a Member-owned quote containing the exact Package/session selection,
Loyalty terms digest and price breakdown. A Member confirms by `quoteRef`; the
server rechecks current Operations facts and Loyalty terms, then reserves all
session capacity and Loyalty benefits in one transaction. The deposit is
`ceil(postPromotionAmount / 2)`. Guests retain the existing no-benefit booking
flow. Capacity, benefit holds, or points are not reserved during preview.

Booking settles held benefits on verified deposit, grants earned points only
after all sessions are complete and the invoice is fully paid, releases held
benefits on unpaid expiry, restores eligible cancelled benefits, and marks
earn ineligible on final no-show. Full integration tasks T048–T051 are tracked
in `tasks.md`; ~~they remain unchecked until implementation and suitable
verification evidence exist~~ *(updated 2026-11-15: T048–T051 are done with
evidence; the Member quote itself is superseded for direct bookings by FR-044)*.

### Loyalty outcome ownership decision (2026-10-31)

- Booking emits `WORKSHOP_DEPOSIT_ACCEPTED` only after verified deposit evidence
  is accepted. For a booking with no registered payment attempt and no verified
  payment evidence, expiry of the hold establishes unpaid expiry under the
  booking lock. For a booking with payment attempts, Booking emits
  `UNPAID_EXPIRY_CONFIRMED` only after every attempt has matching, verified
  terminal status `02`; reaching the hold deadline or receiving an unknown or
  pending result is not sufficient. *(Superseded 2026-11-15 for groups by
  FR-039 and Session 2026-11-15: a group's seats, voucher and points are
  released at `holdExpiresAt` without waiting for attempt verification.)*
- Settlement emits workshop completion, cancellation, and final no-show
  outcomes only after it has authoritative evidence for the whole booking.
  Completion requires a fully paid final invoice and terminal attendance for
  every required ticket/session. **Updated 2026-11-05 (owner):** a booking is a
  final no-show only when every ticket on every required session is a final
  `NO_SHOW`; then no earned points are granted. A `PARTIAL` booking (some but
  not all tickets no-show) pays the full price and earns points like a fully
  attended booking once its folio is `FINALIZED` with zero balance. No-show is
  final only after every required ticket/session has terminal attendance. Eligible cancellation follows the
  003.3 cancellation/refund policy and its verified resolution.
- All such calls apply only to Member quote bookings. Guest bookings do not
  reserve or settle Loyalty benefits. `quoteRef` is the `snapshotRef`; the
  verified source evidence reference is a short `proofRef`, never a gateway
  payload. Each source transition is serialized and carries a stable outcome
  key and monotonic source version.
- The outcome-specific code and verification remain tracked by T050–T051; this
  decision does not mark those tasks complete.

## Direct-booking payment and folio policy (2026-11-05)

The owner-approved policy is
[Direct Booking Open Folio](../direct-booking-open-folio-policy.md).

For direct Guest and Member bookings, the booking owns the deposit and its
verified payment evidence:

- At acceptance the Guest/Member pays only the deposit:
  `ceil(postPromotionAmount / 2)` whole VND. Paying the full amount at booking
  time is not offered (owner decision 2026-11-05).
- The deposit amount and remaining amount are immutable after acceptance.
- One OPEN folio exists from deposit confirmation until checkout or terminal
  cancellation/no-show closure; an unpaid expired booking has no folio.
- Workshop add-ons for a direct booking are appended to that same OPEN folio.
- Add-ons cannot be added, changed, or removed after the folio is `FINALIZED`;
  any later correction uses a separate exceptional flow.
- Ordinary cancellation/no-show closes the folio at the verified collected
  amount, without creating artificial receivables.
- Direct deposits are non-refundable and ordinary closure does not call VNPay
  QueryDR/refund.
- Exceptional Mland-caused/provider refunds remain a separate audited flow.

- Loyalty contract: a verified deposit continues to emit
  `WORKSHOP_DEPOSIT_ACCEPTED` (the event is not renamed).

> **Superseded in part 2026-11-12:** the 50% deposit rule above is replaced by
> the per-ticket booking-time collection of FR-035; see
> "Multi-ticket cart, per-ticket booking and booking-time collection" below.

## Multi-ticket cart, per-ticket booking and booking-time collection (decision 2026-11-12)

**Source:** owner decisions recorded 2026-11-11/12 in
`artifacts/workshop-changes-to-implement.md`. **Status:** ~~specified, not yet
implemented (tasks Phase 8)~~ *(updated 2026-11-14)* implemented by T089–T096
(T094 with the FE-001 Manager alert recipient source connected 2026-11-14); the
full MySQL group flow test T097 is done (2026-11-14). Cancellation, rescheduling, refunds and counter
collection for these tickets are specified in 003.3; per-ticket capacity,
attendance and reschedule quota in 003.2.

**Supersedes:** the 50% deposit of FR-007a and of the 2026-11-05 policy above
(existing confirmed bookings keep their snapshot); "V1 provides no cart"
(Session 2026-10-25); one booking issuing `participant_count` tickets under one
invoice (Session 2026-10-25); the 10-minute shared hold/link deadline and
QueryDR at minutes 8 and 9 (Session 2026-10-31); and the rule that a Manager may
not confirm a booking for a late payment (Session 2026-10-31). Superseded lines
are kept for history and are read through this section.

### Booking group and ticket bookings

- **FR-030**: A customer cart MUST hold one or more lines, each a package, its
  complete required-session set and a participant count. Confirming the cart
  MUST create one **booking group** and one **ticket booking per person**. A
  multi-session package (for example Wax Casting) is one ticket with one
  entitlement per required session. The group holds the shared contact, the
  buyer (Member account or Guest contact), the single booking-time payment and
  the voucher use. Each ticket booking has its own QR, attendance, folio,
  cancellation and change lifecycle; an action on one ticket MUST NOT cancel,
  move or refund another ticket of the group implicitly.
- **FR-031**: Cart confirmation MUST validate and hold every line in one
  transaction, all or nothing. If any line lacks capacity or eligibility, the
  system MUST report the failing lines, hold nothing and keep the cart editable.
  A cart quote is valid for 30 minutes after it is created. Group creation MUST refuse a quote that has expired (`QUOTE_EXPIRED`), was already accepted (`QUOTE_ALREADY_ACCEPTED`) or whose accepted discount or points differ (`QUOTE_CHANGED`) with 409 and hold nothing (CHK019; source: contract and plan "Group creation flow"). *(Decided 2026-11-15, CHK013)* When Loyalty (006) or Operations (003.2) is unavailable at group creation, the whole group is refused with the safe error `DEPENDENCY_UNAVAILABLE` and nothing is held (all-or-nothing). The error is answered with HTTP 503 *(~~status proposed 2026-11-15, not yet approved~~ decided 2026-11-15 by Hồ Hoàng Quốc)*. *(Decided 2026-11-15, CHK013, quote time)* When Loyalty (006) or Operations (003.2) is unavailable while a cart is quoted (`POST /workshop-cart-quotes`), the quote is refused with the same safe error `DEPENDENCY_UNAVAILABLE` (HTTP 503, decided 2026-11-15) and no quote is created; nothing is reserved, as for any quote.
  Participant details of companions are not required to complete the cart.
- **FR-032**: The group has one `holdExpiresAt` = 12 minutes after the whole
  cart is held. The VNPay link expires at `holdExpiresAt − 2 minutes`
  (minute 10); QueryDR runs at minutes 10 and 11. Editing the cart, recreating
  or retrying the payment never extends the hold, and a pending/unknown result
  never extends it. The customer sees only the 10-minute payment countdown;
  when it ends the page shows an "awaiting result" message (implemented copy, not a fixed quote here: `helper.awaitingResult`
  in `ppswbs_frontend/src/workshops/messages.group.js`, corrected 2026-12-09 to match the shipped UI) until
  `holdExpiresAt`, then the final outcome. *(Decided 2026-11-16, Hồ Hoàng Quốc)* After `holdExpiresAt` the page re-reads the group at once and then every 5 seconds, at most 6 reads in total, until the group leaves `PENDING_PAYMENT`; the customer can still refresh by hand. Screens and emails use the same
  10-minute figure and never show the 2-minute buffer. *(Decided 2026-11-16, Hồ Hoàng Quốc)* When the hold expires and the whole group is released, every payment attempt of the group that is still `INITIATED` or `PENDING` becomes `EXPIRED` in the same transaction; a `SUCCESS` or `FAILED` attempt is final and unchanged. `EXPIRED` never blocks a verified late payment: it still moves the attempt to `SUCCESS` and enters the FR-040 review. *(Decided 2026-11-19, Hồ Hoàng Quốc, owner Feature 003, in the session; drafted 2026-11-18; cause: after the customer cancels at VNPay, `vnp_ResponseCode=24`, the attempt stayed `PENDING` and "Hủy giữ chỗ" returned 409 `PAYMENT_ATTEMPT_EXISTS` until the hold ended)* **Definite failure:** an attempt moves from `INITIATED`/`PENDING` to `FAILED` only when an IPN that passed the signature and exact-amount checks reports a definite failure, that is `vnp_ResponseCode` in {`09`, `10`, `11`, `12`, `13`, `24`, `51`, `65`, `79`} or `vnp_TransactionStatus=02` *(list extended 2026-11-18, Hồ Hoàng Quốc's directive; each code is a failure in VNPay's documentation)*, from this explicit list and no other rule (not "anything other than `00`"). The return URL carries no trusted signature for this purpose and never sets `FAILED`. `vnp_TransactionStatus=01` (pending) and `vnp_ResponseCode=07` (suspected fraud, money may have been taken) are not failures, and `75` (bank maintenance), `99` (other errors) and any unknown code keep the attempt `PENDING`. *Checked 2026-11-18 against VNPay's sandbox documentation (`sandbox.vnpayment.vn/apis/docs/bang-ma-loi/` and `.../thanh-toan-pay/pay.html`): `24` = "Khách hàng hủy giao dịch", `07` = money taken but suspected fraud, `vnp_TransactionStatus` `01` = not yet complete and `02` = transaction error are confirmed. The other documented definite failures (`09`, `10`, `11`, `12`, `13`, `51`, `65`, `79`) were added to the list on 2026-11-18; `75` and `99` stay out because they do not say the customer's attempt ended. The documentation does not say which field decides success, and its samples disagree (PHP: either is `00`; C#: both are `00`).* **One live attempt:** a group has at most one `INITIATED`/`PENDING` attempt at a time, enforced under the group row's pessimistic write lock (the same lock every group command takes; T169 confirms it in the code); a new attempt is created only when every earlier attempt is `FAILED` or `EXPIRED`, and a retry while one is live returns it unchanged. After `FAILED` the customer may pay again at once, inside the 10-minute window, with a new `merchantReference`, and the hold is not extended. A verified success (`00`/`00`, matching reference, amount and VND) arriving for a `FAILED` attempt is handled by the state of the group *(decided 2026-11-19, Hồ Hoàng Quốc)*: group still `PENDING_PAYMENT` before `holdExpiresAt` → it confirms the group as usual (FR-038) and the attempt moves `FAILED` → `SUCCESS`; group `CANCELLED` or expired → FR-040 review; group already `CONFIRMED` by another attempt → excess payment, 100% refund (FR-013a). Money received is never lost because an attempt was marked `FAILED`. QueryDR is not part of this path (the sandbox QueryDR answers `99`); it may be added when VNPay opens the merchant API, and the minute 10/11 QueryDR is unchanged. *(Decided 2026-11-15,
  CHK012)* When the payment provider fails while the payment link is being
  created (no attempt exists yet), the answer is ~~502/503~~ **HTTP 503**
  *(decided 2026-11-15 by Hồ Hoàng Quốc, CHK012: one code, the same status as
  `DEPENDENCY_UNAVAILABLE`)* `PAYMENT_LINK_UNAVAILABLE`,
  no attempt is created and the hold is unchanged (never extended); the customer
  may retry inside the 10-minute payment window and the hold still ends at
  `holdExpiresAt`.

### Benefits per ticket

- **FR-033**: One voucher use covers one group confirmation. Cart-level
  conditions (minimum amount, participant count) are checked only when the
  group is confirmed. Ticket-level scope (package, date, session, branch) is
  checked per ticket; a ticket outside the scope gets no discount. The group
  discount is allocated to in-scope tickets in proportion to ticket price using
  largest remainder in whole VND (ties: higher price, then cart order), capped
  at each ticket's price. The allocation is stored per ticket and never
  recomputed. A 100% voucher and a 0 VND ticket are valid.
- **FR-034**: The Member points cap follows the FE-06 point policy recorded at
  acceptance (Manager-configurable above 0% up to 100%, default 10%), applied
  to the cart total after voucher. Points are allocated as whole points in
  proportion to each ticket's post-voucher price with the same largest-remainder
  rule; a ticket already at 0 VND after voucher has weight 0. Ticket discount
  from points = allocated points × point value of the recorded policy. Points
  may bring a ticket or the whole cart to 0 VND.

### Booking-time collection per ticket

- **FR-035**: After FR-033 and FR-034, each ticket's booking-time collection is: *(2026-12-07: every 200,000 below is the configured deposit, FR-069.)*

  | Ticket final price | Collected at booking | Kind |
  |---|---|---|
  | 0 VND | 0 | `FREE` |
  | 1–200,000 VND | full ticket price | `FULL` |
  | above 200,000 VND | 200,000 | `DEPOSIT` |

  That is `min(final price, 200,000)` per ticket (decision 2026-11-12, replacing
  the 205,000 band). A 203,000 ticket collects 200,000 and keeps 3,000 as its
  checkout balance; a customer cancel or no-show forfeits only the 200,000
  collected, and the uncollected 3,000 creates no debt.

  Remaining = ticket price − collected. It is not multiplied by the number of
  sessions. The group collection is the sum over tickets. Each ticket MUST
  snapshot its price, discount allocations, collected amount, kind and the
  non-refundable condition disclosed at booking; later policy changes never
  apply retroactively. This replaces `deposit = ceil(post/2)` (FR-007a) for new
  bookings.
- **FR-036**: The VNPay minimum of 5,000 VND applies to the group collection,
  not to a ticket's price:
  - group collection 0 → no VNPay; the group is confirmed internally
    (payment mode `INTERNAL_FREE`; this carries over the internal 0 VND
    confirmation idea of FR-007a1, which is itself superseded for direct
    bookings by FR-044/FR-046 — read FR-007a1 only as history, the group rule
    here is authoritative);
  - group collection 1–4,999 → no VNPay; every ticket's booking-time collection
    becomes 0 with kind `DEFERRED_BELOW_VNPAY_MINIMUM`, the amount moves to the
    ticket's checkout balance, and the group is confirmed internally (payment
    mode `INTERNAL_DEFERRED`);
  - group collection ≥ 5,000 → one VNPay payment for the whole group.
  A cart with ticket A at 3,000 and ticket B at 500,000 is valid and collects
  203,000. The quote MUST show how each ticket is paid, and the backend MUST
  recheck the amount immediately before creating a VNPay attempt. The system
  MUST NOT raise an amount to 5,000, waive a remainder or silently change a
  benefit to pass the check.
- **FR-037**: Before confirmation the screen MUST label each ticket "Thanh toán
  toàn bộ", "Cọc", "Miễn phí" or "Thanh toán tại quầy" and state that the
  booking-time payment is not refunded on customer self-cancellation or
  no-show. A deferred group shows "Không cần thanh toán online, thanh toán [số
  tiền] tại quầy khi checkout" and no non-refundable notice.

### Group confirmation and expiry

- **FR-038**: The whole group is confirmed together: on verified VNPay evidence
  for the group amount, or internally for a 0 VND or deferred group. Confirmation
  commits every hold, settles the Loyalty benefits, issues each ticket's QR and
  Magic-Link access, and publishes one confirmation per ticket booking so that
  Settlement opens one OPEN folio per ticket (base = ticket price, collected =
  the ticket's allocated collection, balance = remainder). Free tickets in a
  paid group wait for the group payment and are never confirmed early or split
  off. Replays MUST NOT create tickets, consume capacity or benefits twice.
  - **Decided 2026-11-15 (Hồ Hoàng Quốc, CHK013, confirmation time):** when
    VNPay evidence for a `PENDING_PAYMENT` group is verified before
    `holdExpiresAt` but committing the holds (003.2) or settling the voucher
    and points (006) fails, the money is not lost: the verified evidence MUST
    be recorded durably in the same transaction that would otherwise roll back
    the money record. Today that transaction holds the shared ingress receipt
    (`payment_ingress_receipts`, paymentintegration) and the attempt's
    `SUCCESS` status (`group_payment_attempts`), and Booking keeps no evidence
    reference for an in-time payment, so a dependency failure would roll both
    back; the decision is that they commit together with a durable
    confirmation-retry record of the evidence (data-model "Confirmation retry
    after a dependency failure", ~~proposed~~ table `group_confirmation_retries`
    decided 2026-11-15). The group stays `PENDING_PAYMENT`
    (not `CONFIRMED`), nothing is published, and a scheduler retries the
    confirmation idempotently while the hold is active (a replay or a
    successful retry confirms once, FR-038 above). ~~The retry interval and count
    are **OPEN** and decided in plan.md (no number set here).~~ *(superseded
    2026-11-15)* **Decided 2026-11-15 (Hồ Hoàng Quốc, CHK013):** the retry runs
    every 1 minute while the hold is active (about 10 attempts inside the
    12-minute hold) and raises no separate alert, because the late-payment path
    already alerts the Managers (FR-040a). At `holdExpiresAt` the late-payment
    review is created first and the group is then released under FR-039. Seats, voucher
    and points are not released while the verified payment waits for a retry
    (FR-039). If the group still cannot be confirmed when the hold expires, the
    recorded evidence enters the late-payment path of FR-040/FR-040a (automatic
    re-confirmation when every condition holds, otherwise Manager review:
    re-confirm or a 100% bank refund through 003.3).
- **FR-039**: When the hold expires without verified payment the whole group is
  released, free tickets included, and held benefits are released at the same
  moment, without waiting for any payment attempt to be verified as no-money
  (clarified 2026-11-15; the FR-017k guard is superseded for groups, see
  Session 2026-11-15). Money arriving later follows FR-040; it never revives
  the old hold. *(Decided 2026-11-15, CHK013/CHK014)* If Loyalty (006) or
  Operations (003.2) is unavailable at expiry, the group is not marked done: it
  stays waiting for release and the scheduler retries idempotently. ~~A release
  that fails at expiry is retried with backoff and alerts a Manager after N
  failures; N, the backoff and the alert recipient are **OPEN** and decided in
  plan.md (no number set here).~~ *(superseded 2026-11-15)* **Decided
  2026-11-15 (Hồ Hoàng Quốc, CHK014):** a release that fails at expiry is
  retried 3 times, 1 minute apart (inside the 5 minutes of SC-004); if it still
  fails, the active Managers are alerted (alert rule of FR-040a: Managers only,
  never an Admin) and the release keeps being retried every 5 minutes until it
  succeeds; every retry is idempotent. This touches 003.2 (idempotent release) and 006.
  *(Decided 2026-11-15, CHK013, interaction with a confirmation retry)* A group
  whose verified payment waits for a confirmation retry (FR-038) is not
  "without verified payment": before `holdExpiresAt` nothing releases its
  seats, voucher or points (the expiry release does not run before the hold
  ends, and the buyer's pending-hold release is already refused once a live payment
  attempt exists, FR-048 "Pending-hold release"). At `holdExpiresAt` the retry stops, the recorded
  evidence is handed to FR-040 as evidence for an expired group, and the group
  is then released by this requirement like any expired group (the release
  itself follows the retry rule above if 006 or 003.2 is still unavailable);
  the old hold is never revived. *(Order decided 2026-11-15, CHK013: the
  late-payment review is created first, then the group is released.)* *(2026-11-15, analyze M3: the retry record in `group_confirmation_retries` moves `WAITING` → `CONFIRMED` on a successful retry, or `WAITING` → `HANDED_TO_LATE_REVIEW` at `holdExpiresAt`; see data-model.)*

### Late payment after the hold expired

- **FR-040** *(2026-12-09: wherever the text below queues the payment for a Manager, the system instead opens the 100% bank refund at once)*: On signed VNPay evidence (IPN or matching QueryDR) for an expired
  group, the system MUST re-confirm the group automatically only when all of
  these hold: *(2026-12-07: condition (2) is replaced by FR-068.)* (1) every ticket still has capacity and channel quota, held
  atomically for the whole group (a `SALES_PAUSED` session refuses new holds in 003.2, so this condition fails and the review goes to the Manager); (2) no session has started and the earliest
  starts at least 2 hours later; (3) recomputing price, voucher and points under
  the recorded policy gives exactly the collected amount (voucher use and points
  still available); (4) the evidence arrived within 60 minutes after
  `holdExpiresAt` *(decided 2026-11-15, CHK006: "arrived" is the time Mland
  receives the verified evidence (IPN or matching QueryDR), not the VNPay
  payment timestamp)*; (5) the buyer has no other active booking for the same
  sessions. Re-confirmation is a new acceptance (not a revived hold), audited
  as `LATE_PAYMENT_RECONFIRMED`, idempotent when IPN and QueryDR both arrive,
  and never partial. Otherwise the evidence and the failed conditions are
  recorded, the payer is emailed that the payment arrived late and is being
  handled, and a Manager either confirms manually (only when only condition 4
  or 5 failed, the buyer still wants to attend, and 1–3 hold at that moment)
  or opens a 100% bank refund under 003.3. Money is never moved to a new
  booking.
  - *Condition 5 matching key (clarified 2026-11-15):* "the same buyer" is the
    same Member account, or the same normalized (case-insensitive) contact
    email; the phone number is not a matching key, and a Guest is matched by
    email only. Another active booking means another group that is `CONFIRMED`,
    or `PENDING_PAYMENT` with its hold still running, and holds one of the
    same sessions.
  - *Condition 1 in V1 (decision 2026-11-13, tasks T094):* V1 checks session
    capacity only; there is no channel quota, so "and channel quota" above is
    not evaluated in V1.
  - *Condition 3 in V1 (decision 2026-11-13, applied in
    `LatePaymentReviewService.amountMatches`):* a group fails condition 3 when
    it used any voucher, points or programme discount (any ticket snapshot with
    a non-zero `voucherDiscountVnd`, `pointsUsed` or `pointDiscountVnd`, or a
    voucher use reference), because the 006 contract cannot re-hold a benefit
    in V1; it is not re-priced. Since T105 (2026-11-14) the automatic workshop
    discount is carried in `voucherDiscountVnd`, so such a group also fails
    condition 3 and goes to the Manager queue. *(Superseded 2026-11-14 by the
    "Decided 2026-11-14" bullet below: an automatic workshop discount is
    recomputed and passes; only a voucher or points still fail. The "programme
    discount" and the automatic-discount sentence above are history.)*
  - **Decided 2026-11-14 (Hồ Hoàng Quốc, owner Feature 003):** an **automatic
    workshop discount is recomputed, not failed**. Condition 3 passes when the
    automatic discount recomputed at review time equals the amount recorded in
    the group's snapshot, every ticket price is unchanged and the total equals
    exactly what was collected; any difference fails it. A **voucher or points
    still fail** condition 3 as decided 2026-11-13, because the 006 contract
    cannot re-hold them in V1. The reason is that an automatic discount has no
    quota and no code, so it cannot run out between the evidence and the review;
    failing it would leave every discounted group, Guests included, with refund
    as its only outcome even when the buyer paid the right amount.
  - **Decided 2026-11-15 (Hồ Hoàng Quốc, CHK013, handover from a confirmation
    retry):** verified evidence that was recorded before `holdExpiresAt` but
    could not be confirmed because 003.2 or 006 failed (FR-038) is handed to
    this requirement at `holdExpiresAt` as evidence for an expired group: one
    review for that evidence, the five conditions evaluated as above, then
    automatic re-confirmation or the Manager queue and FR-040a. Its arrival
    time for condition 4 and for the FR-040a deadline is the time Mland
    received the verified evidence (CHK006), so condition 4 passes. A group
    that used a voucher or points still fails condition 3 (V1, decided
    2026-11-13), so its outcome is the 100% bank refund under 003.3.
- **FR-040a** *(Removed 2026-12-09; the text below is history.)* *(2026-11-12; 2026-11-29: the queue reports `confirmAllowed: false` also while the start time, amount or capacity fails at the time of reading, and the screen says why instead of offering confirmation)*: A late payment waiting for a Manager MUST reach
  the buyer with a result within 24 hours of the evidence, or before the
  earliest session of the group starts if that is sooner. The result is the
  confirmation email or the refund-account request email (003.3 FR-040); a
  "being processed" message does not count. When the review enters the Manager
  queue the system MUST alert Managers at once (in the management screen and by
  internal email) and order the queue by the earliest session start, so groups
  whose session starts within 24 hours come first. The payer's "payment arrived
  late" email states this deadline.
  - **Decided 2026-11-15 (Hồ Hoàng Quốc, CHK007):** if the verified evidence
    arrives after the earliest session has already started, FR-040 condition 2
    fails and no reconfirmation or manual confirmation is possible; the
    Manager's result limit is **24 hours after the evidence** (the "before the
    earliest session starts" bound is already in the past and does not apply),
    and the only outcome is the 100% bank refund.
    *(2026-12-07: "no confirmation" now applies only after the FR-068 limit.)*
  - **Decided 2026-11-15 (CHK016):** a result email that fails to deliver does
    **not** count as having "reached" the buyer. ~~The system retries sending it
    with a bounded number of retries (limit decided in plan.md, not here); once
    the FR-040a deadline passes without a delivered result, the Manager
    contacts the customer manually.~~ *(superseded 2026-11-15)* **Decided
    2026-11-15 (Hồ Hoàng Quốc, CHK016):** the system resends a failed result
    email up to 3 times, 5 minutes, 30 minutes and 2 hours after the failure;
    if every resend fails, the active Managers are alerted (alert rule below)
    to contact the buyer by phone. A failed email never counts as "reached".
  - ~~**Decided 2026-11-15 (CHK017):** when no Manager is active (empty recipient
    set), the late-payment alert goes to **every active Admin**. An Admin only
    receives the alert and has no decision authority over the review
    (consistent with FR-017b5, where the `ADMIN` role alone has no Manager
    authority). The recipient source depends on FE-001 (Dependencies below);
    until FE-001 supplies active Admin recipients the fallback cannot be sent
    and the in-app queue stays the working path.~~ *(superseded 2026-11-15)*
  - **Decided 2026-11-15 (Hồ Hoàng Quốc, CHK017, alert rule for every business
    alert of 003.1):** an Admin is only the system administrator and never
    receives a business alert. Every business alert of this feature (the
    late-payment review of FR-040a, the excess payment of FR-013a, the failed
    expiry release of FR-039, the failed result email above, the failed confirmation notification of FR-015b) goes to the active
    Managers only, through FE-001 `AccountFacade.listActiveManagerEmails()`.
    When no Manager is active, no email is sent; the system writes an audit
    entry and a WARN log, and ~~the item stays in the Manager work queue~~ *(decided
    2026-11-16, analyze F18)* only a late-payment review stays in its queue
    (`GET /api/v1/late-payment-reviews?status=PENDING_MANAGER`) for the first
    Manager who becomes active; the other alerts (excess payment, failed expiry
    release, failed confirmation notification) have no queue in V1 and keep the
    audit entry and the WARN log only (their records stay in
    `group_excess_payments`, `group_confirmation_retries` and the audit trail).
    Nothing is decided automatically. No FE-001 change is needed.

### Ticket recipients

- **FR-041**: After confirmation the buyer MAY send any ticket to a recipient
  email; this is optional and never required to finish the cart. By default
  the buyer's confirmation email carries every ticket. Changing a ticket's
  recipient email revokes its old QR immediately and issues a new QR to the new
  email; ~~resending to the same email keeps the QR~~. A recipient cannot be changed
  after check-in, and at most 3 ~~recipient changes~~ online deliveries per ticket are allowed online;
  more need Staff at the shop. Only the buyer, or Staff or a Manager after verifying the buyer (`buyerVerificationReference`), may change a recipient. A recipient gets ticket access only, not the
  buyer's management rights; a change requested by a recipient goes through the
  buyer or the shop. Audit masks the old and new emails.
  *(Partly superseded 2026-11-30 by FR-041b–FR-041h, decision of Hồ Hoàng Quốc,
  owner Feature 003. Replaced parts of the 2026-11-13 rule: (1) "the first send
  keeps the QR and is not counted" (contract text and code since 2026-11-13) —
  the first send to someone else now counts and rotates the QR; (2) "resending
  to the same email keeps the QR" through `PUT …/recipient` — the same email is
  now refused and a resend is its own command; (3) the 3-change limit now
  counts every online delivery to a new person, the first send included. Still
  valid: optional, no change after check-in, buyer/Staff/Manager authority,
  recipient has no management right, masked audit, Staff/Manager at the shop
  not counted.)*
- **FR-041a** *(clarified 2026-11-15)*: A Guest buyer proves they are the buyer
  for a recipient change by a one-time code (OTP) sent to the group's original
  contact email. The code MUST be valid for 10 minutes, allow at most 5 wrong
  entries (the verification is then locked), be re-sent no sooner than 60
  seconds after the previous send and at most 15 times per hour per group
  *(was 5; changed 2026-12-01)*, and be stored only as a salted hash. A wrong
  code answers `remainingAttempts` *(added 2026-12-01)*. A correct code yields a single-use
  `buyerVerificationReference` valid for 15 minutes; it is consumed by the
  change it authorizes. A Member buyer needs no OTP (bearer plus ownership).
  The limits are configurable; these are the V1 defaults.
  *(Extended 2026-11-30)* The same single-use reference also authorizes a
  Guest buyer's resend (FR-041e) and revoke (FR-041f); each command consumes
  its own reference. The duplicate check (FR-041d) needs no OTP.

#### Ticket transfer rules (decision 2026-11-30, owner Hồ Hoàng Quốc)

*Source: in-session decisions of Hồ Hoàng Quốc, owner Feature 003, 2026-11-30
(items 1–5 and Q1–Q8, Staff/Manager rule and buyer-email rule recorded in
`approval.md`). Model: sending a ticket transfers it; the buyer no longer holds
a usable QR for a sent ticket (as in common transfer models, e.g. Ticketmaster:
a cancelled transfer returns the ticket to the sender's account; that source
was checked 2026-11-30 and only supports the general model, not every rule
below).*

- **FR-041b — holder and delivery count.** The *holder* of a confirmed ticket
  is its recipient when one is set, otherwise the buyer. The *buyer email* is
  the group's stored contact email (where the confirmation email goes). Every
  online send to a person other than the holder — the first send included —
  revokes the ticket's current QR (the QR in the buyer confirmation email after
  a first send), issues a new QR through 003.2 for the same entitlements, emails
  the new recipient and counts as **one online delivery**. A ticket allows at
  most 3 online deliveries (remaining 3 → 2 after the first send). A revoke
  (FR-041f) and a resend (FR-041e) never count. Sending again to the person who
  was just revoked is a new delivery and counts. Counts are per ticket; a
  refused or failed command counts nothing and changes nothing. Tickets sent
  before this decision keep their stored count (only dev/test data exists).
- **FR-041c — same holder refused.** `PUT …/recipient` with an email equal
  (trimmed, case-insensitive) to the current holder's email answers 409
  `RECIPIENT_UNCHANGED` and changes nothing; `PUT` is no longer a resend. The
  buyer email is always refused: with no recipient it is the holder (409
  `RECIPIENT_UNCHANGED`, "the ticket is already yours"); with a recipient set it
  answers 409 `RECIPIENT_IS_BUYER` and the client points to the revoke action.
- **FR-041d — duplicate check while typing.** When the email field loses focus
  the client calls `POST …/recipient/checks` with the typed email. The answer is
  only `match` = `NONE`, `CURRENT_RECIPIENT` or `BUYER`; it never returns an
  email, masked or not. Proof is the lookup proof: owning Member bearer, a Guest
  with exactly one stored contact value (no OTP), or Staff/Manager per the FR-048
  scope (no OTP, no reason). A wrong proof or unknown ticket answers 404
  (FR-017). The route uses the Guest lookup rate limiter and its numbers
  (FR-016/FR-017, 30 per 900 seconds per action + group + client since 2026-12-01, plan.md
  State) with the same 429 code. It changes nothing and takes no
  Idempotency-Key. The server still enforces FR-041c on `PUT`.
- **FR-041e — resend.** `POST …/recipient/resends` (no email in the body)
  sends the ticket again, with the same QR, to the current recipient only. Not
  counted; allowed when no online delivery remains. Proof as `PUT`: Member bearer
  + ownership, Guest `buyerVerificationReference` (OTP), Staff/Manager bearer +
  `buyerVerificationReference` + `reason`. At most one resend per ticket per 60
  seconds, measured from the ticket's latest recipient notification intent
  (send, change, resend), for every actor including Staff and Manager; earlier
  answers 409 `RECIPIENT_RESEND_TOO_SOON`. No recipient set answers 409
  `TICKET_RECIPIENT_NOT_SET`; checked-in answers 409 `TICKET_ALREADY_CHECKED_IN`.
- **FR-041f — revoke.** `POST …/recipient/revocations` is offered only while a
  recipient is set and the ticket is confirmed and not checked in. After the
  buyer confirms ("the recipient's QR (a***@…) will stop working"), the server
  revokes the recipient's QR, issues a new QR, clears the recipient (the holder
  is the buyer again: "Người đặt (bạn)") and emails the revoked person with the
  approved "your old QR is void" content (template of 2026-11-12). Not counted;
  allowed when no online delivery remains, but with none left the ticket can
  then be sent to someone again only at the shop. The buyer gets no email: the
  new QR shows in the buyer projection (FR-049), reachable through the Magic Link
  of the original confirmation email, and the confirmation resend carries it.
  Proof as `PUT`. No recipient set answers 409 `TICKET_RECIPIENT_NOT_SET`.
- **FR-041g — Staff/Manager at the shop.** Send, change, resend and revoke at
  the shop use the proof of `PUT`: bearer within the FR-048 Staff scope (Manager
  global), the buyer's `buyerVerificationReference` (OTP) and a `reason`. Shop
  actions are never counted and are allowed after the online limit is reached;
  the 60-second resend limit still applies. FR-017b7 rechecks and the denied
  attempt audit apply to all four.
- **FR-041h — audit and errors.** Every send, change, resend and revoke is
  audited with masked old/new email (a revoke has no new email), actor,
  channel, counted-or-not, reason (shop), correlation and idempotency key.
  New error codes: 409 `RECIPIENT_UNCHANGED`, 409 `RECIPIENT_IS_BUYER`, 409
  `RECIPIENT_RESEND_TOO_SOON`, 409 `TICKET_RECIPIENT_NOT_SET`.
- **FR-042**: The Member booking list (FR-021a), Guest lookup and Magic Link
  show the group with its tickets; each ticket shows its own status, recipient
  (masked), attendance and payment kind.

### Data and rollout

- **FR-043**: Only dev/test data exists (confirmed 2026-11-12), so the change is
  a schema migration and reseed with no conversion of old bookings. A
  single-person booking is a group with one ticket.

**Email content approved 2026-11-12:** the buyer, recipient, resend/replace,
expiry and late-payment templates are recorded in
`artifacts/workshop-email-templates-draft.md`. The filename is retained for
existing references; its content is approved, ~~not yet implemented~~
*(updated 2026-11-14)* and used by T093–T095 (group notification intents
pulled by Feature 007). The Manager alert email (template 13) is approved
(2026-11-15, Hồ Hoàng Quốc) and is sent to every active Manager through the
FE-001 `listActiveManagerEmails()` recipient source (T094, done 2026-11-14);
~~"still a draft and not sent until the FE-001 recipient source exists"~~ is
history.

## Direct booking is only a booking group (decision 2026-11-13)

**Source:** in-session instruction of Hồ Hoàng Quốc (owner Feature 003),
2026-11-13: normalize now, because old direct bookings exist only in dev/test.
**Status:** approved 2026-11-13 by Hồ Hoàng Quốc (owner Feature 003) in session, including the items marked "decided 2026-11-13"; ~~not implemented
(tasks T098–T104)~~ *(updated 2026-11-14)* implemented by T098–T104 (commits
9038ca7a, 164f510f, 721ebc46); the T100 legacy remainder (facade
operations for the 003.3 booking-wide routes) was also done 2026-11-14 (see FR-046).

**Supersedes** for every direct (Guest or Member) booking (superseded lines are
kept for history and read through this section): the single `WorkshopBooking`
flow — FR-003 ("no generic cart"), FR-004, FR-006, the Member quote FR-006a/b,
FR-007–FR-007d, FR-008/FR-009, FR-010–FR-013d, FR-014h, FR-016–FR-017k,
FR-020, FR-021a–c, FR-022a, FR-024, user stories US2–US4, the Scope paragraph
below and the Key Entities "Workshop Booking"/"Booking Ticket" as applied to
direct bookings. Each still-wanted behaviour is restated for groups in
FR-030–FR-043 or below. *(The former OTA exception on `WorkshopBooking` was removed 2026-11-25.)*

- **FR-044**: A booking group (FR-030) MUST be the only way to create a direct
  booking; one person is a group with one ticket (FR-043). The system MUST NOT
  keep a second direct creation path, Member quote type or 50% deposit path.
- **FR-045 — "Đặt ngay" and "Thêm vào giỏ"**: The package page offers both.
  "Đặt ngay" is a one-line cart created on the spot: it calls
  `POST /workshop-cart-quotes` with that single line, shows the quote on the
  same booking screen and, on confirmation, calls
  `POST /workshop-booking-groups`; no cart page is shown. "Thêm vào giỏ" adds
  the line to the cart; the cart page confirms with the same two calls. Both
  paths produce the same quote, hold, payment, confirmation and tickets.
  *Decided 2026-11-13:* the unquoted cart lives in the browser (per device, cleared after
  a group is created); there is no server cart resource.
- **FR-046 — removed routes.** These are deleted, not deprecated; their code,
  tests and frontend calls are removed:
  `POST /api/v1/workshop-booking-quotes`, `POST /api/v1/workshop-bookings`,
  `POST /api/v1/workshop-bookings/{bookingCode}/payment-attempts`,
  `…/pending-hold-release`, `…/confirmation-deliveries`,
  `…/magic-link-incidents`, `…/late-payment-follow-ups`,
  `GET /api/v1/members/me/workshop-bookings` and
  `GET /api/v1/members/me/workshop-bookings/{bookingCode}`. *Decided 2026-11-13:*
  `POST /api/v1/booking-lookups` and `POST /api/v1/booking-magic-links/exchanges`
  are removed too, because they project only a direct `WorkshopBooking`.
  *State 2026-11-14:* every route above, its controller, its services and their
  tests are removed (T100, T104), and no frontend file calls them (T103).
  **Updated 2026-11-15: no longer pending.** T100 removed the five booking-wide
  facade operations on 2026-11-14 (`getConfirmedBookingFinancialProjection`,
  `getVerifiedDepositPayments`, `getLoyaltyOutcomeSource`,
  `recordFinalBalanceResolved`, `cancelConfirmedBooking`) and the legacy
  callers in 003.3 were unreachable (V132). Kept on purpose:
  `verifyCustomerBookingAccess` (ticket folio lookup),
  `recordBookingServiceOutcome` and `recordBookingRefundStatus`. The text below
  is history.
  ~~**Still pending:** the `WorkshopBookingFacade` operations that only the 003.3
  booking-wide routes still call — `getLoyaltyOutcomeSource`,
  `getConfirmedBookingFinancialProjection`, `getVerifiedDepositPayments`,
  `verifyCustomerBookingAccess`, `recordFinalBalanceResolved`,
  `cancelConfirmedBooking` and the Loyalty cancellation restore — and the
  tables they read (data-model.md "Kept"). They are removed by 003.1 T100 once
  003.3 T106 has landed; 003.3 T106 itself follows 003.3 T099–T101 and T105, and
  needs 003.1 T107.~~
- **FR-047 — group routes that replace them** (contract:
  `contracts/workshop-booking.openapi.yaml`, where T104 moved them on 2026-11-14):

  | Removed | Replacement | State on `quoc` @ 85eedfd6 *(historical)* | State 2026-11-14 |
  |---|---|---|---|
  | `POST /workshop-booking-quotes` | `POST /workshop-cart-quotes` (Guest or Member) | exists | implemented (T092, T104) |
  | `POST /workshop-bookings` | `POST /workshop-booking-groups` | exists | implemented (T092, T104) |
  | `POST /workshop-bookings/{code}/payment-attempts` | `POST /workshop-booking-groups/{groupCode}/payment-attempts` | **mismatch:** code maps `…/payment`; the code moves to the contract path | implemented at the contract path (T098) |
  | `GET /members/me/workshop-bookings/{code}` | `GET /workshop-booking-groups/{groupCode}` (owning Member bearer) | **missing** in code | implemented (T098) |
  | `GET /members/me/workshop-bookings` | `GET /members/me/workshop-booking-groups` | **missing** | implemented (T098) |
  | `POST /booking-lookups` | `POST /workshop-booking-group-lookups` | **missing** | implemented (T098) |
  | `POST /booking-magic-links/exchanges` | `POST /workshop-booking-group-magic-links/exchanges` | **missing**; the group link is already issued by `GroupConfirmationService` but cannot be exchanged | implemented (T098) |
  | `…/pending-hold-release` | `POST /workshop-booking-groups/{groupCode}/pending-hold-release` | **missing** | implemented (T098) |
  | `…/confirmation-deliveries` | `POST /workshop-booking-groups/{groupCode}/confirmation-deliveries` | **missing** | implemented (T098) |
  | `…/magic-link-incidents` | `POST /workshop-booking-groups/{groupCode}/magic-link-incidents` | **missing** | implemented (T098) |
  | `…/late-payment-follow-ups` | `GET /late-payment-reviews` + `POST /workshop-booking-groups/{groupCode}/late-payment-reviews/{reviewId}/decisions` (FR-040a) | exists; no new route | implemented (T094) |

  All replacement routes are in the contract and checked against the
  controller mappings by `WorkshopBookingContractIT` (T104).

- **FR-048 — group recovery rules** (carry the single-booking rules over
  unchanged unless stated):
  - Guest lookup proves the group with `groupCode` and exactly one stored
    contact value (FR-016/017 proof rule and rate limit); the answer never
    says which part failed.
  - The group Magic Link (one per group, FR-042) is exchanged for the same
    read-only group projection; expiry, revoke/rotate and URL scrubbing follow
    FR-017b–FR-017b9a. A ticket recipient's QR email is not a Magic Link and
    gives no group view.
  - `GET /workshop-booking-groups/{groupCode}` is for the owning Member only.
    A Guest reads the group through the lookup or Magic-Link POST, so contact
    proof never travels in a URL.
  - The Member list returns at most 30 of the Member's groups, newest first;
    an `EXPIRED` group is listed only within 24 hours of `holdExpiresAt`
    (FR-021a carried over).
  - Role matrix *(decided 2026-11-15, CHK024; from the contract)*: lookup/read
    group = Guest with one proof or owning Member; group return GET = owning
    Member; payment/release = Guest proof or owning Member; resend = Guest,
    Member, Staff per scope, any Manager; recipient change = buyer, Staff,
    Manager; Magic-Link incident = Manager; late-payment queue/decision =
    Manager. Admin has no authority over any of these operations.
    *(Completed 2026-11-15, CHK024, decided by Hồ Hoàng Quốc)* Buyer
    verification (`POST …/buyer-verifications` and
    `…/buyer-verifications/{verificationId}/confirmations`, FR-041/FR-041a):
    Guest with the group code plus exactly one stored contact value; Staff on
    the buyer's behalf, only within the Staff scope below; any active Manager,
    global, on the buyer's behalf. The OTP always goes to the group's original
    contact email, never to the caller or a recipient, and the response never
    reveals whether the contact matched. A Member needs no OTP (ownership by
    bearer proves the buyer). A Staff or Manager who passes the OTP receives
    the single-use `buyerVerificationReference` that the recipient change
    requires (so a Manager obtains the reference the same way as Staff).
    Admin has no authority over these routes either.
  - Payment attempt *(decided 2026-11-15, CHK023)*: a Guest may start or retry
    a payment attempt only with `groupCode` plus exactly one matching contact
    value (email or phone), the same proof as hold release. An authenticated
    Member may start or retry only for an owned `PENDING_PAYMENT` group with an
    active payment window.
  - Staff scope for group-level operations (resend confirmation, recipient
    change) *(decided 2026-11-15, CHK025)*: an active Staff member whose
    location scope includes the location of a session of the group AND who is actively assigned *(wording fixed 2026-11-16, analyze: a group has no single branch, CHK025)* to a
    session of the group (rule of 003.2 "Staff session-assignment access" and
    003.3 FR-032). Single-ticket operations follow that ticket; a Manager is
    global.
    *(Clarified 2026-11-15, CHK025, decided by Hồ Hoàng Quốc; "the branch" of
    a group is not a single value)* A group can hold lines in different
    locations, so it has no single branch. The location scope is checked
    against the location of the session of the group the Staff member is
    actively assigned to (the session whose assignment satisfies the rule
    above). The assignment is the only link: a Staff member with scope for
    location A and an assignment to a session at A may run group-level
    operations for the whole group even when other lines are at location B;
    the same Staff member with an assignment only to a session at B and no
    scope for B is refused. Scope for a location where the Staff member has no
    assigned session of the group never authorizes anything. Buyer-verification
    routes follow the same rule.
  - Pending-hold release: Guest with one contact proof, or owning Member, plus
    a reason; releases every line's hold and, when the group has no payment
    attempt and no late evidence, its held voucher/points (FR-017j).
    *Decided 2026-11-13 (new rule):* it is refused once a live (`INITIATED` or
    `PENDING`) group payment attempt exists, so a payment in flight is never
    orphaned; the hold then ends by expiry. *(Decided 2026-11-19, Hồ Hoàng Quốc, FR-032)* An attempt
    that is `FAILED` or `EXPIRED` does not block the release: with only such
    attempts the release is accepted (204) and, like the no-attempt case, frees the
    held voucher/points unless late evidence exists (FR-017j).
  - Confirmation resend: sends the buyer confirmation (every ticket) again to
    the stored contact email only; Guest proof, Member ownership, scoped Staff
    or any Manager; limits as FR-014e (10 accepted self-service resends per
    group per hour, 10 accepted internal resends per group per 15 minutes, since 2026-12-01;
    FR-014h is the single-booking route and is superseded). ~~One ticket to its recipient is resent by
    `PUT /workshop-tickets/{ticketCode}/recipient` with the same email.~~
    *(Superseded 2026-11-30, FR-041e)* One ticket is resent to its recipient by
    `POST /workshop-tickets/{ticketCode}/recipient/resends`. *(Added
    2026-11-30, FR-049 decision Q2)* In the confirmation email and its resend, a
    ticket that has a recipient shows "Đã gửi vé cho a***@…" instead of its QR
    image and reference; a ticket without a recipient shows its current QR.
  - Recipient commands *(2026-11-30, FR-041b–FR-041g)*: duplicate check =
    lookup proof (owning Member, Guest with one contact value, Staff per scope,
    any Manager); send/change, resend and revoke = owning Member, Guest with
    `buyerVerificationReference`, Staff per scope or any Manager with
    `buyerVerificationReference` and reason. Admin has no authority.
  - Magic-Link incident: any active Manager revokes or rotates the group link.
- **FR-049 — group projection.** The buyer projection MUST give, per ticket:
  package name, session schedule, final price, collected amount, collection
  kind, remaining balance, status, attendance, masked recipient and, for the
  buyer only (the Magic-Link holder counts as the buyer, Session 2026-11-15), the QR reference.
  *(Amended 2026-11-30, Q2, owner Hồ Hoàng Quốc — transfer model)* The QR
  reference is returned only while the ticket has no recipient. While a
  recipient is set the buyer projection returns `qrReference = null`, the masked
  recipient ("Đã gửi vé cho a***@…") and the revoke action; after a revoke
  (FR-041f) the new QR is returned again. This applies to the Member
  projection, Guest lookup and Magic Link alike. The owning Member's projection also carries
  each ticket's opaque `ticketReference` so Feature 011 keeps matching one
  review source to one ticket (FR-021c carried over).
- **FR-050 — attendance per ticket.** 003.2 publishes
  `TicketAttendanceFinalizedEvent` per ticket (003.2 FR-032, T092); the
  booking-wide `BookingAttendanceFinalizedEvent`, its outbox and query are
  removed (003.3 decision 2026-11-13). Booking-wide status FR-020 does not
  apply to a group; each ticket has its own status.
  *Ticket status mapping (decided 2026-11-15, Hồ Hoàng Quốc):* each ticket
  concludes independently and another ticket of the group is never affected;
  every transition applies exactly once (a replay is accepted without a second
  write; an out-of-order or backward transition is refused `INVALID_STATE`);
  `CHECKED_IN` stays reserved.
  *(2026-11-16, owner Hồ Hoàng Quốc)* 003.3 sends these conclusions through `recordBookingServiceOutcome` / `recordBookingRefundStatus` with the ticket code as `bookingReference`; 003.1 applies them to that ticket only (`REFUND_PENDING` from `DEPOSIT_PAID`/`FULLY_PAID`).

  | Event | `ticketStatus` | `financialStatus` |
  |---|---|---|
  | Group confirmed (003.1) | `CONFIRMED` | `FULLY_PAID`, `DEPOSIT_PAID` or `UNPAID` from the snapshot's collected amount |
  | Ticket attended, concluded by 003.3 | `COMPLETED` | unchanged |
  | Final no-show (003.3) | `NO_SHOW` | unchanged |
  | Ticket cancelled by the customer or by Mland (003.3) | `CANCELLED` | unchanged |
  | Ticket folio `FINALIZED` (zero balance, no collection awaiting verification) | unchanged | `FULLY_PAID` |
  | 003.3 opens a bank-refund request for the ticket | unchanged | `REFUND_PENDING` (kept through `CLOSED_UNREACHABLE`; decided 2026-11-15) |
  | Bank refund reconciled | unchanged | `REFUNDED` |
- **FR-051 — data.** A new append-only migration deletes direct
  `WorkshopBooking` rows and their dependent rows (dev/test only, FR-043), then
  drops tables used only by the removed flow. Candidates: Member quotes,
  single-booking deposit attempts and reconciliation, single-booking Magic
  Links; the backend step confirms each against code still used by groups and lists the result in `data-model.md`. Applied migrations are not edited. Environments are reseeded.

## Public package price shows the automatic discount (decision 2026-11-14)

**Source:** in-session instruction of Hồ Hoàng Quốc (owner Feature 003),
2026-11-14: a customer must see what a package can cost before entering any
code, the way a marketplace shows it. **Status:** approved 2026-11-14 by Hồ
Hoàng Quốc; the enabling requirement is 006 FR-044/FR-045 and D-013, whose
FE-06 baseline ~~still waits for Đặng Thị Khương to re-confirm~~ was re-approved
by Đặng Thị Khương on 2026-11-14 (006 spec status line, with D-014).
~~**Not implemented** (no task yet).~~ *(updated 2026-11-14)* Backend done by
T105 (commit 193d2f30: every cart gets the automatic discount, the quote reports
`appliedDiscount`); the five public frontend surfaces are T106, done 2026-11-14.

- **FR-052 — one discounted price, on every public surface.** Every customer
  surface that shows a package price MUST show the price after the largest
  applicable **automatic** workshop discount (006 FR-044), with the original
  price struck through, and MUST take the figures from the display rules of 006
  FR-045 — never from its own percentage arithmetic. The surfaces are the
  workshop strip on the home page, the package card in the list, the package
  detail page, the booking screen's package summary and every cart line.
  All of them MUST use one shared computation, so two screens never show two
  different prices for the same package. A failure to read the offers MUST
  leave the page working and show the plain price.
- **FR-052a — what the price is, and is not.** The displayed price is the price
  of **one ticket** and applies to Guest and Member alike, because an automatic
  discount needs no account (006 FR-044); it therefore carries no "possible
  discount" wording. A voucher MUST NOT be subtracted from it: a voucher is
  shown as a label of its discount, with an invitation to sign in, because
  workshop vouchers are Member-only and have quotas. Points are never
  subtracted from a displayed price. The amount a customer actually pays stays
  the one `POST /api/v1/workshop-cart-quotes` computes (FR-030, FR-035), and
  the quote, the hold and every screen after confirmation keep showing only
  server figures.

> **Terminology (clarified 2026-11-15, Constitution I):** the workshop location
> identifier is `workshopLocationId` (`workshop_location.id`). The public DTOs
> and OpenAPI of 003.1/003.2 name the same value `locationId`; it is one
> identifier, not two, and no contract is renamed. "Branch" in this spec and in
> audit text is the older word for the workshop location.

## Package availability per location — effect on 003.1 (2026-11-17)

**Source:** 003.2 spec "Package availability per location" (FR-037–FR-046,
SC-009–SC-012, owner request of Hồ Hoàng Quốc 2026-11-17), 003.2 plan Phase 18
"Cross-feature impact" and 003.2 `design/architecture.md` Open decisions 1–2.
**Status: owner decisions recorded 2026-11-17, formal approval of the 003.1
section by the Tech Lead still to be recorded.** FR-053 records the owner
decision (the ticket's location is read from its current session in
Operations, no second copy). FR-054–FR-057 apply the 003.2 rules to 003.1
screens and error mapping; Hồ Hoàng Quốc agreed to every proposal in
"Owner answers" below (Q1–Q7). 003.1 adds no Package availability state, no matrix and no
price or rule per location: all of that belongs to 003.2. The cart snapshots
stay unchanged because price and Package rules are identical at every location.

**Observed baseline (facts from the code, 2026-11-17, not decisions):**
`WorkshopBookingFacadeImpl.getTicketFolioContext` takes `locationReference` and
`sessionReferences` from `BookingGroupLineSession` (`location_reference` is
`updatable=false`), copied from the Operations session when the group is
created. One line has one set of sessions shared by every ticket of the line,
and a ticket change in 003.3 does not update it. Today every Package is
`sameLocationRequired`, so a change never left the original location and the
copy stayed correct; 003.2 FR-042 allows a move to another location, after
which the copy is wrong. The cart error mapping
(`BookingGroupCreationService.requireHeld`) knows four reasons and sends any
other Operations rejection to `PACKAGE_SELECTION_INVALID`.

- **FR-053** *(Location of a ticket is read from its current session; owner
  decision Hồ Hoàng Quốc, 2026-11-17, 003.2 FR-045)*:
  `WorkshopBookingFacade.getTicketFolioContext` MUST derive `locationReference`
  and `sessionReferences` from the ticket's **current** sessions in Operations,
  read through `WorkshopOperationsFacade` (`getBookingTicketProjection`: the
  ticket's `sessionEntitlements`, matched by `operationsTicketReference`), and
  MUST NOT keep a second stored copy of the location per ticket. The
  Operations session wins over the line copy whenever both exist. The value is
  read by 003.3 (Staff authority, folio, `branch_id` of every new collection,
  booking-time payment audit) and by 003.1's own audit rows written after a
  move. `BookingGroupLineSession.location_reference` stays as the **booking-time
  location**: it is the location where the group was held and paid; it is never
  rewritten by a ticket change. *(Mechanism proposed; the
  fallback and failure behaviour decided 2026-11-17, Q1–Q3.)*
- **FR-054** *(Other readers of the booking-time copy, impact found in code
  2026-11-17)*: Each place that reads `BookingGroupLineSession.locationReference`
  or `BookingSessionCommitment.locationId` is classified in the plan table
  "Readers of the location copy". Booking-time attribution (the booking-time
  payment list, hold and payment audit, late-payment review of a group that has
  no confirmed ticket) keeps the copy, because money collected keeps the
  location where it was collected (003.2 FR-045, owner decision 2026-11-17).
  Access decisions about a confirmed ticket or its line (Staff scope of
  group-level operations) are the open question Q4; the booking-time payment
  list is Q5. Decided 2026-11-17 in Q4 and Q5.
- **FR-055** *(Cart and checkout refusal `PACKAGE_NOT_AVAILABLE_AT_LOCATION`;
  003.2 FR-039)*: When Operations refuses the atomic group reserve with
  `PACKAGE_NOT_AVAILABLE_AT_LOCATION` (the Package is `INACTIVE` at the
  location of at least one selected session), group creation MUST refuse the
  whole cart with HTTP 409, code `PACKAGE_NOT_AVAILABLE_AT_LOCATION`, the
  failing lines (FR-031 shape), no hold and no group, and keep the cart
  editable. `PACKAGE_NOT_PUBLISHED` is still decided first by Operations, so it
  wins over this code. The reason MUST NOT be reported as
  `PACKAGE_SELECTION_INVALID` (that code means bounds, session count or the
  one-location rule). The late-payment re-hold (003.2 reserve for a group whose
  hold expired) treats this reason as a failed re-hold exactly like a lack of
  capacity: no hold, the review follows the existing failed-re-hold path. The
  cart screen shows a message that names the failing line and invites the
  customer to pick another branch or remove the line; the browser cart and
  every typed field are kept. *(Proposed: message wording and the late-payment
  effect; the code, the 409 and the all-or-none rule come from 003.2 FR-039.)*
- **FR-056** *(Branch list and branch change on the customer pages; 003.2
  FR-039, FR-044)*: The branch picker of the Package page and of the "Đặt ngay"
  page MUST list only the locations returned by
  `GET /api/v1/workshop-packages/{packageId}/locations` (003.2 now returns only
  locations where the Package is `ACTIVE`), never a list built in the browser or
  taken from the URL. When `GET …/sessions` answers 409
  `PACKAGE_NOT_AVAILABLE_AT_LOCATION` (a stale page or a typed URL), the page
  MUST drop the selected branch and its sessions, reload the branch list, show a
  short message and return the customer to the branch choice; it MUST NOT show
  the 409 as a technical error or retry the same call. A branch carried in the
  "Đặt ngay" URL that is not in the reloaded list is treated the same way. An
  empty branch list means the Package is sold nowhere: the page says so and
  offers no booking control.
- **FR-057** *(Branch name on the session list; 003.2 FR-044)*: Every session
  the customer sees on the Package page, the "Đặt ngay" review and the cart
  MUST show the location display name (`locationName` of the 003.2 session
  read) together with date, time and seats left, so two sessions of the same
  slot at different locations can be told apart. The name shown is the one
  returned by Operations at read time; the browser cart stores only identifiers
  and re-reads the name. `locationId` stays the value used in requests.

- **FR-058** *(Pending-payment notice in the site header; decided 2026-11-17 by Hồ Hoàng Quốc, owner of Feature 003)*:
  A signed-in Member who has at least one booking group in `PENDING_PAYMENT` whose payment deadline
  (`paymentDeadlineAt`, the 10-minute figure of FR-032) has not passed MUST see a notice on every page, in a slim line directly under the header card (never among the header's own
  controls, so the header layout is unchanged), saying how many transactions wait for payment and counting down to the nearest deadline, with one link to the
  payment screen of the group with the nearest deadline (`/workshop-booking/{groupCode}/payment-return?resume=1`),
  where the countdown and the pay control of FR-032 already live; with `resume=1` and no gateway answer that
  screen is titled "Tiếp tục thanh toán" and shows no gateway result. The countdown uses the same clock rate as
  the hold panel, so both show the same second. The notice never shows the 2-minute buffer of FR-032 and
  disappears as soon as no group is inside its payment deadline (paid, expired, cancelled, released). It is not shown
  on the payment-return page of that same group. The data is the Member's own list of groups (FR-046,
  `GET /api/v1/members/me/workshop-booking-groups`); there is no new endpoint, and the header reads it on load and at
  most once every 60 seconds afterwards. A Guest has no such list and gets no notice (a Guest uses the lookup of
  FR-048). The notice is navigation only: the server still decides every payment and release.

**Owner answers (Hồ Hoàng Quốc, 2026-11-17: agreed to every proposal of Q1–Q7; the proposal in each item is the decision, the alternative is rejected):**

- **Q1 (FR-053) — fallback before an Operations ticket exists.** A group in
  `PENDING_PAYMENT`, or a ticket with no `operationsTicketReference`, has no
  Operations ticket, so there is no "current session" to read. **Decided:** use
  the line copy (hold sessions) only in that state; once the ticket exists,
  always read Operations. *Rejected alternative:* return no context until a ticket
  exists. Which?
- **Q2 (FR-053) — ticket not `ACTIVE` in Operations.** The projection returns
  only `ACTIVE` tickets, so a cancelled or revoked ticket has no current
  session, yet 003.3 still needs a location for refund or correction folio
  lines. **Decided:** for such a ticket use the line copy and report the copy as
  the location of record at cancellation. *Rejected alternative:* 003.2 returns inactive
  tickets' last session too (a 003.2 contract change). Which?
- **Q3 (FR-053) — Operations unavailable.** `getTicketFolioContext` returns an
  `Optional` today and is called on settlement and audit paths. **Decided:**
  fail closed with the existing 503 `DEPENDENCY_UNAVAILABLE` handling and never
  fall back to the copy for a confirmed ticket, because a stale location would
  grant or deny Staff access wrongly. *Rejected alternative:* fall back to the copy and
  log. Which?
- **Q4 (FR-054) — Staff scope of group-level operations.**
  `GroupStaffScopeService.staffCovers` (resend, recipient change,
  buyer-verification routes; CHK025) checks Staff location scope against the
  line copy while checking the assignment through Operations by line reference.
  After a ticket moves to location B, the assignment follows the new session but
  the scope check still reads A, so a Staff member of B can be refused and a
  Staff member of A still passes. **Decided:** check the scope against the
  current location of the session the Staff member is assigned to (CHK025 text
  unchanged, source of the location changed to FR-053). Needs the owner's
  confirmation because it changes who may operate on a group.
- **Q5 (FR-054) — booking-time payment list.** `listBookingTimePayments`
  (T150; `GroupPaymentAttemptRepository`, `BookingTimePaymentQueryService`)
  lists payments by the copy. **Decided:** keep the copy, because the money was
  collected at the booking-time location (003.2 FR-045, decision 2026-11-17).
  Confirm.
- **Q6 (FR-055) — quote step.** `WorkshopCartPricingService` reads Package
  selection and sale eligibility per session; `SaleEligibilitySnapshot` carries
  no availability of the Package at the location, and 003.2 FR-039 names only
  discovery and reserve. A cart can therefore be quoted for an `INACTIVE` pair
  and refused only at confirmation. **Decided:** accept that (reserve is
  authoritative, FR-039 "a stale result never authorizes a selection"), and ask
  003.2 only if the owner wants an earlier refusal at quote time. Which?
- **Q7 (FR-056) — empty branch list message** and the exact wording of the 409
  return message : the draft wording of the spec is accepted.

**Edge cases:** a cart line whose Package is deactivated between quote and
confirmation fails only that confirmation (all or none, FR-031); an existing
confirmed group, ticket, hold or payment is untouched when a pair is set
`INACTIVE` (003.2 FR-040), so 003.1 never cancels or hides them. A ticket whose sessions all moved to
location B is read as B at once, with no job and no data backfill.

## Configurable booking window and deposit (decision 2026-12-07)

Owner: Hồ Hoàng Quốc, from a defence-council comment and the business policy.
Status: behaviour and allowed ranges decided; design drafted 2026-12-07 (plan.md,
data-model.md, contracts, tasks.md T216–T222 and 003.2 T220–T224), approved
for implementation 2026-12-07 (approval.md).

- **FR-065 — booking settings.** The system keeps one system-wide set of three
  values. Only a Manager changes them, on the web; a change applies to later
  requests without a restart and is audited (actor, old value, new value, time).

  | Setting | Default |
  |---|---|
  | Late booking limit after the session start | 20 minutes |
  | Furthest booking ahead of the session start | 90 days (range 1–365, see the 2026-12-22 amendment below) |
  | Deposit per ticket | 200,000 VND |

- **FR-066 — latest booking time.** A session can be booked up to and including
  its scheduled start plus the late booking limit, and not later, while it has
  capacity and is `PUBLISHED` or `IN_PROGRESS`. `SALES_PAUSED` and every other
  state still refuse. The server enforces this on session discovery, cart quote,
  checkout and capacity hold; a multi-session ticket checks every chosen session.
- **FR-067 — furthest booking time.** A session starting later than now plus the
  furthest-ahead value is not offered and is refused on the same four paths.
- **FR-068 — late payment.** FR-040 condition 2 uses the FR-066 limit instead of
  "at least 2 hours before the first session". *(Decided 2026-12-07, Hồ Hoàng
  Quốc:)* this supersedes the part of CHK007 that allowed only a refund once the
  first session had started; confirmation is possible until that limit, and the
  24-hour result limit is kept. A hold taken inside the FR-066 limit is honoured
  even when payment finishes after it. FR-066 and FR-067 do not apply to 003.3
  ticket changes.
- **FR-069 — deposit amount.** FR-035 reads the configured deposit `D` wherever
  it says 200,000: final price 0 is `FREE`, 1..`D` is `FULL`, above `D` collects
  `D` as `DEPOSIT`. Each ticket keeps the amount recorded when it was created;
  changing `D` never recalculates an existing quote that was accepted, ticket,
  payment, folio or refund. Customer-facing text shows the configured value.

**Approved 2026-12-07 (owner Hồ Hoàng Quốc):** allowed ranges of 0–120 minutes,
1–90 days (the 003.2 limit on creating sessions stays 90 days) and
5,000–10,000,000 VND.

**Amended 2026-12-22 (owner Hồ Hoàng Quốc):** the furthest-ahead range is 1–365 days
(default stays 90) and the 003.2 limit on creating sessions is 365 days. The 2026-12-07
approval above is kept as history; see 003.2 spec "Session creation horizon".

**Impact found in code:** `ck_tps_kind` (V113) fixes 200,000 in the database, so
a new append-only migration is required; `TicketBenefitAllocator.DEPOSIT_VND`,
`LatePaymentReviewService.MIN_LEAD` and the `detail.rules.depositValue` texts are
hard-coded; `CapacityHoldService` and `getSaleEligibility` do not check the start
time and accept only `PUBLISHED` (003.2 owns both). Found while planning
(2026-12-07): the group checkout path is `GroupCapacityService`, which accepts
only `PUBLISHED`, and `WorkshopPackageReservationPolicy.validate` also requires a
future start; both change with FR-066.

## Scope and source alignment

> **Superseded 2026-11-13** for direct bookings by FR-044–FR-051: a direct
> booking is a booking group; the "one booking, no cart" scope below now
> no longer applies to any live booking.

This feature defines the first customer-facing Workshop Booking slice for Guests
and Members. It owns one booking for one selected workshop package/course,
capacity holds for that package's required session(s), attendance-ticket
issuance, deposit payment, and booking lookup. It does not provide a generic
cart for unrelated workshop packages.

> **Rebase required — 2026-10-24.** The original V1 requirements below were written
> for a single-session booking with a single `participant_count`. The V1 model
> is a **booking** for one workshop package/course; the package may include one
> or more required sessions, while each actual attendee has one independent
> **attendance ticket** and QR. V1 does not provide a generic multi-package
> cart. Pricing is strictly per participant; a shared-item/co-maker price is
> out of scope. The legacy data model, API
> contract, plan, and tasks in this directory must be rebased before they guide
> any further implementation. See [REBASE-NOTES.md](REBASE-NOTES.md) and
> [REVIEW-2026-10-24.md](REVIEW-2026-10-24.md). No legacy requirement in this
> file authorizes server-rendered UI, a single-session data model, or code work.

The source use cases are:

- `01-browse-workshop-packages.md`
- `02-view-workshop-package-details.md`
- `03-create-workshop-booking.md`
- `04-pay-workshop-deposit.md`
- `05-look-up-booking-details.md`

Workshop schedule configuration, slot capacity configuration, staff assignment,
participant check-in, attendance finalization/no-show processing, post-session
settlement, customer cancellation/refund, and manual rescheduling are explicitly deferred to later features. This feature consumes
published package, session, capacity, and supported-material information; it
does not own their operational configuration workflows.

Workshop ring-design request, analysis, review, and outcome are a future,
separately owned workflow. They are not a create-booking input, aggregate state,
or acceptance path for 003.1 V1. A later feature may reference a booking only
through an approved boundary.

## Clarifications

### Session 2026-12-20 Guest bill link and visible limits (owner Hồ Hoàng Quốc)

- Q: Must the Guest type the email/phone again to open the payment bill of a ticket from their ticket list? → A: No. The contact that proved the booking is kept in the tab's `sessionStorage` (never in the URL) when the bill link is used, and the bill page (003.3 FR-048) sends it in the request body on its own. The form shows only when nothing is kept or the server refuses it. It is cleared when the tab closes.
- Q: Does the customer see which programme the automatic discount comes from? → A: Yes. The quote returns `autoProgramId`, and the cart, the quote and the benefit breakdown name that programme with its value ("Giảm tự động: {name} (4%)") and say it is an Mland offer that needs no code. The offer dialogs list the automatic discount too.
- Q: Does the customer see the numbers of a sending limit before reaching it? → A: Yes. The screens that resend the confirmation email or a sent ticket, or send a verification code, state the limit beside the button. This replaces "Only when refused" (2026-12-01) for sending; the lookup, hold release and payment limits are still stated only when refused.

### Session 2026-12-01 Guest feedback (owner Hồ Hoàng Quốc)

- Q: When is the Guest lookup contact value (email/phone) checked? → A: When the field loses focus, the same way as the cart quote panel, as well as on "Tra cứu". Frontend only.
- Q: Must the Guest type the email/phone again on the payment result page? → A: No. The contact value the Guest used to start the payment is kept in the tab's `sessionStorage` (never in the URL, FR-048) and filled in on the payment result page; the Guest can still change it. It is cleared when the tab closes.
- Q: Can the Guest empty the cart in one step? → A: Yes. A "Xóa toàn bộ" button with a confirmation dialog empties the cart.
- Q: Two cart lines for the same session add up beyond its free seats (8 left, 6 + 6). When is the Guest told? → A: When adding to the cart, the free seats of a session are reduced by the tickets of that session already in the cart, so the second line is held to what is left; the quote step also warns when the cart lines of one session together exceed its free seats. The hold step stays the final check.
- Q: May the Guest OTP be requested more often? → A: Yes. FR-041a: at most **15** sends per hour per group (was 5); still one OTP per ticket command, the OTP is not bound to a ticket.
- Q: Should the shared Guest rate limit be relaxed? → A: Yes. The `GroupRecoveryRateLimiter` default becomes **30 per 900 seconds** per action + group + client (was 10), configurable through `application.properties` and environment variables.
- Q: Does a wrong OTP say how many tries are left? → A: Yes. 400 `BUYER_VERIFICATION_FAILED` carries `remainingAttempts`. The answer must not reveal whether the group exists or the contact matched: an unknown group or a contact mismatch counts down and locks the same way. A new OTP request ends every active challenge of the group, matched or not, and an unknown group code gets the same send limits (60 s, 15 per hour) and the same ending of earlier challenges, so asking twice tells nothing either. A group with no CONFIRMED ticket left gets the same answer and no OTP is sent (nothing an OTP could authorize remains).
- Q: May the confirmation email be resent more often? → A: Yes. FR-014e: at most **10** accepted Guest/Member resends per group per hour (was 3) and **10** accepted Staff/Manager resends per group per 15 minutes (was 5); configurable (`workshop.booking.resend.*`).
- Q: Does the Guest see the numbers of a limit? → A: Only when refused. Every limit refusal of the Guest booking routes (429 `RATE_LIMIT_EXCEEDED`, 429 `BUYER_VERIFICATION_RATE_LIMITED`, 429 `RESEND_RATE_LIMITED`, 409 `RECIPIENT_RESEND_TOO_SOON`) carries `limit`, `windowSeconds` and `retryAfterSeconds` from the server's configuration; the screen states the limit and when to try again, in the chosen language. No note is shown before a refusal.

### Session 2026-11-30 ticket quantity limit shown to the customer (owner Hồ Hoàng Quốc)

- Q: Does the ticket limit follow session capacity only? → A: No. `effectiveMax = min(package.maxParticipants, min(selectedSession.remainingCapacity))` stays. The customer screen MUST say why the limit is what it is: "at most N tickets per booking for this package" when the package bound decides, or "only N seats left in the chosen session(s)" when capacity decides. *Superseded 2026-12-01 (owner Hồ Hoàng Quốc): yes, session capacity only; `effectiveMax = min(selectedSession.remainingCapacity)` and the screen says "only N seats left in the chosen session(s)". A per-booking maximum was pointless because a customer could book again.*
- Q: May the customer type a quantity above the limit? → A: No. The package page and the cart MUST block it as it is typed: the value is held at the limit and the reason is shown next to the field. The cart limits the quantity to the package bound and does not trust a larger stored value. The server still rechecks at quote and booking.

### Session 2026-11-27 ticket QR (owner Hồ Hoàng Quốc)

- Q: How does the customer get a scannable ticket? → A: Each ticket shows a real QR image on the booking pages, which can be enlarged, and the buyer confirmation and ticket recipient emails carry the same image (FR-063).
- Q: Must the QR token be signed, as FR-014b says? → A: No. A random, unguessable opaque token that the server looks up is accepted; it is not signed (FR-014b amended).

- **FR-063** *(ticket QR image, 2026-11-27)*: Wherever the booking projection
  carries a ticket's QR reference, the web MUST show it as a QR image that can be
  enlarged, instead of the raw text. The buyer confirmation email (and its resend)
  MUST show one QR image per ticket next to that ticket, and the ticket recipient
  email MUST show the recipient's ticket QR. The image is part of the email itself
  (no external image address). The QR image holds exactly the ticket's current QR
  reference and nothing else (FR-014b). The text of the email keeps the reference
  for mail clients that show no images. Who receives which ticket is unchanged
  (FR-041).
  *(Amended 2026-11-30, FR-049 Q2)* "Wherever the projection carries a QR
  reference" now excludes a ticket that has a recipient: the web and the
  confirmation resend show "Đã gửi vé cho a***@…" for it instead of a QR. The
  recipient email (send, change, resend) carries the recipient's current QR.
  *(Amended 2026-12-20, Hồ Hoàng Quốc)* The HTML part of these emails shows the
  QR image without its raw reference; only the plain-text part, which has no
  image, still carries the reference. The ticket code stays in both parts.

### Session 2026-11-30 — Member Email Verification Gate (`APPROVED 2026-11-30 — Tech Lead: Phan Sơn`)

- Q: Tài khoản `MEMBER` chưa verify email có được phép tạo/thanh toán booking group dưới phiên đăng nhập Member không? → A: Không. Khi người dùng đăng nhập với tư cách `MEMBER` (`CurrentAccountActor`), các thao tác ghi/khởi tạo đặt lịch và thanh toán dưới phiên Member yêu cầu `emailVerified == true` (`403 EMAIL_NOT_VERIFIED` phía BE; FE giữ trang xem được nhưng chặn khi khởi tạo hành động và hiện notification yêu cầu verify email). Luồng Guest booking độc lập (không đăng nhập, dùng contact-proof/Magic-Link) giữ nguyên.

- **FR-064** *(Member email verification gate, approved 2026-11-30)*: When a booking
  cart quote, booking group creation, or payment initiation is invoked by an
  authenticated `MEMBER`, the backend MUST require `CurrentAccountActor.emailVerified() == true`
  and reject unverified Members with `403 EMAIL_NOT_VERIFIED` without holding
  capacity or benefits. On the frontend, booking pages remain viewable for an
  unverified Member, while attempting to initiate booking/payment actions is
  blocked with a clear verification-required notification. The unauthenticated
  Guest contact-proof / Magic-Link flow remains exempt.

### Session 2026-11-15

*(Responsible member: Hồ Hoàng Quốc, owner Feature 003. Source: `$speckit-clarify` after the 2026-11-15 analyze report.)*

- Q: Has the current 003.1 spec (FR-030–FR-052 and the 2026-11-12→15 decisions) been approved so its Status can change from Draft? → A: Yes. Approved 2026-11-15 by Hồ Hoàng Quốc (owner Feature 003) for the spec as clarified in this session; the Status line is updated accordingly.
- Q: Must the Guest lookup / hold-release / resend rate limits (T110) be shared across backend instances in V1? → A: No. V1 accepts a per-instance in-memory sliding window (configurable `max-attempts` 10 and `window-seconds` 900 per action + group + client). Known limits, recorded in plan.md State: with N instances the effective cap is up to N × the configured number, and a restart resets the counters; the protection against code guessing also rests on the unguessable group code plus the required contact proof and the DB-backed OTP limits. Running more than one backend instance requires revisiting this (shared counter in MySQL) before scale-out.
- Q: What does the group Magic Link show, and does "QR only for the buyer" include the holder of the link? → A: The Magic Link is a bearer credential held by the buyer's confirmation email, so its holder gets the buyer's full group view (FR-049): per ticket package, schedule, final price, collected amount, collection kind, remaining balance, status, attendance, masked recipient and the QR reference. It never shows contact email/phone, VNPay references or audit evidence. FR-017b4 (no monetary amounts, no attendance) is superseded for groups; a ticket recipient's QR email is still not a Magic Link and gives no group view (FR-048).
- Q: When a group's hold expires while a payment attempt is still unverified, are the seats and held voucher/points released at once or only after every attempt is verified as no-money (FR-017k)? → A: Released at once. FR-039 releases the whole group (seats, voucher use, points) at `holdExpiresAt` without waiting for attempt verification; FR-017k's "every attempt verified no-money" guard does not apply to groups. Money verified later follows FR-040; a group that used a voucher or points then fails condition 3 and goes to the Manager queue, where the Manager cannot confirm it (manual confirm needs conditions 1–3 to hold) and the outcome is a 100% bank refund. A group with only an automatic discount is recomputed and can be re-confirmed.
- Q: Are the Guest buyer-OTP limits in code official requirements? → A: Yes, as new FR-041a: OTP valid 10 minutes, 5 wrong entries then locked, resend ≥60 seconds apart and ≤5 per hour per group, single-use verification reference valid 15 minutes; configurable defaults.
- Q: What are the per-ticket status transitions after 003.3 concludes (FR-050)? → A: The mapping table now in FR-050 (confirmed → CONFIRMED with financial status from the snapshot; COMPLETED, NO_SHOW, CANCELLED set by 003.3; `FULLY_PAID` when the ticket folio is `FINALIZED`; `REFUND_PENDING`/`REFUNDED` with the bank refund), each ticket independent, each transition once, invalid ones refused.
- Q: In FR-040 condition 5, how is "the same buyer" matched for a Guest? → A: Same Member account or same normalized contact email (phone is not a key; a Guest is matched by email only), as `countActiveSameBuyerOnSessions` does today; "active" = `CONFIRMED`, or `PENDING_PAYMENT` with a running hold.
- Q: How are SC-001 (95%) and SC-006 (90%) verified? → A: SC-001 becomes a pass/fail criterion over the MySQL integration scenarios (no production percentage until real traffic and a counter exist); SC-006 is superseded (tautological, covered by FR-048/FR-049 tests).
- Q: Is the location identifier `workshopLocationId` (Constitution I) or `locationId`, and what is "branch"? → A: One identifier: `locationId` in public DTOs/OpenAPI is the `workshopLocationId` of Constitution I; "branch" is the older word for the workshop location. Alias note only, no contract rename.
- Q: Is email template 13 (Manager alert for a late payment) approved for sending? → A: Yes, approved 2026-11-15 by Hồ Hoàng Quốc; it is sent to every active Manager via FE-001 `listActiveManagerEmails()` (T094).

#### Checklist follow-up (payment-error-access.md), answered 2026-11-15

*(Final decisions of Hồ Hoàng Quốc, owner Feature 003, on checklist items CHK001, CHK002, CHK006, CHK007, CHK011, CHK016, CHK017. Rule text is in FR-012a, FR-013a, FR-040 and FR-040a; code work is Phase 16 of tasks.md.)*

- Q (CHK002): May a payment retry start between minute 10 and `holdExpiresAt` (minute 12)? → A: No. A retry is allowed only inside the 10-minute payment window (`paymentDeadlineAt` = `holdExpiresAt` − 2 minutes); after it, no new attempt (FR-012a aligned with FR-032). The 2-minute buffer stays hidden from the customer.
- Q (CHK001): What happens when a second verified payment with a different provider transaction/merchant reference arrives for an already `CONFIRMED` group? → A: Record it in full as excess/duplicate money and open a 100% bank refund request through 003.3 (FR-034, FR-038; existing reason `EXCESS_OR_DUPLICATE_MONEY`; the Booking-to-Settlement port is ~~proposed~~ decided 2026-11-15, see final decisions below); the group is unchanged and Managers are alerted (FR-013a). Code gap: the current replay path silently ignores it.
- Q (CHK011): Is there a limit on payment attempts per group? → A: No count limit; at most one attempt `PENDING` at a time (a retry returns the existing valid `PENDING` attempt). The spec wording "`PENDING`/`UNKNOWN`" is superseded to match `PaymentAttemptStatus` (`INITIATED`, `PENDING`, `SUCCESS`, `FAILED`, `EXPIRED`; `UNKNOWN` is only the client classification of FR-012b).
- Q (CHK006): Which timestamp measures the 60 minutes of FR-040 condition 4? → A: The time Mland receives the verified evidence, not the VNPay timestamp.
- Q (CHK007): What is the result deadline when evidence arrives after the earliest session has started? → A: Condition 2 fails, no reconfirmation is possible, the Manager's result limit is 24 hours after the evidence, and only a bank refund remains (FR-040a).
- Q (CHK016): Does a failed result email count as "reached" for FR-040a? → A: No. Resend is retried with a limit ~~(limit decided in plan)~~ *(superseded 2026-11-15: limit set in "Checklist follow-up, final decisions" below)*; after the deadline the Manager contacts the customer manually.
- Q (CHK017): Who is alerted when no Manager is active? → A: ~~Every active Admin; an Admin only receives the alert and has no decision authority (FR-017b5). The recipient source depends on FE-001.~~ *(superseded 2026-11-15: no Admin receives a business alert, see "Checklist follow-up, final decisions" below)*
- Q (CHK012): What happens when the provider fails while the payment link is created (no attempt yet)? → A: ~~502/503~~ HTTP 503 *(decided 2026-11-15, CHK012)* `PAYMENT_LINK_UNAVAILABLE`, no attempt created, hold unchanged and never extended; the customer may retry inside the 10-minute window and the hold still ends at `holdExpiresAt` (FR-032).
- Q (CHK013): What if Loyalty (006) or Operations (003.2) is unavailable at group creation or at hold expiry? → A: At creation the whole group is refused with `DEPENDENCY_UNAVAILABLE` and nothing is held (FR-031). At expiry the group is not marked done, stays waiting for release and the scheduler retries idempotently (FR-039).
- Q (CHK014): What if a release fails at expiry? → A: Retry with backoff and alert a Manager after N failures. ~~N, backoff and alert recipient are OPEN, to be settled in plan.md;~~ *(superseded 2026-11-15: numbers set in "Checklist follow-up, final decisions" below)* touches 003.2 idempotent release and 006.
- Q (CHK023): Who may start or retry a payment attempt? → A: A Guest with `groupCode` plus exactly one matching contact value (same proof as hold release); a Member only for an owned `PENDING_PAYMENT` group with an active payment window (FR-048).
- Q (CHK025): Which Staff may run group-level operations (resend, recipient change)? → A: An active Staff member whose location scope includes the location of a session of the group and who is actively assigned to a session of the group (003.2 "Staff session-assignment access", 003.3 FR-032); single-ticket operations follow that ticket; a Manager is global (FR-048, FR-017b7).
- Q (CHK037): What is SC-004's release time? → A: 100% of expired groups release seats, voucher and points within 5 minutes after `holdExpiresAt`, measured from audit; the scheduler cycle is confirmed in implementation.
- Q (CHK018): Which name is used for a reused idempotency key with different content? → A: `IDEMPOTENCY_CONFLICT` (as 003.3 FR-022d) instead of `IDEMPOTENCY_KEY_REUSED`; the code is checked by T138.
- Q (CHK019/022/024/026/027/028/032/038/039): Documentation sync, no new decision. → A: Quote errors in FR-031; exactly one contact value (400 ~~proposed~~ decided 2026-11-15 as `VALIDATION_ERROR`, see final decisions below) in FR-017a; role matrix in FR-048; 404 non-disclosure in FR-017; denied-attempt audit scope in FR-017b7; recipient-change authority in FR-041; SC-008 added and SC-007 data list fixed; facade condition 3 aligned with FR-040.
- Q (CHK013, quote time, decided 2026-11-15): What if Loyalty (006) or Operations (003.2) is unavailable while a cart is quoted? → A: `POST /workshop-cart-quotes` answers 503 `DEPENDENCY_UNAVAILABLE` (same code as group creation; 503 ~~still proposed~~ decided 2026-11-15) and creates no quote (FR-031).
- Q (CHK013, confirmation time, decided 2026-11-15): What if VNPay evidence for a `PENDING_PAYMENT` group is verified but committing the holds (003.2) or settling voucher/points (006) fails? → A: The verified evidence is recorded durably in the same transaction that would otherwise roll back the money record (ingress receipt and attempt `SUCCESS`); the group stays not `CONFIRMED`; a scheduler retries the confirmation idempotently while the hold is active, and seats, voucher and points are not released meanwhile. If it still cannot be confirmed at `holdExpiresAt`, the evidence enters the late-payment path (FR-040/FR-040a: re-confirm or 100% bank refund via 003.3). ~~Retry interval and count are OPEN in plan.md (owner Hồ Hoàng Quốc).~~ *(superseded 2026-11-15, see final decisions below)* Rule text in FR-038, FR-039, FR-040; storage ~~proposed~~ decided 2026-11-15 in data-model.
- Q (CHK028/CHK032, documentation sync 2026-11-15, no new decision): → A: The recipient route and US8 scenario 4 now name Staff or a Manager (Manager global, FR-048; "Manager with location scope" superseded); the facade "Conditions" paragraph no longer says the voucher and points "can be held again" (FR-040 condition 3: they always fail in V1).

#### Checklist follow-up, final decisions (payment-error-access.md), decided 2026-11-15

*(Final decisions of Hồ Hoàng Quốc, owner Feature 003, on CHK001, CHK002, CHK013, CHK014, CHK016, CHK017, CHK022 and on the business-alert recipient policy. They replace the "proposed"/"OPEN" labels of these items. Rule text is in FR-012a, FR-013a, FR-017a, FR-038, FR-039 and FR-040a; code work is T124, T125, T129, T130, T133, T137 and T145 in tasks.md. ~~The 503 status of FR-031 is not part of this batch and stays proposed.~~ *(superseded 2026-11-15: the 503 status of FR-031 is decided, see FR-031 and the CHK013 answers above; CHK013 doc-sync, checklist fix log.)*)*

- Q (alert policy): Who receives a business alert of 003.1, and what happens when no Manager is active? → A: Only the active Managers, through FE-001 `AccountFacade.listActiveManagerEmails()`. An Admin is only the system administrator and never receives a business alert. With no active Manager no email is sent; the system writes an audit entry and a WARN log, and (decided 2026-11-16, F18: only the late-payment review stays in its queue, other alerts keep audit + WARN only) the item stays in the Manager work queue (for example the late-payment review queue) so the first Manager who becomes active sees it; nothing is lost and nothing is decided automatically. This supersedes the earlier CHK017 answer "every active Admin" (FR-040a). Admin system-management permissions are unchanged.
- Q (CHK001): Are `ExcessPaymentRefundPort` and `group_excess_payments` approved? → A: Yes. `ExcessPaymentRefundPort.openExcessPaymentRefund(OpenExcessPaymentRefundCommand(groupCode, evidenceReference, amountVnd, operationReference, correlationReference)) → LatePaymentRefundOutcome` and the table `group_excess_payments` are decided; the exact column types are fixed by the migration. The alert goes to the Managers under the alert policy above (FR-013a, T124).
- Q (CHK002): Which answer refuses a payment retry after `paymentDeadlineAt`? → A: `409 PAYMENT_WINDOW_CLOSED` (FR-012a, T125).
- Q (CHK013, confirmation retry): What are the retry interval and count, and is a Manager alerted when a retry fails? → A: Every 1 minute while the hold is active (about 10 attempts inside the 12-minute hold); no separate alert, because the late-payment path already alerts the Managers. At `holdExpiresAt` the late-payment review is created first, then the group is released under FR-039. The table `group_confirmation_retries` is the decided store (FR-038, FR-039, T145).
- Q (CHK014): How is a failed expiry release retried and who is alerted? → A: Retry 3 times, 1 minute apart (inside the 5 minutes of SC-004); if it still fails, alert the Managers under the alert policy above, then keep retrying every 5 minutes until it succeeds; every retry is idempotent (FR-039, T133).
- Q (CHK016): How many times is a failed late-payment result email resent? → A: Up to 3 times, 5 minutes, 30 minutes and 2 hours after the failure; if it still fails, alert the Managers under the alert policy above to contact the buyer by phone. A failed email never counts as "reached" (FR-040a, T129).
- Q (CHK017): What does T130 implement? → A: Alert recipients are the active Managers only; with no active Manager the alert policy above applies (audit + WARN log, item stays in the queue). Tests cover both cases and that no Admin receives anything. No FE-001 change is needed (FR-040a, T130).
- Q (CHK022): How is a request with both contact values, or neither, answered? → A: `400 VALIDATION_ERROR` through Bean Validation, with the same safe answer that never says which part failed (FR-017a, T137).

### Session 2026-10-28

- Q: Who owns customer Package and customer-session discovery? → A: 003.2 Workshop Operations owns both public resources. 003.1 consumes their public results and the approved internal facade; it no longer exposes competing package or session discovery routes.
- Q: What session identity does Booking carry? → A: It carries only Operations' opaque UUID/string `sessionReference`; it retires every legacy numeric session ID contract and does not support two formats.
- Q: How is a customer selection authorized at booking submission? → A: Booking sends `packageReference`, the complete selected session-reference set and participant count to Operations' reserve boundary. Operations atomically rechecks Package publication, participant bounds, session count, location, same-day slot-gap rule, sale eligibility and capacity before reserving all sessions or none.
- Q: How does Booking use the confirmed workshop catalogue? → A: 003.2 owns the
  five-offer catalogue in
  [003.2/catalogue.md](../003.2-workshop-operations/catalogue.md). Signature
  and Silver Clay offers currently select one session; Wax Casting selects two.
  Booking never hard-codes product names or interprets package rules itself.
  Operations enforces Wax Casting's approved rule: at least two Monday–Friday
  local dates strictly between its chronological sessions, ignoring Saturday
  and Sunday.
- Q: Which safe Package refusal reasons can Booking surface? → A: `PACKAGE_NOT_PUBLISHED` means the Package is no longer bookable; `PACKAGE_SELECTION_INVALID` means its participant/session/location/slot-gap rule fails. Capacity exhaustion remains `INSUFFICIENT_CAPACITY`.

### Session 2026-10-27

- Q: Is the Booking “branch” a resource separate from Account Management location scope? → A: No. It is the same canonical physical Workshop Location identified by `workshop_location.id`. Every existing booking/session/audit use of “branch” in this specification means that location; no separate branch ID, branch-to-location mapping, or duplicate location resource is permitted. Public REST field and schema terminology is `locationId`.

### Session 2026-10-26

- Q: Which component receives a VNPay callback shared by workshop deposit and
  final-settlement flows? → A: The technical `paymentintegration` boundary owns
  one HTTPS `GET` VNPay ingress. It verifies the checksum once, deduplicates
  provider delivery, resolves the immutable owner-qualified merchant reference,
  and dispatches redacted verified evidence only to 003.1 for `DEPOSIT` or to
  003.3 for `FINAL_PAYMENT`/~~`REFUND`~~. It never broadcasts, guesses an owner,
  or performs booking/settlement business state changes itself. *(Updated
  2026-11-15: there is no VNPay `REFUND` evidence; VNPay Refund was removed
  (commits bc39429c, 4e2875a0, V155) and refunds are manual bank transfers,
  003.3 FR-038–FR-040.)*
- Q: Should booking recovery actions use dedicated public command resources? →
  A: Yes. V1 exposes separate booking-scoped commands for confirmation delivery,
  Magic-Link incident handling, and late-payment follow-up rather than putting
  an action selector on a general booking update. This keeps each command's
  proof or authority, idempotency, audit, and safe projection explicit.
- Q: What may a Manager submit when handling signed VNPay success received after
  a hold has expired? → A: The late-payment follow-up command accepts only
  `RECORD` or `ESCALATE` action plus a required reason. It is an auditable
  operational follow-up, never a financial or booking-state command.
  *(Superseded 2026-11-12 for direct bookings by FR-040/FR-040a: the route is
  removed (FR-046) and a Manager now confirms or refunds a late payment
  through the review queue; history, applies to OTA only.)*
- Q: Which React routes own the direct-Mland Workshop Booking customer flow? →
  A: V1 uses `/workshops` for package browsing,
  `/workshops/:packageId` for package detail and session selection,
  `/workshops/:packageId/book` for contact/booking/payment,
  `/workshop-booking/lookup` for Guest/Member lookup,
  `/workshop-booking/access#token` for Magic-Link exchange, and
  `/workshop-booking/:bookingCode/payment-return` for browser-return display
  only. The payment-return route never confirms payment. *(Updated
  2026-11-15: the implemented routes are `/workshop-booking/cart` for the
  browser cart and `/workshop-booking/:groupCode/payment-return`; `:bookingCode`
  is the single-booking name and is history. The Magic-Link route is
  `/workshop-booking/access#token`.)*
- Q: How does Booking hand an approved confirmation, resend, or Magic-Link
  rotation delivery to Feature 007 without coupling payment confirmation to
  email delivery? → A: In the same local transaction that accepts the Booking
  business outcome, 003.1 creates an immutable notification handoff reference.
  After commit it publishes an at-least-once reference-only event. Feature 007
  deduplicates that reference, obtains the immutable delivery payload through
  the named Booking facade, and owns provider send/retry logs. A handoff or
  provider failure never reverses Booking, payment, hold, ticket, or Magic-Link
  incident state.

### Session 2026-10-07

#### Approved resolution for cancellation and state scope

The earlier cancellation-deadline and paid-booking cancellation decisions are
superseded. In this feature, `CANCELLED` is used only when a Guest or Member
explicitly releases an active `PENDING_PAYMENT` hold. The hold is released
without refund processing and no QR ticket is issued. Post-confirmation
cancellation, refund, and internal operational cancellation are deferred to
a later feature. The implemented state enum is therefore
`PENDING_PAYMENT`, `CONFIRMED`, `EXPIRED`, and `CANCELLED`; `CHECKED_IN`,
`COMPLETED`, and `NO_SHOW` remain reserved states. **Superseded in part
2026-11-05 (D13/D14):** Booking now also sets `COMPLETED`, post-confirmation
`CANCELLED` and `NO_SHOW`, plus `REFUND_PENDING`/`REFUNDED`, but only on a
003.3 Settlement conclusion (FR-020, FR-024); `CHECKED_IN` stays reserved. The
later Q&A lines in this session that call these states reserved or deferred
are read through this note.

- Q: Booking should use which business and financial states? → A: Service status and financial payment status are separate. The agreed service statuses are `PENDING_PAYMENT`, `CONFIRMED`, `EXPIRED`, `CHECKED_IN`, `COMPLETED`, `CANCELLED`, and `NO_SHOW`; booking financial statuses are `UNPAID`, `DEPOSIT_PAID`, `FULLY_PAID`, `REFUND_PENDING`, and `REFUNDED`. `FAILED` is reserved for `PaymentAttempt`.
- Q: Is email confirmation required before payment? → A: No. The booking does not require email confirmation before payment; after successful payment, the system generates one QR ticket for each purchased participant seat and sends the confirmation notification.
- Q: Who owns the OTP step shown during payment? → A: The Payment Gateway owns OTP or equivalent payment authorization; Workshop Booking does not issue, store, or verify the OTP. It only processes the gateway's authenticated payment result.
- Q: Does the External Registration System integration belong to this feature? → A: No. This feature records or emits the confirmed-booking handoff for a later synchronization feature; external slot deduction, retry and reconciliation are out of scope.
- Superseded clarification: post-confirmation cancellation, cancellation deadlines, refunds, and internal operational cancellation are deferred to a later feature.
- Q: Which lifecycle states are implemented now? → A: This feature manages the booking through `CONFIRMED`, plus `CANCELLED` only for explicit release of an active pre-payment hold. `CHECKED_IN`, `COMPLETED`, and `NO_SHOW` remain domain states for later features and are not implemented in this feature.
- Q: What happens after a failed payment attempt? → A: The booking remains `PENDING_PAYMENT` with financial status `UNPAID` while the hold is active, and the visitor may retry until the hold expires.
- Q: Does cancellation/refund belong to this feature? → A: Post-confirmation cancellation and refund are deferred to a later feature. This feature supports only explicit Guest/Member release of an active `PENDING_PAYMENT` hold, which changes the booking to `CANCELLED` without refund processing.
- Q: Which lookup methods belong to this feature? → A: Guest self-service lookup by booking code plus contact phone and a post-payment email Magic Link are included. In-store Staff/POS QR check-in and manual customer verification are deferred to a later check-in feature. Members use authenticated ownership lookup.
- Q: What proof may a Guest use for self-service lookup? → A: The Guest must provide the booking code and either the normalized contact phone or the normalized contact email captured for that booking.
- Q: When does a post-payment Magic Link expire and how is its delivery value retained? → A: The Magic Link remains valid until the latest required session ends, then expires automatically. Its raw bearer URL may be retained only in the protected notification snapshot for Feature 007 to deliver after the matching handoff through the dedicated `workshopbooking :: notification` named interface; it is removed from that snapshot by the next one-minute cleanup sweep after expiry or revocation. The token hash remains in MagicLinkAccess for lifecycle enforcement. The value is excluded from handoff events, business audit, and application/provider logs.
- Q: How should the existing email-confirmation code be handled? → A: Remove it from the current Workshop Booking flow. Post-payment confirmation notification and Magic Link replace pre-payment email confirmation.
- Q: Must legacy booking data be preserved during state migration? → A: No for the current development/test database; it may be reset and recreated with the new state model. This decision does not authorize resetting production or real customer data.
- Q: Where is a failed payment state recorded? → A: `FAILED` belongs to `PaymentAttempt`; the booking remains `PENDING_PAYMENT` with financial status `UNPAID` while its hold is active and can be retried.
- Q: How should the booking status enum be migrated in the resettable development/test database? → A: Replace the legacy enum with `PENDING_PAYMENT`, `CONFIRMED`, `EXPIRED`, and `CANCELLED` for this feature. `CHECKED_IN`, `COMPLETED`, and `NO_SHOW` remain reserved and are not transitioned here.
- Q: May a Guest look up a pending booking? → A: Yes. A pending lookup is a resume-payment journey with a remaining-hold countdown and no QR ticket; a confirmed lookup is a read-only booking/ticket journey with QR details and no countdown.
- Q: What status applies when a Guest releases an active pending hold? → A: Add `CANCELLED` for an explicit customer release before payment; release the hold immediately and do not issue a QR ticket. This is not post-confirmation cancellation/refund.
- Q: What should the Guest see after releasing a pending hold? → A: The cancelled booking remains viewable without payment or QR actions and offers a new-workshop booking action.
- Q: How is a customer authorized to release a pending hold? → A: A Guest submits the booking code and exactly one stored contact proof (email or phone); a logged-in Member submits no contact proof and Booking verifies authenticated Member ownership. Both provide a required audit reason; contact proof is never copied into audit.
- Q: May a Member retry payment for a pending booking? → A: Yes. An authenticated Member may resume or retry payment for a booking owned by that Member; the state-specific projection is the same as for a Guest.
- Q: Which contact fields are required when creating a booking? → A: Guests must provide both email and phone. Members receive both fields auto-filled from their profile and may edit them when booking for another person; the booking stores the submitted contact snapshot.
- Q: Who receives the post-payment Magic Link? → A: Both Guest and Member bookings send the Magic Link to the submitted contact email snapshot, including when a Member books for another person.
- Q: How are tickets issued for a multi-participant booking? → A: One booking has one aggregate invoice and one deposit payment, but successful confirmation issues exactly `participant_count` independent QR tickets. Until a later participant-registration feature exists, the submitted booking contact receives the ticket set and may distribute it to the group. **Superseded 2026-11-12 by FR-030 (one ticket booking per person under a booking group, each with its own folio) and FR-041 (optional per-ticket recipient email); the buyer still receives every ticket by default.**
- Q: Does V1 collect an identity or contact method for every ticket holder? → A: No. V1 uses `BOOKING_CONTACT_RECEIVES_ALL_TICKETS`: it collects only the booking contact and `participant_count`, then delivers the full ticket set and Magic Link to that contact. Each ticket is independently usable at later check-in but is not assigned to a participant identity. `EACH_PARTICIPANT_RECEIVES_TICKET`, participant email delivery/claim, and ticket-transfer workflows are explicitly deferred to a separate feature.
- Q: What should the confirmation email contain? → A: It contains the complete QR Check-in ticket set directly and a Magic Link to the read-only booking details.
- Q: What should the QR Check-in payload contain? → A: It contains only a signed opaque token/reference; it contains no PII, payment data, raw Magic Link token, or other sensitive payload.
- Q: How is a later Staff check-in performed when QR scan is unavailable? → A: QR is the primary ticket credential; an individual `ticket_code` is the manual fallback. A `booking_code` only retrieves the booking/ticket set and cannot itself check in an unspecified ticket. Any future override must select a remaining ticket and be audited.
- Q: Who may perform a later ticket check-in or override? → A: Staff may perform normal QR/`ticket_code` check-in under `workshop.checkin`. Only Manager or specially authorized Staff with `workshop.checkin.override` may override a ticket exception; the override needs a reason and audit evidence. This is a later check-in feature, not a transition implemented by feature 002.
- Q: When may a later ticket check-in occur? → A: Each session has a Manager-configurable check-in window. Normal Staff check-in is allowed only within that window; an outside-window check-in needs authorized override and audit evidence. This is configuration for a later check-in feature, not a transition implemented by feature 002.
- Q: How are later no-shows recorded? → A: The system does not mark a ticket `NO_SHOW` automatically when the check-in window closes. Staff/Manager finalize attendance after the session; remaining unchecked tickets become `NO_SHOW` (superseded 2026-11-05, D13: the booking becomes `COMPLETED` only when its folio is `FINALIZED`, or `NO_SHOW` when every ticket is a final no-show; 003.1 sets it on the 003.3 conclusion). Any correction after finalization requires Manager-authorized audit. This is a later attendance feature, not a transition implemented by feature 002.
- Q: When does the QR Check-in ticket expire? → A: It remains valid until the associated workshop ends and may be revoked when required.
- Q: What happens to the QR when a confirmation email is resent? → A: Reuse the same active ticket set; resending email does not create, revoke or rotate any ticket.
- Q: Who may request a confirmation email resend? → A: Guest and Member use
  their respective lookup or ownership proof. Staff assigned to the booking
  branch and any active Manager globally may resend; operational sends
  are audited.
- Q: What happens if confirmation email delivery fails after payment? → A: The booking remains `CONFIRMED`; the system stores a notification retry intent and retries automatically. Email delivery is not a condition for booking confirmation.
- Q: How should automatic confirmation-email retry stop? → A: Retry at most
  three times with backoff, then mark the notification for follow-up by Staff
  assigned to the booking branch or any active Manager globally.

### Session 2026-10-25

#### Approved resolution for V1 participant pricing

**Decision owner: Hồ Hoàng Quốc.** 003.1 V1 supports `PER_PERSON` pricing only.
The frozen total for a booking item is its selected `participant_count` multiplied
by the package's frozen price per participant. A participant is one purchased
seat and receives one independent ticket after valid payment confirmation.

- Q: Does V1 retain `BASE_PLUS_EXTRA` or a selectable pricing model? → A: No.
  `BASE_PLUS_EXTRA`, `base_price`, included-participant counts, extra-person
  prices, and a `pricing_model` selection are out of scope for V1.
- Q: How is a two-session package such as Wax Casting priced? → A: Its displayed
  per-participant package price covers every required session. For four
  participants, the total is four times that price; the booking holds four
  participant seats in each required session and issues four tickets after a
  valid payment confirmation.
- Q: Is a rare co-maker request an online material add-on? → A: No. A material
  add-on does not create a participant, ticket, or capacity commitment. A rare
  request for several people to make one physical item is handled manually by
  Staff outside the V1 customer booking flow.
- Q: Does V1 provide a cart for unrelated workshop packages? → A: No. One
  booking purchases one package/course only. **Superseded 2026-11-12 by
  FR-030–FR-031 (multi-ticket cart).** A package may contain one or more
  required sessions; a Wax Casting two-session package is one purchase, not two
  cart items or two independent bookings.
- Q: Which packages are available through an OTA in V1? → A: Only basic ring
  packages completed in one session. The two-session Wax Casting package is
  direct-Mland only; OTA does not select, hold, or sell its session pair.
- Q: How does a direct-Mland Wax Casting booking select its two sessions? → A:
  The customer selects exactly two distinct published, customer-selectable
  workshop sessions. Sessions use the same common slot concept as other
  workshop packages; the earlier session is automatically treated as session 1
  and the later session as session 2. Both capacity holds succeed or the booking
  is not created.
- Q: How does a customer discover selectable workshop sessions before booking?
  → A: The public session-discovery query is scoped by one selected package,
  one branch, and a requested `from`/`to` time range. It returns only the
  customer-safe sale-eligibility snapshot supplied by 003.2; selecting two
  sessions for Wax Casting may use the same range or later range queries.
- Q: How are QR tickets issued for a confirmed Wax Casting booking? → A: Each
  participant receives one independent QR ticket that is valid for both selected
  Wax Casting sessions. Later attendance is recorded separately for each
  ticket/session pair; this feature does not implement check-in.
- Q: May the two selected Wax Casting sessions belong to different branches? →
  A: No. In V1, both selected sessions must belong to the same branch.
- Q: What separation applies between the two selected Wax Casting sessions? →
  A: They must have at least two Monday–Friday local dates strictly between them;
  Saturday and Sunday are ignored. This is independent of slot/time, so Monday
  16:00–19:00 to Thursday 09:30–12:00 is valid. Operations is authoritative;
  Booking only shows the rule and submits the selection.
- Q: With Wax Casting, may a customer combine any two sessions at booking? → A:
  No. The customer may select any two published, customer-selectable common
  workshop sessions only when the same-location, chronological and approved
  foundry-working-date rule all pass. V1 has no Wax-Casting-only slot type or
  preconfigured session-pair/cohort requirement.
- Q: Must the same physical person attend both sessions under one Wax Casting
  ticket? → A: No. In V1, a ticket reserves one seat in both sessions but is
  not identity-bound or verified against a physical attendee. The booking
  contact receives and is responsible for distributing the ticket set.
- Q: When different packages select the same workshop session, do they
  share its capacity pool? → A: Yes. Each participant seat reserved by either
  package consumes one place from the same configured session capacity.
- Q: How is a 50% deposit handled if the post-promotion booking amount is odd
  VND? → A: The frozen deposit is `ceil(post_promotion_amount / 2)` in whole
  VND and the frozen remaining amount is `post_promotion_amount − deposit`.
  Price, voucher, and points may produce an odd post-promotion amount; no value
  is discarded or recalculated after confirmation.
- Q: What maximum gap applies between two selected Wax Casting sessions? → A:
  No independent maximum-gap rule exists. The pair must have at least two
  intervening foundry-working dates under the Operations-owned calendar rule.

- Q: When is signed QueryDR used if a valid IPN has not been processed? → A:
  V1 runs a bounded automatic QueryDR recovery while the payment hold remains
  active and only for an attempt without a terminal IPN outcome. A QueryDR
  success still passes all normal booking, amount, currency, signature,
  idempotency and capacity-commit validation; browser return is never evidence.

- Q: Which VNPAY signature policy applies in V1? → A: V1 accepts only the
  approved VNPAY HMAC-SHA512 checksum configuration. `paymentintegration`
  verifies the checksum before it dispatches evidence to any booking or capacity
  processing; missing or invalid checksum is rejected and cannot confirm a
  booking.

- Q: How are duplicate and out-of-order valid payment results handled? → A:
  An accepted success is terminal. Repeated IPN/QueryDR success is acknowledged
  idempotently without another settlement, capacity commit or ticket delivery;
  a failure result arriving later cannot downgrade the confirmed booking and is
  retained only as safe payment-attempt evidence.

- Q: What payment evidence is retained for idempotency and reconciliation? → A:
  Store only the redacted minimum: merchant booking/payment reference, VNPAY
  transaction reference/number when supplied, amount, currency, outcome/status
  codes, provider/received time and correlation/idempotency evidence. Do not
  retain raw IPN/QueryDR payload, checksum or signing secret.

### Session 2026-10-25 (continued)

- Q: How do 003.1, 003.2, and 003.3 interact for booking-critical work? → A:
  Each owning feature exposes its own synchronous, in-process facade and
  explicit boundary types. Reserve, commit, release, settlement-readiness,
  required-session replacement, ticket cancellation (003.2 FR-010aa, 2026-11-15), booking financial
  projection, and `FULLY_PAID` conclusion use those facades because their
  caller needs an immediate all-or-none answer. Events occur only after the
  local transaction commits for notification, OTA, or other downstream work;
  they never decide booking confirmation or capacity. No caller accesses another
  feature's controller, HTTP DTO, entity, repository, or internal service.
- Q: How granular is the inter-feature facade surface? → A: V1 exposes one
  owner-specific facade per feature: `WorkshopOperationsFacade` (003.2),
  `WorkshopBookingFacade` (003.1), and `WorkshopSettlementFacade` (003.3).
  Each facade has explicit immutable command/query boundary types; it is not a
  shared `WorkshopManagementFacade` and does not expose split repository-like
  facades for every internal concern.
- Q: How are repeated inter-feature commands made safe? → A: Every command with
  a business side effect carries a caller-supplied opaque `operationReference`
  that identifies exactly one business action. A retry uses the same reference
  and semantically identical command; the owner returns the original outcome.
  Reusing a reference with different command content is rejected safely.
  Correlation reference remains available for trace/audit and is not a substitute
  for idempotency.
- Q: How do facades report a business refusal? → A: Each command returns an
  immutable typed outcome. `ACCEPTED` represents the completed all-or-none
  business result; `REJECTED` carries an approved safe reason such as
  `INSUFFICIENT_CAPACITY`, `SALE_NOT_ELIGIBLE`, `HOLD_EXPIRED`, `NOT_READY`, or
  `INVALID_REPLACEMENT`. Exceptions are reserved for unexpected technical
  failure and must not be used to encode normal business refusals.
- Q: Which inter-feature operations are public in V1? → A: Only the minimum
  owner operations in the shared
  [003 internal facade contract](../contracts/workshop-interfeature-facades.md)
  are public: Operations owns eligibility, hold, ticket-projection, settlement-
  readiness, replacement, refund-consequence and cancellation-completion;
  Booking owns confirmed-financial projection, final-balance conclusion and
  ticket redelivery; Settlement owns cancellation-handoff creation/resolution.
  Any other cross-feature access is prohibited until separately approved.

- Q: When should bounded automatic QueryDR recovery run during the payment
  hold? → A: For a payment attempt without a terminal IPN outcome, query at
  minutes 8 and 9 from hold creation, while the hold remains active. If the
  first result is pending or unknown, the second query is the final check
  before expiry. It never runs after hold expiry and never treats browser
  return as payment evidence.

### Session 2026-10-31

- Q: Do the pending-payment hold and its payment link have separate deadlines?
  → A: No. They share the same absolute deadline, at most 10 minutes after
  hold creation. The payment attempt and VNPay `vnp_ExpireDate` use the stored
  `holdExpiresAt`; creating or retrying a payment attempt never extends it.
  **Superseded 2026-11-12 by FR-032:** hold 12 minutes, link expires 2 minutes
  earlier (minute 10).
- Q: When should QueryDR run under the shared 10-minute deadline? → A: For an
  attempt without a terminal IPN outcome, run at minutes 8 and 9 from hold
  creation. **Superseded 2026-11-12 by FR-032:** minutes 10 and 11. Pending/unknown results do not extend the hold. Late verified
  payment evidence after expiry does not confirm a booking whose capacity has
  been released and requires operational follow-up.

- Q: How does Booking become `FULLY_PAID` after final settlement? → A: 003.3
  sends 003.1 only an idempotent semantic conclusion that the booking's final
  balance is resolved, with a safe correlation/reference. 003.1, as the Booking
  owner, changes its financial status to `FULLY_PAID` exactly once. It receives
  no raw VNPay payload or final-payment detail and does not verify final payment
  or calculate final balance. 003.3 emits this conclusion only after signed,
  matching evidence verifies that the complete final balance was paid. There is
  no deferred-payment resolution path. *(Updated 2026-11-15: for a group the
  conclusion is per ticket, `recordTicketFinalBalanceResolved`, sent when the
  ticket folio is `FINALIZED` (FR-050). "No deferred-payment path" means no
  credit or invoice-later exception; a group below the VNPay minimum is a
  different, allowed case: its tickets are `DEFERRED_BELOW_VNPAY_MINIMUM`
  (FR-036) and the amount is paid at the counter at checkout.)*

- Q: Should the post-payment Magic Link be reusable or single-use? → A:
  Reusable until the associated workshop/package ends or the link is revoked.
  It grants only read-only access to that booking and its ticket set; it never
  authenticates a Member or grants Member account access.

- Q: What happens to an active Magic Link when the post-payment booking
  confirmation email is resent? → A: Resend reuses the existing active Magic
  Link. Revocation or rotation is a separate authorized incident-response
  action; resending neither creates another active link nor changes QR tickets.

- Q: How can a booking contact recover booking access after losing access to
  the submitted email? → A: Use Guest lookup with the booking code and stored
  contact phone to open the same read-only booking/ticket view. V1 neither
  changes the contact email automatically nor sends a Magic Link to a new email.

- Q: Is a valid Magic Link alone sufficient to open the allowed booking and
  ticket projection? → A: Yes. It is a bearer credential for that read-only
  projection until expiry or revocation, not Member authentication. The booking
  contact may forward it; suspected exposure is handled by authorized revoke or
  rotation rather than another proof on every use.

- Q: What is the minimum data visible through a valid Magic Link? → A: Booking
  code, booking/deposit status, package, branch, required-session schedule,
  participant count, and QR tickets/ticket codes only. It excludes contact
  email/phone, VNPay reference, detailed monetary amounts, Staff, attendance,
  and audit evidence.

- Q: Who may resend a post-payment booking confirmation email in V1? → A:
  Guest and Member use their existing self-service proof. Staff assigned to the
  booking branch and any active Manager globally may resend it with
  audit evidence. Resend does not change the booking, payment, ticket set,
  contact email, or active Magic Link.

- Q: Does V1 include internal Magic Link incident handling? → A: Yes. V1
  includes both revoke and rotate for a suspected exposed Magic Link. Rotate
  revokes the existing link and creates a replacement link for the submitted
  booking-contact email; it does not change the booking, payment, ticket set,
  contact email, or capacity.

- Q: Who may revoke or rotate a Magic Link in V1? → A: Any active Manager
  globally, regardless of booking branch. Staff may resend a confirmation email but
  may not revoke or rotate its Magic Link; the `ADMIN` role alone does
  not grant booking-incident authority.

- Q: Do Magic Link revoke and rotate require a reason and audit evidence? → A:
  Yes. Manager supplies a reason; audit records actor reference, booking code,
  branch, action, reason, outcome, and correlation reference. It does not
  retain a raw Magic Link, token, or QR payload.

- Q: Who handles a signed VNPay success received after hold expiry in V1? → A:
  Any active Manager globally may view the safe evidence
  and record or escalate follow-up. The Manager may not confirm or reactivate
  the booking, restore hold/capacity, issue tickets, or create a payment link.
  **Superseded 2026-11-12 by FR-040:** automatic re-confirmation under five
  conditions, otherwise Manager manual confirmation (limited) or bank refund.
  Refund, reschedule, and final settlement remain in 003.3.

- Q: What happens if an internal actor is locked, inactive, lacks required action authorization,
  or loses booking-branch scope before the action is submitted? → A: Server
  rechecks authorization at action time, denies without side effects, returns a
  safe error, and records a minimal denied-attempt audit for sensitive internal
  booking actions.

- Q: How are resend booking-confirmation rate limits defined in V1? → A:
  Server-enforced rolling limits are configurable and separate: Guest/Member
  self-service allows at most 3 accepted resends per booking in one hour; Staff/
  Manager internal resend allows at most 5 accepted resends per booking in 15
  minutes. *(Superseded 2026-12-01: 10 per hour and 10 per 15 minutes, FR-014e.)* A rejected request sends no email and creates no ticket or Magic Link;
  it returns a safe error.

- Q: After a Manager rotates a Magic Link because of suspected exposure, does
  the system immediately send the replacement to the booking-contact email? →
  A: Yes. Rotation revokes the old link, creates a replacement, and queues its
  immediate delivery to the submitted booking-contact email. A delivery failure
  does not restore the old link; notification retry and Guest booking-code plus
  stored-phone recovery remain available.

- Q: Which resend and late-payment follow-up actions require audit evidence in
  V1? → A: Every internal resend, Magic Link revoke/rotate, and Manager
  late-payment follow-up is audited; self-service resend creates minimal audit
  evidence. An audit holds only actor type or identity reference when available,
  booking code, applicable branch, action, outcome, correlation reference, and
  timestamp. It excludes contact proof, raw Magic Link, QR, and token material.
  Notification delivery attempts and retries are separate operational logs, not
  business audit evidence.

- Q: When a customer opens a booking Magic Link, how does the React client pass
  the bearer value and retain the resulting access? → A: The email opens a React
  booking route with the opaque value in the URL fragment. React immediately
  sends it by HTTPS POST to obtain the read-only projection, clears the fragment,
  and retains only that projection in memory. Each later link opening exchanges
  again; expired or revoked access offers Guest booking-code plus stored-phone
  recovery. This creates no Member login, shared session, cookie, or persistent
  client credential storage.

- Q: Which environments may reset legacy booking data during the 003.1 rollout?
  → A: Only development/test environments with no booking or customer data that
  must be retained may reset after preflight. Staging, production, or any
  environment holding booking/customer data must use an append-only preservation
  migration, upgrade test, and recovery/rollback plan.

- Q: How does 003.1 obtain booking-critical capacity outcomes from 003.2? →
  A: Through the exposed synchronous 003.2 boundary for sale eligibility,
  reserve, commit, release, and the delivery-safe ticket/session-entitlement
  projection. Events are permitted only after local confirmation for
  non-critical notification or downstream handoff; they do not decide capacity
  or booking confirmation.

## User Scenarios & Testing

### User Story 1 - Discover a workshop package (Priority: P1)

As a Guest or Member, I want to browse published workshop packages and view a
package's details so that I can decide what workshop to book.

**Why this priority**: A customer cannot begin a booking without a valid,
published package and its current price and participation information.

**Independent Test**: A visitor can browse available published packages, open one
package, and see enough information to decide whether to continue to booking.

**Acceptance Scenarios**:

1. **Given** published packages exist, **When** the visitor browses workshops,
   **Then** the system displays only packages available for customer selection.
2. **Given** a package is selected, **When** the visitor opens its details,
   **Then** the system displays its description, price, participant constraints,
   supported design/material information, and available booking entry point.
3. **Given** a package is unpublished or unavailable, **When** the visitor tries
   to open it, **Then** the system does not allow a new booking from that package.

---

### User Story 2 - Create a pending workshop booking (Priority: P1)

*(Superseded for direct bookings 2026-11-13 by FR-030/FR-032/FR-044 and User Stories 5-6: one cart creates a booking group with a 12-minute hold and per-ticket collection, not one booking with a 10-minute hold and a deposit. Kept as history.)*

As a Guest or Member, I want to select a package/course and participant count
so that the system can prepare my deposit payment and reserve every session
required by that package.

**Why this priority**: Creating a valid pending booking is the core value of the
feature and provides the transaction context for payment.

**Independent Test**: A visitor can select an available package/course, submit
valid booking-contact details and a participant count, and receive a pending
booking with an exact deposit amount and temporary capacity hold in every
required session.

**Acceptance Scenarios**:

1. **Given** a published package/course and every required session has
   configured remaining capacity, **When** the visitor submits valid booking
   details, **Then** the system creates one payment-pending booking and package
   invoice.
2. **Given** a Member has verified profile details, **When** the Member confirms
   them for the booking, **Then** the system uses the applicable profile data
   without requiring duplicate entry.
3. **Given** the visitor is a Guest, **When** required booking-contact details or
   participant count are missing or invalid, **Then** the system identifies the
   fields to correct and creates no booking.
4. **Given** the visitor is a Member, **When** the booking form opens, **Then**
   email and phone are auto-filled from the Member profile and remain editable
   for booking on behalf of another person.
5. **Given** the requested participant count exceeds remaining capacity, **When**
   the visitor submits the booking, **Then** the system rejects it and asks the
   visitor to choose another session or reduce the participant count.

---

### User Story 3 - Pay the workshop deposit (Priority: P1)

*(Superseded for direct bookings 2026-11-12/13 by FR-032, FR-035, FR-036, FR-040 and FR-044 and User Story 6: the booking-time amount is the per-ticket collection of the group, not `ceil(post/2)`, and a late payment is reviewed per FR-040. Kept as history.)*

As a Guest or Member, I want to pay the required workshop deposit so that my
booking is confirmed and I receive a booking reference and check-in ticket.
Paying the full amount at booking time is not offered; the remaining amount and
any add-ons are collected at checkout (003.3).

**Why this priority**: Payment confirmation is the business transition from a
temporary pending booking to a confirmed booking.

**Independent Test**: A pending booking can be paid through the configured
payment flow and becomes confirmed only after a valid, signed, non-duplicate
payment confirmation is received.

**Acceptance Scenarios**:

1. **Given** a pending booking with an active capacity hold, **When** the visitor
   starts payment, **Then** the system requests exactly the frozen deposit
   `ceil(postPromotionAmount / 2)` for the selected participant seats.
2. **Given** a valid signed, non-duplicate payment confirmation for the frozen
   deposit with the expected booking reference, **When** the system receives
   it within the allowed window, **Then** it records one deposit transaction,
   sets payment status to `DEPOSIT_PAID`, confirms the booking, issues one
   independent QR ticket for every purchased participant seat, and emits
   `WORKSHOP_DEPOSIT_ACCEPTED`.
3. **Given** payment authorization fails or the visitor cancels at the payment
   gateway while the hold is active, **When** the visitor retries payment,
   **Then** the system keeps the booking `PENDING_PAYMENT` with financial status
   `UNPAID` until success or hold expiry.
4. **Given** a browser return redirect without an approved signed confirmation,
   **When** the system receives the redirect, **Then** it does not confirm the
   booking.
5. **Given** a duplicate payment event, **When** the system receives it, **Then**
   it does not create a second transaction or change the settled result.
6. **Given** payment is invalid, failed, pending, or expired, **When** the result
   is processed, **Then** the booking remains unconfirmed and the temporary hold
   is released when its expiry is reached.

---

### User Story 4 - Look up a booking (Priority: P2)

*(Superseded for direct bookings 2026-11-13 by FR-044 and FR-047–FR-049 and User Story 7: lookup is by booking group code. Kept as history.)*

As a Guest or Member, I want to look up my booking so that I can review its
status, workshop information, payment state, and check-in ticket.

**Why this priority**: Lookup provides recovery and confidence after booking or
payment, especially for Guests who do not have Member history.

**Independent Test**: A visitor with valid lookup information can retrieve the
appropriate booking summary without exposing another customer's booking.

**Acceptance Scenarios**:

1. **Given** a valid booking lookup request, **When** the visitor submits it,
   **Then** the system displays the booking status, package, schedule, participant
   summary, payment state, and available ticket information.
2. **Given** lookup information does not identify a booking, **When** the visitor
   submits it, **Then** the system returns a safe not-found outcome without
   revealing whether another booking exists.
3. **Given** a confirmed booking has participant QR tickets, **When** the visitor
   views the booking, **Then** exactly one ticket per purchased participant seat
   is available for later individual check-in.
4. **Given** a Guest has a confirmed booking, **When** the Guest submits the
   booking code and either the contact phone or contact email used during
   booking, **Then** the system
   displays the authorized booking details, branch, session status, and ticket set.
5. **Given** a confirmation email contains a valid Magic Link, **When** the Guest
   opens it, **Then** the system displays the authorized booking details without
   requiring manual lookup input.
6. **Given** a Member is authenticated, **When** the Member opens booking history
   or a booking code belonging to the Member, **Then** the system verifies
   ownership and displays only that Member's booking.
7. **Given** a Guest looks up a `PENDING_PAYMENT` booking before hold expiry,
   **When** the booking details are displayed, **Then** the system shows the
   remaining hold countdown and a resume-payment action, but does not show a QR
   check-in ticket.
8. **Given** a Guest looks up a `CONFIRMED` booking, **When** the booking details
   are displayed, **Then** the system shows the ticket set and booking/branch
   details without a payment countdown.

> **US2–US4 superseded for direct bookings (2026-11-13, FR-044):** they are kept
> for history and are restated for booking groups by US5–US9 below.

---

### User Story 5 - Quote a cart (Priority: P1) *(added 2026-11-14 from FR-030–FR-037, FR-045, FR-052a)*

As a Guest or Member, I want to quote one or more package lines so that I see
each ticket's price, discount and booking-time payment before anything is held.

**Independent Test**: A one-line ("Đặt ngay") or multi-line ("Thêm vào giỏ")
cart returns a quote with per-ticket figures and holds no capacity or benefit.

**Acceptance Scenarios**:

1. **Given** a cart of one or more lines, **When** the customer requests a
   quote, **Then** the quote shows, per ticket, the price, discount allocation,
   final price, booking-time collection and its kind, and the group payment
   mode, and holds no capacity, voucher or points (FR-030, FR-035, FR-036).
2. **Given** an automatic workshop discount applies to the cart, **When** a
   Guest or a Member without a voucher requests a quote, **Then** the discount
   is allocated per ticket by largest remainder and the quote reports it as the
   applied programme (FR-033, FR-052a; 006 FR-044).
3. **Given** a Member selects a voucher, **When** the quote is computed,
   **Then** the voucher is the one programme applied, its discount goes only to
   in-scope tickets capped at each ticket's price, and points apply after it
   within the recorded FE-06 cap (FR-033, FR-034).
4. **Given** a Guest asks for a voucher or points, **When** the quote is
   requested, **Then** it is refused, because workshop vouchers and points are
   Member-only (FR-052a).
5. **Given** the group collection is 0, 1–4,999 or at least 5,000 VND, **When**
   the quote is computed, **Then** the group is respectively confirmed
   internally, deferred to checkout with every ticket's collection set to 0, or
   paid by one VNPay payment; no amount is raised or waived (FR-036).
6. **Given** the quote is shown, **When** the customer reviews it, **Then** each
   ticket is labelled "Thanh toán toàn bộ", "Cọc", "Miễn phí" or "Thanh toán tại
   quầy" with the non-refundable notice, or the deferred-group wording (FR-037).

---

### User Story 6 - Hold and pay a booking group (Priority: P1) *(added 2026-11-14 from FR-031, FR-032, FR-036, FR-038, FR-039)*

As a buyer, I want to confirm my cart and pay once for the whole group so that
every ticket is confirmed together.

**Independent Test**: Confirming a quote holds every line or none, a verified
group payment confirms every ticket once, and expiry releases the whole group.

**Acceptance Scenarios**:

1. **Given** a valid quote, **When** the buyer confirms it and one line lacks
   capacity or eligibility, **Then** nothing is held, the failing lines are
   reported and the cart stays editable (FR-031).
2. **Given** every line can be held, **When** the buyer confirms, **Then** one
   group with one ticket booking per person is created with one hold ending 12
   minutes later, and the customer sees only the 10-minute payment countdown
   followed by an "awaiting result" message (`helper.awaitingResult`) until the hold ends (FR-032).
3. **Given** a `VNPAY` group, **When** verified VNPay evidence for the group
   amount arrives before the hold ends, **Then** every hold is committed, the
   Loyalty benefits are settled once, each ticket gets its QR, the group Magic
   Link is issued and one confirmation per ticket is published so 003.3 opens
   one folio per ticket (FR-038).
4. **Given** a 0 VND or deferred group, **When** it is confirmed, **Then** it is
   confirmed internally without VNPay (FR-036, FR-038).
5. **Given** a paid group containing free tickets, **When** payment has not yet
   been verified, **Then** the free tickets are not confirmed early or split off
   (FR-038).
6. **Given** a replayed confirmation or retried payment, **When** it is
   processed, **Then** no ticket, capacity or benefit is used twice and the hold
   is never extended (FR-032, FR-038).
7. **Given** the hold expires without verified payment, **When** expiry runs,
   **Then** the whole group is released, free tickets included, and held
   benefits are released (FR-039).
8. *(added 2026-11-15, CHK013)* **Given** verified VNPay evidence for a
   `PENDING_PAYMENT` group arrives before the hold ends, **When** committing
   the holds (003.2) or settling the benefits (006) fails, **Then** the
   evidence is recorded durably, the group stays `PENDING_PAYMENT`, its seats,
   voucher and points are not released, and the confirmation is retried
   idempotently while the hold is active; if it still cannot be confirmed at
   `holdExpiresAt`, the evidence enters the late-payment review (FR-038,
   FR-039, FR-040).

---

### User Story 7 - Recover and look up a booking group (Priority: P2) *(added 2026-11-14 from FR-042, FR-047–FR-049)*

As a buyer, I want to find my group again so that I can see every ticket,
resume or release a pending hold, and resend my confirmation.

**Independent Test**: The owning Member, a Guest with one stored contact value,
or a valid group Magic Link reads only that group's projection.

**Acceptance Scenarios**:

1. **Given** a Guest with the group code and exactly one stored contact value,
   **When** the Guest looks the group up, **Then** the group projection is
   shown; a wrong value returns a safe outcome that never says which part
   failed (FR-048).
2. **Given** an authenticated Member, **When** the Member opens the group list
   or one of their groups, **Then** at most 30 own groups are listed newest
   first, an expired group only within 24 hours of `holdExpiresAt`, and another
   Member's group is not shown (FR-048).
3. **Given** a valid group Magic Link, **When** it is exchanged, **Then** the
   same read-only group projection is shown; a ticket recipient's QR email gives
   no group view (FR-048).
4. **Given** a projection for the buyer, **When** it is displayed, **Then** each
   ticket shows package, schedule, final price, collected amount, collection
   kind, remaining balance, status, attendance and masked recipient, the QR only
   for the buyer, and `ticketReference` only for the owning Member (FR-042,
   FR-049).
5. **Given** a pending group with no payment attempt, **When** the Guest (with
   proof) or owning Member releases it with a reason, **Then** every line's hold
   is released; **Given** a live (`INITIATED`/`PENDING`) payment attempt exists, **Then** release is refused
   and the hold ends by expiry; **Given** every attempt is `FAILED` or `EXPIRED`, **Then** release is accepted (FR-048, FR-032).
6. **Given** a confirmed group, **When** an authorized actor requests a resend,
   **Then** the buyer confirmation is sent again to the stored contact email
   only, within the resend limits (FR-048).

---

### User Story 8 - Send a ticket to a recipient (Priority: P2) *(added 2026-11-14 from FR-041)*

As a buyer, I want to send a ticket to the person who will attend so that they
can check in with their own QR.

**Independent Test**: A recipient change by the buyer revokes the old QR and
issues a new one; a non-buyer cannot change it.

**Acceptance Scenarios**:

1. **Given** a confirmed ticket, **When** the buyer sets a new recipient email,
   **Then** the old QR is revoked immediately and a new QR is sent to the new
   email; the audit masks both emails.
2. ~~**Given** the same recipient email, **When** the buyer resends, **Then** the
   QR is kept.~~ *(Superseded 2026-11-30, FR-041e)* **Given** a ticket sent to a
   recipient, **When** the buyer presses "Gửi lại" (Guest after OTP), **Then**
   the same QR is sent again to the current recipient, nothing is counted, and
   a second resend within 60 seconds is refused with
   `RECIPIENT_RESEND_TOO_SOON`.
3. ~~**Given** a ticket that is checked in, or that already had 3 online
   recipient changes (the first send counts since 2026-11-30), **When** a
   further online send to a new person is requested, **Then** it is refused;
   more changes need Staff at the shop. Resend and revoke stay available.~~
   *(Rewritten 2026-12-09 to match FR-041e/FR-041f, which split these into two
   different outcomes; code already follows FR-041e/FR-041f.)* **Given** a
   ticket that is checked in, **When** a further online send to a new person,
   a resend or a revoke is requested, **Then** every one of them is refused
   (`TICKET_ALREADY_CHECKED_IN`); only Staff at the shop can act further.
   **Given** a ticket that is not checked in but already had 3 online
   deliveries (the first send counts since 2026-11-30), **When** a further
   online send to a new person is requested, **Then** it is refused; more
   changes need Staff at the shop; resend and revoke, which never count, stay
   available.
4. **Given** a recipient (not the buyer), **When** the recipient asks to change
   the ticket, **Then** the change is refused online and must go through the
   buyer or the shop; only the buyer, or Staff or a Manager after verifying the
   buyer (Staff within its location and session-assignment scope, a Manager
   globally, FR-041, FR-048), may change it. *(Manager added 2026-11-15,
   CHK028; the earlier "only the buyer, or Staff after verifying the buyer" is
   superseded.)*

*Scenarios 5–9 added 2026-11-30 (FR-041b–FR-041g, FR-049 Q2):*

5. **Given** a confirmed ticket with no recipient, **When** the buyer sends it
   to another email, **Then** the QR of the buyer confirmation email stops
   working, the recipient gets a new QR, one online delivery is counted
   (2 remain) and the buyer's view shows "Đã gửi vé cho a***@…" with no QR.
6. **Given** the email field, **When** the buyer leaves it with the current
   recipient's email or the buyer email, **Then** "Gửi vé" and "Gửi mã xác
   minh" are disabled with a message (the current holder; or "vé đang là của
   bạn" when unsent; or "dùng Thu hồi vé" when sent), and a `PUT` sent anyway is
   refused with `RECIPIENT_UNCHANGED` or `RECIPIENT_IS_BUYER`.
7. **Given** a ticket sent to a recipient and not checked in, **When** the
   buyer confirms "Thu hồi vé" (Guest after OTP), **Then** the recipient's QR
   stops working, the revoked person is emailed, the ticket returns to
   "Người đặt (bạn)" with a new QR shown to the buyer, and the count is
   unchanged.
8. **Given** a ticket with no online delivery left, **When** the buyer revokes
   it, **Then** the revoke succeeds, and a later online send to anyone
   (including the revoked person) is refused with
   `RECIPIENT_CHANGE_LIMIT_REACHED`; only the shop can send it.
9. **Given** Staff in scope or a Manager with the buyer's OTP reference and a
   reason, **When** they send, change, resend or revoke at the shop, **Then**
   nothing is counted, it works after the online limit, and a resend within 60
   seconds is still refused.

---

### User Story 9 - Review a late payment (Priority: P2) *(added 2026-11-14 from FR-040, FR-040a)*

As the business, I want money that arrives after the hold expired to end in a
confirmed group or a refund so that no payment is lost or left unanswered.

**Independent Test**: Late signed evidence either re-confirms the group
automatically when every condition holds or enters the Manager queue with a
deadline.

**Acceptance Scenarios**:

1. **Given** signed evidence for an expired group and all five FR-040
   conditions hold, **When** it is processed, **Then** the group is
   re-confirmed as a new acceptance, all or none, audited as
   `LATE_PAYMENT_RECONFIRMED`, and IPN plus QueryDR for the same payment
   re-confirm it only once.
2. **Given** any condition fails, **When** the evidence is processed, **Then**
   the evidence and failed conditions are recorded, the payer is emailed that
   the payment arrived late with the deadline, and Managers are alerted at once
   with the queue ordered by earliest session start (FR-040a).
3. **Given** only condition 4 or 5 failed and conditions 1–3 hold at decision
   time, **When** a Manager confirms because the buyer still wants to attend,
   **Then** the group is confirmed; otherwise the Manager opens a 100% bank
   refund under 003.3, and money is never moved to a new booking.
4. **Given** a review waiting for a Manager, **When** its deadline is reached
   (24 hours after the evidence, or the start of the group's earliest session
   if that is sooner), **Then** the buyer has already received the confirmation email or the refund-account
   request email; a "being processed" message does not count (FR-040a).

### Edge Cases

- A package becomes unpublished or unavailable while a visitor is completing a
  booking; the system must revalidate it before creating the booking.
- A required session has no configured capacity; the package cannot accept a
  booking.
- A Wax Casting customer selects the same session twice, or one of the two
  selected sessions becomes unavailable: the system rejects the selection and
  creates neither a pending booking nor a partial capacity hold.
- A Wax Casting customer selects sessions from different branches: the system
  rejects the selection and creates neither a pending booking nor a partial
  capacity hold.
- A Wax Casting customer selects a pair that does not have at least two
  intervening Monday–Friday local dates: Operations rejects the selection and
  creates neither a pending booking nor a partial capacity hold. Booking and the
  frontend must surface the safe refusal rather than calculate an alternate
  slot-gap rule.
- Capacity is consumed concurrently by another booking; the system must not
  create a booking that exceeds the configured capacity.
- The visitor abandons or cancels before submission; no booking, invoice, or
  capacity hold is created.
- Booking creation fails after validation; no incomplete customer-facing booking
  is left behind.
- The payment link and capacity hold share the same deadline at most 10 minutes
  after hold creation; late confirmation must not confirm a booking after its
  capacity has been released. *(Superseded 2026-11-12 by FR-032: the group hold
  is 12 minutes and the payment link expires 2 minutes earlier, a 10-minute
  window; and by FR-040/FR-040a: a late payment may be re-confirmed or reviewed
  rather than always rejected.)*
- Cancellation and refund are deferred to a later feature and are not performed
  by this booking lifecycle.
- No-show determination belongs to 003.2 and folio closure to 003.3; this
  feature applies no no-show financial policy. It marks a booking `NO_SHOW` only
  on the 003.3 service-outcome conclusion (FR-020, D13).
- A payment notification has an invalid signature, wrong amount, wrong booking
  reference, or repeated event; it must not settle the invoice twice.
- Confirmation notification delivery fails after payment; the booking remains
  confirmed and the failure is available for operational retry.
- A lookup request is malformed or attempts to access another booking; the system
  returns a safe error without exposing sensitive data.
- An invalid, expired, or revoked Magic Link must not reveal booking
  details. Its token hash is stored in ~~MagicLinkAccess~~ `booking_group_magic_links`
  *(entity removed by T100/V133; renamed 2026-11-15)*. The raw bearer URL is
  the sole persistence exception: it may appear only in the protected
  render-ready notification snapshot readable through the dedicated
  `workshopbooking :: notification` interface by Feature 007 after the matching
  handoff. It is excluded from events,
  business audit, and application/provider logs, and is scrubbed from snapshots
  on link expiry or revocation.
- A pending booking lookup after hold expiry must not offer resume payment or
  display a QR ticket.
- Staff/POS in-store QR scanning, phone/name fallback lookup, identity-document
  checking, and `CHECKED_IN` state transitions are deferred to a later feature.
- *(2026-11-25, FR-059–FR-062)* A MEMBER starts creating a booking group at the moment FE-001 marks the account as
  retiring: the group-creation lock makes exactly one of two outcomes true: the group exists before the mark and shows
  as a blocker in the inventory, or the creation is refused. A Guest booking with the same email is never part of the
  Member's inventory.

### Session 2026-11-02

- Q: What quantity does the customer enter on the booking form? → A: The
  customer enters the number of tickets/seats for the booking. The API and
  persisted field remain `participantCount` for contract compatibility, while
  customer-facing UI labels use `Số vé` (optionally clarified as `Số vé / số
  người tham gia`).
- Q: What upper bound should the booking form show for ticket quantity? → A:
  Before all required sessions are selected, keep the quantity at `1` and do
  not show the quantity control. After the required-session selection is
  complete, use the minimum exact
  `remainingCapacity` across every selected session:
  `effectiveMax = min(selectedSession.remainingCapacity)` (owner decision
  2026-12-01: the Package has no per-booking maximum). If no selected session has enough
  capacity for the Package's `minParticipants` (per booking line, 003.2 Q6, 2026-11-15), show a validation error and
  require another session. This is a customer-facing snapshot hint only;
  Operations remains authoritative and atomically rechecks the Package minimum
  and capacity during quote/booking acceptance.

## Requirements

### Functional Requirements

> **How to read FR-001–FR-025 (legacy requirements, note added 2026-11-14).**
> These were written for the single `WorkshopBooking` flow. Since FR-044 a
> direct booking is only a booking group, so for direct bookings:
>
> - **Superseded for direct bookings** (exactly the list of the FR-044
>   section, kept for history): FR-003 ("no
>   generic cart"), FR-004, FR-006, FR-006a/b, FR-007–FR-007d (incl. FR-007a
>   and FR-007a1), FR-008/FR-009, FR-010–FR-013d (incl. QueryDR at minutes 8/9
>   → FR-032, late payment → FR-040/FR-040a), FR-014h, FR-016–FR-017k, FR-020
>   (→ FR-050), FR-021a–c, FR-022a, FR-024. Where FR-048 says a rule is
>   "carried over" (proof rule and rate limit of FR-016/017, Magic-Link rules
>   FR-017b–FR-017b9a, resend limits FR-014h, list rule FR-021a, FR-017j,
>   FR-021c), it applies to groups **through FR-048**, not on its own.
>   Decisions dated 2026-11-15 inside FR-017, FR-017a and FR-017b7 apply to
>   groups directly.
> - **Not listed as superseded, so they still apply to groups:** FR-001,
>   FR-002 (price shown per FR-052), FR-002a, FR-003a, FR-003a1, FR-003b,
>   FR-003c, FR-004a, FR-005 (per line, with FR-031), FR-014, FR-014a–FR-014g,
>   FR-014i, FR-015/FR-015a/FR-015b, FR-018, FR-019, FR-019a, FR-021 (as
>   FR-039 for a group), FR-022, FR-025.
> - **Payment rules inside FR-010–FR-013d that still apply to groups**
>   *(clarified 2026-11-15; the range above is superseded only for the
>   single-booking deposit, hold and quote mechanics, not for these rules)*:
>   FR-010 (validate signature, reference, amount, status and duplicate state
>   before settlement) and FR-010a (the gateway owns authorization steps;
>   Booking never stores them), FR-010c (accept only the approved VNPay HMAC-SHA512 checksum, verified once
>   in `paymentintegration`, a bad checksum has no side effect), FR-010e (003.1
>   consumes only redacted verified `DEPOSIT` evidence through
>   `WorkshopBookingFacade`, never owns an IPN route; the group payment is
>   routed by its attempt's merchant reference, and no `REFUND` evidence is
>   routed to 003.3 because VNPay Refund is not used), FR-010f (terminal IPN
>   status, only `vnp_ResponseCode=00` with `vnp_TransactionStatus=00` and an
>   exact reference, amount and VND may confirm), FR-011 (as FR-038), FR-012 (a
>   browser return is never payment evidence), FR-012a (a failed or cancelled
>   attempt keeps the group `PENDING_PAYMENT` and retry is allowed only inside
>   the 10-minute payment window, i.e. until `paymentDeadlineAt` =
>   `holdExpiresAt` − 2 minutes; later it is refused with 409
>   `PAYMENT_WINDOW_CLOSED`, decided 2026-11-15, CHK002), FR-012b (the UI classes `PENDING`, `VERIFIED_PAID`,
>   `VERIFIED_UNPAID`, `UNKNOWN`, `EXPIRED`; an `UNKNOWN` result keeps the
>   original `Idempotency-Key` and is never shown as failed), FR-012c (an
>   expired group is terminal; a new journey is a new quote and hold), FR-013
>   and FR-013a (idempotent outcomes; a confirmed ticket or group is never
>   downgraded by a later failure and a duplicate success settles nothing
>   twice), FR-013c (retain only the redacted reconciliation fields, never a raw
>   payload or secret).
> - **Booking contact and delivery (FR-014a, FR-014g):** the confirmation email
>   goes to the group's booking contact with every ticket and the group Magic
>   Link; the contact distributing tickets themselves is still allowed. The
>   optional per-ticket delivery of FR-041 (recipient email, QR rotation)
>   supersedes only the sentence "no participant-specific delivery is
>   performed".
>
> Where a requirement in the second list names "booking", read "booking group"
> (group-level facts) or "ticket booking" (per-person facts). This note only
> restates FR-044; it adds no new decision.

- **FR-001**: The system MUST display only published and customer-selectable
  workshop packages in the customer browsing journey. *(2026-11-14: applies to
  groups unchanged.)*
- **FR-002**: The system MUST display the selected package's current price,
  description, participant constraints, supported design/material information,
  and booking availability information. *(2026-11-14: applies to groups
  unchanged; the price shown on every public surface is the automatic-discount
  price of FR-052/FR-052a.)*
- **FR-002a**: 003.1 MUST consume 003.2-owned public discovery routes and MUST
  NOT expose competing Package/session discovery endpoints. Customer session
  discovery is `GET /api/v1/workshop-packages/{packageId}/sessions`, requiring
  canonical `locationId` and allowing optional `from`/`to` filters. It returns
  only the customer-safe 003.2 snapshot for future, `PUBLISHED`,
  customer-selectable sessions: opaque UUID/string `sessionReference`,
  location, schedule, sale state, `customerSelectable` and exact current
  `remainingCapacity`. It MUST NOT disclose holds, bookings, customers,
  payments, tickets, Staff, or capacity internals.
- **FR-003**: The system MUST allow a Guest or Member to select one published
  package/course, its offered required-session set, participant count, and
  required booking contact information before submitting a booking. It MUST NOT
  provide a generic cart for unrelated packages or require, infer, or persist a
  separate name or contact method for each participant in V1.
- **FR-003c**: The customer booking form MUST present `participantCount` as a
  ticket/seat quantity (customer-facing label `Số vé`, optionally clarified as
  `Số vé / số người tham gia`). Before all required sessions are selected, the
  quantity MUST remain `1` and its input MUST NOT be shown. Once the required
  session selection is complete, the form MUST use the minimum exact `remainingCapacity` snapshot
  among those sessions as the displayed/input upper bound (owner decision
  2026-12-01: no Package per-booking maximum). The client
  MUST keep the Package's `minParticipants` lower bound (per booking line, 003.2 Q6), show a recoverable
  validation message when the snapshot cannot satisfy that lower bound, and
  MUST NOT treat this snapshot as final authorization; the backend MUST
  revalidate atomically at quote/acceptance.
- **FR-003a**: Guest booking creation MUST require a valid contact email and
  contact phone. Member booking forms MUST auto-fill both fields from the Member
  profile, allow edits for booking on behalf of another person, and persist the
  submitted values as immutable booking contact snapshots.
- **FR-003a1**: The booking page MUST derive the customer journey from the
  authenticated session and canonical account role. A signed-out visitor MUST
  see only the Guest journey; an authenticated account whose canonical role is
  `MEMBER` MUST see only the Member journey. The page MUST NOT expose a manual
  Guest/Member switch that lets a visitor select a different authorization
  context. If the authenticated profile cannot be loaded, the UI MUST make the
  unresolved profile state explicit and MUST NOT present it as a confirmed
  Member profile; backend authorization remains authoritative.
- **FR-003b**: Booking MUST submit the complete selected Workshop Session UUID
  reference set required by the Package, but MUST NOT independently derive or
  authorize Package selection rules. Operations checks the Package's required
  session count, same-location, same-day slot-gap and foundry-working-date
  rules atomically with reserve. A session is a common workshop slot, not a package-only slot
  type, and V1 MUST NOT require a preconfigured session-pair or cohort. Booking
  may retain a chronological display ordinal only after Operations accepts the
  selection. `minimumSameDaySlotGap`, where configured, applies only to two
  selected sessions on the same local calendar day. Wax Casting instead uses
  Operations' `requiredFoundryWorkingDaysBetweenSessions = 2` rule: at least two
  Monday–Friday local dates strictly between its selected sessions, with
  Saturday/Sunday excluded.
- **FR-004**: Booking MUST send `packageReference`, the complete selected UUID
  session-reference set and participant count to Operations for atomic
  revalidation at booking submission time. Operations MUST return
  `PACKAGE_NOT_PUBLISHED`, `PACKAGE_SELECTION_INVALID` or
  `INSUFFICIENT_CAPACITY` as applicable; Booking MUST create neither a pending
  booking nor a partial hold on refusal.
- **FR-004a**: All packages selecting the same workshop session MUST consume the
  same configured session-capacity pool. Each participant seat reserved by any
  package consumes one place from that pool.
- **FR-005**: The system MUST reject a booking when any required session has no
  configured capacity or insufficient remaining capacity; it MUST leave no
  partial booking or capacity hold. *(2026-11-14: applies to groups per line;
  a refusal of any line holds nothing and reports `failingLines`, FR-031.)*
- **FR-006**: The system MUST create at most one customer-facing pending booking
  for a single accepted booking submission and must not leave an incomplete
  booking when creation fails.
- **FR-006a** *(backfilled 2026-11-12 from 46e72c0, 78d79a3, 0b78d86)*: On the
  booking page a signed-in Member picks a voucher from the Member's own voucher
  wallet ("Kho Voucher") instead of typing a code, and sees the Member's
  available points. The page requests a quote automatically when the selection
  changes. `benefitSelection.voucherCode` is sent only for `choice = VOUCHER`
  and is omitted for `NONE`.
- **FR-006b** *(backfilled 2026-11-12 from 78d79a3)*: The quote response MUST
  return, alongside `reasons`, `reasonDetails` with a stable reason code and a
  Vietnamese customer message for each reason; the message falls back to the
  original reason text when no translation exists.
- **FR-007**: The system MUST create one payment-pending package invoice per
  booking and freeze the package total, post-promotion amount, deposit, and
  remaining amount together. The package total is the selected participant count
  multiplied by the selected package's price per participant; deposit and
  remaining amount follow FR-007a.
- **FR-007a** *(superseded for new bookings 2026-11-12 by FR-035/FR-036 and for direct bookings 2026-11-13 by FR-044 (no 50% deposit path);
  existing confirmed bookings keep this snapshot)*: The system MUST freeze the post-promotion booking amount,
  deposit, and remaining amount together at acceptance:
  `deposit = ceil(postPromotionAmount / 2)` whole VND and
  `remainingAmount = postPromotionAmount − deposit`. The deposit is the only
  payment collected at booking time; the system MUST NOT offer or accept a
  full-amount payment at acceptance. The deposit and remaining amount MUST be
  immutable after acceptance. The system MUST preserve these snapshots and MUST
  NOT reject an otherwise valid booking merely because the post-promotion
  amount is odd VND.
- **FR-007a1** *(2026-11-12, aligns with 006 "booking 0đ")*: A Member booking
  whose accepted post-promotion amount is exactly 0 VND MUST be accepted and
  confirmed inside the acceptance transaction without the payment gateway:
  invoice post-promotion, deposit and remaining amounts are 0; Operations holds
  are committed; the booking becomes `CONFIRMED` with financial status
  `DEPOSIT_PAID` (the 0 VND deposit requirement is met); tickets, Magic Link,
  confirmation notification and `MlandBookingConfirmedEvent` are issued as for
  a paid deposit; and the held Loyalty benefits are settled in the same
  transaction with outcome `WORKSHOP_DEPOSIT_ACCEPTED` keyed by the internal
  reference `ZERO-AMOUNT-<bookingCode>`. No payment attempt, VNPay call or
  payment receipt is created, and payment evidence MUST NOT be used to confirm
  a 0 VND booking. The create response returns `CONFIRMED` without
  `holdExpiresAt`. Only a negative accepted amount is refused
  (`WORKSHOP_NET_AMOUNT_INVALID`). Replay of the same accepted command is
  idempotent through the booking idempotency record and the Loyalty settle key.
  The per-ticket booking-time collection table and multi-ticket cart in
  `artifacts/workshop-changes-to-implement.md` ~~are not implemented yet~~
  *(updated 2026-11-15: implemented by T089–T093, FR-030–FR-038; the 0 VND
  group is confirmed internally as `INTERNAL_FREE`)*; this requirement is
  history for the single-booking 0 VND case.
- **FR-007b**: A direct Guest/Member booking MUST have exactly one OPEN folio
  from deposit confirmation until checkout or terminal cancellation/no-show
  closure. Settlement (003.3) creates it when it consumes the post-commit
  `MlandBookingConfirmedEvent`; 003.1 adds no folio operation.
  Verified collections on the folio MUST be append-only;
  `paidAmount` MUST equal the sum of verified collections and
  `balanceDue = totalAmount − paidAmount`.
- **FR-007c**: A workshop add-on for a direct booking MUST be appended to the
  booking's OPEN folio and increases `totalAmount` and `balanceDue`. After the
  folio is `FINALIZED`, add-ons MUST NOT be added, changed, or removed; any
  later correction MUST use a separate exceptional flow.
- **FR-007d**: Ordinary direct-booking cancellation or no-show MUST close the
  folio at the verified collected amount. It MUST NOT refund a direct deposit,
  call VNPay QueryDR or refund, or create an artificial receivable. Operations
  (003.2) owns cancellation eligibility and no-show determination; Settlement
  (003.3) owns folio closure and financial state. A booking is a no-show only
  when every ticket on every required session has a final `NO_SHOW`; partial
  attendance proceeds to normal checkout.
- **FR-008**: The system MUST hold the requested capacity temporarily in every
  required session for a pending booking, for no longer than 10 minutes.
- **FR-009**: The system MUST release the temporary capacity hold when valid
  deposit confirmation is not received before the hold expires.
- **FR-010**: The system MUST support the configured workshop deposit payment
  flow and validate the payment signature, booking reference, amount, status, and
  duplicate-event state before settlement.
- **FR-010a**: The Payment Gateway MUST own payment authorization steps such as
  QR scanning or OTP entry; the Workshop Booking system MUST NOT capture, store,
  or independently validate gateway OTP values.
- **FR-010b** *(superseded for direct bookings by FR-032/FR-044, 2026-11-12/13; its remaining OTA use removed 2026-11-25)*: While the payment hold remains active, the system MUST run
  bounded automatic signed QueryDR recovery only for a payment attempt with no
  terminal IPN outcome. A QueryDR result MUST pass the same signature, booking
  reference, amount, currency, status, idempotency and capacity-commit
  validation as IPN before it can confirm a booking.
- **FR-010d** *(superseded for direct bookings by FR-032/FR-044: QueryDR runs at minutes 10 and 11 of the 12-minute group hold, not 8 and 9 of a 10-minute hold; 2026-11-12/13)*: For a payment attempt with no terminal IPN outcome, automatic
  QueryDR recovery MUST run at minutes 8 and 9 after hold creation while the
  hold is active. At minute 10, Booking closes the capacity hold. After hold
  expiry, QueryDR is reconciliation-only: it MUST NOT confirm or reopen the
  booking. QueryDR runs at five-minute intervals through minute 70 using a
  distinct idempotent operation reference for each check. If no payment attempt
  was registered and no verified payment evidence exists, the locked expiry
  transaction confirms nonpayment without a provider query. Otherwise, every
  attempt needs a signed, exact merchant-reference/amount/VND outcome with
  transaction status `02` before held Loyalty benefits can be released. Status `01`,
  reversal `04`, and QueryDR errors `91`/`99` do not confirm nonpayment.
  Pending/unknown results MUST NOT extend the hold or release benefits. A
  verified late success enters late-payment follow-up, never ticket issuance.
  After minute 70, unresolved attempts remain exceptional; after 24 hours they
  appear in one daily Manager reconciliation list, without per-attempt task
  creation or inferred nonpayment. Browser return is never payment evidence.
- **FR-010f**: A verified IPN outcome is terminal when its two-digit
  `vnp_TransactionStatus` is present and is not `01` (incomplete). Only a
  verified callback with both `vnp_ResponseCode=00` and
  `vnp_TransactionStatus=00`, matching immutable merchant reference, amount,
  and VND currency may confirm a booking. Other verified terminal outcomes
  stop QueryDR but never confirm the booking. *(Decided 2026-11-19, Hồ Hoàng Quốc)* For a booking group a verified terminal outcome that is a definite failure (FR-032 list) also sets the matching attempt `FAILED`; every other terminal outcome leaves the attempt as it is.
  **Rewritten for booking groups, decided 2026-11-15 (Hồ Hoàng Quốc, CHK003;
  the text above is history for direct bookings, FR-044):** a group is
  confirmed (FR-038) or re-confirmed late (FR-040) only by verified evidence
  with `vnp_ResponseCode=00` and `vnp_TransactionStatus=00` whose merchant
  reference is the immutable reference of one of the group's payment attempts,
  whose amount equals the group collection of FR-036 and whose currency is VND.
  Verified evidence that fails the amount, merchant-reference-to-attempt or
  currency check never confirms a group, before or after `holdExpiresAt`, and
  never settles a voucher, points, QR or Magic Link. Handling of verified
  money that does not match (for example a group needing 203,000 VND that
  receives 200,000 VND): the evidence and the reason it did not match are
  recorded *(decided 2026-11-16, owner Hồ Hoàng Quốc, analyze F14: "recorded"
  means the shared `payment_ingress_receipts` row of the evidence, one audit
  entry with the reason and one WARN log; no new table and no new column; the
  amount is fixed in the VNPay link, so this branch is a defence against a
  provider or operations anomaly, not a customer path)*, the group stays `PENDING_PAYMENT` and nothing is published or
  refunded while the hold runs (the customer may still pay the right amount
  inside the 10-minute window); at `holdExpiresAt` the evidence is handed to
  FR-040/FR-040a as evidence for an expired group, where a received amount that
  differs from the recomputed collection fails condition 3, so the Managers are
  alerted (FR-040a alert rule; the review created at `holdExpiresAt` points to that ingress receipt as its `verified_evidence_reference`) and the only outcome is the 100% bank refund
  under 003.3. Evidence whose merchant reference matches no attempt of any
  group cannot be attributed to a group and changes none.
  *(Decided 2026-11-16, owner Hồ Hoàng Quốc, analyze F17)* If the group is
  already `CONFIRMED` when a second verified payment of the right amount
  arrives inside the window, that payment is excess money under FR-013a: it is
  recorded in `group_excess_payments` and refunded 100% under 003.3, and it
  does not enter the late-payment review (the group did not expire, so the
  hand-over at `holdExpiresAt` above applies only to a group still
  `PENDING_PAYMENT`). T144 adds this case. A verified terminal
  outcome that is not `00`/`00` is not money received: it never confirms and
  only stops QueryDR. Tests: T144.
- **FR-010c**: V1 MUST accept only the approved VNPAY HMAC-SHA512 checksum
  configuration. `paymentintegration` MUST verify checksum validity once before
  routing a callback or QueryDR result as payment evidence; a missing or invalid
  checksum MUST be rejected without booking, capacity or ticket side effects.
- **FR-010e**: 003.1 MUST consume a redacted verified `DEPOSIT` evidence
  conclusion only through `WorkshopBookingFacade`; it MUST NOT expose or own a
  VNPay IPN HTTP route, raw callback payload, checksum verification, or routing
  of final-payment evidence (~~/refund~~: there is no VNPay refund evidence since
  2026-11-15, see the Session 2026-10-26 note).
- **FR-011**: The system MUST confirm a booking only after one valid, signed,
  non-duplicate deposit payment confirmation matching the frozen deposit is
  accepted, MUST set its financial status to `DEPOSIT_PAID`, and MUST emit
  `WORKSHOP_DEPOSIT_ACCEPTED`.
- **FR-012**: The system MUST NOT treat a browser return redirect alone as valid
  payment confirmation.
- **FR-012a**: A failed or cancelled payment attempt MUST leave the booking in
  `PENDING_PAYMENT` with financial status `UNPAID` while its 10-minute hold is
  active, and the visitor MUST be allowed to retry payment within that window.
  **Decided 2026-11-15 (Hồ Hoàng Quốc, checklist CHK002, CHK011):** for a
  group the retry window is the 10-minute payment window only, i.e. until
  `paymentDeadlineAt` = `holdExpiresAt` − 2 minutes (FR-032); after it no new
  attempt is created, even though `holdExpiresAt` is not yet reached, and the
  2-minute buffer stays hidden from the customer (the screen shows the
  "awaiting result" state, `helper.awaitingResult`, FR-032). Such a late retry is
  answered 409 with code `PAYMENT_WINDOW_CLOSED` ~~*(HTTP status and code
  proposed 2026-11-15, not yet approved; owner Hồ Hoàng Quốc; T125)*~~
  *(superseded 2026-11-15: HTTP status and code decided by Hồ Hoàng Quốc,
  CHK002; T125)*. The old wording "within
  the hold" is superseded for groups. There is **no limit on the number of
  attempts** for a group, but at most one attempt is `PENDING` at a time: a
  retry while a valid `PENDING` attempt exists (or `INITIATED`, FR-032 "One live attempt") returns that attempt instead of
  creating a second one. The attempt statuses are those of the code
  (`INITIATED`, `PENDING`, `SUCCESS`, `FAILED`, `EXPIRED`); `UNKNOWN` is a
  client-side classification of FR-012b, not an attempt status, and the
  wording "`PENDING`/`UNKNOWN` attempt" is superseded by "`INITIATED`/`PENDING`
  attempt".
- **FR-012b**: The customer UI MUST classify a payment-attempt command as
  `PENDING`, `VERIFIED_PAID`, `VERIFIED_UNPAID`, `UNKNOWN`, `EXPIRED`, or a
  typed deterministic failure. A browser/network timeout, lost response, or
  provider status that has not been verified is `UNKNOWN`; it MUST NOT be shown
  as failed payment, a new attempt, or an expired booking. For `UNKNOWN`, the
  client MUST retain the exact original `Idempotency-Key` and offer only a
  status check or same-command retry with that key. It MUST NOT automatically
  retry, generate a different key, or open another payment URL.
  **Rewritten for booking groups, 2026-11-15 (CHK021, documentation sync, no
  new decision; "booking" is read as booking group and "failed payment, new
  attempt, or expired booking" as the same for the group):** the classification
  applies to the group payment-attempt command (`POST …/payment-attempts`,
  FR-012a, FR-032). `UNKNOWN` is a client-side classification only, not an
  attempt status (FR-012a), and the client shows it as "being checked", never
  as failed, expired or paid. A typed `PAYMENT_LINK_UNAVAILABLE` (503, FR-032)
  or `PAYMENT_WINDOW_CLOSED` (409, FR-012a) is a deterministic failure, not
  `UNKNOWN`. The payment-return page (FR-017b9a) shows only the group state
  the server returns (FR-012).
- **FR-012c**: The customer UI MUST make the expired state terminal for that
  pending booking: disable payment-resume/send-again controls, state that the
  expired deposit link cannot be reissued, and offer only a new booking
  journey. A new booking creates a new quote/hold and is not a reactivation of
  the expired booking. No UI path may infer payment confirmation from a browser
  return, a redirect response code, or an unverified provider message.
  **Rewritten for booking groups, 2026-11-15 (CHK021, documentation sync):**
  the terminal state is the group status `EXPIRED` (the group, free tickets
  included, is released, FR-039) or `CANCELLED` (buyer release, FR-048). For an `EXPIRED` group the UI disables
  pay/retry and send-again controls, states that the payment link of the
  expired group cannot be reissued and offers only a new cart and a new quote
  (a new group is never a reactivation of the old one). While the group is
  `PENDING_PAYMENT` between `paymentDeadlineAt` and `holdExpiresAt` the UI shows
  the "awaiting result" message (`helper.awaitingResult`) and no pay control (FR-012a, FR-032). No
  UI path, payment-return page included, may infer payment from a browser
  return, a redirect response code or an unverified provider message; it shows
  the group state only after the server confirms it.
- **FR-013**: The system MUST record payment outcomes idempotently so repeated
  payment events do not create duplicate transactions or duplicate settlement.
  *(Decided 2026-11-15, CHK018)* Every state-changing group command (group creation, payment attempt, hold release, confirmation resend, recipient change, Magic-Link incident, late-payment decision) requires an Idempotency-Key. A same-key, same-content retry returns the original outcome; a reused key with different content returns 409 `IDEMPOTENCY_CONFLICT` (the name used by 003.3 FR-022d) and changes nothing. Whether the code already uses this name is verified by T138. *(Decided 2026-11-16, owner Hồ Hoàng Quốc, analyze F16)* A 503 outcome (`PAYMENT_LINK_UNAVAILABLE`, `DEPENDENCY_UNAVAILABLE`) is **not** stored as the original outcome of the key: a retry with the same key and the same content runs the command again, so FR-032 "the customer may retry" and FR-012b "keep the same key" both hold. Checked by T131 and T146.
- **FR-013a**: After an accepted successful payment result, the booking MUST
  remain confirmed. A later failure result MUST NOT downgrade it; a duplicate
  success MUST be acknowledged without a second payment settlement, capacity
  commit, ticket delivery, or notification intent.
  **Decided 2026-11-15 (Hồ Hoàng Quốc, checklist CHK001):** a duplicate is a
  replay of the same event (same provider transaction and merchant reference).
  When a group is already `CONFIRMED` and a second verified success arrives with
  a **different** provider transaction or merchant reference, the system MUST
  record it in full as excess/duplicate money and open a 100% bank-refund
  request for it through 003.3 (003.3 FR-034 and FR-038; 003.3 `RefundReason`
  `EXCESS_OR_DUPLICATE_MONEY`, source reference = the new payment evidence
  reference). The group, its tickets, capacity, benefits and notifications are
  unchanged, and Managers are alerted (same alert path as FR-040a: active
  Managers only, never an Admin; with no active Manager an audit entry and a
  WARN log, no email). ~~The
  Booking-to-Settlement port for this refund is **proposed** (the existing
  `OpenLatePaymentRefundCommand` is bound to a late-payment review and its
  reason; a new command or a generalised reason is not yet in the facade
  contract).~~ *(superseded 2026-11-15)* **Decided 2026-11-15 (Hồ Hoàng
  Quốc, CHK001):** the port is
  `ExcessPaymentRefundPort.openExcessPaymentRefund(OpenExcessPaymentRefundCommand(groupCode,
  evidenceReference, amountVnd, operationReference, correlationReference)) →
  LatePaymentRefundOutcome` (facade contract) and the excess money is recorded
  in the table `group_excess_payments` (data-model; exact column types fixed by
  the migration). *Code gap:* `GroupPaymentEvidenceService` /
  `GroupConfirmationService` currently accept and ignore such a payment on a
  confirmed group (replay path), so the money is neither recorded nor refunded
  (task T124).
- **FR-013b** *(superseded for direct bookings by FR-040/FR-040a, 2026-11-12: a late signed success is re-confirmed or reviewed per group, not rejected outright; its remaining OTA use removed 2026-11-25)*: A signed success result received after the related hold has
  expired MUST NOT confirm or reactivate the booking, restore capacity, issue a
  ticket, or start a new payment link. The system MUST retain only safe
  reconciliation evidence. Any active Manager globally
  may view that evidence and record or escalate follow-up; the Manager MUST NOT
  change booking confirmation, capacity, ticket issuance, or payment-link
  state. Any Manager follow-up action MUST create safe business audit evidence;
  delivery or provider-processing attempts remain operational logs. Refund,
  reschedule, and final settlement remain owned by 003.3.
- **FR-013c**: For payment idempotency and reconciliation, the system MUST
  retain only merchant booking/payment reference, VNPAY transaction
  reference/number when supplied, amount, currency, outcome/status codes,
  provider/received time and correlation/idempotency evidence. It MUST NOT
  retain raw IPN/QueryDR payload, checksum or signing secret.
- **FR-013d**: The public REST contract MUST expose Manager-only late-payment
  follow-up as `POST /workshop-bookings/{bookingCode}/late-payment-follow-ups`.
  It accepts exactly one action, `RECORD` or `ESCALATE`, and a required
  audit-safe reason after verified late-deposit evidence is recorded, then
  returns a safe follow-up outcome. It MUST NOT confirm
  or reactivate a booking, restore capacity, issue tickets, or create or
  reissue a payment link.
- **FR-014**: The system MUST generate a booking code and exactly
  `participant_count` independent QR check-in tickets after successful deposit
  confirmation. One booking/invoice/payment transaction settles the whole ticket
  set; each ticket represents one purchased participant seat.
- **FR-014f**: For a confirmed multi-session booking such as Wax Casting, each issued participant QR
  ticket MUST be valid for both selected sessions. Later check-in and attendance
  state are per ticket/session pair and remain owned by 003.2.
- **FR-014g**: V1 multi-session tickets MUST reserve one seat in every selected
  sessions but MUST NOT be bound to or used to verify an individual participant
  identity. The booking contact receives the ticket set and is responsible for
  its distribution.
- **FR-014a**: The confirmation email MUST be delivered only to the submitted
  booking contact in V1 and include the complete QR ticket set directly and a
  protected Magic Link to the read-only booking details. The contact may share
  tickets independently; no participant-specific delivery is performed.
- **FR-014b**: The QR Check-in ticket MUST contain only a ~~signed~~ opaque
  token/reference and MUST NOT contain PII, payment data, raw Magic Link tokens,
  or secrets. *(Amended 2026-11-27, owner Hồ Hoàng Quốc: the token is a random,
  unguessable value that Operations looks up; it is not signed. Revocation is the
  server no longer accepting the value.)*
- **FR-014c**: Each QR Check-in ticket MUST remain valid until the associated
  workshop ends and MUST support revocation without changing the booking's
  historical payment evidence.
- **FR-014d**: Resending a confirmation email MUST reuse the same active ticket
  set and MUST NOT create, revoke or rotate any ticket.
- **FR-014e**: Guest and Member resend requests MUST require the corresponding
  lookup or ownership proof. ~~Staff assigned to the booking branch~~ *(superseded 2026-11-15, CHK025: an active Staff member whose location scope includes the location of a session of the group and who is actively assigned to that session, FR-048)* and any active
  Manager globally MUST be authorized and audited before resending.
  Resend MUST NOT change the booking, payment, ticket set, contact email, or
  active Magic Link. Server-enforced rolling resend limits MUST be configurable
  and separate: Guest/Member self-service allows at most 10 accepted resends per
  booking in one hour; Staff/Manager internal resend allows at most 10 accepted
  resends per booking in 15 minutes *(was 3 and 5; changed 2026-12-01)*. A rejected request MUST send
  no email and create no ticket or Magic Link, and MUST return a safe error.
- **FR-014h**: The public REST contract MUST expose confirmation resend as
  `POST /workshop-bookings/{bookingCode}/confirmation-deliveries`. It MUST use
  existing Member ownership or Guest booking-code plus exactly one stored
  contact phone/email proof; it MUST also allow an authorized in-branch Staff
  or Manager. The command MUST deliver only to the stored booking contact and
  MUST NOT accept a replacement destination, change booking/payment/ticket/
  Magic-Link state, or disclose unnecessary contact data.
- **FR-014i**: After a confirmed booking, accepted confirmation resend, or
  accepted Magic-Link rotation, 003.1 MUST persist a unique immutable booking
  notification handoff in the same local transaction as that accepted business
  outcome and publish its reference only after commit. The handoff event MUST
  contain only notification reference, booking reference, notification kind,
  and correlation reference; it MUST NOT contain a recipient address, ticket
  credential/QR payload, Magic-Link value, payment data, or unnecessary PII.
  Feature 007 obtains the immutable render-ready payload only through the
  approved 003.1 notification-delivery facade, and owns idempotent provider
  delivery/retry and operational logs; delivery failure MUST NOT reverse the
  accepted Booking outcome.
  Every accepted self-service resend MUST create minimal safe business audit
  evidence; delivery attempts and retries remain operational logs.
- **FR-015a**: A confirmation notification failure MUST NOT roll back a valid
  booking confirmation or deposit settlement; the system MUST retain a safe
  retry intent and retry delivery automatically.
- **FR-015b**: Automatic confirmation-notification delivery MUST retry at most
  three times with backoff, then produce a safe operational follow-up outcome
  for Staff assigned to the booking branch or any active Manager globally,
  without changing booking/payment state.
  **Rewritten for booking groups, decided 2026-11-15 (Hồ Hoàng Quốc, CHK015;
  "booking branch" Staff and the undefined "safe operational follow-up
  outcome" are superseded):** a failure to deliver the buyer confirmation of a
  `CONFIRMED` group never reverses the payment or the confirmation and never
  changes the group or ticket state (FR-015a). The failed delivery is resent
  automatically up to 3 times, 5 minutes, 30 minutes and 2 hours after the
  failure (the same schedule as the late-payment result email, FR-040a). If
  every resend fails, the active Managers are alerted under the alert rule of
  FR-040a (Managers only through FE-001 `AccountFacade.listActiveManagerEmails()`;
  never an Admin or Staff; with no active Manager no email, an audit entry and
  a WARN log) to contact the buyer by phone; the group stays visible to the
  buyer through lookup and the Magic Link (FR-048), and the Managers' follow-up
  does not change booking or payment state. The "safe operational follow-up
  outcome" is therefore: audit entry plus the Manager alert after the third
  failed resend. The resend limits of FR-048 (3 self-service, 5 internal) are
  unaffected. Tests: T147.
  *(Decided 2026-11-16, owner Hồ Hoàng Quốc, analyze F15)* Feature 007 keeps
  sending (FR-014i) and reports a delivery failure back to 003.1 through an
  event or facade (to be added to the 007 / inter-feature facade contract);
  003.1 owns the 5-minute / 30-minute / 2-hour resend schedule and the
  Manager alert above. Until that signal exists in the contract T147 cannot
  start; FR-014i "007 owns sending and resend" is read as the transport only.
- **FR-015**: The system MUST send or queue a confirmation notification after
  successful booking confirmation and retain a safe operational outcome when
  delivery fails.
- **FR-016**: The system MUST allow a Guest or Member to look up an eligible
  booking and display its status, package, schedule, participant summary, payment
  state, and available ticket information.
- **FR-017**: The system MUST prevent an unauthorized or ambiguous lookup from
  exposing another customer's booking or sensitive personal information.
  *(Decided 2026-11-15, CHK026)* A request on a group or ticket the caller does not own, or with a wrong proof, answers 404 so existence is not revealed; 403 is used only when an authenticated Staff/Manager is known to lack authority for a role-gated route. Contract routes are audited route by route for this (T139).
- **FR-017a**: The Guest self-service lookup MUST require the booking code and
  either the normalized contact phone or normalized contact email captured for
  that booking; ~~at least one contact proof must match.~~ *(superseded
  2026-11-15, CHK022; FR-048 wins)* Guest lookup, hold release and group lookup carry exactly one contact value (email or phone) with the group code; a request carrying both or neither is refused as 400 validation ~~(**proposed**)~~ *(superseded 2026-11-15: decided by Hồ Hoàng Quốc, CHK022, as `400 VALIDATION_ERROR` raised by Bean Validation on the request body; T137)*, and the answer never says which part failed.
- **FR-017b**: After successful payment confirmation, the system MUST send a
  protected Magic Link that grants read-only access to the corresponding booking
  details and complete ticket set until the associated workshop ends; the token hash MUST be
  stored for lookup and lifecycle enforcement, and the raw bearer URL MAY be
  persisted only in the protected immutable notification delivery snapshot for
  Feature 007 after a matching handoff. The raw value MUST be scrubbed when the
  link expires or is revoked, no later than the next one-minute cleanup sweep.
  It MUST be reusable until it expires or is revoked, MUST
  expire automatically when the workshop ends, and MUST be revocable. It MUST
  act as a bearer credential only for that projection and MUST NOT authenticate
  a Member or grant Member account access. A valid link alone MUST be sufficient
  to open the allowed projection; suspected exposure is handled by authorized
  revocation or rotation, not an additional proof on every use.
- **FR-017b1**: The confirmation notification and Magic Link MUST be sent to the
  submitted booking contact email for both Guest and Member bookings; the Member
  profile email MUST NOT override an edited booking contact email.
- **FR-017b2**: Resending the post-payment booking confirmation email MUST reuse
  the existing active Magic Link. It MUST NOT create an additional active link,
  revoke or rotate the existing link, or change any QR ticket. Only a separate
  authorized incident-response action may revoke or rotate the link.
- **FR-017b3**: If the booking contact no longer has access to the submitted
  contact email, Guest lookup using the booking code and stored contact phone
  MUST provide the same read-only booking and ticket view. V1 MUST NOT
  automatically change the contact email or send a Magic Link to a new email.
- **FR-017b4** *(superseded for groups 2026-11-15: the group Magic Link gives the buyer's full group view of FR-049, see Session 2026-11-15; kept for history)*: A valid Magic Link projection MUST contain only booking code,
  booking/deposit status, package, branch, required-session schedule,
  participant count, and ticket codes with the opaque Operations-issued
  `qrReference` needed to render each ticket QR. That reference is a bearer
  scan value, not a signed credential, and is returned only in an authorized
  read-only projection. The projection MUST NOT contain contact email or phone,
  VNPay reference, detailed monetary amounts, Staff,
  attendance, or audit evidence.
- **FR-017b10**: For every authorized Guest lookup, Member lookup, or Magic
  Link read, the system MUST obtain the current delivery-safe ticket/session-
  entitlement projection from 003.2. The displayed branch and required-session
  schedule MUST therefore reflect a successful later replacement or ticket
  cancellation (003.2 FR-010aa, 2026-11-15). Every projected session entitlement MUST include its
  opaque UUID `sessionReference`, canonical location reference, and current
  scheduled start/end instants so 003.1 can map each current entitlement to a
  session without inferring identity from time or location. A booking-side
  delivery copy is not authoritative for entitlement or schedule and MUST NOT
  be used to display a stale session.
- **FR-017b5**: V1 MUST provide authorized internal Magic Link incident
  handling. Any active Manager globally may revoke or
  rotate a Magic Link; Staff and the `ADMIN` role alone MUST NOT have
  that authority. Revoke MUST make the existing Magic Link unusable
  immediately. Rotate MUST revoke the existing link and create a replacement
  link only for the submitted booking-contact email, and MUST queue its
  immediate delivery. A replacement-delivery failure MUST NOT restore the
  revoked link; it follows the notification retry and safe operational
  follow-up rules. Neither action may change the booking, payment, ticket set,
  contact email, or capacity.
- **FR-017b6**: Magic Link revoke or rotate MUST require a Manager-provided
  reason and MUST record audit evidence containing actor reference, booking
  code, branch, action, reason, outcome, and correlation reference. The audit
  evidence MUST NOT retain a raw Magic Link, token, or QR payload.
  A reason containing a URL, link fragment, or token-shaped credential MUST be
  rejected before authorization or persistence.
- **FR-017b6a**: The public REST contract MUST expose Manager-only Magic-Link
  incident handling as `POST /workshop-bookings/{bookingCode}/magic-link-incidents`.
  The command MUST contain exactly one action, `REVOKE` or `ROTATE`, and the
  required Manager reason. It returns only a safe incident outcome and MUST NOT
  disclose a Magic Link, QR payload, contact proof, or replacement email.
- **FR-017b8**: Each required business audit event in this feature MUST contain
  only actor type or identity reference when available, booking code, applicable
  branch, action, outcome, correlation reference, and timestamp; a
  Manager-provided reason is additionally required for Magic Link revoke or
  rotate. It MUST NOT retain contact proof, raw Magic Link, QR, or token
  material. Notification delivery attempts and retries MUST be retained only as
  separate operational logs, not business audit evidence.
- **FR-017b9**: A booking Magic Link email MUST open a React booking route with
  its opaque bearer value in the URL fragment. The React client MUST immediately
  submit that value by HTTPS POST to obtain only the allowed read-only booking/
  ticket projection, then clear the fragment and retain only the projection in
  memory. It MUST NOT create a Member login, shared server session, cookie, or
  persistent client credential store. Each later link opening MUST exchange the
  value again. An expired or revoked value MUST reveal no booking data and MUST
  offer Guest booking-code plus stored-phone recovery without logging the value.
- **FR-017b9a**: The React + Vite client MUST use the approved booking route
  map: `/workshops`, `/workshops/:packageId`, `/workshops/:packageId/book`,
  `/workshop-booking/lookup`, `/workshop-booking/access#token`, and
  `/workshop-booking/:bookingCode/payment-return`. The browser-return route
  MUST display only current server-confirmed state and MUST NOT use redirect
  parameters as payment evidence or confirmation authority. *(Updated
  2026-11-15 for groups: the route map also has `/workshop-booking/cart`, and
  the payment-return route is `/workshop-booking/:groupCode/payment-return`.)*
- **FR-017b7**: Before any internal resend, Magic Link incident action, or
  late-payment review decision, Staff/Manager recipient change, the server MUST recheck
  canonical account facts and the applicable Booking action rule. For Staff,
  the server MUST also recheck booking-branch scope; Manager authorization is
  global throughout Feature 003. If any check
  fails, it MUST deny the action without side effects, return a safe error, and
  record a minimal denied-attempt audit for the sensitive internal action; the
  denied-attempt audit applies to the late-payment review decision and to the
  Staff/Manager recipient change as well (decided 2026-11-15, CHK027). For a
  group-level Staff operation the Staff member MUST also be actively assigned to
  a session of the group (see FR-048). *(Clarified 2026-11-15, CHK025: for a
  group, "booking-branch scope" is the location of the session the Staff member
  is assigned to, FR-048 "Staff scope".)*
- **FR-017e**: The current booking flow MUST NOT require or invoke the legacy
  pre-payment email-confirmation classes, endpoints, token states, or email gate.
- **FR-017c**: An authenticated Member MUST access bookings through Member
  ownership authorization rather than the Guest lookup proof.
- **FR-017c1**: An authenticated Member MUST be allowed to resume or retry
  deposit payment only for an owned `PENDING_PAYMENT` booking with an active
  hold, using the same payment and state rules as a Guest.
- **FR-017d**: In-store Staff/POS check-in, fallback lookup by name/phone, and
  identity-document verification MUST remain outside this feature.
- **FR-017f**: A pending booking projection MUST show only payment-resume data,
  including remaining hold time and a resume-payment action; it MUST NOT expose
  any QR check-in ticket.
- **FR-017g**: A confirmed booking projection MUST show the complete ticket set and
  booking/branch details, MUST NOT show a payment countdown, and MUST NOT expose
  a resume-payment action.
- **FR-017h**: A Guest or authorized Member MUST be able to release an active
  pending hold from the lookup journey. A Guest MUST provide exactly one stored
  contact proof; an authenticated Member MUST prove booking ownership and MUST
  NOT need to repeat contact data. Both MUST provide a reason. The release MUST
  not create a confirmed booking or QR ticket. The system MUST append a redacted audit event containing
  the actor type/verified identity reference when available, a required reason,
  booking code, outcome, and correlation ID; it MUST NOT record contact proofs,
  raw tokens, or unnecessary PII.
- **FR-017i**: After a Guest releases a pending hold, the booking view MUST offer
  a safe action to start a new workshop booking and MUST NOT offer payment retry
  for the cancelled booking.
- **FR-018**: The system MUST validate all customer input and return safe,
  typed, correlation-linked errors without exposing stack traces, credentials,
  raw payment payloads, secrets, or unnecessary PII. *(2026-11-14: applies to
  groups unchanged.)*
- **FR-019**: The system MUST preserve the ownership boundary of the workshop
  booking module; schedule configuration, capacity configuration, staff
  assignment, check-in processing, and external synchronization remain outside
  this feature's customer-facing scope. *(2026-11-14: applies to groups
  unchanged.)*
- **FR-019a**: For booking-critical integration with 003.2, the system MUST use
  its exposed synchronous boundary to read sale eligibility, reserve participant
  capacity across every required session all-or-nothing, commit the complete
  active hold set all-or-nothing, release active holds idempotently, and obtain
  the delivery-safe ticket/session-entitlement projection after commit. It MUST
  NOT read 003.2 entities or repositories. Events MAY be used only after a
  local state transition for non-critical notification or downstream handoff and
  MUST NOT decide capacity or booking-confirmation outcome. *(2026-11-14:
  applies to groups; the implemented boundary is the group capacity command
  `ReserveGroupCapacityCommand` with all-or-none commit/release per group, and
  the per-ticket QR identity comes back from the commit.)*
- **FR-020**: The system MUST represent service lifecycle status separately from
  financial payment status and MUST support transitions for pending payment,
  confirmation, expiry, and explicit release of a pending hold. **Updated
  2026-11-05 (D13):** on an idempotent `RecordBookingServiceOutcomeCommand`
  from 003.3, Booking MUST change a `CONFIRMED` booking exactly once to
  `COMPLETED` (folio `FINALIZED`), `CANCELLED` (folio `CLOSED` by customer
  cancellation or Mland remedy) or `NO_SHOW` (folio `CLOSED` by full no-show).
  Booking does not decide these outcomes itself. `CHECKED_IN` remains reserved
  and MUST NOT be implemented here.
- **FR-021**: The system MUST restore the held participant capacity when a
  pending booking expires, exactly once.
- **FR-021a** *(backfilled 2026-11-12 from b662e42, 6987155)*: An authenticated
  Member MUST be able to list their own workshop bookings through
  `GET /api/v1/members/me/workshop-bookings`: at most 30 bookings, newest
  creation first. An `EXPIRED` booking is listed only while its
  `holdExpiresAt` is within the last 24 hours, so the customer sees what
  happened; older expired holds are left out. A booking that cannot be
  projected is skipped without failing the list. A signed-in Member opens a
  booking from this list ("Đặt chỗ của tôi") instead of typing a booking code.
- **FR-021b** *(backfilled 2026-11-12 from b662e42)*: The booking projection MUST
  expose a display-only `attendanceStatus`: null before attendance is
  finalized, `ATTENDED`, `NO_SHOW_PENDING` while a recorded no-show is inside
  the 24-hour attendance-correction window, or `NO_SHOW` when final. It does
  not change `bookingStatus`, which still changes only on the 003.3 conclusion
  (FR-020).
- **FR-021c** *(backfilled 2026-11-12 from b662e42, c60056e, 12e7b76)*: Only the
  booking's own Member projection (list and detail) MUST include opaque
  `ticketReferences`; Guest lookup and Magic Link projections MUST NOT. A
  screen uses them to match a Feature-011 review source (one ticket) to the
  right booking and offers a review only for an attended ticket that Feature
  011 reports eligible. 003.1 does not decide review eligibility.
- **FR-017j** *(backfilled 2026-11-12 from f707cbe)*: When a Guest or Member
  releases an active pending hold and no payment attempt and no late-payment
  evidence exists for the booking, the release MUST also give back the points
  and voucher held by the Member quote, exactly as an unpaid expiry does. When a
  payment attempt was already started, the release MUST NOT release those
  benefits; the verified payment outcome decides them. *(Decided 2026-11-19, Hồ Hoàng Quốc, FR-032/FR-048)* The same give-back applies when every attempt is `FAILED` or `EXPIRED` and no late-payment evidence exists; a live attempt still blocks the release, so this branch never runs while a payment is in flight.
- **FR-017k** *(2026-11-12, fixes E1)*: Deposit reconciliation MUST give back
  the Member quote's held points and voucher, exactly once, when every payment
  attempt of a booking whose hold ended unpaid has a verified no-money outcome.
  "Ended unpaid" means `EXPIRED`, or `CANCELLED` by a pending-hold release with
  financial status `UNPAID`. A verified no-money outcome is either a signed
  VNPay failure (`vnp_TransactionStatus = 02`, from IPN or QueryDR, or any other definite-failure code of the FR-032 list in a verified IPN; an attempt set to `FAILED` by FR-032 is such an outcome, *decided 2026-11-19*) or a signed
  QueryDR answer `vnp_ResponseCode = 91` (no transaction) for an attempt whose
  link has already expired, meaning the link was opened but never paid. Late
  payment evidence for the booking keeps the benefits for the late-payment
  flow; an unverified or still-pending answer keeps them held.
- **FR-022**: The system MUST preserve the financial-status vocabulary needed by
  later workshop lifecycle features, including `FULLY_PAID`, without implementing
  final-payment settlement in this feature. *(2026-11-14: applies to groups;
  the vocabulary lives on each ticket booking's `financial_status`, V113.)*
- **FR-022a**: On an idempotent semantic final-balance-resolved conclusion from
  003.3, the Booking owner MUST change its financial status to `FULLY_PAID`
  exactly once and retain only a safe correlation/reference. It MUST NOT receive
  raw VNPay payload or final-payment detail, verify final payment, or calculate
  the final balance. This feature defines no credit/deferred-payment exception;
  creation or delivery of any payment link is never final settlement.
  *(Superseded 2026-11-14/15 for direct bookings by FR-044 and FR-050: the
  booking-wide `recordFinalBalanceResolved` was removed in T100; the same
  behaviour now applies per ticket as `recordTicketFinalBalanceResolved`. A
  `DEFERRED_BELOW_VNPAY_MINIMUM` ticket is not a credit exception, FR-036.)*
- **FR-024**: The system MUST preserve the financial-status vocabulary needed by
  later cancellation/refund features without implementing refund processing in
  this feature. **Updated 2026-11-05 (D14):** on an idempotent
  `RecordBookingRefundStatusCommand` from 003.3 for a Mland-caused remedy,
  Booking MUST set `REFUND_PENDING` and later `REFUNDED`, monotonically and
  exactly once each. It MUST NOT change financial status for a post-`FINALIZED`
  overcharge correction or for an ordinary non-refundable cancellation.
- **FR-025**: A 003.1 rollout MAY reset only a development/test environment that
  has no booking or customer data requiring retention, after environment
  preflight. Staging, production, or any environment holding such data MUST use
  an append-only preservation migration with upgrade-test and recovery/rollback
  evidence; implementation MUST NOT edit an applied migration or reset that
  environment as a shortcut. *(2026-11-14: applies unchanged; FR-043/FR-051
  used it for the dev/test-only group migration V113–V133.)*

### Documentation sync 2026-11-16 (analyze; no new business decision)

- **Error codes the group contract already returns** (so spec, contract and
  tasks use one list; checked by T139/T140): `CART_LINE_UNAVAILABLE` (409,
  with the failing lines, FR-031; T097), `PACKAGE_NOT_AVAILABLE_AT_LOCATION`
  (409 on `POST /workshop-booking-groups` with the failing lines, FR-055; added
  2026-11-17, T163), `GROUP_COLLECTION_MISMATCH` and
  `GROUP_COLLECTION_BELOW_MINIMUM` (409 on a payment attempt, FR-036; T109),
  `PAYMENT_ATTEMPT_EXISTS` (409 on pending-hold release while a live
  `INITIATED`/`PENDING` attempt exists; not for `FAILED`/`EXPIRED`, FR-032, FR-048), `INVALID_STATE` (409 on release of a non-releasable group),
  `ACCESS_LINK_UNAVAILABLE` (confirmation resend with no active Magic Link,
  FR-048), the recipient/ticket codes `BUYER_VERIFICATION_REQUIRED`,
  `RECIPIENT_CHANGE_FORBIDDEN`, `TICKET_NOT_FOUND`, `TICKET_NOT_CONFIRMED`,
  `TICKET_ALREADY_CHECKED_IN`, `TICKET_QR_REVOKED` (FR-041, FR-041a), *(added
  2026-11-30, FR-041h)* `RECIPIENT_UNCHANGED`, `RECIPIENT_IS_BUYER`,
  `RECIPIENT_RESEND_TOO_SOON`, `TICKET_RECIPIENT_NOT_SET` (all 409) and the
  `BUYER_VERIFICATION_*` and `LATE_PAYMENT_*` codes (FR-040a, FR-041a). The
  429 of lookup, release and resend is raised by `BookingRateLimitException`;
  its `code` value is confirmed against the handler by T139 and written into
  the contract (it carries no booking data, SC-008).
- **Recipient route and SC-008:** `BUYER_VERIFICATION_REQUIRED` as 401 on a
  route that does not require a bearer is the intended exception of SC-008;
  `RECIPIENT_CHANGE_FORBIDDEN` (403) is only for an authenticated Staff or
  Manager known to lack authority; a non-owner Member or a wrong reference
  answers 404 (FR-017). T139 checks this. *(2026-11-30)* The same holds for
  `…/recipient/resends` and `…/recipient/revocations`; `…/recipient/checks`
  takes the lookup proof, so a wrong proof answers 404 and a rate limit 429,
  neither with booking data (SC-008). The four new 409 codes are only returned
  after the proof passed.
- **Magic-Link incident** is a state-changing command of FR-013 (Idempotency-Key
  required, as T138 and the contract already say). The buyer-verification POSTs
  take no Idempotency-Key: they only send an OTP or consume one, are limited by
  FR-048 and the OTP lifetime, and a repeat is harmless (read as an exception to
  FR-013; to be re-opened only if the owner wants a key there).
- **Alert list (FR-040a rule):** the failed confirmation notification of
  FR-015b (T147) is one of the business alerts that go to active Managers only.
- **FR-012c** applies in the same way to a `CANCELLED` group (buyer release,
  FR-048): terminal, no pay/send-again control, only a new cart and quote.
- **Clarifications whose decision sits in the FR text (Fix log 2026-11-15):**
  CHK003 = FR-010f; CHK015 = FR-015b; CHK021 = FR-012b/FR-012c; CHK024 = FR-048
  buyer verification.
- **Traceability of the retained FR:** FR-003a/a1/b/c, FR-004a, FR-014,
  FR-014a-g, FR-014i, FR-018, FR-019, FR-019a, FR-021, FR-022 and FR-025 are
  covered by Phases 1-7 and 8-13 of tasks.md without naming the FR id; see the
  Dependencies note of tasks.md.

### Owner decisions 2026-11-17 — interface behaviour (Hồ Hoàng Quốc; no new business rule)

Recorded after the fact so the spec matches the screens. Each item is a decision on how an existing rule is shown or
reached; none changes a price, a quota, a status or a permission. Code: `ppswbs_frontend/src/workshops/` unless noted.

- **Cart selection.** The cart page opens with no line ticked. The customer ticks the lines to book ("Chọn tất cả"
  ticks or clears all); only ticked lines are quoted and booked (FR-045). Lines added later also start unticked.
- **Add to cart.** The confirmation is a pop-up in the middle of the screen, "Đã thêm vào giỏ hàng thành công", that
  closes by itself after one second. The inline message and its "Mở giỏ workshop" link are removed; the header cart
  icon is the way to the cart.
- **Removed controls.** "+ Thêm gói khác" is removed from the cart bar; "Xem đặt chỗ của tôi" and "Đặt thêm
  workshop" are removed from the cart's "held" screen (the header already links to workshops and to the lookup).
- **Quote window.** The cart button reads "Xem báo giá và đặt chỗ" (it was "Đặt chỗ ngay"). The quote and its
  confirmation (FR-030, FR-031) open in a modal window over the cart: closed by ×, Esc, a click on the dim
  background or "Chọn lại", and not closable while the booking is being confirmed. The cart page also follows the
  stored cart, so after a reload the account's lines appear once the session is restored.
- **Back button keeps the choice.** The package page writes branch, sessions, ticket count and dates into its own
  URL (replace, no extra history entry), so Back from "Đặt ngay" returns with the choice intact; the checkout's
  "← Quay lại chọn ca và số vé" and "Đổi ca" return with it too. List screens of Operations and Settlement keep
  their filters in the URL the same way (003.2/003.3 screens).
- **Held-group screen.** The heading follows the real status and ticket count: "Đã giữ chỗ cho N vé" while
  `PENDING_PAYMENT`, "Giữ chỗ đã hết hạn" (`EXPIRED`), "Đặt chỗ đã được hủy" (`CANCELLED`), "Đặt chỗ đã được xác nhận"
  (`CONFIRMED`). When the hold ends the screen reads the group again (a Member by their session, a Guest by one
  contact proof) until the server has released it, so the status changes and the "Hủy giữ chỗ" button disappears
  on `EXPIRED`; "Cập nhật trạng thái" reads it on demand. The 2-minute buffer is still never counted down (FR-032).
- **Package page.** The left column (image and the package rules) stays in view while the right column scrolls. The
  offers are two labelled groups: "Giảm giá của cửa hàng" (automatic, already taken off the ticket price) and "Mã
  giảm giá (voucher)" (for Members, saved and chosen at booking, not yet in the shown price), one card per offer. The
  branch fills a row and the two date filters share the next row at equal width.
- **Code names on every screen (customer, Staff, Manager).** Three codes, one name each: **Mã đặt chỗ** is the group code `GRP-…` (one per order); **Mã vé** is the ticket code `GRP-…-L1-T1` (booking code, line number, person number); **Mã QR check-in** is the QR reference `QR-…` the customer shows at the counter. Screens never call the group code a "ticket code" or the ticket code a "booking code". The Operations code `TK-…` is internal: it is not named or suggested on any screen (the attendance roster shows it only as a hover hint), and check-in, check-in override, attendance correction, booking lookup and ticket resend accept the `GRP-…` codes (003.2, temporary until `TK-…` is dropped).
- **Amounts.** A non-breaking space joins the number and "₫" everywhere, so the symbol never wraps to its own line.
- **Related screens of 003.1 and 003.2.** The late-payment queue of FR-040a has its own Manager menu item
  ("Thanh toán về trễ", `/operations/late-payments`) besides the panel on the session page. The session board opens
  with From = today and has a "Xóa lọc" button. The Manager dashboard branch table says "Chưa có buổi đã chốt điểm
  danh" when a branch has no finalized session, because fill rate counts finalized sessions only.

### FE-001 MEMBER replacement — Booking data and new-booking block (decision 2026-11-25, Hồ Hoàng Quốc)

*(Source: FE-001 request "feat-031-member-replacement-inventory", owner Phan Sơn. FE-001 owns the consumer contract
`WorkshopMemberReplacementReader.readForMemberReplacement(AccountId)` returning `WorkshopReplacementInventory`; 003.1
supplies the live provider that replaces `MockMemberReplacementBookingReader`. Defined by Account ID only: Guests are
never matched by email.)*

- **FR-059 (Booking inventory of one MEMBER)**: For an Account ID the provider MUST return every booking group whose
  buyer is that Member, with per ticket: group code, ticket code, accepted time, package and session summary, service
  status, financial status and outcome time. It MUST NOT return a QR, a Magic Link, contact proofs or payment gateway
  data.
- **FR-060 (Open obligation)**: Each of the Member's tickets is judged by its own `ticket_status`, then by money. The
  inventory is **BLOCKED** when any of these holds: a group in `PENDING_PAYMENT` (hold running, or a live attempt
  `INITIATED`/`PENDING`); a `group_confirmation_retries` row `WAITING` or an unresolved `booking_deposit_reconciliations`
  row; a `late_payment_reviews` row in `PENDING_MANAGER` or `REFUND_REQUESTED` not completed; a `group_excess_payments`
  refund not completed; a ticket still `CONFIRMED` (attendance or cancellation not yet concluded by 003.2/003.3); a
  ticket with `financial_status = REFUND_PENDING`; or a ticket whose state matches no CLEAR rule below. It is **CLEAR**
  only when no blocker exists and every ticket is terminal: `COMPLETED`, `NO_SHOW`, `CANCELLED` or `EXPIRED`, with
  `financial_status` anything except `REFUND_PENDING` (003.3 keeps `DEPOSIT_PAID` on a `NO_SHOW` or `CANCELLED` ticket,
  so the money status alone never blocks a terminal ticket), and a `COMPLETED` ticket also `FULLY_PAID` (a `COMPLETED`
  ticket not yet `FULLY_PAID` is BLOCKED until 003.3 records the final balance). It is **UNAVAILABLE** when Operations
  or Settlement cannot be read; the provider never infers CLEAR from a failed read. Each blocker carries the
  group/ticket reference and a stable reason code.
  *Decided 2026-11-25 (Hồ Hoàng Quốc):* a `NO_SHOW` ticket is terminal and never blocks, even if its deposit is not settled (the folio closes at the collected amount, the deposit is forfeited and nothing more is collected); it blocks only when 003.3 reports `REFUND_PENDING`.
- **FR-061 (Version and live origin)**: A LIVE result carries a `sourceVersion` derived from the versions of the groups
  read, so FE-001 can re-check it when it commits the replacement. A result is never DEMO in production.
- **FR-062 (No new booking during retirement)**: While FE-001 marks the MEMBER account as retiring, creating a booking
  group for that buyer (hold, cart booking, direct booking) MUST be refused, checked under the same group-creation lock
  that guards the other creation rules, so a booking cannot start between the inventory read and the retirement. The
  refusal is a typed error that exposes no other account data. Existing groups continue unchanged. The FE-001 signal
  (a status read on `AccountFacade`) is proposed and agreed with FE-001's owner before implementation.

### Rules that lived only in code, now recorded (2026-12-22, validation audit; no new business decision)

- **Phone formats.** A contact phone is stored in international form `+<country code><national number>`, at most 32
  characters. Only these countries are accepted when a group is created: VN (+84), US/CA (+1), JP (+81), KR (+82),
  CN (+86), SG (+65), TH (+66), AU (+61), GB (+44), FR (+33), DE (+49), each with its own national-number pattern
  (`ContactPhones`, mirrored by the web form). Lookups compare phones through the same canonical form, so a typed
  `0338905173` and `+84338905173` are the same contact. Adding a country is a code change on both sides.
- **Idempotency lease.** The first request holding an Idempotency-Key owns it for 30 seconds
  (`workshop.booking.idempotency.lease-duration`, default `PT30S`). A second request with the same key and the same
  content during the lease gets 409; after the lease expires another request may take the key over. The same key
  with different content is always 409 `IDEMPOTENCY_CONFLICT`.
- **Magic Link fallback lifetime.** A Magic Link is valid until the latest required session ends (FR-042). When that
  moment is not known (no session end recorded), the link instead lives 30 days from issue or rotation.

### Key Entities

- **Excess Payment** (`group_excess_payments`, FR-013a): verified money
  beyond the group's single confirming payment, kept for the 100% refund.
- **Confirmation Retry** (`group_confirmation_retries`, FR-038/FR-039, T145):
  the durable `WAITING` / `HANDED_TO_LATE_REVIEW` record of a confirmation
  that failed on a dependency before `holdExpiresAt`.

- **Workshop Package**: A published customer-selectable workshop offering with
  description, price, participant constraints, and supported options.
- **Workshop Session**: A location/date/session combination that is required by
  a package/course and can accept participants when operational capacity is
  configured.
- **Workshop Booking**: A customer's request for one package/course and its
  participants. The package may have one or more required sessions; the booking
  has a lifecycle from pending payment to confirmed or expired.
- **Package Invoice**: The financial record containing the package price and
  frozen deposit and remaining amount for a booking.
- **Payment Transaction**: A record of a payment attempt or verified payment
  notification, including safe provider reference and idempotency evidence.
- **Capacity Hold**: A temporary reservation of participant capacity associated
  with a pending booking and an expiry time.
- ~~**Design Request**: An optional supported ring-design choice and its outcome
  associated with a booking.~~ *(Out of scope in 003.1, removed from the entity
  list 2026-11-15; no requirement or table uses it.)*
- **Booking Ticket**: One independently scannable QR representation of a
  purchased participant seat, available after booking confirmation. A confirmed
  booking has exactly `participant_count` tickets. For a multi-session package, each ticket
  is valid for both selected sessions; later attendance remains per
  ticket/session pair.
- **Payment Status**: The financial state of a booking, including unpaid,
  deposit paid, fully paid, refund pending, or refunded. *(Corrected
  2026-11-15: `failed` is a payment-attempt state, not a financial status; a
  failed attempt leaves the financial status `UNPAID`.)*

*(Entities added 2026-11-15 for the group model of FR-030–FR-044; the Workshop
Booking, Package Invoice and Booking Ticket entries above describe the
superseded single-booking design (history only). Full
definitions are in [data-model.md](data-model.md).)*

- **Booking Group** *(FR-030, FR-044)*: The one direct booking created by
  confirming a cart of one or more package lines; it holds, pays, confirms or
  expires its tickets together, with one `holdExpiresAt` and one group
  collection.
- **Ticket Booking** *(FR-030, FR-035)*: One person's booking in a group, with
  its own service and financial status; a multi-session package is one ticket
  and cancelling or changing one ticket never changes another.
- **Price Snapshot** *(FR-033–FR-035)*: The immutable per-ticket record of
  package price, voucher and point allocation, final price, collected-at-booking
  amount and collection kind (`FREE`, `FULL`, `DEPOSIT`,
  `DEFERRED_BELOW_VNPAY_MINIMUM`).
- **Late-Payment Review** *(FR-040, FR-040a)*: One review per verified payment
  evidence arriving after a group expired, recording the five conditions and the
  outcome (automatic re-confirmation, Manager queue, refund requested).
- **Ticket Recipient** *(FR-041)*: The optional recipient email of a ticket;
  a changed recipient revokes the old QR and issues a new one (at most 3 online
  changes), with masked audit. *(2026-11-30, FR-041b–FR-041h)* The first send
  counts and rotates the QR; a recipient can be revoked (recipient cleared,
  count kept, new QR) and resent; while set, the buyer sees no QR.
- **Booking Group Line** *(FR-030, FR-031)*: One package, its complete
  required-session set (each with its hold reference) and a participant count
  inside a group; the unit that fails or succeeds together at the hold.
- **Cart Quote** *(FR-033–FR-037, FR-045)*: The server-computed, single-use
  quote of a cart (per-ticket prices, allocations, collection kinds, applied
  discount); accepted once to create a group; expires and can be refused as
  changed.
- **Group Payment Attempt** *(FR-032, FR-036)*: One VNPay attempt for the group
  collection with its merchant reference and deadline (`paymentDeadlineAt`,
  never extending the hold); its `FAILED`/`EXPIRED` states are not group
  statuses.
- **Group Magic Link** *(FR-042, FR-048)*: The one reusable read-only bearer
  access to the group projection, stored only as a hash, expiring with the last
  session and revocable or rotatable by a Manager.
- **Group Notification Intent** *(FR-038, FR-041, FR-048)*: A reference-only,
  immutable handoff of a confirmation, expiry, late-payment, recipient or
  resend email that Feature 007 pulls after commit.
- **Buyer Verification** *(FR-041, FR-041a)*: The single-use proof, from an OTP to the
  original contact email, that a Guest buyer (or Staff acting for one) may change
  a recipient or reach 003.3 buyer-proof actions; only a salted OTP hash is kept.

## Success Criteria

### Measurable Outcomes

- **SC-001** *(restated 2026-11-15 as a verifiable criterion, FR-030/FR-044; the
  earlier "95% of valid attempts" has no measurement source in V1 and is history)*:
  Every valid booking scenario of the MySQL integration suite
  (`GroupBookingFlowMySqlIT`, `GroupBookingDiscountMySqlIT`) ends in a clear
  pending-payment, confirmed or typed-refusal outcome with no manual operator
  step. A production percentage target is deferred until real traffic and an
  operational counter exist.
- **SC-002** *(restated 2026-11-14 for groups/tickets, FR-035, FR-036, FR-038)*:
  100% of confirmed booking groups have a retrievable group code, exactly one
  ticket booking with one active QR per person, and a booking-time collection
  equal to the sum of their tickets' snapshotted collections: exactly one
  accepted VNPay payment of that amount for a `VNPAY` group, and no payment
  attempt for an `INTERNAL_FREE` or `INTERNAL_DEFERRED` group. Each ticket's
  financial status matches its snapshot (`FULLY_PAID` for `FULL`/`FREE`,
  `DEPOSIT_PAID` for `DEPOSIT`, `UNPAID` for `DEFERRED_BELOW_VNPAY_MINIMUM`).
  *(Measurement source, 2026-11-15, CHK036, documentation sync)* Counted per
  group in the MySQL integration suites of SC-001 (T097): the denominator is
  every group with status `CONFIRMED`; a group passes when a query of its
  ticket rows (`ticket_bookings`), their price snapshots (`ticket_price_snapshots`) and its
  `group_payment_attempts` shows one ticket and one active QR per person, the
  sum of the snapshotted collections equal to the group collection, and exactly
  one attempt with status `SUCCESS` of that amount for a `VNPAY` group or no
  attempt for an internal group. The criterion is met at 100% (no tolerance);
  one failing group fails it. *(Corrected 2026-11-16, analyze; documentation
  sync with FR-013a and FR-040, no new decision)* "Exactly one attempt with
  status `SUCCESS`" is read as exactly one `SUCCESS` attempt whose verified
  evidence confirmed the group in time, or, for a group re-confirmed through a
  late-payment review (`AUTO_RECONFIRMED` or `MANAGER_CONFIRMED`, FR-040), that
  one review in place of a `SUCCESS` attempt; additional verified evidence
  recorded in `group_excess_payments` (FR-013a) is excluded from the count.
  The query is asserted by a case added to T144.
  ~~100% of confirmed bookings have exactly one accepted deposit
  transaction matching the frozen deposit, payment status `DEPOSIT_PAID`, a
  retrievable booking code, and
  exactly one active ticket for each purchased participant seat.~~
  *(superseded by FR-035/FR-036/FR-038, 2026-11-12)*
- **SC-003** *("booking" read as booking group and "invoice" as the group's
  per-ticket snapshots, FR-030/FR-035, 2026-11-15)*: 100% of invalid, duplicate, mismatched, or unsigned payment
  notifications leave the booking unconfirmed and do not settle the invoice.
  *(Measurement and wording, 2026-11-15, CHK003/CHK036, FR-010f rewritten for
  groups)* "Mismatched" means a verified notification whose amount, merchant
  reference (not an attempt of the group) or currency differs from the group
  collection, or whose result is not `00`/`00`; "unsigned" means a missing or
  invalid checksum (FR-010c); "duplicate" means a replay of an event already
  applied *(clarified 2026-11-16, analyze: a replay of an already-applied non-confirming event on a `PENDING_PAYMENT` group, or a replay of the confirming event on a `CONFIRMED` group, which settles nothing a second time; "invalid" is counted with "unsigned", a failed checksum or an unparsable body)*. Counted in the MySQL IT of T144 through the real IPN route: the
  denominator is every notification the test sends in these four classes for a
  `PENDING_PAYMENT` group; it passes when each one leaves the group not
  `CONFIRMED`, with no ticket confirmed (the `ticket_bookings` rows exist from group creation, T092; none has `confirmed_at`, an `operations_ticket_reference` or a `qr_reference` *(corrected 2026-11-16, analyze)*), no QR, no voucher or points settled and
  no confirmation published, which is read from the group status, the ticket
  count and the Loyalty (006) calls recorded by that test. 100%, no tolerance.
  "Booking/invoice" reads as the booking group and the group's per-ticket
  snapshots (the wording above).
- **SC-004** *(restated 2026-11-14 for groups/tickets, FR-039, FR-040,
  FR-040a)*: 100% of expired pending booking groups release every line's hold,
  free tickets included, exactly once within the defined expiry process, and a
  late payment never revives the old hold: it is either re-confirmed
  automatically as a new, atomic, idempotent acceptance only when all five
  FR-040 conditions hold, or recorded for a Manager whose result reaches the
  buyer within the FR-040a deadline. *(Decided 2026-11-15, CHK037)* 100% of
  expired groups have seats, voucher and points released within 5 minutes after
  `holdExpiresAt`, measured from audit; the scheduler cycle is confirmed in
  implementation. *(Scope of the 5 minutes, 2026-11-15, CHK037, documentation
  sync with FR-039)* The 5-minute bound applies while Loyalty (006) and
  Operations (003.2) are available. For a group whose release cannot complete
  because one of them is unavailable, the group stays waiting for release
  (FR-039), the bound is not met by definition, and the evidence of the
  failure is the audit trail of FR-039 (3 retries 1 minute apart, then the
  Manager alert, then a retry every 5 minutes until success). The criterion
  counts only groups whose dependencies were available; the failed-release
  groups are reported separately from the audit and each must release as soon
  as the dependency recovers.
  ~~100% of expired pending bookings release their temporary capacity
  within the defined expiry process and cannot be confirmed by a late payment.~~
  *(superseded by FR-040/FR-040a, 2026-11-12)*
- **SC-005**: A visitor can browse a package and reach its booking entry point in
  no more than three primary interaction steps from the workshop listing.
- ~~**SC-006**: At least 90% of successful booking lookups return the correct
  booking summary and status on the first valid lookup attempt.~~ **Superseded
  2026-11-15:** a successful lookup by definition returns the matched group, so
  the percentage cannot fail and has no measurement source; the behaviour is
  covered by FR-048/FR-049 and their lookup tests.
- **SC-007**: No acceptance-path verification or production log contains a
  password, raw authentication token, payment secret, raw signed payload, or
  any of: full contact email or phone outside masked form, bank account number,
  OTP code, Magic-Link token, `buyerVerificationReference` *(list decided
  2026-11-15, CHK039)*.
- **SC-008** *(2026-11-15, CHK038; replaces the access-control coverage of
  superseded SC-006)*: 100% of requests with a wrong proof, a non-owner
  identity, an expired or revoked Magic Link or a missing role expose no
  booking data and ~~answer the same safe error~~, verified by contract tests per
  route. *(Reworded 2026-11-15, CHK038, documentation sync with FR-017
  CHK026; "the same safe error" means the same safe error per class, not one
  status for all)* 100% of requests with a wrong proof, a non-owner identity,
  an unknown group or an expired, revoked or unknown Magic Link expose no
  booking data and answer the same 404 (the answer for a wrong proof and for
  a non-existent group is identical in status, body and `code`, FR-017). A
  request with no or an invalid credential on a bearer-only route answers 401.
  A request from an authenticated Staff or Manager known to lack authority for
  a role-gated route answers 403 with a body that carries no booking data;
  403 is never used for ownership or proof failures. 429 on a rate-limited
  route also carries no booking data. Counted per contract route
  (`WorkshopBookingContractIT`, T139/T141): the denominator is every route
  that reads or acts on a group or ticket crossed with each failure class
  above that applies to it; each pair passes when status, `code` and body
  match this rule and the body holds no group, ticket, contact or payment
  field. 100%, no tolerance. The earlier "the same safe error" for all
  classes is superseded.
- **SC-009** *(added 2026-11-17, proposed, FR-053–FR-057; serves 003.2
  SC-009/SC-012)*: (a) After a ticket moves to another location, 100% of reads
  of `getTicketFolioContext` for that ticket return the new location and the
  new session references, and none returns the booking-time copy; (b) a cart
  refused with `PACKAGE_NOT_AVAILABLE_AT_LOCATION` holds no seat, leaves no
  group, returns the failing lines and is never reported as
  `PACKAGE_SELECTION_INVALID`; (c) the branch picker never offers a location
  that `GET /workshop-packages/{packageId}/locations` did not return, and a 409
  from `…/sessions` ends on the branch choice with no technical error shown;
  (d) every session row on the Package page, review and cart shows its location
  name. Counted by the tests of T154–T164 (MySQL integration for (a) and (b),
  component tests for (c) and (d)); 100%, no tolerance.

- **SC-010** *(added 2026-11-25, FR-059–FR-062)*: (a) For every Account ID the provider returns BLOCKED when any
  FR-060 blocker exists and CLEAR only in the terminal states listed there, 100% in the table-driven tests, including a
  `NO_SHOW` + `DEPOSIT_PAID` ticket (CLEAR) and a `COMPLETED` + `DEPOSIT_PAID` ticket (BLOCKED); (b) a failed read of
  Operations or Settlement returns UNAVAILABLE, never CLEAR; (c) no result contains a QR, Magic Link, contact proof or
  gateway data; (d) with a retirement mark set, 100% of booking-group creations for that Member are refused and
  none for another Member or a Guest is.

## Assumptions

- Existing authentication and Member profile capabilities are reused; this
  feature does not create a new identity system.
- Guest booking remains a supported public journey and does not require email
  confirmation before payment in this feature.
- Published packages, sessions, capacity, supported materials, and supported
  design paths are supplied by existing or future workshop-operations workflows.
- The configured payment provider and notification gateway are dependencies;
  provider credentials and secrets are supplied only through deployment
  configuration and are never part of this feature's source artifacts.
- The customer-facing UI is the separate React + Vite client consuming the
  versioned REST API (see the governing baseline above); this feature defines
  no server-rendered UI. (Superseded legacy assumption: a server-rendered form
  and link flow.)
- Participant check-in consumes the generated booking code and QR ticket but is
  implemented by a later feature.
- Post-confirmation cancellation/refund, check-in, no-show handling, workshop
  completion, final payment, and approved additional fees are deferred to later
  features.
- Ordinary direct-booking cancellation/no-show does not refund; it closes the
  folio at the verified collected amount.
- Exceptional Mland-caused or provider-driven refunds are a separate audited
  flow and are not part of ordinary cancellation/no-show.

- The exact database baseline and provider-specific contract details are selected
  in the implementation plan, not invented in this specification.

## Dependencies

*(Section added 2026-11-14.)*

- **003.2 Workshop Operations** — `WorkshopOperationsFacade`: published-Package
  snapshot, sale eligibility, group capacity reserve/commit/release, ticket
  issuance and QR rotation (FR-019a, FR-031, FR-038, FR-041);
  `TicketAttendanceFinalizedEvent` per ticket (FR-050). *(Added 2026-11-17,
  proposed, 003.2 FR-037–FR-046)* The rejection reason
  `PACKAGE_NOT_AVAILABLE_AT_LOCATION`, the location-name field of the session
  read, the 409 of `GET …/sessions`, the `locations` list limited to `ACTIVE`
  pairs and the current-session read of a ticket (FR-053–FR-057); 003.2 backend
  Phase 18 (T144–T162) lands them, so T154–T164 follow it.
- **003.3 Workshop Settlement and Changes** — consumes `MlandTicketConfirmedEvent`
  to open one folio per ticket (FR-038); bank refund for a late payment
  (FR-040). 003.3 T099/T106 need the 003.1 facade operations
  `getTicketFolioContext` and `consumeBuyerProof` (decided 2026-11-14,
  [../contracts/workshop-interfeature-facades.md](../contracts/workshop-interfeature-facades.md);
  tasks T107). *(Added 2026-11-16, owner decision for 003.3 FR-056/A04.)* The 003.3
  reconciliation list also needs the read-only facade operation
  `listBookingTimePayments(locationId, workingDate)`: stored online booking-time
  VNPay payments of one working day (filter by branch: every payment with at least
  one session at that branch; each row carries `locationIds[]`, one row per payment,
  decided 2026-11-16 option B), each `CONFIRMED` (attempt `SUCCESS`, group
  `CONFIRMED`), `LATE_PENDING_REVIEW` (attempt `SUCCESS`, group not confirmed,
  waiting for the FR-040 late-payment review) or `UNVERIFIED` (attempt `PENDING`),
  with `amountVnd` = the stored requested amount (no separate received amount; a
  mismatched IPN is rejected and never listed), no VNPay call, no write and no
  buyer contact data (task T150). *(Added 2026-11-17, T164)* The `locationIds[]` of a row are the locations at the time of payment (the booking-time copy); a later ticket move never changes a paid row.
- **006 Loyalty and Promotion (FE-06)** — cart benefit contract (006 T098,
  D-010), automatic workshop discount (006 FR-044/FR-045, D-013, D-014; FE-06
  baseline re-approved by Đặng Thị Khương 2026-11-14), FE-06 display component
  for FR-052 (006 T105, needed by T106).
- **FE-001 Account Management** — canonical role, status, ownership and
  location scope (T004); **`AccountFacade.listActiveManagerEmails()`** as the
  source of `ManagerAlertRecipientSource` for the FR-040a Manager alert email
  (request `artifacts/001-manager-alert-recipients-request.md`). *(Decided
  2026-11-15, CHK017: this is the only alert recipient source; no Admin
  recipient source is needed and no FE-001 change is requested.)*
  **Decided 2026-11-14 (Hồ Hoàng Quốc):** wait for FE-001; **no interim
  configured recipient list is introduced**. Until `listActiveManagerEmails()`
  lands, the FR-040a Manager alert email is not sent and T094 stays open with
  this as a known unmet MUST; the Manager queue
  `GET /api/v1/late-payment-reviews?status=PENDING_MANAGER` and the management
  screen remain the working path. FE-001's owner needs to know 003.1 waits on
  this operation. *(Superseded 2026-11-14 by the landing of
  `AccountFacade.listActiveManagerEmails()`: `AccountManagerAlertRecipientSource`
  is wired, the Manager alert email is sent to every active Manager and T094 is
  done `[x]`, see tasks.md T094. The Manager queue stays the in-app path.)*
  *(Added 2026-11-25, owner decision Hồ Hoàng Quốc, FR-059–FR-062)* 003.1 supplies the live provider of FE-001's
  `WorkshopMemberReplacementReader` (ADMIN MEMBER-collision review) and reads from FE-001 whether a MEMBER is retiring
  so it can refuse a new booking group (task T174 agrees the signal with FE-001's owner Phan Sơn; T175–T177 follow).
- **Feature 007 Notifications** — pulls group notification snapshots through
  `WorkshopBookingNotificationFacade`.
- **VNPay** — environment-approved configuration (tasks T005/T046).
