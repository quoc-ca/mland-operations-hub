---
id: ITC-012-005
feature: 012-workshop-ring-design-configuration
test_level: integration
test_case_type: P
source_ref: spec.md#4.2
source_class: edu.fpt.sep490_g22.ppswbs_backend.features.ringdesignconfiguration.service.AdminRingDifficultyService
source_method: previewAndPublish
test_class: edu.fpt.sep490_g22.ppswbs_backend.features.ringdesignconfiguration.AdminRingDifficultyIntegrationTest
test_method: seedAndGeneralDiscovery_Works
---

> **[DEPRECATED / SUPERSEDED — 2026-12-13]** Tham chiếu tham số `waxAbove` & `Silver Clay S999` đã bị gỡ ở `V235` / `Clarifications 2026-12-12`. Thay thế bởi `ITC-012-006` và `E2E-009-006`.

# ITC-012-005: Tương thích chính sách độ khó Admin V219, điểm PROFILE_3D / TEXTURE_3D và quy trình Xem trước – Phát hành

**Ngày tạo**: 2026-12-08
**Tác giả**: Ngô Tiến Đạt
**Cập nhật lần cuối bởi**: Ngô Tiến Đạt
**Trạng thái**: PASS

## 1. Mục tiêu kiểm thử

Xác minh `AdminRingDifficultyIntegrationTest` và `WorkshopRingDesignIntegrationTest` hoạt động đồng bộ sau khi bổ sung cấu hình 3D và migration `V219`:
- Seed/khám phá tùy chọn tổng quát & theo gói workshop hoạt động ổn định.
- Quản trị chính sách độ khó (xem trước tác động, khóa phát hành khi chỉnh sửa chưa preview, phát hành bất biến, chống xung đột version, phát hiện thiếu điểm `DIFFICULTY_SCORE_PENDING`).
- Thứ tự khuyến nghị vật liệu và ngưỡng rủi ro (`SILVER_CLAY`, `NO_COMPATIBLE_PACKAGE`, `WAX_CASTING`, `TOO_RISKY`).

## 2. Tiền điều kiện và Dữ liệu

- Profile kiểm thử tích hợp `@SpringBootTest` + `@ActiveProfiles("test")` với `AdminRingDifficultyIntegrationTest` (6 tests) và `WorkshopRingDesignIntegrationTest` (7 tests).

## 3. Các bước thực hiện

1. Chạy `AdminRingDifficultyIntegrationTest` và `WorkshopRingDesignIntegrationTest` cùng với `RingDesign3dIntegrationTest` qua Maven Surefire.
2. Đối chiếu kết quả toàn bộ 14 ca kiểm thử tích hợp Feature-012 sau khi hoàn tất code 3D và migration V219.

## 4. Kết quả mong đợi

- 100% ca kiểm thử trong `AdminRingDifficultyIntegrationTest` (6/6) và `WorkshopRingDesignIntegrationTest` (7/7) vượt qua, không regression.

## 5. Kết quả thực thi

<!-- EXECUTION:START -->
- Trạng thái: PASS
- Thực thi bởi: Ngô Tiến Đạt
- Ngày thực thi: 2026-12-09
- Ghi chú: Chạy lại sau chỉnh sửa cuối cùng qua Maven Surefire (`AdminRingDifficultyIntegrationTest`, `RingDesign3dIntegrationTest`, `WorkshopRingDesignIntegrationTest`): tổng `15/15` PASS, 0 Failures, 0 Errors, 0 Skipped (`BUILD SUCCESS`).
<!-- EXECUTION:END -->
