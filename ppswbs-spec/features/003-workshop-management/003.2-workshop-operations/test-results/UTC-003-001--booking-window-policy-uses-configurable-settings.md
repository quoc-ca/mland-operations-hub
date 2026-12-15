---
id: UTC-003-001
feature: 003-workshop-management/003.2-workshop-operations
test_level: unit
test_case_type: N
source_ref: spec.md#FR-074
source_class: edu.fpt.sep490_g22.ppswbs_backend.features.workshopoperations.service.BookingWindowPolicy
source_method: current
test_class: edu.fpt.sep490_g22.ppswbs_backend.workshopoperations.BookingWindowPolicyTest
test_method: theCurrentWindowUsesTheStoredSettings
---

# UTC-003-001: Workshop Operations FR-074 — Cửa sổ đặt chỗ dùng cấu hình động WorkshopBookingSettings

**Date created**: 2026-12-13
**Date updated**: 2026-12-13
**Author**: Hồ Hoàng Quốc
**Last updated by**: Ngô Tiến Đạt

## Test design

- Function code/name: `BookingWindowPolicy#current` — Tính cửa sổ đặt vé hợp lệ (`lateLimit`, `furthestAhead`) từ cấu hình hiện hành (`FR-074`, `FR-075`).
- Test requirement: `spec.md#FR-074` — Cửa sổ đặt chỗ cho phép session `PUBLISHED` lẫn `IN_PROGRESS` trong đúng biên thời gian đã cấu hình.
- Case type: N

### Preconditions

- `WorkshopBookingSettings` trả về ngưỡng `lateLimit` và `furthestAhead` tùy chỉnh.

### Test data and actions

- Action: Gọi `BookingWindowPolicy#current()` và đánh giá các session ở biên.

### Expected assertions

- Trả về đúng `Window` phản ánh cấu hình mới nhất và đánh dấu session hợp lệ/không hợp lệ chính xác.

### Exception and log expectation

- None.

## Execution

<!-- EXECUTION:START -->
- Latest status: NOT_RUN
- Executed at: NOT_RUN
- Executed by: NOT_RUN
- Command: ./mvnw test "-Dtest=BookingWindowPolicyTest#theCurrentWindowUsesTheStoredSettings"
- Surefire evidence: NOT_RUN
- Actual result: NOT_RUN
- Runs: 0
- PASS: 0
- FAIL: 0
- ERROR: 0
- SKIPPED: 0
<!-- EXECUTION:END -->
