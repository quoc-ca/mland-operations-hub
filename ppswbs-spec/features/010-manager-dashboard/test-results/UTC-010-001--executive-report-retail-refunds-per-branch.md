---
id: UTC-010-001
feature: 010-manager-dashboard
test_level: unit
test_case_type: N
source_ref: spec.md#FR-026
source_class: edu.fpt.sep490_g22.ppswbs_backend.features.reporting.service.ExecutiveReportService
source_method: report
test_class: edu.fpt.sep490_g22.ppswbs_backend.features.reporting.service.ExecutiveReportServiceTest
test_method: retailRefundsAreReportedPerBranchAndInTotal
---

# UTC-010-001: Tổng hợp hoàn tiền bán lẻ (Session 2026-12-12) — Tính đúng retailRefundAmount & retailRefundCount

**Date created**: 2026-12-13
**Date updated**: 2026-12-13
**Author**: Bùi Trọng Thịnh
**Last updated by**: Ngô Tiến Đạt

## Test design

- Function code/name: `ExecutiveReportService#report` — Tổng hợp 5 KPI doanh thu & số lượng hoàn tiền bán lẻ theo chi nhánh và tổng hợp.
- Test requirement: `spec.md#FR-026` — Tính đúng `retailRefundAmount` và `retailRefundCount` theo từng chi nhánh và tổng cộng, không tính đơn retail đã hủy sau thanh toán vào doanh thu.
- Case type: N

### Preconditions

- Mockito isolation: `ManagerReportingAccess`, `ReportingPeriodResolver`, `ReportingSource`.

### Test data and actions

- Action: Gọi `ExecutiveReportService#report(...)` với fixture hoàn tiền bán lẻ theo nhiều chi nhánh.

### Expected assertions

- Trả về `retailRefundAmount` và `retailRefundCount` khớp từng chi nhánh và tổng hệ thống.

### Exception and log expectation

- None.

## Execution

<!-- EXECUTION:START -->
- Latest status: NOT_RUN
- Executed at: NOT_RUN
- Executed by: NOT_RUN
- Command: ./mvnw test "-Dtest=ExecutiveReportServiceTest#retailRefundsAreReportedPerBranchAndInTotal"
- Surefire evidence: NOT_RUN
- Actual result: NOT_RUN
- Runs: 0
- PASS: 0
- FAIL: 0
- ERROR: 0
- SKIPPED: 0
<!-- EXECUTION:END -->
