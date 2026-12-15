---
id: UTC-001-010
feature: 001-account-management
test_level: unit
test_case_type: A
source_ref: spec.md#FR-041
source_class: edu.fpt.sep490_g22.ppswbs_backend.features.accountmanagement.service.AdministrativeDivisionService
source_method: listCommunes
test_class: edu.fpt.sep490_g22.ppswbs_backend.features.accountmanagement.service.AdministrativeDivisionServiceTest
test_method: legacyProvinceCodesAreRejectedInFallback
---

# UTC-001-010: Danh mục hành chính — Từ chối mã tỉnh V1 cũ (legacy codes) trong bộ VN-2026-V2

**Date created**: 2026-12-13
**Date updated**: 2026-12-13
**Author**: Phan Sơn
**Last updated by**: Ngô Tiến Đạt

## Test design

- Function code/name: `AdministrativeDivisionService#listCommunes` — Kiểm tra lọc/trả danh sách xã theo mã tỉnh hợp lệ chuẩn `VN-2026-V2`.
- Test requirement: `spec.md#FR-041` — Mã tỉnh cũ thuộc `VN-2026-V1` (`ARCHIVED`, ví dụ `"HN"`, `"HCM"`, tỉnh đã giải thể/sáp nhập) không trả dữ liệu hợp lệ ở `VN-2026-V2`.
- Case type: A

### Preconditions

- `AdministrativeDivisionService` dùng bộ dữ liệu fallback `VN-2026-V2`.

### Test data and actions

- Input: Các mã tỉnh legacy/V1 (`"HN"`, `"HCM"`, hoặc tỉnh đã sáp nhập).
- Action: Gọi `listCommunes(...)`.

### Expected assertions

- Kết quả trả về rỗng / bị từ chối khi phân giải; không dùng dữ liệu `VN-2026-V1`.

### Exception and log expectation

- Không lưu/map nhầm mã tỉnh V1 sang địa chỉ mới.

## Execution

<!-- EXECUTION:START -->
- Latest status: NOT_RUN
- Executed at: NOT_RUN
- Executed by: NOT_RUN
- Command: ./mvnw test "-Dtest=AdministrativeDivisionServiceTest#legacyProvinceCodesAreRejectedInFallback"
- Surefire evidence: NOT_RUN
- Actual result: NOT_RUN
- Runs: 0
- PASS: 0
- FAIL: 0
- ERROR: 0
- SKIPPED: 0
<!-- EXECUTION:END -->
