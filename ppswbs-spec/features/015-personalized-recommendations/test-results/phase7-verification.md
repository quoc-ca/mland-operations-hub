# Phase 7 Verification: 015 Personalized Product Recommendations

**Date created**: 2026-12-01
**Date updated**: 2026-12-01
**Author**: thinh
**Last updated by**: thinh

| Item | Value |
| --- | --- |
| Tasks | T032 (quickstart automated checks; manual scenarios prepared, not run), T033 (QA handoff), T034 (documentation follow-ups) |
| Environment | Windows, Java 21, MySQL 8.4 `ppswbs_test` port 33377 (`PERSONALIZATION_TEST_JDBC_URL`, `PM_TEST_JDBC_URL`; user/password from `.env`); Node via PowerShell |
| Run at | 2026-12-01, run by Claude for thinh |

## Automated checks (quickstart)

| Layer | Command | Result |
| --- | --- | --- |
| Backend, every 015 class plus the Phase 2 facade tests | `.\mvnw test "-Dtest=InterestScorerTest,RecommendationServiceTest,ProductViewServiceTest,PersonalizationSettingServiceTest,PersonalizationActorResolverTest,PersonalizationControllerSecurityTest,PersonalizationControllerTest,PersonalizationSettingMySqlIT,PersonalizationMySqlMigrationIT,ProductViewMySqlIT,ModulithArchitectureTests,CatalogueRecommendableQueryTests,CatalogueRecommendableIT,MemberRetailSignalFacadeImplTest,MemberRetailSignalMySqlIT"` | 130 tests, 0 failures, 0 errors, 0 skipped — BUILD SUCCESS |
| Per class | Scorer 15, actor 8, security 8, controller 33, migration IT 5, setting IT 6, setting unit 9, view IT 7, view unit 8, recommendation 6, catalogue IT 8, catalogue query 3, FE-08 facade 4, FE-08 IT 2, Modulith 8 | all pass |
| Frontend | `npx vitest run src/features/personalization src/features/accountmanagement` (last change) | 12 files, 180 tests passed |
| Frontend, affected folders | see phase6-verification.md | 45 files, 483 tests passed |
| Frontend, full suite | `npx vitest run` | 1559/1569 in one run; the 10 failures were 5-second timeouts in 7 files outside 015 under load; those files re-run alone: 140/140 passed |
| Build | `npm.cmd run build` | no error |

The quickstart name `PersonalizationMySqlIT` was split during implementation into `PersonalizationMySqlMigrationIT`,
`PersonalizationSettingMySqlIT` and `ProductViewMySqlIT` (all included above).

## Manual scenarios 1–10: not run

Verification exception: they need Firebase sign-in of real test Members and a seeded catalogue in a browser; not run
in this session. Scenario 10 (purge) is covered by `ProductViewMySqlIT`. Checklist for thinh (record screenshots of
1, 5, 7, 8 under `test-results/`):

- [ ] 1 Opt-in prompt: unanswered Member signs in → dialog; "Bật" → closes, same page; sign out/in → no dialog
- [ ] 2 Decline: "Không, cảm ơn" → cart strip only "Bán chạy"/"Mới về"; next sign-in no dialog
- [ ] 3 Close (× / Esc) → next sign-in shows it again
- [ ] 4 Reload while signed in and unanswered → no dialog
- [ ] 5 Personalized strip: Member A (bought in category 1) → category 1 first, "Cùng loại với … bạn đã mua" (needs the FE-02 `caption` patch, phase6-verification.md)
- [ ] 6 View recording: three category-1 pages → "Cùng loại với … bạn đã xem"; reopen within 30 min → no new row
- [ ] 7 Turn off in profile → strip fallback only; product pages record nothing
- [ ] 8 Delete history → confirmation, "Đã xóa lịch sử xem hàng", strip no longer cites views; orders/cart unchanged
- [ ] 9 Block the recommendations call in DevTools → pages render, strip hidden, no error
- [x] 10 Purge: covered by `ProductViewMySqlIT` (91-day row removed, 89-day row kept)

## Handoff and follow-ups

- T033: `ppswbs-testing/TEST-HANDOFF-2026-12-01--feature-015-personalized-recommendations.md` (18 scenarios traced to US1–US3 and SC-001–008; known limitation: reason lines need the FE-02 patch).
- T034: `documentation-followups.md` (DB.md, APIs.md, Report 2, Privacy Policy, audit retention, 403 wording, FE-02 patch).
