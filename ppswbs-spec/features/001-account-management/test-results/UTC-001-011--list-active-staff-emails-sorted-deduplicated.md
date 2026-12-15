---
id: UTC-001-011
feature: 001-account-management
test_level: unit
test_case_type: N
source_ref: spec.md#FR-054
source_class: edu.fpt.sep490_g22.ppswbs_backend.features.accountmanagement.facade.AccountFacadeImpl
source_method: listActiveStaffEmails
test_class: edu.fpt.sep490_g22.ppswbs_backend.features.accountmanagement.facade.AccountFacadeImplTest
test_method: testListActiveStaffEmails_ReturnsSortedAndDeduplicated
---

# UTC-001-011: Facade — listActiveStaffEmails lọc, khử trùng lặp và sắp xếp danh sách email Staff hoạt động

**Date created**: 2026-12-13
**Date updated**: 2026-12-13
**Author**: Phan Sơn
**Last updated by**: Ngô Tiến Đạt

## Test design

- Function code/name: `AccountFacadeImpl#listActiveStaffEmails` — Cung cấp danh sách email `STAFF` đang `ACTIVE` phục vụ thông báo liên module (như đơn custom/vận hành).
- Test requirement: `spec.md#FR-054` — Facade chỉ trả email hợp lệ của `STAFF` đang hoạt động, không trùng lặp và không bao gồm vai trò khác hay bản ghi rỗng.
- Case type: N

### Preconditions

- Mockito isolation: `AccountRepository`, `ProfileRepository`, `LocationAssignmentRepository`.
- Stub nhiều bản ghi Staff (có cả chuỗi rỗng/trùng email).

### Test data and actions

- Action: Gọi `accountFacade.listActiveStaffEmails()`.

### Expected assertions

- Kết quả được sắp xếp (sorted), không trùng lặp (deduplicated) và loại bỏ chuỗi trắng/null.

### Exception and log expectation

- None — trả list đọc chỉ an toàn.

## Execution

<!-- EXECUTION:START -->
- Latest status: NOT_RUN
- Executed at: NOT_RUN
- Executed by: NOT_RUN
- Command: ./mvnw test "-Dtest=AccountFacadeImplTest#testListActiveStaffEmails_ReturnsSortedAndDeduplicated"
- Surefire evidence: NOT_RUN
- Actual result: NOT_RUN
- Runs: 0
- PASS: 0
- FAIL: 0
- ERROR: 0
- SKIPPED: 0
<!-- EXECUTION:END -->
