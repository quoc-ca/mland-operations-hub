# Phase 5 Verification: 015 Personalized Product Recommendations

**Date created**: 2026-12-01
**Date updated**: 2026-12-01
**Author**: thinh
**Last updated by**: thinh

| Item | Value |
| --- | --- |
| Tasks | T018–T023 (US1: recommendations backend) |
| Environment | Windows, Java 21; MySQL 8.4 `ppswbs_test`, container port 33377 (profile `personalization-mysql-test`, URL from `PERSONALIZATION_TEST_JDBC_URL`, user/password from `.env`) |
| Run at | 2026-12-01, run by Claude for thinh |
| Flyway | No new migration in this phase; V214 unchanged |

## Changes

| File | Task | Content |
| --- | --- | --- |
| `personalization/service/InterestScorer.java` | T018 | Pure functions. `contribution` = weight (5/4/1) × e^(−ageDays/14); `score` sums per category inside 90 days, ranks by score (tie: lower category ID), reason = strongest single signal (tie: most recent, then lower product ID); `select` fills ≤ 8: categories in rank order, since 2026-12-01 taking turns one product per round (see phase6 local run fixes) (inside a category: quantity sold desc, newest, higher ID), then best sellers, then new arrivals; excluded products never shown; no duplicates; `personalized` when ≥ 1 personal reason |
| `personalization/service/RecommendationService.java` | T020 | WF-05 in one read-only transaction. Always: `bestSellingVariants(now − 90 d, 200)` → `readSaleFacts` → quantity per product → `readRecommendable` (best sellers). Only when ON: `paidLinesSince`, `currentCartLines`, own views since 90 days → `readSaleFacts` + `categoriesOfProducts` → signals; purchased + in-cart products excluded. Candidates per category via `listRecommendable(category, excluded, NEWEST, 50)`, read lazily; new arrivals via `listRecommendable(any, excluded + picked, NEWEST, remaining)` |
| `personalization/controller/PersonalizationController.java` | T021 | `GET /api/v1/members/me/product-recommendations` → `RecommendationList` (card = public `PublicProduct` shape, reason code, `sourceProductId` as string, `sourceProductName`), `no-store` |
| `ModulithArchitectureTests.java` | T023 | New test: `personalization` module detected, no Modulith violation naming it; no dependency on controller/dao/entity/service/dto of accountmanagement, productmanagement, readyringsales; no class outside the module depends on it |

### Implementation choices to note

- **Reason of a category** (R3 "most recent strongest signal"): read as the highest single contribution (weight × decay); a tie goes to the most recent signal.
- **Views of hidden or deleted products** do not score (edge case "deleted product: its views no longer contribute"; the facade reports hidden and soft-deleted alike as `published = false`). Purchases and cart lines keep scoring their category even when the product is hidden.
- **Exclusion "already bought"** covers paid orders of the last 90 days: it is what `paidLinesSince` provides (WF-05 step 3).
- **Not ON** reads no purchase, cart or view (FR-020c, WF-05 failure 2): no exclusion, only best sellers then new arrivals.
- **A size missing from the catalogue**: `readSaleFacts` answers `NOT_FOUND` for the whole call. The application never hard-deletes sizes, so this is not retried; the request fails and the strip is hidden (WF-05 failure 1). Retrying inside the shared read-only transaction is not possible because the facade's failure marks it rollback-only.
- **Candidate limit**: up to 50 newest products per category (facade maximum) are ordered by quantity sold. A best seller older than the 50 newest of its category is not ranked first inside that category; it can still appear as a best seller.
- **Facade failures** are not caught; the shared handler answers 500 and the client hides the strip.

## Results

| Command | Tests | Result |
| --- | --- | --- |
| `.\mvnw test "-Dtest=InterestScorerTest,RecommendationServiceTest,ProductViewServiceTest,ModulithArchitectureTests"` | 15 + 6 + 8 + 8 | first run: 1 failure in `InterestScorerTest` (test arithmetic: 5·e⁻¹ ≈ 1.84 < 2 two views; expectation corrected, code unchanged); other classes 0 failures |
| `.\mvnw test "-Dtest=InterestScorerTest,PersonalizationControllerTest,PersonalizationControllerSecurityTest"` | 15 + 33 + 8 = 56 | 0 failures, 0 errors, 0 skipped — BUILD SUCCESS |

## Coverage

| Area | Covered by |
| --- | --- |
| FR-007–009 | Decay at 0/14/28 days, future time = 0, weights 5/4/1, summing, old purchase loses to recent view, 90-day boundary (InterestScorerTest) |
| FR-010–012 | Rank order of categories, best seller first then newest inside a category, fill to 8 with best sellers then new arrivals, later categories not read once full, best seller = summed quantity per product (InterestScorerTest, RecommendationServiceTest) |
| FR-002–004 | Unpublished/unbuyable never shown; purchased and in-cart excluded and passed to every catalogue query; one reason each with source for personal reasons only (both unit classes) |
| US1 scenario 2 | Two Members, different activity → different first product and own source product (RecommendationServiceTest) |
| FR-019, FR-020c | OFF and NOT_ANSWERED read no personal data, only BEST_SELLER/NEW_ARRIVAL, `personalized=false` (unit + controller on MySQL) |
| FR-021, edge "delete while loading" | Views read on every call; after deletion no VIEWED reason; controller: view → `personalized` (when the category has another product), delete → `personalized=false` |
| Contract | 200, ≤ 8 items, no duplicates, `canBuy=true`, `no-store`; 401/403 on GET with the other routes (security test) |
| Module boundaries | `ModulithArchitectureTests` 8/8 including the new personalization test |

## Not covered

- The controller test with real catalogue data accepts either outcome for the viewed product (VIEWED first, or not personalized when it is the only product of its category); which branch ran depends on the shared test database.
- Response time with a large catalogue was not measured (one aggregate query, up to N category queries, at most until 8 slots are filled).
