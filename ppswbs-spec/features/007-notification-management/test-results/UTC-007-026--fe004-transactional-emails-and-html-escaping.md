---
id: UTC-007-026
feature: 007-notification-management
test_level: unit
test_case_type: N
source_ref: spec.md#FR-035
source_class: edu.fpt.sep490_g22.ppswbs_backend.features.notificationmanagement.service.NotificationRequestService
source_method: submitNotificationIntent
test_class: edu.fpt.sep490_g22.ppswbs_backend.features.notificationmanagement.NotificationRequestServiceTest
test_method: fe004TemplatesEnqueueDeduplicateAndFailSafelyOnOmittedLink
---

# UTC-007-026: Email FE-004 — Enqueue, khử trùng lặp & xử lý an toàn khi thiếu link cho template đơn thiết kế

**Date created**: 2026-12-13
**Date updated**: 2026-12-13
**Author**: Bùi Trọng Thịnh
**Last updated by**: Ngô Tiến Đạt

## Test design

- Function code/name: `NotificationRequestService#submitNotificationIntent` — Enqueue ý định gửi email giao dịch FE-004 (`CUSTOM_ORDER_QUOTE_APPROVED`, `DESIGN_REQUEST_REJECTED`, `DESIGN_REQUEST_CLARIFICATION_REQUIRED`).
- Test requirement: `spec.md#FR-035` — Khử trùng lặp theo `idempotencyKey`, tạo rendition HTML escape single-pass và báo lỗi an toàn khi thiếu biến link bắt buộc.
- Case type: N

### Preconditions

- Mockito isolation trên các repository notification & `RenditionService`.

### Test data and actions

- Action: Gọi `NotificationRequestService#submitNotificationIntent(...)` với các mẫu template FE-004 (`V213`).

### Expected assertions

- Enqueue 1 bản ghi cho key mới, bỏ qua/replay key trùng, và fail an toàn khi omitted link.

### Exception and log expectation

- Không văng lỗi unhandled làm rollback giao dịch nghiệp vụ gốc.

## Execution

<!-- EXECUTION:START -->
- Latest status: NOT_RUN
- Executed at: NOT_RUN
- Executed by: NOT_RUN
- Command: ./mvnw test "-Dtest=NotificationRequestServiceTest#fe004TemplatesEnqueueDeduplicateAndFailSafelyOnOmittedLink"
- Surefire evidence: NOT_RUN
- Actual result: NOT_RUN
- Runs: 0
- PASS: 0
- FAIL: 0
- ERROR: 0
- SKIPPED: 0
<!-- EXECUTION:END -->
