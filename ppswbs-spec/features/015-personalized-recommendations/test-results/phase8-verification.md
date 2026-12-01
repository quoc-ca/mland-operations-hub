# Phase 8 Verification: 015 Home Page Strip and "For You" List Order

**Date created**: 2026-12-01
**Date updated**: 2026-12-01
**Author**: thinh
**Last updated by**: thinh

| Item | Value |
| --- | --- |
| Tasks | T035–T038 (spec FR-026–FR-028) |
| Agreement | Hồ Hoàng Quốc (home page), Đặng Thị Khương (FE-02 list page and `GET /api/v1/products`), relayed by thinh; approval.md |
| Environment | Windows, Java 21, MySQL 8.4 `ppswbs_test` port 33377 (`PERSONALIZATION_TEST_JDBC_URL`, `PM_TEST_JDBC_URL`); Node via PowerShell |
| Run at | 2026-12-01, run by Claude for thinh |

## Design

- Module boundary kept: `productmanagement` does not call `personalization` (Modulith test still passes). The client
  reads `GET /api/v1/members/me/category-interests` and passes the IDs as the generic `preferredCategoryIds` param of
  the public `GET /api/v1/products`. The param holds no personal data and is ignored with an explicit sort.
- `category-interests` uses the same scoring as the strip, at most 20 IDs, and reads nothing personal unless ON.
- The list page waits for the interests answer before loading (one list call, no reorder flash); Guests, known
  non-Members and failures get the normal order at once. With a sort or a category filter nothing is sent.
- Home page: `MemberRecommendationStrip` below the brand story; no call for Guests or known staff roles.

## Changes

| File | Task |
| --- | --- |
| `productmanagement/service/PublicCatalogueQueryService.java` (8th `Filter` field `preferredCategoryIds`, 7-argument constructor kept), `controller/PublicProductApiController.java`, `dao/PublicCatalogueQueryRepository.java` (`CandidateRow.categoryId`) | T035 |
| `personalization/service/RecommendationService.java` (`rankedCategories`), `controller/PersonalizationController.java`, `dto/PersonalizationDtos.java` (`CategoryInterestList`) | T036 |
| `personalization/application/usePreferredCategories.js`, `infrastructure/personalizationApi.js`; `product-management/ui/public/PublicProductListPage.jsx` | T037 |
| `personalization/ui/MemberRecommendationStrip.jsx`; `landing/HomePage.jsx` | T038 |
| spec FR-026–028 and scope, contract (route + `CategoryInterestList`), approval.md, tasks Phase 8, QA handoff E2E-015-019–023, documentation-followups D8–D9 | docs |

## Results

| Command | Result |
| --- | --- |
| `.\mvnw test "-Dtest=InterestScorerTest,RecommendationServiceTest,PersonalizationControllerTest,PersonalizationControllerSecurityTest,..."` (first run, cut off by a session end after these classes) | Scorer 16, service 8, controller 34, security 8: all passed |
| `.\mvnw test "-Dtest=PublicCataloguePreferredCategoriesTest,CataloguePublicIT,CatalogueAddSizeIT,CatalogueBranchSalesIT,ModulithArchitectureTests"` | 40 run: Khương's three ITs 27/27, Modulith 8/8; new test 2 failures (test helper verified one call while called twice) |
| After `clearInvocations` in the helper: `.\mvnw test "-Dtest=PublicCataloguePreferredCategoriesTest"` | 5/5, BUILD SUCCESS |
| `npx vitest run src/features/personalization` | 2 files, 55 passed |
| `npx vitest run src/features/product-management src/features/landing` | first run in parallel with Maven: 18 "Test timed out" only; re-run alone: 22 files, 250 passed |
| `npm.cmd run build` | built, no error |

## Not covered

- Browser check by thinh pending (home page strip, `/products` order).

## Change after review (2026-12-01)

thinh asked to drop the note above the list. `ForYouOrderNote` (component, css, copy) removed; the page only sends the
categories. Spec FR-028, T037 and E2E-015-021–023 updated. `npx vitest run src/features/personalization
src/features/product-management/tests/convergence23.test.jsx src/features/product-management/tests/screens.test.jsx`:
4 files, 130 passed.

## Change after review 2 (2026-12-01)

- Home page strip removed at thinh's request: `HomePage.jsx` reverted to its committed version, `MemberRecommendationStrip`
  and its tests deleted; FR-026 withdrawn, T038 struck, E2E-015-019/020 and D9 removed.
- Inside a preferred category, best sellers first (thinh chose this over interleaving or per-product scores):
  `category-interests` also returns `bestSellerProductIds` (90-day quantity of FE-08 via the existing facade, only
  published products of the Member's categories, at most 50; the same for every Member). `GET /products` takes
  `preferredProductIds` (at most 50), used only with preferred categories. `productmanagement` still has no
  dependency on `personalization` or `readyringsales` sales data.
- Answer to thinh: the category order differs per Member (own purchases, cart, views); the best-seller order inside
  a category is shop-wide.

| Command | Result |
| --- | --- |
| `.\mvnw test "-Dtest=PublicCataloguePreferredCategoriesTest,RecommendationServiceTest,PersonalizationControllerTest"` | 49/49 (7 + 8 + 34), BUILD SUCCESS |
| `npx vitest run src/features/personalization src/features/product-management/tests/convergence23.test.jsx src/features/landing` | 4 files, 85 passed |
| Live call `GET /api/v1/products?preferredCategoryIds=12&preferredProductIds=26,18` | product 18 (category 12) first; 26 (category 14, not preferred) ignored |

## Change after review 3 (2026-12-01): home page ready rings

thinh asked for the home page rings to differ per Member. `HomePage.jsx` (FE-14, Quốc): the ready-rings load moved to
its own effect that waits for `usePreferredCategories`; with interests it calls `GET /products` with
`preferredCategoryIds` + `preferredProductIds` (default sort), otherwise `sort: newest` as before. No backend change.
Spec FR-029, T039, E2E-015-024. `npx vitest run src/features/landing src/features/personalization`: first run 80/81
(the new "waits" test looked for an h1 the page does not have); after waiting for `#hero-title`, landing 30/30.
