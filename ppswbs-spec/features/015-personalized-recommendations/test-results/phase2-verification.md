# Phase 2 Verification: 015 Personalized Product Recommendations

**Date created**: 2026-12-01
**Date updated**: 2026-12-01
**Author**: thinh
**Last updated by**: thinh

| Item | Value |
| --- | --- |
| Tasks | T006–T009 |
| Environment | Windows, Java 21.0.12; MySQL 8.4 `ppswbs_test`, container port 33377 (profiles `productmanagement-mysql-test`, `personalization-mysql-test`) |
| Run at | 2026-12-01 02:14–02:33 (Asia/Bangkok), run by thinh |
| Flyway | Validated 209 migrations; schema `ppswbs_test` up to date at V214; no new migration in this phase |
| Code changes during verification | None — sources from T006–T009 compiled and passed as written |

## Results

| Command | Tests | Result |
| --- | --- | --- |
| `.\mvnw test "-Dtest=CatalogueRecommendableQueryTests,MemberRetailSignalFacadeImplTest,PersonalizationActorResolverTest"` | 3 + 4 + 8 = 15 | 0 failures, 0 errors, 0 skipped — BUILD SUCCESS |
| `.\mvnw test "-Dtest=CatalogueRecommendableIT,MemberRetailSignalMySqlIT,PersonalizationControllerSecurityTest"` | 8 + 2 + 8 = 18 | 0 failures, 0 errors, 0 skipped — BUILD SUCCESS |
| `.\mvnw test "-Dtest=CatalogueSalesIT,CataloguePublicIT,PersonalizationMySqlMigrationIT"` (regression) | 16 + 11 + 5 = 32 | 0 failures, 0 errors, 0 skipped — BUILD SUCCESS |
| `.\mvnw test "-Dtest=ModulithArchitectureTests"` | 7 | 0 failures, 0 errors, 0 skipped — BUILD SUCCESS |

## Coverage

| Task | Covered |
| --- | --- |
| T006/T007 (FE-02 facade) | `RecommendableQuery` limit 1..50, ordering required, null id → `INVALID_REQUEST`; on MySQL: only published and buyable (`canBuy = true`) products listed, unknown ids omitted, hidden/soft-deleted products returned by `categoriesOfProducts` with `published = false`, ordering NEWEST, empty input → empty result. Existing `CatalogueSalesIT`/`CataloguePublicIT` unchanged and passing. |
| T008 (FE-08 signals) | Facade delegation and `limit < 1` rejection (unit); `paidLinesSince` (PAID only, `paidAt >= since`, ordered), `currentCartLines`, `bestSellingVariants` (sum quantity, ordering) on MySQL, data rolled back per test. |
| T009 (actor and errors) | Resolver allows only MEMBER + ACTIVE, otherwise 403 `PERSONALIZATION_MEMBER_REQUIRED`; controller skeleton: 401 without bearer on the 5 contract routes and with a bad bearer; STAFF/MANAGER/CARRIER/ADMIN → 403 `PERSONALIZATION_MEMBER_REQUIRED` with `Cache-Control: no-store`; SUSPENDED/PENDING_SETUP → 403 `ACCOUNT_SUSPENDED`/`ACCOUNT_PENDING_SETUP` from `IdentityGateFilter`; active MEMBER → 200 (403/200 via test-only probe endpoint). |
| Module boundaries | personalization, productmanagement and readyringsales verified by `ModulithArchitectureTests` (7/7). |

## Not covered

- 403/200 on the real personalization controllers: the probe endpoint must be replaced by real routes in T013.
- SUSPENDED/PENDING_SETUP accounts are stopped earlier by `IdentityGateFilter` (001) with `ACCOUNT_SUSPENDED`/`ACCOUNT_PENDING_SETUP`, not `PERSONALIZATION_MEMBER_REQUIRED`; contract wording to be aligned (report to Tech Lead, possibly in T034).
- OpenAPI `additionalProperties: false` vs Spring ignoring unknown fields: decide at T013.
- Empty-database migration from V1 (as in Phase 1).
