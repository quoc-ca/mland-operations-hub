---
id: UTC-010-002
feature: 010-manager-dashboard
test_level: unit
test_case_type: A
source_ref: spec.md#FR-001
source_class: edu.fpt.sep490_g22.ppswbs_backend.features.reporting.service.ManagerReportingAccess
source_method: authorize
test_class: edu.fpt.sep490_g22.ppswbs_backend.features.reporting.service.ManagerReportingAccessTest
test_method: onlyAnActiveAssignedManagerMaySeeRevenue
---

# UTC-010-002: Phân quyền Dashboard — Chỉ Manager đang hoạt động và có chi nhánh được phép xem doanh thu

**Date created**: 2026-12-13
**Date updated**: 2026-12-13
**Author**: Bùi Trọng Thịnh
**Last updated by**: Ngô Tiến Đạt

## Test design

- Function code/name: `ManagerReportingAccess#authorize` — Kiểm tra vai trò, trạng thái và phạm vi chi nhánh của actor.
- Test requirement: `spec.md#FR-001` — Từ chối `MEMBER`, `STAFF`, `ADMIN` và Manager chưa có chi nhánh/bị khóa.
- Case type: A

### Preconditions

- `ManagerReportingAccess` kiểm tra các actor khác `MANAGER` hoặc chưa gán `locationIds`.

### Test data and actions

- Action: Gọi `authorize(...)` với các actor không hợp lệ.

### Expected assertions

- Ném lỗi quyền hạn `403 MANAGER_REPORTING_FORBIDDEN` hoặc `401 AUTHENTICATION_REQUIRED`.

### Exception and log expectation

- 401/403 theo chuẩn `ReportingException`.

## Execution

<!-- EXECUTION:START -->
- Latest status: NOT_RUN
- Executed at: NOT_RUN
- Executed by: NOT_RUN
- Command: ./mvnw test "-Dtest=ManagerReportingAccessTest#onlyAnActiveAssignedManagerMaySeeRevenue"
- Surefire evidence: NOT_RUN
- Actual result: NOT_RUN
- Runs: 0
- PASS: 0
- FAIL: 0
- ERROR: 0
- SKIPPED: 0
<!-- EXECUTION:END -->
