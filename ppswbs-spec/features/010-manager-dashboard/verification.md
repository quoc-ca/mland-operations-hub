# FE-10 Verification Evidence

**Date created**: 2026-12-13
**Author**: Thinh

This file records checks that were actually run. Earlier browser runs are in
`test-results/` (E2E-010-001, E2E-010-002).

## 2026-12-13 — Closing checks (T016, T033–T035, T042–T048, T050)

Code on `develop` after `60879a03`. Windows, Java 21, MySQL 8.4 (`ppswbs_test`, port 33377).

| Check | Command or steps | Result |
| --- | --- | --- |
| Module boundary (T016, T047) | `mvnw test -Dtest=ModulithArchitectureTests`; new `reportingDependsOnlyOnTheAccountFacade` | 9/9 |
| API, access, formulas (T033, T034, T042) | `ExecutiveReportApiTest` qs01–qs15: current Vietnam month by default, 401 with the correlation id, Member/Staff/Admin 403, branch outside the assignment 403, subset, 120,000,000 + 45,000,000 = 165,000,000 VND, weighted 28/50 = 56 %, half-open Vietnam boundaries, empty, partial, unavailable, all down 503 without internal detail, non-VND left out | 19 tests pass |
| Services | `ExecutiveReportServiceTest` (with FE-08 refunds per branch), `ExecutiveTrendServiceTest`, `ExecutiveTopSellerServiceTest`, `ManagerReportingAccessTest`, `ReportingPeriodResolverTest`, `ReportingFoundationTest` | pass |
| Real schema, read-only (T043) | `ExecutiveReportReadOnlyMySqlTest`: every report runs on MySQL and writes nothing | 1/1 |
| Retail facts on MySQL (QS-08, QS-19, FR-026 amendment) | `RetailRefundMySqlIT`: revenue is the product value after discount without shipping (1,800,000 of a 2,000,000 order with a 200,000 discount); a payment still pending is not revenue and counts in the period of its verified payment time; an order cancelled after payment leaves revenue and its refund is reported | 6/6 |
| React (T035, T045) | `npx vitest run src/features/manager-dashboard`: day/week/month/year, branch subset, five KPI cards, no date-range control, loading, empty, 400 keeps the last result, 503 with Retry, 401/403, trends, best sellers, operations blocks, vi/en dictionaries | 59 tests pass |
| Contract (T044) | DTO records compared with `contracts/manager-dashboard.openapi.yaml` by script; added `retailRefundAmount`, `retailRefundCount`, `developmentDemo`; YAML and `$ref` check | 3 paths, 0 missing refs |

**Bounded aggregation (T046).** Each source is one SQL statement grouped by branch over `IN (:ids)`:
retail revenue and refunds (2), workshop folios, capacity and attendance, trends (5) and best sellers (2),
branch names (1). A request runs at most 12 queries whatever the number of branches, and no order, ticket
or customer row is returned to Java. No latency target was set, so none is claimed.

**Security and privacy (T048).**

- Only an active Manager with at least one branch assignment can read; a branch outside the assignment
  rejects the whole request; Admin with FE-09 parameter-impact permission gets 403 (`qs02_qs03_…`).
- Responses carry aggregates only: branch id and name, product or package id and name, amounts, counts.
  No customer, recipient, order line, payment detail, attendance row, token or provider payload.
- Logs in `reporting` name the source and the exception type only. Error bodies are `code`, `message`,
  `correlationId`, without stack trace or SQL.
- The React page sends only GET requests and never reloads on a timer.

**Consistency (T050).** `plan.md` "Session 2026-11-25" records that facts are read by reporting-owned SQL
in `reporting.source` instead of source facades until the source owners export them; `tasks.md` now names
the real test files (the original plan named `ExecutiveRevenueJourneyTest` and `.tsx` files that were not
created). `spec.md` FR-026 carries the 2026-12-12 amendment (cancelled after payment, refunds next to retail
revenue), and the contract has the matching fields.

**Open, needs another owner.**

- T056: FE-03 (Quốc) to review the workshop trend SQL and say whether a no-show's retained deposit is
  workshop revenue. Today only `FINALIZED` folios count (`WorkshopFolioSql`).
- T063: FE-03 (Quốc) to review the best-selling packages SQL; FE-02 (Khương) the product join to
  `catalogue_products`. The FE-08 retail part was reviewed by its owner (Thinh) on 2026-12-12.
- T026: workshop `fullyPaidAt`, completed sessions and check-ins on real data, with T056.

## 2026-12-13 — Full backend and frontend run (FE-08 T056, FE-10 T049)

| Run | Command | Result |
| --- | --- | --- |
| Whole backend | `mvnw verify` from `ppswbs_backend/` with `PM_TEST_JDBC_*` on `ppswbs_test` | 3557 tests, 1 failure, 567 errors, 25 skipped. Every failing class was outside FE-08 and FE-10 and failed to start for lack of its own test variables (`LOYALTY_`, `PERSONALIZATION_`, `WORKSHOP_OPERATIONS_TEST_JDBC_*`) or of an outside service |
| Rerun of those classes | same, with the four `*_TEST_JDBC_*` sets on `ppswbs_test` | 570 tests, 1 failure, 1 error, both outside FE-08/FE-10 (below) |
| FE-08 and FE-10 classes | all `readyringsales`, `fulfilment`, `reporting` tests and `ModulithArchitectureTests` in the whole run | 0 failures |
| Frontend | `npx vitest run` per folder: `src/features/retail-order`, `src/features/manager-dashboard`, `src/shared` | 171, 59 and 91 tests pass |

Not caused by FE-08 or FE-10, left to their owners:

- `CatalogueMySqlIT`, `WorkshopPackageAvailabilityIT.migrationSeedsTheInitialMatrix`: they create a fresh database and the local test user has no CREATE DATABASE right.
- `CatalogueCloudinaryIT`: needs a real Cloudinary account (`CLOUDINARY_*`).
- `LoyaltyEarnIT.anUnknownSourceIsAConflictAndCreditsNothing`: assumes account 123 has no wallet; the shared test schema already has one (test data, not code).
