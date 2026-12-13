---
id: ITC-009-001
feature: 009-administrative-parameter-configuration
test_level: integration
test_case_type: A
source_ref: spec.md#contract-recovery-and-exclusions
provider_class: edu.fpt.sep490_g22.ppswbs_backend.features.ringdesignconfiguration.controller.AdminRingDifficultyController
provider_method: previewRingDifficultyPolicy
consumer_module: edu.fpt.sep490_g22.ppswbs_backend.features.ringdesignconfiguration
test_class: edu.fpt.sep490_g22.ppswbs_backend.features.ringdesignconfiguration.AdminRingDifficultyIntegrationTest
test_method: previewPublishAuditReplayAndHistoricalPreservation
---

# ITC-009-001: Tích hợp Admin Difficulty Policy — Preview tác động 2D/3D, Publish bất biến & Hồi phục xung đột

**Date created**: 2026-12-13
**Date updated**: 2026-12-13
**Author**: Đào Trọng Khương
**Last updated by**: Ngô Tiến Đạt

## 1. Mục tiêu

Kiểm chứng toàn bộ hợp đồng API & DB cho Feature 009 (`AdminRingDifficultyController`, `AdminRingDifficultyIntegrationTest`, `AdminRingDifficultyControllerMockMvcTest`):
- Chỉ `ADMIN` đang `ACTIVE` mới được gọi `/api/v1/admin/workshop-ring-difficulty/*` (`401`/`403`).
- `POST /preview` cấp token hiệu lực 15 phút (`PREVIEW_EXPIRED` / `PREVIEW_MISMATCH`), từ chối cấu hình làm mẫu đang xuất bản vượt ngưỡng `TOO_RISKY` (`STD-3D-MULTI-SECTOR` & 2D/3D active models).
- `POST /versions` yêu cầu `Idempotency-Key` và phát hiện `409 POLICY_VERSION_CONFLICT`, giữ nguyên các bản thiết kế lịch sử khi công bố phiên bản mới.

## 2. Các bước & Kỳ vọng

1. Chạy `./mvnw test "-Dtest=AdminRingDifficultyControllerMockMvcTest,AdminRingDifficultyIntegrationTest"`.
2. Cả 2 suite (`6 + 6` tests) pass 100%.

## 3. Bằng chứng thực thi

<!-- EXECUTION:START -->
- Latest status: NOT_RUN
- Executed at: NOT_RUN
- Executed by: NOT_RUN
- Command: `./mvnw test "-Dtest=AdminRingDifficultyControllerMockMvcTest,AdminRingDifficultyIntegrationTest"`
- Actual result: NOT_RUN
<!-- EXECUTION:END -->
