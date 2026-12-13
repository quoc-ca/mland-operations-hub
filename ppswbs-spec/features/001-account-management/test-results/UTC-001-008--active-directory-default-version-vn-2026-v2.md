---
id: UTC-001-008
feature: 001-account-management
test_level: unit
test_case_type: N
source_ref: spec.md#FR-041
source_class: edu.fpt.sep490_g22.ppswbs_backend.features.accountmanagement.service.AdministrativeDivisionService
source_method: getActiveDirectoryVersion
test_class: edu.fpt.sep490_g22.ppswbs_backend.features.accountmanagement.service.AdministrativeDivisionServiceTest
test_method: defaultDirectoryVersionIsVn2026V2
---

# UTC-001-008: Danh mục hành chính — Mặc định phiên bản VN-2026-V2 khi chưa có DB override

**Date created**: 2026-12-13
**Date updated**: 2026-12-13
**Author**: Phan Sơn
**Last updated by**: Ngô Tiến Đạt

## Test design

- Function code/name: `AdministrativeDivisionService#getActiveDirectoryVersion` — Đọc phiên bản danh mục hành chính đang hiệu lực.
- Test requirement: `spec.md#FR-041` — Phiên bản hiệu lực mặc định phải là `VN-2026-V2`.
- Case type: N

### Preconditions

- Mockito isolation: `AdministrativeDirectoryVersionRepository` trả `Optional.empty()` hoặc null.

### Test data and actions

- Action: Gọi `service.getActiveDirectoryVersion()`.

### Expected assertions

- Trả về `"VN-2026-V2"`.

### Exception and log expectation

- None — fallback an toàn khi chưa seed bảng directory version.

## Execution

<!-- EXECUTION:START -->
- Latest status: NOT_RUN
- Executed at: NOT_RUN
- Executed by: NOT_RUN
- Command: ./mvnw test "-Dtest=AdministrativeDivisionServiceTest#defaultDirectoryVersionIsVn2026V2"
- Surefire evidence: NOT_RUN
- Actual result: NOT_RUN
- Runs: 0
- PASS: 0
- FAIL: 0
- ERROR: 0
- SKIPPED: 0
<!-- EXECUTION:END -->
