# Phase 4 Verification: 015 Personalized Product Recommendations

**Date created**: 2026-12-01
**Date updated**: 2026-12-01
**Author**: thinh
**Last updated by**: thinh

| Item | Value |
| --- | --- |
| Tasks | T014–T017 (US2: view recording and retention purge) |
| Environment | Windows, Java 21; MySQL 8.4 `ppswbs_test`, container port 33377 (profile `personalization-mysql-test`, URL from `PERSONALIZATION_TEST_JDBC_URL`, user/password from `.env`) |
| Run at | 2026-12-01, run by Claude for thinh |
| Flyway | No new migration in this phase; V214 unchanged |

## Changes

| File | Task | Content |
| --- | --- | --- |
| `personalization/service/ProductViewService.java` | T014 | `record(member, product)`: lock the setting row (`lockOrNull`), state not `ON` → stop; `CatalogueSalesFacade.categoriesOfProducts` absent or `published=false` → stop; record of the same product after `now − 30 min` → stop; else insert `(member, product, now)`. Returns whether a row was stored; never audited |
| `personalization/controller/PersonalizationController.java` | T015 | `POST /api/v1/members/me/product-views`: strict body (`productId` string, contract pattern, no extra fields), actor resolver, always 204 + `Cache-Control: no-store` for an eligible Member |
| `personalization/service/ProductViewRetentionJob.java` | T017 | `purgeScheduled()` with `@Scheduled(cron = "${personalization.view-retention.cron:0 15 3 * * *}")`, cutoff `now − 90 days`, failure logged and not thrown; `purgeOlderThan(cutoff)` bulk delete in its own transaction, logs the count only. Stopped with all jobs by `app.scheduling.enabled=false` |

### Implementation choices to note

- **Isolation (WF-03, R5)**: `record` runs at READ COMMITTED, like the setting update of Phase 3. The waiting request's 30-minute check then always reads the row the first request has just committed.
- **IDs above the `long` range**: a `productId` that matches the contract pattern (up to 19 digits) but is above 9223372036854775807 cannot be a product. It is treated as an unknown product (204, nothing stored), as the DTO note and the contract ("unknown … 204") say, not as a 400. 20 digits fail the pattern → 400.
- **Unexpected failures**: a database or facade failure is not turned into 204; it is a server error, which the frontend hook ignores (WF-03 failure 1, FR-016).
- **Purge transaction**: the job opens its own transaction (`TransactionTemplate`) because the repository's `@Modifying` delete needs a write transaction and the scheduled entry point catches the error.

## Results

| Command | Tests | Result |
| --- | --- | --- |
| `.\mvnw test "-Dtest=ProductViewServiceTest,PersonalizationSettingServiceTest"` | 8 + 9 = 17 | 0 failures, 0 errors |
| `.\mvnw test "-Dtest=ProductViewMySqlIT,PersonalizationControllerTest,PersonalizationControllerSecurityTest"` | 7 + 31 + 8 = 46 | 0 failures, 0 errors — BUILD SUCCESS |
| `.\mvnw test "-Dtest=PersonalizationSettingMySqlIT,PersonalizationMySqlMigrationIT,ModulithArchitectureTests,ProductViewServiceTest,PersonalizationSettingServiceTest,PersonalizationActorResolverTest"` (regression) | 6 + 5 + 7 + 8 + 9 + 8 = 43 | 0 failures, 0 errors — BUILD SUCCESS |

## Coverage

| Area | Covered by |
| --- | --- |
| WF-03 order and rules | Lock before catalogue before 30-minute check before insert; NOT_ANSWERED/OFF never ask the catalogue; unknown and unpublished product store nothing; stored row holds only Member, product, time (micros) (unit) |
| FR-015 30 minutes | Existing view 29 min ago → nothing; 31 min ago → new row; immediate repeat → nothing (MySQL IT); repeat POST → one row (controller) |
| R5 concurrency | 5 rounds of two parallel `record` calls on the same product: exactly one `true` and one row each (MySQL IT); a recording waits for an uncommitted switch to OFF and then stores nothing (MySQL IT) |
| FR-013, FR-019 | OFF and unanswered Members get 204 and nothing is stored; recording never creates a setting row (controller + MySQL IT) |
| Contract | 204 + `no-store` in every case; IDs 8999999999999999999, 9223372036854775807, 9223372036854775808, 9999999999999999999 → 204, nothing stored; `{}`, null, number, `"0"`, `"01"`, `"-1"`, `"1.5"`, `"abc"`, `""`, 20 digits, extra `memberAccountId`, malformed JSON, array → 400 `VALIDATION_FAILED` (controller) |
| FR-017 access | No bearer → 401; STAFF/MANAGER/CARRIER/ADMIN → 403 `PERSONALIZATION_MEMBER_REQUIRED` on POST, no row written; SUSPENDED/PENDING_SETUP → 403, no row written (security test) |
| WF-06 / FR-023 | `purgeOlderThan(now − 90 d)` removes the 91-day rows of two Members and keeps the 89-day row; repeat deletes 0; `purgeScheduled()` with the real clock removes a 91-day row and keeps a 1-day row (MySQL IT); scheduled cutoff is exactly 90 days; a failed purge rolls back, is logged and not thrown (unit) |
| Module boundaries | `ModulithArchitectureTests` 7/7 (personalization reads FE-02 only through `CatalogueSalesFacade`) |

## Not covered

- Publication in the MySQL and controller tests comes from a Mockito spy on `CatalogueSalesFacade` for the test's random product IDs; other IDs go to the real facade. The real published/unpublished rule of the facade is evidence of T007 (`CatalogueRecommendableIT`).
- The parallel test shows the outcome (one row), not which request waited; the lock wait itself is shown by the OFF-switch test.
- The schedule firing at 03:15 was not observed; the cron value is a property default and the entry point was called directly.
- The purge runs over the whole shared test database, so the deleted count can include old rows of other tests; assertions only check this test's Members.
- Frontend call (T027, owner Khương) and recommendations (T018–T023) are not implemented yet.
