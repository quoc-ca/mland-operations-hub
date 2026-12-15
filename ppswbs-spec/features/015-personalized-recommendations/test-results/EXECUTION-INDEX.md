# Feature 015 — Personalized Recommendations: Test Audit & Execution Index

**Date created**: 2026-12-13  
**Date updated**: 2026-12-13  
**Feature Owner**: Bùi Trọng Thịnh  
**Last updated by**: Ngô Tiến Đạt  
**UI WIP Policy**: Các bài kiểm tra popup/giao diện switch riêng tư & layout mục trang chủ (`FR-020a/b`, `FR-029` UI) gắn `DEFERRED (UI WIP)`; tập trung Backend Unit, Integration (`*IT`), API/System & Business UAT.

---

## 1. Hiện Trạng Bàn Giao Từ `2026-12-01`
- Backend đã có đầy đủ **10 files test** (`InterestScorerTest`, `PersonalizationActorResolverTest`, `PersonalizationControllerSecurityTest`, `PersonalizationControllerTest`, `PersonalizationMySqlMigrationIT`, `PersonalizationSettingMySqlIT`, `PersonalizationSettingServiceTest`, `ProductViewMySqlIT`, `ProductViewServiceTest`, `RecommendationServiceTest`) và `phase1..8-verification.md`, nhưng hoàn toàn **vắng mặt trong `updated_test_trackers/Report-5.1..5.5`**.
- `FR-026` (dải strip trên trang chủ) đã **rút bỏ ngày 2026-12-01**, thay bằng `FR-027`..`FR-029` (ưu tiên danh mục/bán chạy trên Public Product List & Ready Rings).

---

## 2. Bảng Thực Thi & Log Kết Quả Theo 4 Tầng

| Tầng | Case ID | Lệnh chạy / Tài liệu | Trạng thái | Tester | Ngày chạy | Kết quả |
| --- | --- | --- | --- | --- | --- | --- |
| Unit | `UTC-015-001`, `002` | `./mvnw test "-Dtest=InterestScorerTest,PersonalizationActorResolverTest,PersonalizationSettingServiceTest,ProductViewServiceTest,RecommendationServiceTest"` | NEW (NOT_RUN) | Bùi Trọng Thịnh | | Pass validator |
| Integration | `ITC-015-001` | [ITC-015-001](ITC-015-001--personalization-mysql-settings-views-and-security.md) | NEW (NOT_RUN) | Bùi Trọng Thịnh | | Cần `PERSONALIZATION_TEST_JDBC_URL` |
| System & UAT | `phase1..8-verification` | 8 file `phase*-verification.md` trong `test-results/` | ACTIVE (`FR-026` đã rút bỏ; `UI WIP DEFERRED`) | Bùi Trọng Thịnh | | |
| System & UAT | `E2E-015-001` | [E2E-015-001](E2E-015-001--personalized-ready-rings-privacy-switch-and-delete-history.md) (`UAT-REC-001`) | NEW (NOT_RUN) | Bùi Trọng Thịnh | | Phủ `FR-017..028` |
