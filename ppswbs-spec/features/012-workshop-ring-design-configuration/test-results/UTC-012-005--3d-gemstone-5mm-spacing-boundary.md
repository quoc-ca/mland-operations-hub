---
id: UTC-012-005
feature: 012-workshop-ring-design-configuration
test_level: unit
test_case_type: B
source_ref: spec.md#4.2
source_class: edu.fpt.sep490_g22.ppswbs_backend.features.ringdesignconfiguration.rules.RingSurfaceMath3d
source_method: validateClearance3d
test_class: edu.fpt.sep490_g22.ppswbs_backend.features.ringdesignconfiguration.RingSurfaceMath3dTest
test_method: validateClearance3d_RejectsGemstonesCloserThan5Mm
---

# UTC-012-005: Ràng buộc biên khoảng cách tối thiểu 5.0 mm giữa hai viên đá 3D

**Date created**: 2026-12-08
**Date updated**: 2026-12-08
**Author**: Ngô Tiến Đạt
**Last updated by**: Ngô Tiến Đạt

## Test design

- Function code/name: `RingSurfaceMath3d#validateClearance3d` — kiểm tra khoảng cách Euclidean 3D tâm–tâm giữa mọi cặp đá quý trên bề mặt ngoài nhẫn.
- Test requirement: Hai viên đá cách nhau `< 5.0 mm` phải trả về lỗi chứa mã `GEMSTONE_SPACING_TOO_CLOSE`; hai viên đối xứng `>= 5.0 mm` phải hợp lệ (danh sách lỗi rỗng).
- Case type: B

### Preconditions

Cấu hình nhẫn 3D size `10`, 1 sector (`bandWidthMm = 4.0`, `thicknessMm = 2.0`, `domed`, `polished`).

### Test data and actions

1. Truyền `gemstones3d` với 2 viên đặt tại `theta = 0.0` và `theta = 0.35`.
2. Truyền `gemstones3d` với 2 viên đặt tại `theta = 0.0` và `theta = Math.PI`.

### Expected assertions

- Cặp gần trả về reason có `GEMSTONE_SPACING_TOO_CLOSE`.
- Cặp đối diện (`theta = 0` và `theta = π`) trả về `isEmpty() == true`.

### Exception and log expectation

None — trả về danh sách thông báo vi phạm cho rule adapter.

## Execution

<!-- EXECUTION:START -->
- Latest status: PASS
- Executed at: 2026-12-08T16:38:52Z
- Executed by: Ngô Tiến Đạt
- Command: mvn -q -Dtest=edu.fpt.sep490_g22.ppswbs_backend.features.ringdesignconfiguration.RingSurfaceMath3dTest#validateClearance3d_RejectsGemstonesCloserThan5Mm test
- Surefire evidence: 	arget/surefire-reports/TEST-edu.fpt.sep490_g22.ppswbs_backend.features.ringdesignconfiguration.RingSurfaceMath3dTest.xml testcase $(System.Collections.Hashtable.test_method)
- Actual result: PASS
- Runs: 1
- PASS: 1
- FAIL: 0
- ERROR: 0
- SKIPPED: 0
<!-- EXECUTION:END -->
