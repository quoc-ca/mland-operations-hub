---

description: "Dependency-ordered implementation tasks for FE-10"

---

# Tasks: Manager Dashboard

**Input**: Design documents from `features/010-manager-dashboard/`

**Prerequisites**: [spec.md](spec.md), [plan.md](plan.md),
[research.md](research.md), [data-model.md](data-model.md),
[quickstart.md](quickstart.md), and [contracts/](contracts/)

**Tests**: Verification tasks are included because the specification and project
constitution require evidence for authorization, public API behavior, KPI
formulas, source quality, read-only behavior, and Modulith boundaries.

**Path convention**: Backend and `documents/` paths are relative to the
repository root. Feature-document paths are relative to `ppswbs-spec/`.

**Status (2026-11-14)**: 36 of 50 tasks are done (T003 and T004 were done
earlier). The code differs from the planned file names, as follows:

- Authorization (T001, T012, T019–T021): the `REPORTING_EXECUTIVE_VIEW` capability
  is held by an `ACTIVE` `MANAGER` with active location assignments
  (spec Session 2026-11-14). Code:
  `ppswbs_backend/.../features/reporting/service/ManagerReportingAccess.java`.
- Sources (T006–T009, T013–T015): instead of new facades inside the source
  modules, reporting owns `reporting/source/ReportingSourcePort.java` with the
  read-only `JdbcReportingSourceAdapter.java`. This follows the FE-11
  review-eligibility precedent. Each query aggregates per branch in MySQL. The
  FE-08 owner adds `retail_orders.paid_at` (V136). FE-03 (Quoc) reviews the
  workshop queries.
- Composition and quality (T029, T036–T040): `reporting/service/ExecutiveReportService.java`
  and `ReportSourceQuality.java`. Errors go through `ReportingException.java`
  and `controller/ReportingExceptionHandler.java`.
- Endpoint (T031): `reporting/controller/ExecutiveReportController.java`, all
  profiles, `Cache-Control: no-store`. The local hard-coded demo service was removed.
- Frontend (T018, T022, T023, T032, T037, T041): `ppswbs_frontend/src/features/manager-dashboard/`
  `ManagerDashboardPage.jsx`, `managerDashboard.css` and `ManagerDashboardPage.test.jsx`,
  route `/manager/dashboard`, a Manager-only sidebar link and a Manager home card.
  The project uses JavaScript/JSX, not TypeScript.
- Tests: `reporting/service/ExecutiveReportServiceTest.java`,
  `reporting/service/ManagerReportingAccessTest.java` and the existing period tests.

Open: MySQL source-query integration test (T026), contract and journey tests
(T033–T035, T042, T043), Modulith boundary extension (T016, T047),
English labels (T045), query-boundary evidence (T046), and the final
security, verification and consistency reviews (T044, T048–T050).

**Implementation gate**: Generating this task list does not implement approved
capability/assignment enforcement, stable branch identity, or source lifecycles. T001 and T002 must be
completed with approved evidence before production implementation starts.

## Phase 1: Setup and decision synchronization

**Purpose**: Resolve the two decisions that code must not invent and align the
project baseline with the approved Manager-only FE-10 scope.

- [x] T001 Implement and evidence the approved `REPORTING_EXECUTIVE_VIEW` capability plus active MySQL `account_location_assignments` enforcement in the authorization owner; deny by default when either is missing, and do not grant the capability automatically to Admin parameter authority.
- [x] T002 Implement and evidence the approved immutable `locationId: Long` across active `account_location_assignments`, retail orders, workshop sessions/final invoices, and check-ins; current workshop location text is display-only and must not be used for authorization or aggregation.
- [x] T003 [P] Correct the `Executive dashboard` row and related footnotes in `documents/docs/report-3-software-requirement-specification/sections/03-i-overall-requirements/04-user-requirements/04-permission-matrix.md` to `No` for Guest, Member, Staff, and Admin and `Restricted` for branch-scoped Manager access, without removing FE-09 Admin parameter-impact evidence.
- [x] T004 [P] Register the Manager-only `GET /api/v1/executive-reports` contract and its current implementation maturity in `ppswbs-spec/APIs.md`, referencing `ppswbs-spec/features/010-manager-dashboard/contracts/manager-dashboard.openapi.yaml` and distinguishing FE-10 from FE-09 parameter-impact reporting.

**Checkpoint**: Role/capability mapping and stable branch identity are approved,
and the baseline no longer grants Admin or Staff FE-10 revenue access.

---

## Phase 2: Foundational source and module boundaries

**Purpose**: Establish the closed reporting module, minimal source-facade
contracts, authorization boundary, shared clock, and safe error contract needed
by every user story.

**CRITICAL**: No user-story production implementation should start until this
phase and its source dependencies are complete. Test doubles may be used only
for contract/unit work and must not be treated as production reporting data.

- [x] T005 Create the closed reporting module declaration with allowed dependencies limited to `accountmanagement::facade`, `readyringsales::facade`, `workshopbooking::facade`, and `operations::facade` in `ppswbs_backend/src/main/java/edu/fpt/sep490_g22/ppswbs_backend/features/reporting/package-info.java`.
- [x] T006 [P] Define `ManagerReportingAccessFacade` and immutable `ManagerReportingScope` in `ppswbs_backend/src/main/java/edu/fpt/sep490_g22/ppswbs_backend/features/accountmanagement/facade/ManagerReportingAccessFacade.java` and `ppswbs_backend/src/main/java/edu/fpt/sep490_g22/ppswbs_backend/features/accountmanagement/facade/ManagerReportingScope.java`, exposing only active Manager capability and authorized `locationId: Long` values for a verified UID.
- [x] T007 [P] Define `RetailReportingFacade` and immutable `RetailBranchAggregate` in `ppswbs_backend/src/main/java/edu/fpt/sep490_g22/ppswbs_backend/features/readyringsales/facade/RetailReportingFacade.java` and `ppswbs_backend/src/main/java/edu/fpt/sep490_g22/ppswbs_backend/features/readyringsales/facade/RetailBranchAggregate.java`; the contract must return product value after allocated discounts, exclude shipping, count each fully paid branch order once, and select by verified full-payment time.
- [x] T008 [P] Define `WorkshopReportingFacade`, `WorkshopRevenueAggregate`, and `WorkshopCapacityAggregate` in `ppswbs_backend/src/main/java/edu/fpt/sep490_g22/ppswbs_backend/features/workshopbooking/facade/WorkshopReportingFacade.java`, `ppswbs_backend/src/main/java/edu/fpt/sep490_g22/ppswbs_backend/features/workshopbooking/facade/WorkshopRevenueAggregate.java`, and `ppswbs_backend/src/main/java/edu/fpt/sep490_g22/ppswbs_backend/features/workshopbooking/facade/WorkshopCapacityAggregate.java`; count the final invoice total once at `fullyPaidAt`, never add the deposit again, and include only completed-session capacity.
- [x] T009 [P] Define `AttendanceReportingFacade` and immutable `AttendanceAggregate` in `ppswbs_backend/src/main/java/edu/fpt/sep490_g22/ppswbs_backend/features/operations/facade/AttendanceReportingFacade.java` and `ppswbs_backend/src/main/java/edu/fpt/sep490_g22/ppswbs_backend/features/operations/facade/AttendanceAggregate.java`, exposing accepted idempotent check-ins for completed sessions rather than bookings or reservations.
- [x] T010 [P] Add an injectable UTC `Clock` and the fixed business zone `Asia/Ho_Chi_Minh` in `ppswbs_backend/src/main/java/edu/fpt/sep490_g22/ppswbs_backend/features/reporting/infrastructure/ReportingTimeConfiguration.java` without reading the server-default timezone.
- [x] T011 [P] Add reporting-specific typed exceptions and contract-compatible safe error mapping in `ppswbs_backend/src/main/java/edu/fpt/sep490_g22/ppswbs_backend/features/reporting/web/ReportingExceptionHandler.java` and `ppswbs_backend/src/main/java/edu/fpt/sep490_g22/ppswbs_backend/features/reporting/web/ExecutiveReportErrorResponse.java`, preserving correlation IDs and exposing no stack trace, SQL detail, UID, branch assignment, or source payload.
- [x] T012 Implement `ManagerReportingAccessService` from the approved T001/T002 decisions in `ppswbs_backend/src/main/java/edu/fpt/sep490_g22/ppswbs_backend/features/accountmanagement/application/ManagerReportingAccessService.java`; resolve active account, Manager capability, and authorized location IDs from MySQL after Firebase identity verification and never from Firebase/email/provider claims.
- [x] T013 Implement the FE-08-owned aggregate adapter behind `RetailReportingFacade` in `ppswbs_backend/src/main/java/edu/fpt/sep490_g22/ppswbs_backend/features/readyringsales/application/RetailReportingService.java` and `ppswbs_backend/src/main/java/edu/fpt/sep490_g22/ppswbs_backend/features/readyringsales/infrastructure/RetailReportingRepository.java` only after paid branch-order facts exist; use JPA projections and do not infer payment validity inside FE-10.
- [x] T014 Implement the workshop-owned aggregate adapter behind `WorkshopReportingFacade` in `ppswbs_backend/src/main/java/edu/fpt/sep490_g22/ppswbs_backend/features/workshopbooking/application/WorkshopReportingService.java` and `ppswbs_backend/src/main/java/edu/fpt/sep490_g22/ppswbs_backend/features/workshopbooking/infrastructure/WorkshopReportingRepository.java` only after the approved final-invoice/`fullyPaidAt` and stable-branch facts exist; do not reconstruct final revenue from deposit attempts.
- [x] T015 Implement the operations-owned aggregate adapter behind `AttendanceReportingFacade` in `ppswbs_backend/src/main/java/edu/fpt/sep490_g22/ppswbs_backend/features/operations/application/AttendanceReportingService.java` and `ppswbs_backend/src/main/java/edu/fpt/sep490_g22/ppswbs_backend/features/operations/infrastructure/AttendanceReportingRepository.java` only after accepted check-in facts exist; keep raw participant records inside `operations`.
- [X] T016 Module boundary: `ModulithArchitectureTests.reportingDependsOnlyOnTheAccountFacade` proves `reporting` uses no class of readyringsales, workshop or other modules (only `accountmanagement :: facade`) and nothing depends on `reporting` (2026-12-13).

**Checkpoint**: FE-10 can authorize a Manager and consume minimized aggregate
contracts without cross-module repository access or guessed source facts.

---

## Phase 3: User Story 1 - View Executive Manager Dashboard (Priority: P1)

**Goal**: An authenticated authorized Manager can open one read-only dashboard
with the five required KPI cards, active period/branch scope, and no
operational-list navigation or unrelated business metrics.

**Independent Test**: Open the page as Manager, Member, Staff, Admin, a locked
account, and a Manager with limited branches; verify only the valid Manager
sees the dashboard and its five KPI cards while no business record changes.

### Tests for User Story 1

- [x] T017 [P] [US1] Write failing authorization and branch-scope tests for Manager allow, unauthenticated `401`, Member/Staff/Admin/locked-account `403`, and FE-09 parameter-impact permission denial in `ppswbs_backend/src/test/java/edu/fpt/sep490_g22/ppswbs_backend/reporting/ManagerDashboardAccessTest.java`.
- [x] T018 [P] [US1] Write React UI tests for exactly five KPI cards, scope notices, filter entry, loading state, and the absence of operational-list navigation in `ppswbs_frontend/src/features/manager-dashboard/pages/ManagerDashboardPage.test.tsx`.

### Implementation for User Story 1

- [x] T019 [P] [US1] Create immutable `AuthorizedBranchScope` in `ppswbs_backend/src/main/java/edu/fpt/sep490_g22/ppswbs_backend/features/reporting/domain/AuthorizedBranchScope.java`, containing only the approved capability and stable authorized branch identifiers; KPI values remain in the dashboard projection from T027.
- [x] T020 [US1] Implement early capability and complete-set branch authorization in `ppswbs_backend/src/main/java/edu/fpt/sep490_g22/ppswbs_backend/features/reporting/application/ManagerDashboardAccessService.java`, rejecting any explicitly requested unauthorized branch instead of silently removing it and calling no metric facade before authorization succeeds.
- [x] T021 [US1] Add authenticated protection for `/api/v1/executive-reports` in `ppswbs_backend/src/main/java/edu/fpt/sep490_g22/ppswbs_backend/configuration/SecurityConfiguration.java` and implement no rendered application route; business authorization must still be enforced through T020 rather than URL rules alone, and the API route's authentication entry point must emit the T011 contract-compatible safe `401` response.
- [x] T022 [US1] Implement the React dashboard shell in `ppswbs_frontend/src/features/manager-dashboard/pages/ManagerDashboardPage.tsx` and `components/ExecutiveKpiCards.tsx`, showing the five required KPI-card placeholders, Manager-only access, active branch scope, and no sample values or operational-list links.
- [x] T023 [US1] Add Manager-dashboard labels and safe access/scope messages in `ppswbs_frontend/src/features/manager-dashboard/` using the approved frontend localization approach, then complete T017-T018 with assertions that viewing/filtering leaves source records unchanged.

**Checkpoint**: The secure read-only shell proves the one-dashboard layout and
authorization boundary. It does not claim KPI values until the source gates and
the following P1 composition slice are complete.

---

## Phase 4: User Story 1 continuation - Compose KPI data and filters (Priority: P1)

**Goal**: A Manager can select an allowed day, Monday-through-Sunday week,
month, or year and permitted branches, then view the five required verified
KPIs as consolidated totals and branch rows.

**Independent Test**: Given fixed retail, final workshop invoice, completed
session capacity, and check-in aggregates, compare all five KPI values and
period boundaries with the source facts, including discounts, shipping
exclusion, deposit non-duplication, weighted utilization, and branch scope.

### Tests for User Story 1 continuation

- [x] T024 [P] [US1] Write failing fixed-clock tests for day/week/month/year ranges, Monday week start, adjacent half-open boundaries, current-period truncation, and default current-month-through-now behavior in `ppswbs_backend/src/test/java/edu/fpt/sep490_g22/ppswbs_backend/reporting/ReportingPeriodResolverTest.java`.
- [x] T025 [P] [US1] Write failing KPI composition tests for retail net revenue, shipping exclusion, final workshop invoice/deposit non-duplication, VND-only revenue, non-VND partial results, paid branch-order count, weighted `sum(check-ins) / sum(capacity) * 100`, and zero capacity in `ppswbs_backend/src/test/java/edu/fpt/sep490_g22/ppswbs_backend/reporting/KpiComposerTest.java`.
- [ ] T026 [P] [US1] **Partly done**: the design reads source facts with read-only SQL in `reporting.source` instead of source facades. Retail on the real schema: `RetailRefundMySqlIT` (paid time, discount, shipping excluded, cancelled after payment, QS-08/QS-19) and `ExecutiveReportReadOnlyMySqlTest`. Workshop `fullyPaidAt`, completed sessions and check-ins on real data wait for the FE-03 owner review (T056).

### Implementation for User Story 1 continuation

- [x] T027 [P] [US1] Create `PeriodType`, `ReportingPeriod`, `KpiValues`, `BranchKpi`, and `DashboardSnapshot` immutable value objects in `ppswbs_backend/src/main/java/edu/fpt/sep490_g22/ppswbs_backend/features/reporting/domain/PeriodType.java`, `ppswbs_backend/src/main/java/edu/fpt/sep490_g22/ppswbs_backend/features/reporting/domain/ReportingPeriod.java`, `ppswbs_backend/src/main/java/edu/fpt/sep490_g22/ppswbs_backend/features/reporting/domain/KpiValues.java`, `ppswbs_backend/src/main/java/edu/fpt/sep490_g22/ppswbs_backend/features/reporting/domain/BranchKpi.java`, and `ppswbs_backend/src/main/java/edu/fpt/sep490_g22/ppswbs_backend/features/reporting/domain/DashboardSnapshot.java`; monetary/count values are non-negative, API revenue fields serialize as decimal strings, unknown values remain nullable, and branch display names are never authorization keys.
- [x] T028 [US1] Implement `ReportingPeriodResolver` in `ppswbs_backend/src/main/java/edu/fpt/sep490_g22/ppswbs_backend/features/reporting/application/ReportingPeriodResolver.java`, converting `Asia/Ho_Chi_Minh` calendar periods to `[startInclusive, endExclusive)` instants and rejecting custom ranges, malformed dates, and future-only periods with `INVALID_REPORTING_PERIOD`.
- [x] T029 [US1] Implement source orchestration and KPI composition in `ppswbs_backend/src/main/java/edu/fpt/sep490_g22/ppswbs_backend/features/reporting/application/ExecutiveReportQueryService.java` and `ppswbs_backend/src/main/java/edu/fpt/sep490_g22/ppswbs_backend/features/reporting/application/KpiComposer.java`; pass one authorized branch set and interval to every facade, accept VND monetary facts only, mark a non-VND source partial without conversion, and compute consolidated utilization from summed numerator/denominator rather than branch percentages.
- [x] T030 [P] [US1] Create explicit request/response DTOs and mapping for the OpenAPI fields in `ppswbs_backend/src/main/java/edu/fpt/sep490_g22/ppswbs_backend/features/reporting/web/ExecutiveReportQuery.java`, `ppswbs_backend/src/main/java/edu/fpt/sep490_g22/ppswbs_backend/features/reporting/web/ExecutiveReportResponse.java`, and `ppswbs_backend/src/main/java/edu/fpt/sep490_g22/ppswbs_backend/features/reporting/web/ExecutiveReportMapper.java`, including decimal-string revenue values, and returning no source entity, customer/order/payment detail, or raw attendance data.
- [x] T031 [US1] Implement the Manager-only `GET /api/v1/executive-reports` endpoint from `ppswbs-spec/features/010-manager-dashboard/contracts/manager-dashboard.openapi.yaml` in `ppswbs_backend/src/main/java/edu/fpt/sep490_g22/ppswbs_backend/features/reporting/web/ExecutiveReportApiController.java`, with Bean Validation for `periodType`, `anchorDate`, and repeated unique `locationId` values.
- [x] T032 [US1] Implement the React period/branch filter and executive report components in `ppswbs_frontend/src/features/manager-dashboard/pages/ManagerDashboardPage.tsx`, `components/ExecutiveReportFilters.tsx`, and `components/ExecutiveReportView.tsx`, showing the active period, exact branch scope, currency, exactly five KPI cards, and separate branch rows.
- [X] T033 [US1] Contract and authorization in `ppswbs_backend/src/test/java/edu/fpt/sep490_g22/ppswbs_backend/features/reporting/ExecutiveReportApiTest.java`: complete and empty 200, invalid period 400 with a safe body, 401 with the correlation id, Member/Staff/Admin and out-of-scope branch 403, DTO shape (qs01–qs15).
- [X] T034 [US1] Formula and boundary scenarios QS-05–QS-11 in `ExecutiveReportApiTest` (qs05, qs06 165,000,000 VND and 56%, qs09 weighted utilization, qs10 Vietnam boundaries, qs11 empty) and `ReportingPeriodResolverTest`; QS-08 retail after discount without shipping on MySQL in `RetailRefundMySqlIT`.
- [X] T035 [US1] React tests in `ppswbs_frontend/src/features/manager-dashboard/ManagerDashboardPage.test.jsx`: day/week/month/year, branch subset, five KPI cards, no date-range control, loading, empty, 400 keeps the last result, 503 with Retry, 403 (17 tests).

**Checkpoint**: US1 provides the first business-value release: an authorized
Manager can obtain complete or valid-empty executive KPIs for an exact calendar
period and branch scope.

---

## Phase 5: User Story 2 - Understand data quality and refresh results (Priority: P2)

**Goal**: A Manager can distinguish complete, empty, unavailable, and partial
data, see the last successful update time, retry explicitly, and retain
the last valid rendered view when a filter or refresh fails.

**Independent Test**: Inject each source-quality/failure combination and verify
known zero versus unknown null, partial totals, all-source `503`, safe notices,
stable last-updated time without interaction, explicit refresh, no timer, and
no business-data mutation.

### Tests for User Story 2

- [x] T036 [P] [US2] Write failing unit tests for `COMPLETE`, `EMPTY`, and `UNAVAILABLE` source combinations, non-VND source facts, zero denominator, nullable affected values, partial total suppression, verified-payment refresh visibility, and all-required-source failure in `ppswbs_backend/src/test/java/edu/fpt/sep490_g22/ppswbs_backend/reporting/ReportSourceFailurePolicyTest.java`.
- [x] T037 [P] [US2] Write React/API-state tests for last-valid-view preservation, explicit retry/refresh, unchanged last-updated time without interaction, rejected/unavailable response handling, and no timer-triggered endpoint call in `ppswbs_frontend/src/features/manager-dashboard/pages/ManagerDashboardRefresh.test.tsx`.

### Implementation for User Story 2

- [x] T038 [P] [US2] Create `SourceName`, `SourceStatus`, and `SourceQuality` value objects in `ppswbs_backend/src/main/java/edu/fpt/sep490_g22/ppswbs_backend/features/reporting/domain/SourceName.java`, `ppswbs_backend/src/main/java/edu/fpt/sep490_g22/ppswbs_backend/features/reporting/domain/SourceStatus.java`, and `ppswbs_backend/src/main/java/edu/fpt/sep490_g22/ppswbs_backend/features/reporting/domain/SourceQuality.java`; `EMPTY` means successfully evaluated with no facts, while `UNAVAILABLE` means unknown and must never become zero; dashboard refreshes read only committed verified source facts.
- [x] T039 [US2] Implement `ReportSourceFailurePolicy` in `ppswbs_backend/src/main/java/edu/fpt/sep490_g22/ppswbs_backend/features/reporting/application/ReportSourceFailurePolicy.java` and integrate it into `ppswbs_backend/src/main/java/edu/fpt/sep490_g22/ppswbs_backend/features/reporting/application/ExecutiveReportQueryService.java`, producing `PARTIAL` with null affected metrics and null consolidated revenue when a required revenue component is unknown, and throwing typed `REPORTING_SOURCES_UNAVAILABLE` only when all required sources are unavailable.
- [x] T040 [US2] Extend `ExecutiveReportResponse` and mapping with overall quality, four source-quality entries, safe reason codes, source `asOf`, and `lastUpdatedAt` in `ppswbs_backend/src/main/java/edu/fpt/sep490_g22/ppswbs_backend/features/reporting/web/ExecutiveReportResponse.java` and `ppswbs_backend/src/main/java/edu/fpt/sep490_g22/ppswbs_backend/features/reporting/web/ExecutiveReportMapper.java`, rendering update time in Vietnam time while preserving an instant in the REST contract.
- [x] T041 [US2] Implement safe quality notices, explicit Refresh, stable non-polling behavior, and failed-response preservation in `ppswbs_frontend/src/features/manager-dashboard/pages/ManagerDashboardPage.tsx` and `components/SourceQualityNotice.tsx`; every reload uses the REST response and re-authorizes any previous scope server-side.
- [X] T042 [US2] Partial/empty/unavailable/non-VND in `ExecutiveReportApiTest` qs11–qs15 and `ExecutiveReportServiceTest`; 503 and 400 bodies carry the correlation id and no internal detail; UI in `ManagerDashboardPage.test.jsx`.
- [X] T043 [US2] Read-only: `ExecutiveReportReadOnlyMySqlTest` runs every report on the real schema and writes nothing; `ExecutiveReportServiceTest.readsOnlyTheRequestedScopeAndChangesNothing`; the UI sends only GET and never reloads on a timer.

**Checkpoint**: All three stories are independently testable, and Managers can
distinguish trustworthy zero values from incomplete or unavailable data.

---

## Phase 6: Polish and cross-cutting verification

**Purpose**: Complete contract, security, architecture, bounded-query, and
end-to-end evidence without expanding FE-10 into accounting, exports, polling,
scheduled aggregation, or Admin analytics.

- [X] T044 [P] `manager-dashboard.openapi.yaml` checked against the DTO records by script (added `retailRefundAmount`, `retailRefundCount`, `developmentDemo`); APIs.md lists the three endpoints (2026-12-13).
- [X] T045 [P] vi and en labels: `managerDashboardI18n.test.jsx` keeps both dictionaries on the same keys and placeholders and renders the page in English.
- [X] T046 Bounded aggregation by review: each source is one grouped SQL query over `IN (:ids)` (at most 12 queries per request, whatever the branch count); no row-level transfer or per-branch query (verification.md).
- [X] T047 `ModulithArchitectureTests` 9/9 including the reporting rule (2026-12-13).
- [X] T048 Security/privacy review in verification.md: Manager-only with branch scope, Admin 403, aggregates only (branch, product or package name, amounts), logs carry only the exception type.
- [X] T049 `mvnw verify` and the frontend suites run on 2026-12-13 with results in verification.md: no FE-10 failure; quickstart QS-01–QS-19 covered by the tests listed there.
- [X] T050 Cross-artifact review recorded in verification.md 2026-12-13: plan Session 2026-11-25 covers the SQL source adapters, tasks name the real test files, FR-026 amendment matches the contract; open dependencies T026, T056, T063 (other owners).

---

## Phase 7: Trends (Session 2026-11-16, supervisor request)

**Goal**: Retail and workshop trends by hour/day/month against the previous
period (FR-027 to FR-030).

- [X] T051 [P] Trend bucketing, previous-period and unavailable-source tests in `ppswbs_backend/src/test/java/edu/fpt/sep490_g22/ppswbs_backend/features/reporting/service/ExecutiveTrendServiceTest.java`
- [X] T052 Read-only trend queries (retail orders and revenue, workshop tickets, attendance places, workshop revenue) in `ppswbs_backend/src/main/java/edu/fpt/sep490_g22/ppswbs_backend/features/reporting/source/JdbcReportingTrendAdapter.java`, sharing the folio facts with the KPI query in `WorkshopFolioSql.java`
- [X] T053 Branch of a group-booking ticket folio and finalization audit by bill reference in `WorkshopFolioSql.java` (KPI and trends)
- [X] T054 `ExecutiveTrendService` and `GET /api/v1/executive-reports/trends` in `ExecutiveTrendController.java`
- [X] T055 [P] Trend charts and change indicators in `ppswbs_frontend/src/features/manager-dashboard/TrendCharts.jsx` and `ManagerDashboardPage.jsx`, with tests in `ManagerDashboardPage.test.jsx`
- [ ] T056 Source owners review the trend SQL (FE-08 retail, FE-03 workshop) and confirm whether a no-show's retained deposit should count as workshop revenue

## Phase 8: Best sellers (Session 2026-11-23)

**Goal**: Top 5 products and top 5 workshop packages for the dashboard filters
(FR-032, FR-033).

- [X] T059 [P] Top-five, unavailable-source, invalid-period and chosen-day tests in `ppswbs_backend/src/test/java/edu/fpt/sep490_g22/ppswbs_backend/features/reporting/service/ExecutiveTopSellerServiceTest.java`
- [X] T060 Read-only ranking queries (products by units in paid VND orders, packages by confirmed tickets at the first-session branch) in `ppswbs_backend/src/main/java/edu/fpt/sep490_g22/ppswbs_backend/features/reporting/source/JdbcReportingTopSellerAdapter.java` behind `ReportingTopSellerPort.java`
- [X] T061 `ExecutiveTopSellerService` and `GET /api/v1/executive-reports/top-sellers` in `ExecutiveTopSellerController.java`, response records in `ExecutiveTopSellerDtos.java`
- [X] T062 [P] Ranked bar lists with amount and share on hover or focus in `ppswbs_frontend/src/features/manager-dashboard/TopSellers.jsx`, loaded on their own in `RevenueReport.jsx`, styles in `managerDashboard.css`; tests in `ManagerDashboardPage.test.jsx`
- [ ] T063 Source owners review the best-seller SQL (FE-08 retail, FE-02 catalogue, FE-03 workshop)

## Dependencies and execution order

### Phase dependencies

- **Phase 1**: Starts immediately. T001 and T002 are decision gates; T003 and
  T004 can proceed in parallel as documentation alignment.
- **Phase 2**: Depends on approved T001/T002 and blocks production story work.
  Facade interface/unit work may use test doubles, but T013-T015 need real
  source-owned facts before production completion.
- **US1**: Its shell depends on T005-T012. Complete KPI behavior depends on
  T007-T015 and must not use guessed deposits, booking counts, free-text
  locations, or unverified retail payments. Test doubles are permitted only for
  contract/unit work, never as production KPI evidence.
- **US2**: Depends on the US1 snapshot and API/view paths; its tests can start
  once those interfaces are frozen.
- **Polish**: Depends on every story selected for the release and all applicable
  source gates.

### User story dependencies

- **US1 (P1)**: Requires the authorization foundation and all four source
  facades before it can claim complete business-value KPI results.
- **US2 (P2)**: Requires the US1 query/response path but remains independently
  testable by substituting source quality and failure states.

### Within each user story

- Write the listed tests first and confirm they fail for the intended missing
  behavior before implementation.
- Create immutable domain/request values before application services.
- Complete authorization and application services before controllers/views.
- Complete source-owned aggregate tests before trusting KPI composition.
- Do not treat mocked source data as evidence that a production source gate is
  complete.

### Parallel opportunities

- T003 and T004 can run in parallel after the Manager-only scope is confirmed.
- T006-T011 define independent files and can run in parallel after T001/T002.
- T013-T015 can be implemented by the three source owners in parallel once
  their respective approved facts exist.
- T017 and T018 can be written in parallel; T019 and T022 affect separate files.
- T024-T026 can be written in parallel, and T027/T030 can proceed in parallel
  after facade contracts are frozen.
- T036 and T037 can be written in parallel; T038 can proceed separately from
  the UI work in T041.
- T044-T046 can run in parallel after the feature behavior stabilizes.

## Parallel examples

### User Story 1

```text
T017 Manager/API authorization tests
T018 React navigation/UI tests
T019 authorized-scope/summary value objects
```

### User Story 1 KPI composition

```text
T024 period-boundary tests
T025 KPI-composition tests
T026 source-facade aggregate tests
T027 reporting domain values
T030 REST DTOs and mapper
```

### User Story 2

```text
T036 data-quality policy tests
T037 refresh/view-preservation tests
T038 source-quality value objects
```

## Implementation strategy

### MVP first

1. Complete and approve Phase 1 decisions.
2. Complete the Phase 2 authorization/module foundation.
3. Implement the US1 shell and validate Manager-only, read-only behavior with
   no operational-list navigation.
4. Keep the shell in a loading/unavailable state until source gates permit
   verified KPI output; do not demo it as a complete dashboard.

### First business-value release

1. Complete all production source gates and T013-T015.
2. Complete the remaining US1 period, formula, API, and view behavior.
3. Validate each source formula and the consolidated branch/total results.
4. Add US2 data-quality and refresh behavior before using the dashboard for
   business decisions.

### Parallel team strategy

1. One owner completes Manager capability/branch authorization and the
   `accountmanagement` facade.
2. Retail, workshop, and operations owners complete T013-T015 in parallel after
   their source designs are approved.
3. A reporting owner implements period/KPI composition and REST contracts.
4. A frontend/test owner implements React dashboard states, approved localization,
   and independent journey tests
   after response contracts are stable.

## Notes

- Every task uses the required checkbox, sequential ID, `[P]` marker only where
  work can proceed in separate files, a story label only in story phases, and
  explicit paths.
- FE-10 owns composition only; source lifecycle/schema work stays with its
  owning feature and must be approved there before its FE-10 facade adapter is
  marked complete.
- Run `$speckit-analyze` after this task list is reviewed and before any
  `$speckit-implement` request.
- [X] T057 Navigation decision 2026-11-22: the dashboard page is merged with Manager Home (014 T040, formerly 013); `ManagerDashboardPage.jsx` now only composes the blocks and the revenue report lives in `RevenueReport.jsx`; the review-moderation header button is removed (it is a tab of the "Khách hàng" group). Tests: `ManagerDashboardPage.test.jsx`.
- [X] T058 FR-031 (Session 2026-11-22): full-width colour layout, VI/EN labels, value labels and whole-number axes in `RevenueReport.jsx`, `TrendCharts.jsx`, `managerDashboard.css`; tests `ManagerDashboardPage.test.jsx`, `managerhome/tests/dashboardPage.test.jsx`.

## Operations blocks moved from 014 (Manager Home, 2026-11-25)

These tasks were `014-navigation-shell` tasks of the former `013-manager-home`. The blocks are now part of this feature (spec FR-034 to FR-038). Text and status are carried over unchanged; "was 014 Txxx" gives the old id. Frontend code is in `ppswbs_frontend/src/features/manager-dashboard/operations/` (was `features/managerhome`).

- [x] T064 [US2] Add `ui/TodayStrip.jsx` in FE: sessions scheduled today (Vietnam day), cancelled sessions included and "of which N cancelled" shown separately, from the existing session list (spec FR-007); a branch picker defaulting to all branches and offering only branches the Manager may see, kept for the visit only and affecting only this strip (FR-008); an empty state "no sessions today"; revenue and utilization are NOT shown here. *(was 014 T021)*
- [x] T065 [US2] Tests `FE/tests/todayStrip.test.jsx`: six sessions with one cancelled show 6 and "of which 1 cancelled"; picking a branch narrows the strip and leaves the queue cards unchanged; the chosen branch is kept after a refresh within the visit; no sessions shows the empty state; the strip shows no revenue or utilization. *(was 014 T022)*
- [x] T066 [US2] **Owner 003.2**: add `GET /api/v1/workshop-day-summaries?date=<yyyy-MM-dd>[&locationId=]` returning `{ "date", "sessions", "cancelledSessions", "checkedIn", "expected" }` where `sessions` includes cancelled sessions and `checkedIn` and `expected` cover non-cancelled sessions only, where "expected" is the participants holding a valid ticket for those sessions, not the capacity (spec FR-007, R-1), Manager only, in `BE/workshopoperations/`, with a JUnit test and a MySQL integration test comparing the numbers with the session list and the rosters. Blocks T024. *(was 014 T023)*
- [x] T067 [US2] Show check-in progress ("checked in of expected", over non-cancelled sessions) in `FE/ui/TodayStrip.jsx` from the T023 read; until T023 is merged the strip shows only the session and cancelled counts (needs T023); extend `todayStrip.test.jsx` with a cancelled session excluded from the progress. *(was 014 T024)*
- [x] T068 [US4] Add `ui/RecentEvents.jsx` in FE: up to five events from the last 24 hours, newest first, each with time, who and what (no personal data), merging Operations refused attempts and package availability changes, and a link to `/operations/audit` (spec FR-010). The link is rendered only when the Operations audit read succeeded, so it never points to a screen that is not deployed in the environment (spec edge cases). The Settlement half is read only when T030 exists; until then the section says the Settlement source is not yet included (a source that has not been delivered, not a failed read) and still shows the Operations events. Once T030 exists, a Settlement read that fails shows the "part of the data is missing" note (spec FR-010). When no source can be read the section is unavailable; with nothing recent it says so. *(was 014 T028)*
- [x] T069 [US4] Tests `FE/tests/recentEvents.test.jsx`: two sources merged newest first and capped at five; only events within 24 hours; a missing Settlement source shows the note and still shows Operations events; nothing recent shows the empty message; neither source readable shows unavailable without affecting other sections; no reason text or metadata is rendered. *(was 014 T029)*
- [x] T070 [US4] **Owner 003.3**: add an optional boolean filter for denied rows (action code starting with `DENIED_`) to `GET /api/v1/workshop-audit/settlement-records` in `BE/workshopsettlement/` (R-5); the existing response and rules are unchanged; extend `SettlementAuditReviewServiceTest` and `SettlementAuditReviewIT`. Blocks T031. *(was 014 T030)*
- [x] T071 [US4] Add the denied-only Settlement read to `FE/infrastructure/homeReads.js` and merge its rows in `RecentEvents.jsx`, removing the missing-data note when it is readable (needs T030); extend `recentEvents.test.jsx` with a Settlement refusal and an Operations change appearing in one list. *(was 014 T031)*

- [x] T072 **Closed** (Thinh, 2026-11-25): a 403 now shows the KPI report's access-denial text in the best-seller block with no Retry and keeps the rest of the dashboard; a 401 already ends the session in the shared HTTP layer, so the whole page shows the safe sign-in state (FR-018) and the block is never drawn; any other failure keeps "Thử lại". Covered in `ManagerDashboardPage.test.jsx`. Original note: `TopSellers.jsx` shows "Thử lại" for any failed load including 401/403; FR-033 now says an authorization failure is access denial without Retry, as the KPI report already does in `RevenueReport.jsx`.

- [x] T073 Trend previous period (spec Session 2026-12-14, FR-030). Done 2026-12-14: `ExecutiveTrendService` compares a finished period with the whole previous calendar period and a running one with the same elapsed time, never past the current start. `ExecutiveTrendServiceTest` adds March, year 2025 and 31 December cases.

- [x] T074 Trend access denial and today's operations scope (spec Session 2026-12-14, FR-017, FR-018, FR-034, FR-035, SC-011, SC-015). Done 2026-12-14 (Thinh), frontend only: `RevenueReport.jsx` trend panel shows `error.401`/`error.403` with no Retry, as `TopSellers.jsx` does. Today's operations is bounded to the Manager's assigned branches: `ManagerDashboardPage.jsx` passes the profile's `locations` through `HomeBlocks.jsx` to `useHomeCards.js`, which keeps only assigned branches in the picker and computes "All" with the new `homeReads.fetchDayStripOfBranches` (one read per assigned branch, summed); unknown assignments or one unreadable branch make the block unavailable. No 003.2 backend change. Tests: `ManagerDashboardPage.test.jsx` (trends 403, 401, Retry on 503), `operations/tests/dashboardPage.test.jsx` (assigned branches only, unknown assignments, one branch failing; `helpers.jsx` now has an unassigned branch), `operations/tests/homeReads.test.js` (sum, progress dropped, empty list).

## Phase 9: Custom-order revenue (Session 2026-12-22, FR-002, FR-010, FR-039)

Approved by Tech Lead Phan Sơn and custom-order owner Đạt (Thinh, 2026-12-22). Reporting reads the custom-order tables with read-only SQL in `reporting.source`; no Java dependency on `custommanufacturing`.

- [x] T075 Custom-order aggregate in `ppswbs_backend/src/main/java/edu/fpt/sep490_g22/ppswbs_backend/features/reporting/source/ReportingSourcePort.java` (`customOrderRevenue`, record `CustomOrderRevenue`) and its query in `JdbcReportingSourceAdapter.java`: `PAID` payment contexts of orders not cancelled, `amount_vnd - shipping_fee_vnd`, by `updated_at`, per `pickup_location_id`; orders without a branch and non-VND payments counted apart; refund requests from `custom_order_refund_requests` by `created_at`
- [x] T076 `ExecutiveReportService` composes the `CUSTOM_ORDER` source: `customOrderRevenue`, `paidCustomOrderCount`, `customOrderRefundAmount`, `customOrderRefundCount` per branch and in total in `ExecutiveReportDtos.KpiValues`; total revenue is the sum of three; reasons `SOURCE_UNAVAILABLE`, `NON_VND_EXCLUDED`, `CUSTOM_LOCATION_UNRESOLVED`; tests in `ExecutiveReportServiceTest.java` and `ExecutiveReportApiTest.java`
- [x] T077 Trends: `ReportingTrendPort.customRevenue`, its hourly query in `JdbcReportingTrendAdapter.java`, `customPaid`/`customRevenue` in `ExecutiveTrendDtos.TrendValues`, source `CUSTOM_REVENUE` in `ExecutiveTrendService`; tests in `ExecutiveTrendServiceTest.java`
- [x] T078 Read-only MySQL check of the custom-order queries in `ExecutiveReportReadOnlyMySqlTest.java`
- [x] T079 [P] Frontend: sixth KPI card "Doanh thu nhẫn đặt làm" (paid count and refunds in the hint), "Đặt làm" branch column, custom-order trend panel and `CUSTOM_ORDER`/`CUSTOM_LOCATION_UNRESOLVED`/`CUSTOM_REVENUE` labels in `ppswbs_frontend/src/features/manager-dashboard/RevenueReport.jsx` and `messages.js`; tests in `ManagerDashboardPage.test.jsx`
- [ ] T080 Đạt reviews the custom-order SQL (FE-04 owner)
