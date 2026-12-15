---
id: UTC-012-006
feature: 012-workshop-ring-design-configuration
test_level: unit
test_case_type: A
source_ref: spec.md#4.2
source_class: edu.fpt.sep490_g22.ppswbs_backend.features.ringdesignconfiguration.rules.ManagerDesignRuleAdapter
source_method: validateCompatibility
test_class: edu.fpt.sep490_g22.ppswbs_backend.features.ringdesignconfiguration.RingDesign3dRuleAndFacadeTest
test_method: outerEngravingWithGemstones_3dAllowedWithClearance_2dBlocked
---

# UTC-012-006: Phân nhánh rule khắc OUTER_BAND khi có đá giữa chế độ 3D và 2D

**Date created**: 2026-12-08
**Date updated**: 2026-12-08
**Author**: Ngô Tiến Đạt
**Last updated by**: Ngô Tiến Đạt

## Test design

- Function code/name: `ManagerDesignRuleAdapter#validateCompatibility` — cho phép khắc `OUTER_BAND` khi nhẫn 3D có đính đá nếu khoảng cách `>= 5.0 mm`, trong khi giữ nguyên quy tắc 2D chặn tuyệt đối.
- Test requirement: Cùng tổ hợp 1 đá `GEM-CZ-WHITE-2MM` ở `theta = 0` và chữ khắc `OUTER_BAND` tại `theta = π`, request `renderMode = "3D"` hợp lệ (`valid = true`) và đánh giá được điểm `4.4000` kèm cảnh báo gồ ghề; request `renderMode = "2D"` bị từ chối với lý do không thể khắc laser ngoài khi có đá.
- Case type: A

### Preconditions

Mock các repository catalogue trả về active `MAT-SILVER-925`, `SHP-CLASSIC-ROUND`, `GEM-CZ-WHITE-2MM`.

### Test data and actions

Gọi `adapter.validateCompatibility(req3d, null)`, `adapter.evaluate(req3d)`, và `adapter.validateCompatibility(req2d, null)`.

### Expected assertions

- `val3d.isValid()` bằng `true`.
- `eval3d.getDifficultyScore()` bằng `"4.4000"` và `eval3d.getWarnings()` chứa cảnh báo `"gồ ghề"`.
- `val2d.isValid()` bằng `false` và lý do chứa `"không thể khắc lazer"`.

### Exception and log expectation

None — trả về `ValidationResultDto` và `EvaluationResultDto`.

## Execution

<!-- EXECUTION:START -->
- Latest status: PASS
- Executed at: 2026-12-08T16:39:41Z
- Executed by: Ngô Tiến Đạt
- Command: mvn -q -Dtest=edu.fpt.sep490_g22.ppswbs_backend.features.ringdesignconfiguration.RingDesign3dRuleAndFacadeTest#outerEngravingWithGemstones_3dAllowedWithClearance_2dBlocked test
- Surefire evidence: 	arget/surefire-reports/TEST-edu.fpt.sep490_g22.ppswbs_backend.features.ringdesignconfiguration.RingDesign3dRuleAndFacadeTest.xml testcase $(System.Collections.Hashtable.test_method)
- Actual result: PASS
- Runs: 1
- PASS: 1
- FAIL: 0
- ERROR: 0
- SKIPPED: 0
<!-- EXECUTION:END -->
