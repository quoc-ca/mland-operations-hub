---
id: UTC-012-010
feature: 012-workshop-ring-design-configuration
test_level: unit
test_case_type: A
source_ref: tasks.md#T041b
source_class: edu.fpt.sep490_g22.ppswbs_backend.features.ringdesignconfiguration.service.ManagerRingModelService
source_method: createModel
test_class: edu.fpt.sep490_g22.ppswbs_backend.features.ringdesignconfiguration.ManagerRingModelServiceTest
test_method: blocksActivationWhenTooRiskyOrMissingImage
---

# UTC-012-010: Manager Suggested Model Activation — Chặn bật active khi mẫu TOO_RISKY hoặc thiếu ảnh Cloudinary

**Date created**: 2026-12-13
**Date updated**: 2026-12-13
**Author**: Ngô Tiến Đạt
**Last updated by**: Ngô Tiến Đạt

## Test design

- Function code/name: `ManagerRingModelService#createModel` — Lưu mẫu gợi ý và kiểm tra điều kiện kích hoạt (`isActive = true`).
- Test requirement: `tasks.md#T041b` (`spec.md §4.2`) — Không cho phép xuất bản mẫu có độ khó `TOO_RISKY` hoặc thiếu ảnh hợp lệ (Cloudinary `503`/chưa capture).
- Case type: A

### Preconditions

- Yêu cầu tạo/cập nhật model đặt `isActive = true` nhưng không có `imageMediaId` hoặc vượt ngưỡng `TOO_RISKY`.

### Test data and actions

- Action: Gọi `ManagerRingModelService#createModel(...)`.

### Expected assertions

- Từ chối kích hoạt với lỗi validation/domain tương ứng (`422`), bảo vệ danh mục public.

### Exception and log expectation

- 422 Unprocessable Entity.

## Execution

<!-- EXECUTION:START -->
- Latest status: NOT_RUN
- Executed at: NOT_RUN
- Executed by: NOT_RUN
- Command: ./mvnw test "-Dtest=ManagerRingModelServiceTest#blocksActivationWhenTooRiskyOrMissingImage"
- Surefire evidence: NOT_RUN
- Actual result: NOT_RUN
- Runs: 0
- PASS: 0
- FAIL: 0
- ERROR: 0
- SKIPPED: 0
<!-- EXECUTION:END -->
