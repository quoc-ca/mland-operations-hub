---
id: UTC-012-004
feature: 012-workshop-ring-design-configuration
test_level: unit
test_case_type: B
source_ref: spec.md#4.2
source_class: edu.fpt.sep490_g22.ppswbs_backend.features.ringdesignconfiguration.rules.RingSurfaceMath3d
source_method: computeAutoFittedEngravingBox
test_class: edu.fpt.sep490_g22.ppswbs_backend.features.ringdesignconfiguration.RingSurfaceMath3dTest
test_method: autoFittedEngravingBox_ClampsAndShrinksToSafeBandHeight
---

# UTC-012-004: Auto-resize kích thước khắc laser 3D và kẹp biên không tràn mặt đối diện

**Date created**: 2026-12-08
**Date updated**: 2026-12-08
**Author**: Ngô Tiến Đạt
**Last updated by**: Ngô Tiến Đạt

## Test design

- Function code/name: `RingSurfaceMath3d#computeAutoFittedEngravingBox` — tự động co kích thước vùng khắc khi xoay hoặc thu hẹp bản rộng đai nhẫn và kẹp tọa độ `|v| <= 0.40` để cô lập một mặt.
- Test requirement: Với vùng khắc xoay `45°` và `scale = 2.0` trên đai nhẫn hẹp `bandWidthMm = 2.0 mm`, chiều cao chiếu sau xoay $H_{\text{proj}} \le 0.78 \cdot H(\theta)$ và phần mép trên/dưới luôn nằm trọn trong `[-0.40, +0.40]`.
- Case type: B

### Preconditions

Bản vẽ kích thước gốc ảnh `160×160` tương ứng hộp cơ sở `2.6 × 2.6 mm`.

### Test data and actions

Gọi `RingSurfaceMath3d.computeAutoFittedEngravingBox(2.6, 2.6, 2.0, 45.0, 2.0, 0.35)`.

### Expected assertions

- `autoResized()` trả về `true`.
- $w_{\text{eff}}|\sin 45^\circ| + h_{\text{eff}}|\cos 45^\circ| \le 0.78 \times 2.0$.
- `Math.abs(clampedVOffset()) + hProj / (2 * 2.0) <= 0.40`.

### Exception and log expectation

None — hàm toán học thuần không ném ngoại lệ hay ghi log.

## Execution

<!-- EXECUTION:START -->
- Latest status: PASS
- Executed at: 2026-12-08T16:38:05Z
- Executed by: Ngô Tiến Đạt
- Command: mvn -q -Dtest=edu.fpt.sep490_g22.ppswbs_backend.features.ringdesignconfiguration.RingSurfaceMath3dTest#autoFittedEngravingBox_ClampsAndShrinksToSafeBandHeight test
- Surefire evidence: 	arget/surefire-reports/TEST-edu.fpt.sep490_g22.ppswbs_backend.features.ringdesignconfiguration.RingSurfaceMath3dTest.xml testcase $(System.Collections.Hashtable.test_method)
- Actual result: PASS
- Runs: 1
- PASS: 1
- FAIL: 0
- ERROR: 0
- SKIPPED: 0
<!-- EXECUTION:END -->
