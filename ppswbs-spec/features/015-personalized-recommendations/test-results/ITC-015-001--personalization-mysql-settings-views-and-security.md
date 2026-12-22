---
id: ITC-015-001
feature: 015-personalized-recommendations
test_level: integration
test_case_type: A
source_ref: spec.md#FR-017,spec.md#FR-022,spec.md#FR-027
provider_class: edu.fpt.sep490_g22.ppswbs_backend.features.personalization.service.PersonalizationSettingService
provider_method: update
consumer_module: edu.fpt.sep490_g22.ppswbs_backend.features.productmanagement
test_class: edu.fpt.sep490_g22.ppswbs_backend.features.personalization.PersonalizationControllerSecurityTest
test_method: guestAndOtherMemberCannotAccessMemberPrivacyControls
---

# ITC-015-001: Tích hợp FE-015 — Quyền Riêng Tư Member, Lịch Sử Xem MySQL & Security Chain (`CARRIER` không tồn tại)

**Date created**: 2026-12-13
**Date updated**: 2026-12-13
**Author**: Bùi Trọng Thịnh
**Last updated by**: Ngô Tiến Đạt

## 1. Mục tiêu

Kiểm chứng toàn bộ bộ integration & security test của `features.personalization` (chưa được phản ánh trong `Report-5.2`):
- `PersonalizationControllerSecurityTest`: chỉ Member sở hữu được bật/tắt switch & xóa lịch sử xem (`FR-022`); Guest/Staff/Manager/Admin bị chặn; không rò chi tiết view cho Staff/Manager/Admin (`FR-024`).
- `PersonalizationControllerTest`: danh mục điểm ưu tiên (`FR-027`) trả rỗng khi personalization tắt.
- `PersonalizationMySqlMigrationIT`, `PersonalizationSettingMySqlIT`, `ProductViewMySqlIT`: audit switch/delete, dọn lịch sử > 90 ngày (`FR-023`).

## 2. Lệnh chạy & Kỳ vọng

- Chạy `./mvnw test "-Dtest=PersonalizationControllerSecurityTest,PersonalizationControllerTest,PersonalizationMySqlMigrationIT,PersonalizationSettingMySqlIT,ProductViewMySqlIT"` -> 100% PASS trên `PERSONALIZATION_TEST_JDBC_URL`.

## 3. Bằng chứng thực thi

<!-- EXECUTION:START -->
- Latest status: NOT_RUN
- Executed at: NOT_RUN
- Executed by: NOT_RUN
- Command: `./mvnw test "-Dtest=PersonalizationControllerSecurityTest,PersonalizationControllerTest,PersonalizationMySqlMigrationIT,PersonalizationSettingMySqlIT,ProductViewMySqlIT"`
- Actual result: NOT_RUN
<!-- EXECUTION:END -->
