# Phase 1 Verification: 015 Personalized Product Recommendations

**Date created**: 2026-12-01
**Date updated**: 2026-12-01
**Author**: thinh
**Last updated by**: thinh

| Item | Value |
| --- | --- |
| Tasks | T001–T005 |
| Command | `.\mvnw test "-Dtest=PersonalizationMySqlMigrationIT"` (Windows, Java 21.0.12, profile `personalization-mysql-test`) |
| Database | `ppswbs_test`, MySQL 8.4.13, container port 33377 |
| Run at | 2026-12-01 01:47–01:48 (Asia/Bangkok), run by thinh |
| Flyway | Validated 209 migrations; upgraded schema from v210 through V211–V213 to **V214 personalization**; success |
| Result | Tests run: 5, Failures: 0, Errors: 0, Skipped: 0 — BUILD SUCCESS |
| Covered | V214 recorded in history; 3 tables exist; view table has only id/member/product/time columns; entities and repositories round-trip incl. `findForUpdate`; bulk deletes target only intended rows; CHECK constraints reject invalid state/action/count/id (MySQL 3819) |
| Not covered | Empty-database migration from V1 (test DB was already at V210); concurrency of view recording (T016) |
