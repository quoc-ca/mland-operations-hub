---
id: UTC-001-009
feature: 001-account-management
test_level: unit
test_case_type: N
source_ref: spec.md#FR-041
source_class: edu.fpt.sep490_g22.ppswbs_backend.features.accountmanagement.service.AdministrativeDivisionService
source_method: listProvinces
test_class: edu.fpt.sep490_g22.ppswbs_backend.features.accountmanagement.service.AdministrativeDivisionServiceTest
test_method: fallbackProvincesAndCommunesUseVn2026V2GsoCodes
---

# UTC-001-009: Danh mục hành chính — Bộ fallback dùng mã GSO 2 chữ số của VN-2026-V2

**Date created**: 2026-12-13
**Date updated**: 2026-12-13
**Author**: Phan Sơn
**Last updated by**: Ngô Tiến Đạt

## Test design

- Function code/name: `AdministrativeDivisionService#listProvinces` / `listCommunes` — Truy xuất danh sách tỉnh/thành phố và xã/phường/đặc khu theo chuẩn `VN-2026-V2`.
- Test requirement: `spec.md#FR-041` — Dùng mã GSO 2 chữ số (`01`, `79`, ...) sau sáp nhập thay cho mã chuỗi V1.
- Case type: N

### Preconditions

- `AdministrativeDivisionService` khởi tạo với repository null/rỗng để kích hoạt bộ dữ liệu fallback chuẩn `VN-2026-V2`.

### Test data and actions

- Action: Gọi `listProvinces()` và `listCommunes("01")`.

### Expected assertions

- Danh sách tỉnh chứa mã `"01"` (Hà Nội), `"79"` (TP.HCM); xã/phường thuộc `"01"` dùng mã GSO của `VN-2026-V2` (ví dụ Hoàn Kiếm).

### Exception and log expectation

- None — đọc read-only an toàn.

## Execution

<!-- EXECUTION:START -->
- Latest status: NOT_RUN
- Executed at: NOT_RUN
- Executed by: NOT_RUN
- Command: ./mvnw test "-Dtest=AdministrativeDivisionServiceTest#fallbackProvincesAndCommunesUseVn2026V2GsoCodes"
- Surefire evidence: NOT_RUN
- Actual result: NOT_RUN
- Runs: 0
- PASS: 0
- FAIL: 0
- ERROR: 0
- SKIPPED: 0
<!-- EXECUTION:END -->
