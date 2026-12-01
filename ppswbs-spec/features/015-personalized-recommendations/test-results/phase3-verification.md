# Phase 3 Verification: 015 Personalized Product Recommendations

**Date created**: 2026-12-01
**Date updated**: 2026-12-01
**Author**: thinh
**Last updated by**: thinh

| Item | Value |
| --- | --- |
| Tasks | T010–T013 (US3: setting control and history deletion) |
| Environment | Windows, Java 21; MySQL 8.4 `ppswbs_test`, container port 33377 (profile `personalization-mysql-test`, URL from `PERSONALIZATION_TEST_JDBC_URL`, user/password from `.env`) |
| Run at | 2026-12-01, run by Claude for thinh |
| Flyway | No new migration in this phase; V214 unchanged |

## Changes

| File | Task | Content |
| --- | --- | --- |
| `personalization/service/PersonalizationAuditService.java` | T012 | `settingChanged(member, from, to, at)`, `historyDeleted(member, count)`; `MANDATORY` transaction; correlation ID from MDC (≤ 64 chars); never a product ID |
| `personalization/service/PersonalizationSettingService.java` | T010 | `read` (no row → `NOT_ANSWERED`, `changedAt` null); `update` (lock row or create, no-op on same state, audit once per real change, same transaction); `lockOrNull` (`MANDATORY`) |
| `personalization/service/ProductViewService.java` | T011 | `deleteAll`: lock setting row if present, JPQL bulk delete, audit with count (also 0) |
| `personalization/controller/PersonalizationController.java` | T013 | GET/PUT `/api/v1/members/me/personalization-settings`, DELETE `/api/v1/members/me/product-views`; `Cache-Control: no-store` |
| `personalization/controller/PersonalizationStrictJsonConverter.java`, `PersonalizationWebConfiguration.java` | T013 | Strict reader for personalization DTOs only: unknown fields and number-for-string are 400 (contract `additionalProperties: false`, WF-02 step 1). Same pattern as productmanagement's `CatalogueStrictJsonConverter` |

### Implementation choices to note

- **Concurrent first answer (WF-02 step 3)**: the update transaction runs at READ COMMITTED (precedent: `CustomOrderShipmentService`, `PickupOperationsService`). A locking read of a missing row then takes no gap lock, so a racing first answer waits on the winner's row instead of deadlocking. If a duplicate key or lock failure still occurs, the whole transaction is re-run once (pattern of `AccountBootstrapService`) and finds the committed row.
- **Unknown fields**: decided per WF-02 step 1 ("cấm field lạ"); closes the open point from Phase 2.

## Results

| Command | Tests | Result |
| --- | --- | --- |
| `.\mvnw test "-Dtest=PersonalizationSettingServiceTest,PersonalizationActorResolverTest"` | 9 + 8 = 17 | 0 failures, 0 errors — BUILD SUCCESS |
| `.\mvnw test "-Dtest=PersonalizationSettingMySqlIT,PersonalizationControllerTest,PersonalizationControllerSecurityTest"` (first run, 5 IT tests) | 5 + 12 + 8 = 25 | 0 failures, 0 errors — BUILD SUCCESS |
| `.\mvnw test "-Dtest=PersonalizationSettingMySqlIT,PersonalizationMySqlMigrationIT,ModulithArchitectureTests"` (after adding the uncommitted-row test) | 6 + 5 + 7 = 18 | 0 failures, 0 errors — BUILD SUCCESS |

## Coverage

| Area | Covered by |
| --- | --- |
| WF-01 read | NOT_ANSWERED with null `changedAt`, stored state/time (unit); 200 + `no-store` on MySQL (controller) |
| WF-02 change | First answer audited from NOT_ANSWERED; same state no-op, no audit, `changedAt` unchanged; ON→OFF audited once; chained audit trail (unit + controller) |
| WF-02 validation | `{}`, null state, `NOT_ANSWERED`, lower-case `on`, number, unknown field, malformed JSON, array, missing body → 400 `VALIDATION_FAILED`, nothing stored (controller) |
| WF-02 failure | Failed audit rolls back the setting (MySQL IT, spy repository) |
| Concurrency | 6 parallel first answers keep one row, exactly one creation audit and a consistent chain; update waits for an uncommitted first answer then audits OFF→ON (MySQL IT); duplicate key and deadlock re-run once, give up after the second conflict (unit) |
| WF-04 delete | Only own views deleted, other Member kept, setting unchanged, idempotent (2 then 0), audit count 2 and 0 with correlation ID; works for a Member who never answered (MySQL IT + controller) |
| Access | 401 without/with bad bearer on all 5 routes; STAFF/MANAGER/CARRIER/ADMIN → 403 `PERSONALIZATION_MEMBER_REQUIRED` on the 3 implemented routes, nothing written; member ID in query ignored, in body refused; Member A's change invisible to Member B (security test). The Phase 2 probe endpoint was removed |
| Module boundaries | `ModulithArchitectureTests` 7/7 |

## Not covered

- The concurrency IT did not hit the duplicate-key path on MySQL in practice (no SQL error in the log): at READ COMMITTED the second request already waits at the locking read. The re-run path is covered by unit tests only.
- POST views (T015) and GET recommendations (T021) are not implemented yet; for an eligible Member they currently return 404.
- Contract wording for SUSPENDED/PENDING_SETUP (403 from `IdentityGateFilter`) still open from Phase 2 (T034).
