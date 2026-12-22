# Quickstart: Personalized Product Recommendations

**Date created**: 2026-12-01
**Date updated**: 2026-12-13
**Author**: thinh
**Last updated by**: thinh

Validation guide for after implementation. Environment follows `ppswbs_backend/RUN-PROJ-DEV.md`
and `ppswbs_frontend/RUN-PROJ-DEV.md` (local-only runbooks). API shapes: [contracts/](contracts/).

## Prerequisites

- MySQL container running; backend on `:8080`, frontend on `:5173`.
- Test accounts: Member A, Member B (both ACTIVE MEMBER), one STAFF account. Credentials come from the team's local fixture, never from this file.
- Seed: two categories with ≥ 4 buyable products each; Member A has a PAID order in category 1; Member B has a PAID order in category 2; one unpublished product in category 1.

## Automated checks

| Layer | Command (Windows PowerShell) | Expected |
| --- | --- | --- |
| Scorer and services | `.\mvnw test "-Dtest=InterestScorerTest,RecommendationServiceTest,ProductViewServiceTest,PersonalizationSettingServiceTest"` | All pass |
| Controller security | `.\mvnw test "-Dtest=PersonalizationControllerSecurityTest"` | 401 without token; 403 for STAFF; own data only |
| MySQL migration, settings, views and controller | `.\mvnw test "-Dtest=PersonalizationMySqlMigrationIT,PersonalizationSettingMySqlIT,ProductViewMySqlIT,PersonalizationControllerTest,PersonalizationControllerSecurityTest"` with `PERSONALIZATION_TEST_JDBC_URL`, `PERSONALIZATION_TEST_JDBC_USER` and `PERSONALIZATION_TEST_JDBC_PASSWORD` set to an empty or test MySQL schema (profile `personalization-mysql-test`; see `ppswbs_backend/.env.example`). These five classes, the two controller tests included, start a MySQL context and fail to start without the variables | Empty-DB migrate, upgrade from previous head, parallel view inserts keep one row; 401 without token, 403 for STAFF |
| Module boundaries | `.\mvnw test "-Dtest=ModulithArchitectureTests"` | No new violation from `personalization` |
| Frontend | `npx vitest run src/features/personalization src/features/retail-order` | All pass |
| Build | `npm.cmd run build` | No error |

## Manual scenarios

1. **Opt-in prompt** — Sign in as Member A (NOT_ANSWERED). Dialog appears on the landing page. Choose "Turn on". Dialog closes, page unchanged. Sign out/in: no dialog.
2. **Decline** — Sign in as Member B, choose "No, thanks". Cart page strip shows only "Best seller"/"New arrival". Sign in again: no dialog.
3. **Close without choice** — Fresh Member closes dialog. Next sign-in shows it again.
4. **Session restore** — Reload the browser while signed in as a NOT_ANSWERED Member: no dialog (only interactive sign-in triggers it).
5. **Personalized strip** — Member A (ON) opens cart: first items from category 1 with "Similar to … you bought"; unpublished and already-bought products absent. Member B (turn ON in profile) sees category 2 first.
6. **View recording** — Member B opens three category-1 product pages, then cart: category-1 items appear with "Similar to … you viewed". Reopening one product within 30 minutes adds no record.
7. **Turn off** — Profile → Privacy → switch off. Strip shows fallback only; product pages record nothing.
8. **Delete history** — Profile → Delete viewing history → confirm. Message shown; strip no longer cites viewed products; orders and cart unchanged.
9. **Failure isolation** — Stop the backend route (or block it in DevTools): product page and cart still render; strip hidden; no error toast.
10. **Purge** — Insert a view dated 91 days ago in the test DB, run the purge job method from its test: row removed.

## Evidence to keep

Command output summaries, screenshots of scenarios 1, 5, 7, 8, and the MySQL IT report. Hand over E2E acceptance criteria to `ppswbs-testing/` for an E2E v2 case.
