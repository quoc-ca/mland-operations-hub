---
id: UTC-012-009
feature: 012-workshop-ring-design-configuration
test_level: unit
test_case_type: A
source_ref: tasks.md#T041
source_class: edu.fpt.sep490_g22.ppswbs_backend.features.ringdesignconfiguration.service.ManagerRingModelService
source_method: acquireEditLock
test_class: edu.fpt.sep490_g22.ppswbs_backend.features.ringdesignconfiguration.ManagerRingModelServiceTest
test_method: acquireEditLockAndBlockOtherManager
---

# UTC-012-009: Manager Ring Model Edit Lock — Khóa sửa model và chặn Manager thứ hai sửa đè (409)

**Date created**: 2026-12-13
**Date updated**: 2026-12-13
**Author**: Ngô Tiến Đạt
**Last updated by**: Ngô Tiến Đạt

## Test design

- Function code/name: `ManagerRingModelService#acquireEditLock` — Cấp khóa chỉnh sửa model cho 1 Manager và từ chối Manager khác.
- Test requirement: `tasks.md#T041` (`spec.md §4.2`) — Chỉ Manager giữ khóa mới được sửa draft/commit model; Manager khác bị chặn `409`.
- Case type: A

### Preconditions

- Model đã bị Manager A khóa sửa (`editingAccountId`).

### Test data and actions

- Action: Manager B gọi `acquireEditLock(...)`.

### Expected assertions

- Ném lỗi conflict `409`, bảo toàn lock của Manager A.

### Exception and log expectation

- 409 Conflict.

## Execution

<!-- EXECUTION:START -->
- Latest status: PASS
- Executed at: 2026-12-13T21:24:28+07:00
- Executed by: Ngô Tiến Đạt
- Command: ./mvnw.cmd test "-Dtest=ManagerRingModelServiceTest" (executed with DatNT 31-class unit batch, JDK 21)
- Surefire evidence: ppswbs_backend/target/surefire-reports/TEST-edu.fpt.sep490_g22.ppswbs_backend.features.ringdesignconfiguration.ManagerRingModelServiceTest.xml (testcase acquireEditLockAndBlockOtherManager verified PASS within 4/4)
- Actual result: PASS (ManagerRingModelServiceTest: 4/4 tests passed, 0 failures, 0 errors, 0 skipped)
- Runs: 4
- PASS: 4
- FAIL: 0
- ERROR: 0
- SKIPPED: 0
<!-- EXECUTION:END -->
