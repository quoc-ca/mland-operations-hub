# Feature Specification: Manager Dashboard

**Feature Branch**: `010-manager-dashboard`

**Created**: 2026-10-24

**Status**: Ready for implementation (reviewed 2026-11-14)

**Date updated**: 2026-12-22

**Last updated by**: Thinh (custom-order revenue, Session 2026-12-22)

**Input**: User description: "Create FE-10 Manager Dashboard with a read-only Executive Revenue Dashboard for authorized Managers; Admin may view only purpose-limited parameter-impact information in FE-09, not FE-10 executive revenue."

## Scope and source alignment

FE-10 provides one Manager-facing dashboard for consolidated business analytics.
Its primary journey is `View Executive Manager Dashboard`, which includes five
read-only KPI cards, permitted filters, per-branch KPI rows, and data-quality
notices.

The feature is read-only. It does not create or modify orders, payments,
workshop records, products, promotions, delivery records, or accounting records.
V1 does not include operational-list navigation cards, pending-work cards, or
metrics owned by another feature. The only exceptions are the two read-only
operations blocks that were merged from Manager Home on 2026-11-25 (today's
operations and recent events, FR-034 to FR-038). Pending-work counts are not on
this page: they are badges of the navigation shell (`014-navigation-shell`).

All monetary values in FE-10 V1 use Vietnamese dong (`VND`). A source fact in a
different currency is not converted or aggregated; the affected source and KPI
are reported as partial with a safe reason code.

The current requirements baseline describes the dashboard as Manager-only. The permission matrix contains an inconsistent Admin `Full` entry; this feature follows the Manager-only direction and does not grant Admin revenue access.

An Admin may receive a separate, purpose-limited `Parameter Impact Summary` for parameters that the Admin is authorized to configure. That capability belongs to FE-09 Administrative Parameter Configuration and does not grant access to FE-10, total executive revenue, branch revenue rankings, customer details, individual order or payment details, or business-price approval. FE-10 must keep its authorization boundary independent from that Admin capability.

## Clarifications

### Session 2026-10-24

- Q: How is workshop revenue recognized when a booking begins with a 50% deposit and the final amount may change because of actual surcharges? → A: Count the final invoice total only after it has been fully paid; do not count the deposit separately again.
- Q: Which date determines the reporting period for a fully paid final workshop invoice? → A: The date on which the final invoice becomes fully paid.
- Q: How is retail revenue attributed when one grouped payment contains branch orders from multiple branches? → A: Attribute each branch's product value after its allocated discounts to that branch and exclude delivery fees from store revenue.
- Q: How is workshop utilization calculated for sessions that have taken place? → A: Divide the total number of checked-in participants by the total configured capacity of completed sessions.
- Q: Which timezone determines payment dates and dashboard reporting periods? → A: Vietnam time (UTC+7).
- Q: Which KPI group must every branch show on FE-10? → A: Verified retail revenue, verified workshop revenue, total verified revenue, paid retail order count, and workshop utilization.
- Q: Which reporting period loads by default when a Manager first opens the dashboard? → A: The current calendar month, from the first day through the current time in Vietnam time (UTC+7).
- Q: Which branch scope loads by default when a Manager first opens the dashboard? → A: All branches within the Manager's authorized scope.
- Q: What is the authoritative source of a Manager's permitted branch scope? →
  A: MySQL `account_location_assignments` records. An active Manager may view only
  branch IDs in active assignments; no active assignment means no FE-10 access.
  Firebase claims and frontend state do not grant or widen that scope.
- Q: Which authorization capability permits executive dashboard access? → A:
  `REPORTING_EXECUTIVE_VIEW`. Only an active account with that capability and
  at least one active `account_location_assignments` record may access FE-10; Admin does
  not receive it automatically from parameter-configuration authority.
- Q: Which key joins a Manager assignment with retail and workshop reporting
  facts? → A: One immutable `locationId: Long`. `account_location_assignments`, retail
  branch orders, workshop sessions/final invoices, and check-ins reference the
  same ID. A branch name is display-only and may change without changing scope
  or aggregation.
- Q: What format does the immutable common `locationId` use? → A: `Long`. The
  location ID is reused by assignment, retail, workshop, and attendance records;
  it is never derived from the location display name.
- Q: Which reporting-period filters must FE-10 V1 support? → A: Calendar day, week, month, and year in Vietnam time (UTC+7), without a custom date range.
- Q: When must FE-10 refresh its dashboard data? → A: Reload on initial page load, filter application, or explicit Manager refresh; do not refresh automatically on a timer.

### Session 2026-11-12

- Q: FE-08 now lets store-pickup orders be paid in cash at the branch counter.
  Does that cash count as retail revenue? → A: Yes. A branch order whose cash
  collection is confirmed by authorized Staff of that branch is a verified
  retail payment. Its revenue is the branch order's product value after the
  allocated discount (pickup has no delivery fee), and the Staff confirmation
  time in Vietnam time decides the reporting period. A cash order that is not
  yet confirmed, cancelled, or expired is never counted.
- Q: Does the dashboard split revenue by payment method or show daily cash? →
  A: No. FE-10 keeps its five KPI cards (FR-016). The daily cash total used to
  check the cash drawer is an operational view owned by FE-08.

### Session 2026-11-14 (review against the code on `develop`)

- Q: The capability `REPORTING_EXECUTIVE_VIEW` does not exist in account
  management. How is it granted? → A: V1 grants it to exactly the role
  `MANAGER` with account status `ACTIVE`; no other role holds it and FE-09
  parameter authority never implies it. The branch scope is the Manager's
  active `account_location_assignments` (exposed as the current actor's active
  location IDs). A separate capability table is out of V1 scope.
- Q: Which time puts a verified retail payment in a period? → A: The time the
  branch order became `PAID`, recorded by FE-08 as `retail_orders.paid_at`
  (verified VNPay evidence applied, zero-total acceptance, or Staff cash
  confirmation). Orders paid before that column existed take the cash
  confirmation time, else the checkout's last update time.
- Q: What is a "fully paid final workshop invoice" in the current settlement
  model? → A: A settlement folio (`settlement_final_bills`) whose lifecycle is
  `FINALIZED`, which FE-03 sets only when the balance is zero and no
  collection is pending. Its revenue is the post-promotion amount plus the
  confirmed charges (surcharges and add-ons); the deposit is already inside the
  post-promotion amount, so it is counted once. Its fully-paid time is the
  `FOLIO_FINALIZED` audit time, else the latest confirmed collection or
  verified final payment. The branch is the location of the booked session.
  A finalized folio whose session location cannot be resolved is not counted
  and marks workshop revenue `PARTIAL` (reason `WORKSHOP_LOCATION_UNRESOLVED`).
- Q: Which date puts a completed session into a period for utilization? → A:
  Its scheduled start time in Vietnam time. A session is completed when its
  state is `ATTENDANCE_FINALIZED`; checked-in participants are its session
  entitlements in state `CHECKED_IN`.
- Q: Does the screen need Apply and Refresh buttons? → A: No (Thinh,
  2026-11-14). Each filter applies as soon as it is chosen, and picking a date
  shows exactly that day. The Manager refreshes by reloading the page (F5),
  which counts as the explicit refresh in FR-023. The data never reloads on a
  timer. A failed load still shows a Retry action (FR-014).
- Q: How does the screen list the branches a Manager may filter? → A: From the
  branches returned for the default (all authorized branches) view; no extra
  endpoint is needed.

### Session 2026-11-16 (trends requested by the supervisor)

- Q: Does the dashboard show trends, not only totals? → A: Yes (Thinh,
  2026-11-16, supervisor request). For the chosen period and branches the
  dashboard shows retail and workshop trends by hour (a day), by day (a week
  or a month) or by month (a year), each compared with the previous period of
  the same length (FR-027 to FR-030).
- Q: Which retail trends? → A: Orders placed, and of those orders how many
  were paid, cancelled or expired unpaid, by the time the order was placed;
  retail revenue by the time it was paid (the same facts as the revenue KPI).
- Q: Which workshop trends? → A: Tickets booked, and of those how many were
  paid, cancelled or abandoned (group expired unpaid), by the time the booking
  group was placed; participant places registered, checked in, no-show and
  cancelled, by the scheduled start of the session; workshop revenue by the
  time the folio became fully paid (the same facts as the revenue KPI). One
  place is one ticket at one session, so a two-session package counts twice.
  "No-show" exists only after the session's attendance is finalized.
- Q: How is a group-booking ticket folio placed in a branch? → A: 003.3 opens
  one folio per 003.1 ticket and uses the ticket code as the folio reference.
  The branch is the session of that ticket's Operations ticket; older direct
  booking folios keep the previous rule. A finalization audit recorded under
  the folio bill reference counts as the fully-paid time.
- Q: May the dashboard link to review moderation? → A: Yes, for now (Thinh,
  2026-11-16). FE-11 added a "Quản lý đánh giá" button in the dashboard header
  that opens `/review-moderation`; it is the only navigation shortcut allowed
  on the dashboard (FR-016). The sidebar link stays the main entry.

### Session 2026-11-22 (navigation shell; owner directive)

- Q: Is the dashboard still its own page with its own menu entry and review-moderation button? → A: It is still the page `/manager/dashboard`, but Manager Home (formerly 013, now `014-navigation-shell` and this spec) is merged
  into it: the page also shows today's operations and recent events around the unchanged revenue report (filters, five KPI cards, trends, branch table, FR-016 to FR-030
  rules unchanged). The sidebar entry becomes the "Dashboard" group of the new rail, and the "Quản lý đánh giá" header button is removed because review moderation is a tab
  of the "Khách hàng" group. Decision of Hồ Hoàng Quốc; details in `014-navigation-shell/spec.md` Session 2026-11-22.
- Q: How does the revenue report look inside the shell? → A: (Thinh, 2026-11-22) It uses the full page width. Each figure keeps one colour
  everywhere: retail amber, workshop blue, paid retail orders green, workshop utilization violet, totals dark. Every label of the revenue
  report follows the VI/EN switch, like the operations blocks of this page (FR-038). Trend charts are drawn at their real width (no stretched text), write
  the value above each bar and point (only each series' peak when a period has more than 16 points), and count charts use whole-number
  axes. The workshop trend panel shows revenue and participants side by side, then tickets booked and cancelled (FR-031).

### Session 2026-11-23 (best sellers)

- Q: Does the dashboard show what sells best? → A: Yes (Thinh, 2026-11-23). For the same period and branches the revenue report
  lists the top 5 products and the top 5 workshop packages, read through `GET /api/v1/executive-reports/top-sellers` with the same
  filters and Manager scope rule as the KPI report (FR-032, FR-033). There is no previous-period comparison for these lists.
- Q: Which facts rank products? → A: Units in VND branch orders whose payment became `PAID` in the period, by payment time and
  order branch (the same facts as the retail revenue KPI). The amount shown is the sold lines at their unit price, before order
  discounts, so it is not the revenue KPI.
- Q: Which facts rank workshop packages? → A: Tickets with status confirmed, completed or no-show in booking groups placed in
  the period (the "confirmed" facts of the ticket trend), at the branch of the line's first session. The amount shown is the
  package price per participant of those tickets, before promotions. Cancelled or abandoned tickets do not count.
- Q: How are ties and names settled? → A: More units or tickets first, then the higher amount, then the lower ID. A product uses
  its current catalogue name; a package uses its current name, or the name snapshot of the booking line if it no longer exists.

### Session 2026-11-25 (Manager Home merged into this spec)

Manager Home was `013-manager-home`. The folder is now `014-navigation-shell` (rail, tabs, page header and badges only). The two operations blocks it showed on the dashboard page
are owned here. The decisions below were taken for Manager Home on 2026-11-18 and are kept; no behavior changed by the move.

- Q: Are cancelled sessions counted in "sessions today"? → A: Yes. All of today's sessions are counted, cancelled ones included, with the number of cancelled ones shown separately ("of which N cancelled"). Check-in progress is measured over the sessions that are not cancelled.
- Q: Does recent events include refused attempts from the Settlement audit as well as the Operations audit? → A: Yes, both sources, merged newest first. If one source cannot be read, the other is still shown with a note that part of the data is missing.
- Q: Is there a "needs attention now" block of overdue items? → A: No. Dropped from V1 (owner decision Hồ Hoàng Quốc, 2026-11-22): "overdue" has no definition and no owner read.
- Q: Where do the pending-work counts live? → A: In the navigation shell badges (`014-navigation-shell`), not on this page.

### Session 2026-12-14 (previous period of a trend)

- Q: Which previous period does a trend compare with (FR-030)? → A: The
  previous calendar period (Thinh, 2026-12-14, review): the whole month or year
  before for a finished period, and the same elapsed time from its start for a
  period still running. The previous window MUST end at the start of the
  current one at the latest, so months and years of different lengths neither
  overlap nor skip a day (March compared 1 Feb to 4 Mar before).
- Q: What does the trend section show when its read is refused with 401 or
  403? → A: The same as the best sellers (FR-033) and the KPI report: access
  denial worded as the KPI report words it (`error.401`/`error.403`) and no
  Retry; any other failure keeps the trend error with Retry (Thinh,
  2026-12-14).
- Q: Which branches does today's operations (FR-034, FR-035) list and count?
  → A: Only the Manager's active branch assignments, the same set the revenue
  report's "All" covers (FR-006, SC-011, SC-015) (Thinh, 2026-12-14). The
  branch picker offers only those branches, and "All" is the sum of one
  per-branch read for each of them, never the owner's read without a branch,
  which counts every branch of the system. The assignments come from the
  profile's `locations`; if they are unknown the block is unavailable, and if
  one branch cannot be read the block is unavailable rather than a partial
  total (FR-037). Check-in progress is shown only when every branch gives it.
  The 003.2 reads (`/api/v1/workshop-locations`,
  `/api/v1/workshop-day-summaries`) are unchanged.

### Session 2026-12-12 (retail orders cancelled after payment; FE-08 FR-08-078, T110)

- Q: How does the dashboard treat a retail branch order that was paid and then
  cancelled by the retail domain (failed delivery, carrier return, failed
  inspection, pickup not collected)? → A: FE-08 keeps its payment state
  `PAID` and sets `cancelled_at`. Such an order MUST NOT count in retail
  revenue, the paid-order count, the revenue trend or the best sellers; in the
  order-outcome trend it counts as cancelled. The period is not re-attributed:
  the order simply leaves the period it was paid in.
- Q: Where does the Manager see the refunds? → A: The retail revenue card keeps
  its place among the five KPI cards; when the period has FE-08 refund
  requests (pending or refunded, by creation time) its hint adds "Hoàn tiền
  <amount> (<n> yêu cầu)". The report exposes `retailRefundAmount` and
  `retailRefundCount` per branch and in total. No sixth card is added.
  *(Session 2026-12-22 adds a sixth card for custom-order revenue; retail
  refunds stay in the retail card's hint.)*

### Session 2026-12-22 (custom-made ring orders; owner request, approved by Tech Lead Phan Sơn and custom-order owner Đạt)

- Q: Does total revenue include custom-made ring orders (FE-04 custom
  manufacturing)? → A: Yes (Thinh, 2026-12-22, approved by Phan Sơn and Đạt).
  Until now total revenue was retail plus workshop only, so a delivered custom
  order never raised it. Custom-order revenue is a third revenue source and
  total revenue is the sum of the three (FR-002, FR-010, FR-039).
- Q: Which custom-order facts count, and when? → A: The one verified full VNPay
  payment of an order: a `custom_order_payment_context` row with status `PAID`,
  amount `amount_vnd` minus its `shipping_fee_vnd` (product value without the
  delivery fee, as retail), at the time the row became `PAID` (`updated_at`;
  the row is written once and never changed afterwards, and the table has no
  `paid_at`). A custom order is paid in full once, so there is no deposit to
  split. An order cancelled after payment (`custom_orders.cancelled_at`, failed
  inspection) leaves the period it was paid in, as a retail order does
  (Session 2026-12-12). Only VND counts; another currency is left out with
  `NON_VND_EXCLUDED`.
- Q: Which branch owns a custom order? → A: `custom_orders.pickup_location_id`,
  set when the payment is verified (the pickup branch, or the branch serving
  the inner-city address). A paid order without a branch (only orders paid
  before V236) is not attributed to any branch; when one falls in the period
  the source is partial with reason `CUSTOM_LOCATION_UNRESOLVED`, as workshop
  folios without a branch are.
- Q: How is it shown? → A: A sixth KPI card "Doanh thu nhẫn đặt làm" between
  workshop revenue and total revenue. Its hint gives the paid custom-order
  count and, when the period has custom-order refund requests (pending or
  refunded, by creation time, `custom_order_refund_requests`), adds "Hoàn tiền
  <amount> (<n> yêu cầu)"; refunds are never subtracted. The branch table gains
  a "Đặt làm" column. The trends gain a custom-order panel: paid orders and
  revenue by hour, day or month against the previous period, from the same
  facts as the card. Best sellers are unchanged: a custom order has no
  catalogue product.
- Q: How does reporting read it? → A: As for the other sources, with read-only
  aggregate SQL in `reporting.source`; reporting never depends on
  `custommanufacturing` code (Modulith rule unchanged). Đạt reviews the
  queries, as FE-08 and FE-03 review theirs.

## User Scenarios & Testing

### User Story 1 - View Executive Manager Dashboard (Priority: P1)

As an authorized Manager, I want to open one dashboard containing verified
revenue and operational KPI cards for my permitted period and branches so that I
can evaluate business performance.

**Why this priority**: The five KPI cards and branch breakdown are the complete
business value of FE-10 V1; no separate Manager landing page is needed.

**Independent Test**: A Manager opens the dashboard, chooses a supported period
and permitted branch set, and compares all five KPI cards and branch rows with
the corresponding verified source facts without changing business records.

**Acceptance Scenarios**:

1. **Given** the user is an authenticated authorized Manager, **When** the user opens the dashboard, **Then** the system displays the five read-only KPI cards for the permitted business scope.
2. **Given** the user is not authorized as a Manager, **When** the user attempts to open the dashboard, **Then** the system denies access and does not reveal KPI or revenue values.

3. **Given** the Manager opens the dashboard, **When** the default view loads, **Then** the system displays consolidated metrics from the first day of the current calendar month through the current time in Vietnam time (UTC+7) across all branches within the Manager's authorized scope.
4. **Given** the Manager selects a supported calendar period and permitted branch scope, **When** the Manager applies the filters, **Then** the system displays verified retail revenue, verified workshop revenue, their total, paid retail order count, and workshop utilization for exactly that scope.
5. **Given** the selected period contains no verified records, **When** the dashboard loads, **Then** the system displays an explicit empty state and does not infer revenue from missing transactions.
6. **Given** a workshop has a verified deposit and later receives a final invoice containing actual surcharges, **When** the final invoice becomes fully paid, **Then** the dashboard recognizes the final invoice total once in the reporting period containing the fully-paid date and does not add the deposit again.
7. **Given** one verified grouped payment contains branch orders from multiple branches, **When** branch revenue is calculated, **Then** each branch receives its product value after allocated discounts and no delivery fee is counted as store revenue.
8. **Given** completed workshop sessions in the selected scope have recorded capacity and check-ins, **When** workshop utilization is calculated, **Then** the system divides their total checked-in participants by their total configured capacity and excludes cancelled or not-yet-completed sessions.
9. **Given** a verified event occurs near a calendar-day boundary, **When** the dashboard assigns the event to a reporting period, **Then** the event date is determined using Vietnam time (UTC+7).
10. **Given** the Manager selects a calendar day, week, month, or year, **When** the period is applied, **Then** the dashboard uses the complete selected calendar period, or the elapsed portion through the current time when the selected period is still in progress, in Vietnam time (UTC+7).

---

### User Story 2 - Understand Data Quality and Refresh Results (Priority: P2)

As an authorized Manager, I want to know when dashboard data is empty,
incomplete, or unavailable so that I do not make decisions from misleading
totals.

**Why this priority**: A visible data-quality state protects business decisions while allowing the dashboard to remain useful when one source is unavailable.

**Independent Test**: A dashboard test provides empty, partial, unavailable,
and complete source states and verifies that each state is represented distinctly.

**Acceptance Scenarios**:

1. **Given** only some metric sources are available, **When** the dashboard is displayed, **Then** the affected KPI is marked incomplete and the overall view does not claim to be fully consolidated.
2. **Given** a filter is invalid or outside the Manager's permitted scope, **When** the Manager applies it, **Then** the system rejects it and preserves the last valid dashboard view.
3. **Given** a metric retrieval attempt fails, **When** the Manager requests the dashboard, **Then** the system shows a safe unavailable state and allows an eligible retry without changing business data.
4. **Given** the dashboard is open and newer verified records become available, **When** no filter is changed and the Manager does not request a refresh, **Then** the current view remains stable and continues to display its last-updated time.
5. **Given** the Manager opens the dashboard, applies a supported filter, or explicitly requests a refresh, **When** metric retrieval succeeds, **Then** the system reloads the latest committed verified records and displays the new last-updated time.

### User Story 3 - Check today's operations (Priority: P2)

As an authorized Manager, I want to see how many workshop sessions run today and how far check-in has progressed, for all branches or one branch, so that I can tell whether the day is running normally. It shows operations only: no revenue and no utilization, because the revenue report owns those.

**Independent Test**: With sessions scheduled today at two branches, view all branches, then pick one, and compare with the session board.

**Acceptance Scenarios**:

1. **Given** 6 sessions today across two branches, **When** the dashboard opens, **Then** the block shows 6 sessions and the combined check-in progress.
2. **Given** the Manager picks one branch, **When** the selection is applied, **Then** the block shows only that branch's sessions and progress, and the revenue report is unaffected.
3. **Given** no session is scheduled today, **When** the dashboard opens, **Then** the block says there are no sessions today.
4. **Given** 6 sessions today of which 1 is cancelled, **When** the dashboard opens, **Then** the block shows 6 sessions with "of which 1 cancelled", and check-in progress covers only the 5 sessions that are not cancelled.

### User Story 4 - Notice recent events (Priority: P3)

As an authorized Manager, I want to see the few most recent events worth a look (refused access attempts and package availability changes) and open the audit log for more.

**Independent Test**: Produce a refused access attempt and a package availability change; both appear, newest first; the audit link opens the audit log.

**Acceptance Scenarios**:

1. **Given** recent refused attempts and a package availability change, **When** the dashboard opens, **Then** the newest few appear with time, who and what, and a link opens the audit log.
2. **Given** none in the period, **When** the dashboard opens, **Then** the block says nothing recent.
3. **Given** the audit data is unavailable, **When** the dashboard opens, **Then** the block shows an unavailable state without affecting other blocks.
4. **Given** the Settlement audit cannot be read but the Operations audit can, **When** the dashboard opens, **Then** the Operations events appear with a note that part of the data is missing.
5. **Given** the Settlement audit cannot yet be narrowed to refused attempts, **When** the dashboard opens, **Then** the Operations events appear and the block says the Settlement source is not yet included.

### Edge Cases

- The audit screen is not available in an environment: the recent-events block is hidden or unavailable and no link points to a missing page.
- The Manager picks a branch for today's operations and then refreshes: the choice is kept for the visit only; it is not a saved preference.
- The selected period is valid but contains no verified business records.
- The selected branch is valid but has no records for the selected period.
- The Manager attempts to select a branch outside the permitted scope.
- A source contains records for only part of the selected period.
- A source is unavailable during aggregation.
- New verified records arrive while the dashboard remains open without a filter change or explicit refresh.
- A user session expires or the user's Manager permission is removed while viewing the dashboard.
- An Admin authorized to view a parameter-impact summary attempts to use that permission to access FE-10 executive revenue or branch KPIs.

## Requirements

### Route masking synchronization (2026-11-20)

The Manager Dashboard browser route `/manager/dashboard` has the exact allowlist `MANAGER`. A signed-in `MEMBER`, `STAFF`, or `ADMIN` direct navigation is replaced to `/404` before a KPI or trend request begins. This is browser non-disclosure only; the Manager-only server authorization in FR-001, FR-003 and FR-017 remains authoritative and API denial remains typed rather than being rewritten by the browser.

### Functional Requirements

- **FR-001**: The system MUST allow an authenticated active account with
  `REPORTING_EXECUTIVE_VIEW` and at least one active
  `account_location_assignments` to open the Manager Dashboard. In V1 the
  capability is held by exactly the `MANAGER` role with `ACTIVE` status
  (Session 2026-11-14).
- **FR-002**: The system MUST display exactly six read-only KPI summary cards
  for the selected permitted scope: verified retail revenue, verified workshop
  revenue, verified custom-order revenue, total verified revenue, paid retail
  order count, and workshop utilization (Session 2026-12-22; five cards
  before).
- **FR-003**: The system MUST restrict executive revenue values and branch KPI
  values to accounts with `REPORTING_EXECUTIVE_VIEW`; Admin parameter-
  configuration authority MUST NOT imply that capability.
- **FR-004**: When the Executive Revenue Dashboard opens, the system MUST load a default reporting period beginning at 00:00:00 on the first day of the current calendar month and ending at the current time, interpreted in Vietnam time (UTC+7), across all branches within the Manager's authorized scope.
- **FR-005**: The system MUST allow the Manager to select a calendar day, Monday-through-Sunday calendar week, calendar month, or calendar year in Vietnam time (UTC+7); V1 MUST NOT provide a custom date-range filter.
- **FR-006**: The system MUST allow the Manager to select only stable branch
  identifiers within the Manager's active `account_location_assignments` scope. The
  identifier MUST be the immutable common `locationId: Long`, never a branch name or
  free-text workshop location.
- **FR-007**: The system MUST calculate dashboard metrics from verified recorded business data for the selected period and scope.
- **FR-008**: The system MUST display verified retail revenue and the count of fully paid retail branch orders supplied by the retail order domain.
- **FR-009**: The system MUST calculate workshop utilization for completed sessions as total checked-in participants divided by total configured capacity within the selected reporting scope; cancelled and not-yet-completed sessions MUST be excluded.
- **FR-010**: For every selected permitted branch scope, the system MUST display verified retail revenue, verified workshop revenue, verified custom-order revenue, total verified revenue calculated as the sum of the three, paid retail order count, and workshop utilization (Session 2026-12-22).
- **FR-011**: The system MUST preserve the last valid dashboard view when a period or branch filter is rejected.
- **FR-012**: The system MUST identify empty, unavailable, and partial data
  states separately from complete data.
- **FR-013**: The system MUST NOT present an unavailable source or missing
  source records as zero or as complete verified revenue.
- **FR-014**: The system MUST allow an eligible Manager to retry an unavailable dashboard view.
- **FR-015**: The system MUST keep dashboard viewing and filtering read-only; these actions MUST NOT change orders, payments, workshop records, products, promotions, or other operational master data.
- **FR-016**: The V1 dashboard MUST contain only its period/branch filters,
  five KPI cards, the trend section (FR-027, Session 2026-11-16), the
  best-seller lists (FR-032, Session 2026-11-23), per-branch
  KPI rows, data-quality notices, a Retry action after a failed load (page
  reload is the refresh control, Session 2026-11-14); it MUST NOT include
  operational-list navigation cards, pending-work cards, or metrics owned by
  another feature. The FE-11 review-moderation header shortcut (Session
  2026-11-16) is removed; review moderation is a tab of the "Khách hàng"
  group. The two operations blocks shown around the revenue report on the same
  page (today's operations and recent events) are governed by FR-034 to FR-038
  (Session 2026-11-25).
- **FR-017**: The system MUST deny access without revealing executive revenue values when the user is unauthenticated, locked, no longer authorized, or outside the Manager role boundary.
- **FR-018**: The system MUST provide a clear safe state when the session expires or authorization changes during dashboard use.
- **FR-019**: The system MUST recognize workshop revenue from the final invoice total only after that invoice is fully paid, including recorded actual surcharges and excluding a second count of the earlier 50% deposit; the fully-paid date MUST determine the reporting period.
- **FR-020**: For a verified grouped retail payment containing orders from multiple branches, the system MUST attribute each branch's product value after allocated discounts to that branch and MUST exclude delivery fees from store revenue.
- **FR-021**: The system MUST interpret payment dates, workshop dates, filter boundaries, and reporting periods using Vietnam time (UTC+7).
- **FR-022**: The system MUST NOT treat permission to view an Admin parameter-impact summary as permission to view FE-10 executive revenue or branch KPIs.
- **FR-023**: The system MUST reload dashboard data on initial page load, successful filter application, and explicit Manager refresh; V1 MUST NOT refresh dashboard data automatically on a timer.
- **FR-024**: The system MUST display the last successful dashboard update time in Vietnam time (UTC+7).
- **FR-025**: The system MUST accept only `VND` monetary facts for FE-10 V1.
  A non-`VND` source fact MUST NOT be converted or included in a revenue total;
  the affected result MUST be partial with safe quality metadata.
- **FR-026**: The system MUST include a retail order in dashboard revenue and
  paid-order count only after its payment is successfully verified and the
  verified outcome is committed by the retail domain. A verified payment is
  either verified VNPay evidence or a counter cash collection confirmed by
  authorized branch Staff (FE-08 FR-08-045); for cash, the confirmation time
  in Vietnam time determines the reporting period. Unconfirmed, cancelled, or
  expired cash orders MUST NOT contribute to any KPI, nor MAY a paid order the
  retail domain cancelled after payment (Session 2026-12-12). A Manager refresh MUST
  read the latest committed verified facts; pending or failed payment attempts
  MUST NOT contribute to any KPI.
- **FR-027**: For the selected period and branches the system MUST show
  trends bucketed in Vietnam time by hour for a day, by day for a week or a
  month, and by month for a year, up to the current time, read through
  `GET /api/v1/executive-reports/trends` with the same filters and the same
  Manager scope rule as the KPI report (Session 2026-11-16).
- **FR-028**: Retail trends MUST show orders placed with how many were paid,
  cancelled and expired, by placement time, and retail revenue by payment
  time using the FR-020/FR-026 facts.
- **FR-029**: Workshop trends MUST show tickets booked with how many were
  paid, cancelled and abandoned, by booking time; participant places
  registered, checked in, no-show and cancelled, by session start; and
  workshop revenue by fully-paid time using the FR-019 facts.
- **FR-030**: Each trend summary MUST compare with the previous period of the
  same length. A trend source that cannot be read MUST be named and shown as
  unknown, never as zero (FR-013).
- **FR-031**: Every label, notice and number format of the revenue report MUST
  follow the Vietnamese/English language switch. Trend charts MUST show each
  non-zero value on its bar or point (only each series' peak when a period has
  more than 16 points), count charts MUST use whole-number axes, and a missing
  value MUST stay a gap, never a zero (Session 2026-11-22).
- **FR-032**: For the selected period and branches the system MUST list the
  top 5 products by units in VND branch orders paid in the period (FR-026
  facts) and the top 5 workshop packages by tickets confirmed, completed or
  marked no-show in booking groups placed in the period at the branch of the
  first session, read through `GET /api/v1/executive-reports/top-sellers` with
  the same filters and the same Manager scope rule as the KPI report. Ties go
  to the higher amount before discounts, then the lower ID (Session
  2026-11-23).
- **FR-033**: Each best-seller row MUST show its rank, name, count (units or
  tickets) and a bar, and on hover or keyboard focus its amount before
  discounts and its share of the five. A list whose source cannot be read MUST
  be shown as unavailable, never as empty (FR-013); an empty period MUST show
  an empty-list notice; a failed load MUST offer Retry without hiding the rest
  of the dashboard, except an authentication or authorization failure (401/403),
  which is access denial under FR-017 and FR-018 and offers no Retry.
- **FR-034** *(today's operations)*: The dashboard MUST show the number of workshop sessions scheduled today, cancelled ones included, with the number of cancelled sessions shown separately, and the check-in progress (participants checked in out of participants expected, over the sessions that are not cancelled), for all branches or one branch chosen by the Manager. "Expected" means the participants who hold a valid ticket for those sessions; it is not the sessions' capacity, which is what the utilization KPI uses (proposed definition; the workshop operations owner confirms it). "Today" is the Vietnam calendar day (UTC+7). This block MUST NOT show revenue or workshop utilization (Session 2026-11-25).
- **FR-035** *(branch choice)*: The branch selection of FR-034 applies only to today's operations block, defaults to all branches, offers only branches the Manager may see, and is kept for the visit only.
- **FR-036** *(recent events)*: The dashboard MUST show up to five of the most recent events from the last 24 hours, newest first, each with time, who and what, limited to what the audit review already exposes (no personal data), and a link to the audit log. The events are refused access attempts from both the Operations audit and the Settlement audit, and package availability changes from the Operations audit, merged into one list. If one source cannot be read, the events of the other are still shown with a note that part of the data is missing; the block is unavailable only when neither can be read. A source not delivered yet (the Settlement audit cannot be narrowed to refused attempts until its owner adds that) is stated as "not yet included", which is different from a failed read. Up to five events in 24 hours is a proposed default, not a decided limit.
- **FR-037** *(independent blocks)*: Each operations block loads and fails on its own, with its own retry. A block that is loading shows a loading state; a block that fails MUST NOT display 0 and MUST NOT affect the revenue report or the other block (FR-013).
- **FR-038** *(language, layout, accessibility)*: Labels of the operations blocks follow the VI/EN switch. The blocks are usable at 375 px width with no horizontal scrolling. Every figure has a text label, state is never conveyed by colour alone, and the blocks are operable by keyboard. Access follows FR-001 and FR-017; the server decides, and the route masking of `/manager/home` is owned by `014-navigation-shell`.
- **FR-039** *(custom-order revenue, Session 2026-12-22)*: The system MUST
  report verified custom-order revenue per branch and in total: for each custom
  order whose full VNPay payment became `PAID` in the period and that was not
  cancelled afterwards, the paid amount minus its delivery fee, attributed to
  the order's branch (`pickup_location_id`), in VND only. It MUST also report
  the paid custom-order count and the custom-order refund requests created in
  the period (amount and count), shown next to the revenue and never
  subtracted from it. A paid order in the period without a branch makes the
  source partial (`CUSTOM_LOCATION_UNRESOLVED`); an unreadable source makes the
  card, the "Đặt làm" column and the total null, never zero (FR-013). The
  trends show the same revenue and paid-order count per bucket and for the
  previous period (FR-030).

### Key Entities

- **Dashboard View**: A read-only presentation of business metrics for a reporting period and permitted branch scope.
- **Reporting Scope**: A selected calendar day, Monday-through-Sunday week, month, or year interpreted using Vietnam time (UTC+7), together with the branch set used to constrain all displayed metrics. A current period ends at the current time; a completed period uses its full calendar boundaries.
- **Verified Business Record**: A recorded retail, payment, workshop, or branch fact eligible to contribute to a dashboard metric after its owning workflow has verified it. For workshop revenue, this is the fully paid final invoice rather than the deposit as a separate revenue record.
- **Branch Revenue Contribution**: The product value of a verified branch order after its allocated discounts, excluding delivery fees, attributed to the branch that owns that order.
- **KPI Snapshot**: The required indicators for a reporting scope: verified retail revenue, verified workshop revenue, verified custom-order revenue (Session 2026-12-22), total verified revenue, paid retail order count, and workshop utilization. Workshop utilization uses actual check-ins against configured capacity for completed sessions.
- **Best Seller**: One ranked product or workshop package for a reporting scope, with its count (units or tickets) and its amount before discounts; a read-only aggregate, never an order or ticket row.
- **Data Quality Notice**: A visible status describing empty, unavailable, or
  partial source data and the time of the last successful dashboard update.
- **Today's operations summary**: Sessions scheduled today and check-in progress for the chosen scope. Owned by workshop operations (003.2); the dashboard keeps no copy.
- **Recent event**: A refused access attempt or package availability change with time, who and what. Owned by the audit review of 003.2 and 003.3; the dashboard keeps no copy.

## Success Criteria

### Measurable Outcomes

- **SC-001**: In an authorized Manager test journey, the default dashboard view is displayed successfully in at least 95% of attempts when required source data is available.
- **SC-002**: In 100% of authorization tests, Member, Staff, and Admin users cannot view executive revenue values.
- **SC-003**: In 100% of scope tests, a Manager cannot view KPI or revenue data for a branch outside the Manager's permitted scope.
- **SC-004**: In 100% of data-quality tests, empty, unavailable, and partial data states are visibly distinguished from complete data.
- **SC-005**: In 100% of read-only behavior tests, viewing or filtering the dashboard leaves order, payment, workshop, product, promotion, and master-data records unchanged.
- **SC-006**: A Manager can change the reporting period and branch scope and identify the active scope within one dashboard journey.
- **SC-007**: In 100% of reporting-boundary tests, verified events are assigned to the correct calendar day and reporting period using Vietnam time (UTC+7).
- **SC-008**: In 100% of cross-feature authorization tests, an Admin's parameter-impact permission does not expose FE-10 executive revenue, branch rankings, customer details, or individual order and payment details.
- **SC-009**: In 100% of complete-data branch views, all six required KPI values (Session 2026-12-22) are shown for the active reporting period and branch scope.
- **SC-010**: In 100% of default-view tests, the initial reporting period starts on the first day of the current calendar month and ends at the current time in Vietnam time (UTC+7).
- **SC-011**: In 100% of default-scope tests, the initial dashboard consolidates exactly all branches within the Manager's authorized scope and no unauthorized branch.
- **SC-012**: In 100% of period-filter tests, day, Monday-through-Sunday week, month, and year boundaries are applied correctly in Vietnam time (UTC+7), and no custom date-range control is offered.
- **SC-013**: In 100% of refresh-behavior tests, dashboard data reloads on initial load, successful filter application, or explicit refresh, remains stable without those actions, and shows the last successful update time.
- **SC-014**: In 100% of source-failure checks, when today's operations or recent events fails, the other block and the revenue report still show their data, and no failed block is shown as 0.
- **SC-015**: Today's operations shows no revenue and no utilization figure in any check, and its session count equals the session board's count for the same day and scope.

## Assumptions

- FE-08 remains the owner of retail order and verified retail payment outcomes; FE-10 reads those outcomes and does not re-decide payment validity.
- The workshop feature remains the owner of workshop schedules, attendance, capacity, and utilization facts.
- Mland's MySQL authorization data determines whether a user is an authorized
  Manager. Active `account_location_assignments` records determine the locations in
  scope; Firebase claims and frontend state do not grant or widen that scope.
- Dashboard values are based on verified recorded business data; pending, failed, or missing transactions are not treated as revenue. A workshop deposit is not counted separately once its fully paid final invoice is recognized, and the fully-paid date assigns that revenue to a reporting period.
- For a grouped retail payment, each discount is allocated to the applicable branch order before revenue aggregation; delivery fees remain separate from branch and total store revenue.
- Workshop sessions expose their configured capacity, completion state, and recorded check-ins to FE-10; cancelled and future sessions do not contribute to actual utilization.
- The initial release does not include exports, scheduled reports, email delivery of reports, or custom date ranges. Comparison with the previous period of the same length is included for the trends (FR-030, Session 2026-11-16); the best-seller lists have none (Session 2026-11-23).
- The initial release does not include accounting reconciliation, profit calculation, tax reporting, or external carrier tracking.
- KPI formulas not explicitly defined in this specification will be finalized during planning if they affect implementation or acceptance tests.
- The permission-matrix conflict concerning Admin access is resolved for this feature by the approved Manager-only direction; the baseline matrix should be synchronized separately.
- FE-09 owns the Admin `Parameter Impact Summary`, which may show parameter values, before/after examples, aggregated usage or affected-value counts, and parameter audit history only within the parameter's authorized scope. FE-10 neither owns nor displays that summary.

