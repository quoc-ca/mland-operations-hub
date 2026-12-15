# Tasks: Personalized Product Recommendations

**Date created**: 2026-12-01
**Date updated**: 2026-12-14
**Author**: thinh
**Last updated by**: thinh

**Input**: Design documents from `ppswbs-spec/features/015-personalized-recommendations/`
**Prerequisites**: spec.md, plan.md, research.md, data-model.md, contracts/, design/
**Implementation gate**: No task starts until `approval.md` records Status `APPROVED FOR IMPLEMENTATION` with design revision, scope, date and Tech Lead (Hồ Hoàng Quốc). Tasks touching another owner's files are marked with the owner.
**Tests**: Included; constitution principle IV requires verification evidence for API, persistence, module and UI changes.

## Format: `[ID] [P?] [Story] Description`

- **[P]**: can run in parallel (different files, no dependency)
- **[US1]** recommendations, **[US2]** view recording, **[US3]** control and deletion

---

## Phase 1: Setup

- [x] T001 Add Flyway migration `ppswbs_backend/src/main/resources/db/migration/V2xx__personalization.sql` creating `member_personalization_settings`, `member_product_views`, `personalization_audit_events` with indexes per data-model.md (pick next free number after checking open branches; research R7)
- [x] T002 Create module `ppswbs_backend/src/main/java/edu/fpt/sep490_g22/ppswbs_backend/features/personalization/package-info.java` (`@ApplicationModule`, allowedDependencies accountmanagement/productmanagement/readyringsales `:: facade`) and `facade/package-info.java` (`@NamedInterface("facade")`)
- [x] T003 [P] Create entities `ppswbs_backend/src/main/java/edu/fpt/sep490_g22/ppswbs_backend/features/personalization/entity/{MemberPersonalizationSetting,MemberProductView,PersonalizationAuditEvent,PersonalizationState}.java`
- [x] T004 [P] Create repositories `ppswbs_backend/src/main/java/edu/fpt/sep490_g22/ppswbs_backend/features/personalization/dao/{MemberPersonalizationSettingRepository,MemberProductViewRepository,PersonalizationAuditEventRepository}.java` (JPA/JPQL only; `findForUpdate` with PESSIMISTIC_WRITE)
- [x] T005 Add `ppswbs_backend/src/test/resources/application-personalization-mysql-test.properties` and `ppswbs_backend/src/test/java/edu/fpt/sep490_g22/ppswbs_backend/features/personalization/PersonalizationMySqlMigrationIT.java`: empty-DB migrate and upgrade from current head (depends T001–T004)

## Phase 2: Foundational (facades and actor)

- [x] T006 [owner: Khương] Extend `ppswbs_backend/src/main/java/edu/fpt/sep490_g22/ppswbs_backend/features/productmanagement/facade/CatalogueSalesFacade.java` with `categoriesOfProducts`, `listRecommendable`, `readRecommendable` and boundary records in `productmanagement/facade/`; implement in the existing facade implementation using `PublicCatalogueQueryService` rules (contracts/facade-extensions.md)
- [x] T007 [owner: Khương] [P] Tests for T006 in `ppswbs_backend/src/test/java/edu/fpt/sep490_g22/ppswbs_backend/features/productmanagement/` (published/buyable filter, unknown ids, ordering NEWEST, limit bounds)
- [x] T008 Create `ppswbs_backend/src/main/java/edu/fpt/sep490_g22/ppswbs_backend/features/readyringsales/facade/MemberRetailSignalFacade.java` + implementation with JPQL queries in `readyringsales/dao/` (`paidLinesSince`, `currentCartLines`, `bestSellingVariants`); tests in `ppswbs_backend/src/test/java/edu/fpt/sep490_g22/ppswbs_backend/features/readyringsales/`
- [x] T009 Create `ppswbs_backend/src/main/java/edu/fpt/sep490_g22/ppswbs_backend/features/personalization/service/PersonalizationActorResolver.java` (ACTIVE + MEMBER, typed 403 `PERSONALIZATION_MEMBER_REQUIRED`), `dto/PersonalizationDtos.java`, exception mapping; `ppswbs_backend/src/test/java/edu/fpt/sep490_g22/ppswbs_backend/features/personalization/PersonalizationControllerSecurityTest.java` skeleton: 401 no token, 403 STAFF/ADMIN/inactive

**Checkpoint**: migration applies; facades tested; actor rule enforced.

## Phase 3: User Story 3 — Control and deletion (P2, prerequisite for opt-in)

- [x] T010 [US3] `ppswbs_backend/src/main/java/edu/fpt/sep490_g22/ppswbs_backend/features/personalization/service/PersonalizationSettingService.java`: `read`, `update` (lock or create, no-op on same state), `lockOrNull` (WF-01, WF-02)
- [x] T011 [US3] `ppswbs_backend/src/main/java/edu/fpt/sep490_g22/ppswbs_backend/features/personalization/service/ProductViewService.java` `deleteAll` (lock, bulk delete, count) (WF-04)
- [x] T012 [US3] [P] `ppswbs_backend/src/main/java/edu/fpt/sep490_g22/ppswbs_backend/features/personalization/service/PersonalizationAuditService.java` (`settingChanged`, `historyDeleted`; no product ids; correlation id)
- [x] T013 [US3] `ppswbs_backend/src/main/java/edu/fpt/sep490_g22/ppswbs_backend/features/personalization/controller/PersonalizationController.java` GET/PUT `/api/v1/members/me/personalization-settings`, DELETE `/api/v1/members/me/product-views`; tests `PersonalizationSettingServiceTest`, controller tests (validation 400, own data only, idempotent delete, audit once per real change)

## Phase 4: User Story 2 — View recording (P2)

- [x] T014 [US2] `ProductViewService.record` (state ON, product published via facade, 30-minute check, insert) (WF-03)
- [x] T015 [US2] POST `/api/v1/members/me/product-views` in `PersonalizationController` (always 204 for eligible Member)
- [x] T016 [US2] `ProductViewServiceTest` + MySQL IT: parallel requests from two threads keep one row; OFF stores nothing; unknown product stores nothing
- [x] T017 [US2] [P] `ppswbs_backend/src/main/java/edu/fpt/sep490_g22/ppswbs_backend/features/personalization/service/ProductViewRetentionJob.java` (`@Scheduled` cron property, default daily 03:15; `purgeOlderThan`) + MySQL IT for 91-day row (WF-06)

## Phase 5: User Story 1 — Recommendations (P1 value, depends on Phases 2–4)

- [x] T018 [US1] [P] `ppswbs_backend/src/main/java/edu/fpt/sep490_g22/ppswbs_backend/features/personalization/service/InterestScorer.java` pure scoring/selection (weights 5/4/1, e^(−days/14), 90-day window, exclusions, fill order, reason choice)
- [x] T019 [US1] [P] `ppswbs_backend/src/test/java/edu/fpt/sep490_g22/ppswbs_backend/features/personalization/InterestScorerTest.java`: decay values, tie-breaks, exclusions, fill to 8, empty input
- [x] T020 [US1] `ppswbs_backend/src/main/java/edu/fpt/sep490_g22/ppswbs_backend/features/personalization/service/RecommendationService.java` orchestrating facades and scorer (WF-05)
- [x] T021 [US1] GET `/api/v1/members/me/product-recommendations` in `PersonalizationController`
- [x] T022 [US1] `RecommendationServiceTest` (two Members differ; OFF → fallback only; deleted views not used; unpublished excluded)
- [x] T023 [US1] Add `personalization` assertions to `ppswbs_backend/src/test/java/.../ModulithArchitectureTests.java` (no dependency on internals; no inbound dependency)

## Phase 6: Frontend

- [x] T024 [P] `ppswbs_frontend/src/features/personalization/{index.js,infrastructure/personalizationApi.js,application/usePersonalizationApi.js,messages.js}` (vi/en)
- [x] T025 [US1] `ppswbs_frontend/src/features/personalization/ui/RecommendationStrip.jsx` (+css) reusing `PublicProductGrid standalone`; loading skeleton, hide on empty/error, reload on `RETAIL_CART_CHANGED`; suppress global access-denied navigation for this call (confirm with `useHttp`; ask Sơn if `shared/` must change)
- [x] T026 [US1] Mount strip in `ppswbs_frontend/src/features/retail-order/ui/cart/MemberCartPage.jsx` (order page dropped by thinh 2026-12-01); Vitest for strip states
- [x] T027 [US2] [owner: Khương] `ppswbs_frontend/src/features/personalization/application/useRecordProductView.js`; call it in `ppswbs_frontend/src/features/product-management/ui/public/PublicProductDetailPage.jsx` for MEMBER only; Vitest: called once per product, errors swallowed, not called for Guest
- [x] T028 [US3] [owner: Sơn] `ppswbs_frontend/src/features/personalization/ui/PrivacySettingsSection.jsx`; mount in `ppswbs_frontend/src/features/accountmanagement/components/ProfilePage.tsx` after address book, MEMBER only; Vitest: switch states, confirm dialog, delete success/error
- [x] T029 [US3] [owner: Sơn] `ppswbs_frontend/src/features/personalization/application/signInMarker.js`; call `markInteractiveSignIn` in `ppswbs_frontend/src/features/accountmanagement/components/AuthPage.tsx` before post-sign-in navigate (email and Google branches); Vitest
- [x] T030 [US3] [owner: Quốc] `ppswbs_frontend/src/features/personalization/ui/PersonalizationPrompt.jsx`; mount in `ppswbs_frontend/src/app/router.jsx` via `PersonalizationPromptRoute` (was `app/AppLayout.jsx`; moved 2026-12-01 because "/" is outside AppLayout); Vitest: shows only after marker + MEMBER + NOT_ANSWERED; Turn on / No thanks / close; no show on reload; a11y (dialog role, focus, Esc)
- [x] T031 [P] Run `npx vitest run src/features/personalization src/features/retail-order` and `npm.cmd run build`

## Phase 7: Verification and handoff

- [ ] T032 Run quickstart.md automated checks and manual scenarios 1–10; record evidence in `test-results/`
- [x] T033 Hand acceptance criteria (spec US1–US3, SC-001–008) to `ppswbs-testing/` for an E2E v2 case
- [x] T034 Follow-up for documentation owners (not code): add tables to `ppswbs-spec/DB.md`, routes to `ppswbs-spec/APIs.md`, Report 2 consent statement sync, Privacy Policy purpose (plan O2, O4)

## Phase 8: "For you" list order (added 2026-12-01, FR-027–FR-028; FR-026 home strip withdrawn)

Agreed by Hồ Hoàng Quốc (home page) and Đặng Thị Khương (FE-02 list), relayed by thinh; see approval.md.

- [x] T035 [owner: Khương] FE-02 `PublicCatalogueQueryService` / `PublicProductApiController`: optional `preferredCategoryIds` on `GET /api/v1/products` (default sort only, at most 20, unknown IDs ignored); `CandidateRow` carries the category. Test `PublicCataloguePreferredCategoriesTest`
- [x] T036 Backend `GET /api/v1/members/me/category-interests` (`RecommendationService.rankedCategories`, empty when not ON, reads nothing personal then); tests in `RecommendationServiceTest`, `PersonalizationControllerTest`, `PersonalizationControllerSecurityTest`
- [x] T037 [owner: Khương] Frontend `usePreferredCategories`; `PublicProductListPage.jsx` sends the categories with no sort and no category filter and loads once (no note on the page, thinh 2026-12-01). Test `personalization/tests/forYouList.test.jsx`
- [x] ~~T038~~ Home page strip: built, then removed at thinh's request (2026-12-01); `HomePage.jsx` reverted, `MemberRecommendationStrip` deleted
- [x] T039 [owner: Quốc] `features/landing/HomePage.jsx`: the ready rings load after `usePreferredCategories` and use the Member order when there are interests (else `sort: newest` as before). Test `landing/HomePage.forYou.test.jsx`
- [x] T040 [owner: thinh] Orders cancelled after payment are no purchase and no sale (FR-012, review 2026-12-14). Done 2026-12-14: `MemberRetailSignalRepository.findPaidLines` and `findBestSelling` add `o.cancelledAt is null`; `MemberRetailSignalMySqlIT#ordersCancelledAfterPaymentAreNeitherPurchasesNorBestSellers`.
- [x] T041 [owner: thinh] Exclusion in every state, no time limit, and category best sellers (FR-003, FR-010, FR-020c, review 2026-12-14). Done 2026-12-14: (1) `RecommendationService.recommend` always excludes the current cart and every product ever bought; when not ON these are read only for exclusion (no paid lines with time, no views, no category lookup, no signal or reason). (2) New `MemberRetailSignalFacade.purchasedVariantIds` / `MemberRetailSignalRepository.findPurchasedVariantIds` (distinct variant IDs, `paymentState = PAID and cancelledAt is null`, no time bound); the 90-day `paidLinesSince` stays for scoring only. (3) `InterestScorer.select` adds the category's products sold in the window (from the existing best-seller read) to the 50 newest candidates of that category, so an older top seller is not missed; still one catalogue read per scored category. No FE-02 change. Tests: `RecommendationServiceTest` (`offAndNotAnsweredStillExcludeCartAndEverBoughtProductsWithoutUsingThemAsSignals`, `aPurchaseOutsideTheWindowIsExcludedButDoesNotScore`, `anOldBestSellerOfALargeCategoryIsItsFirstRecommendation`; OFF test no longer forbids the cart read), `InterestScorerTest` (`aCategoryBestSellerMissingFromItsNewestCandidatesStillComesFirst`, `anExcludedCategoryBestSellerIsNotShown`), `MemberRetailSignalFacadeImplTest#purchasedVariantIdsUseThePaidStateAndKeepTheRepositoryOrder`, `MemberRetailSignalMySqlIT#purchasedVariantIdsCoverEveryPaidOrderWithNoTimeBoundOnce`.

## Dependencies

- T001 → T003/T004 → T005. T006–T009 need T002.
- US3 (T010–T013) before US2 (T014–T017): recording requires the ON state.
- US1 backend (T018–T023) needs T006, T008, T010, T014's repository reads.
- Frontend T025–T026 need T021; T027 needs T015; T028 needs T013; T029–T030 need T013.
- T032–T033 after all.

## Traceability

| Requirement | Tasks | Verification |
| --- | --- | --- |
| FR-001–006 | T020–T021, T025–T026, T041 | T022, T026, T041, quickstart 5, 9 |
| FR-007–012 | T018–T020, T006, T008, T040, T041 | T019, T022, T040, T041 |
| FR-013–017 | T014–T016, T027 | T016, T027, quickstart 6 |
| FR-018–019, FR-021–022 | T010–T013, T028 | T013, T028, quickstart 7–8 |
| FR-020–020c | T010, T020, T029–T030, T041 | T013, T022, T030, T041, quickstart 1–4 |
| FR-023 | T017 | T017, quickstart 10 |
| FR-024 | T009 | T009 |
| FR-025 | T012–T013 | T013 |
| FR-026 | withdrawn | — |
| FR-027 | T036 | T036 |
| FR-028 | T035, T037 | T035, T037 |
| FR-029 | T039 | T039 |
