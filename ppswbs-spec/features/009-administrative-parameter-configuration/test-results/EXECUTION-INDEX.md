# Feature 009 — Administrative Parameter Configuration: Test Audit & Execution Index

**Date created**: 2026-12-13  
**Date updated**: 2026-12-13  
**Feature Owner**: Đào Trọng Khương  
**Last updated by**: Ngô Tiến Đạt  
**UI WIP Policy**: Tạm bỏ qua kiểm thử giao diện `/admin/ring-difficulty`; tập trung Unit, Integration, API/System & Business UAT.

---

## 1. `[SPEC-CODE GAP]` Cần Lưu Ý Khi Chạy Test

| ID | Nội dung lệch | Hành động |
| --- | --- | --- |
| `GAP-009-01` | `009/spec.md` (`## Purpose and boundary`) vẫn ghi bộ tham số gồm *Wax Casting score cutoff* và *Silver Clay gemstone-count cutoff*, trong khi `012/spec.md` §4.1 (2026-12-12) & Backend (`AdminRingDifficultyService`) đã gỡ 2 tham số này và thay bằng `PROFILE_3D`, `TEXTURE_3D`, `multiSectorBonus`, `STD-3D-MULTI-SECTOR` | Chạy `E2E-009-006` theo code + `012/spec.md` §4.1, báo chủ feature `009` đồng bộ `spec.md` & `tasks.md` (`T001`–`T004` đang mở) |

---

## 2. Test Cũ Đánh Dấu `[DEPRECATED]`

| Case cũ | Lý do | Thay thế |
| --- | --- | --- |
| `E2E-009-001`, `E2E-009-003` | Kiểm tra tham số cũ `Wax Casting` / `Silver Clay` đã bị gỡ khỏi hệ thống | `E2E-009-006` |

---

## 3. Bảng Thực Thi & Log Kết Quả Theo 4 Tầng

| Tầng | Case ID | Lệnh chạy / Kịch bản | Trạng thái | Tester | Ngày chạy | Kết quả |
| --- | --- | --- | --- | --- | --- | --- |
| Unit *(Planned)* | `UTC-009-P01` | `AdminRingDifficultyServiceTest` (`previewPolicy`, `publishPolicy`, validation ngưỡng tăng dần, `MODEL_TOO_RISKY`, `STD-3D-MULTI-SECTOR`) *(Chưa có Java `*Test` thuần)* | PLANNED UNIT | Đào Trọng Khương | | |
| Unit *(Planned)* | `UTC-009-P02` | `RingDifficultyPolicyEvaluatorTest` (`classify`, `recommend`, `roundScore` với `PROFILE_3D`, `TEXTURE_3D`, `multiSectorBonus`) | PLANNED UNIT | Đào Trọng Khương | | |
| Integration | `ITC-009-001` | `./mvnw test "-Dtest=AdminRingDifficultyControllerMockMvcTest,AdminRingDifficultyIntegrationTest"` | NEW (NOT_RUN) | Đào Trọng Khương | | |
| System & UAT | `E2E-009-002`, `004`, `005` | Các file trong `test-results/` (`/404` masking, `409` stale version/history, chaos) | ACTIVE (`UI WIP DEFERRED`) | Đào Trọng Khương | | |
| System & UAT | `E2E-009-006` | [E2E-009-006](E2E-009-006--admin-difficulty-policy-3d-factors-and-multi-sector-preview.md) | NEW (NOT_RUN) | Đào Trọng Khương | | Thay `E2E-009-001`/`003` |
