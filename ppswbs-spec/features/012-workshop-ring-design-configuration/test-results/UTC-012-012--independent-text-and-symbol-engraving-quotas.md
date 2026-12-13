---
id: UTC-012-012
feature: 012-workshop-ring-design-configuration
test_level: unit
test_case_type: B
source_ref: spec.md#OUTER_BAND
source_class: edu.fpt.sep490_g22.ppswbs_backend.features.ringdesignconfiguration.rules.ManagerDesignRuleAdapter
source_method: validateCompatibility
test_class: edu.fpt.sep490_g22.ppswbs_backend.features.ringdesignconfiguration.RingDesign3dRuleAndFacadeTest
test_method: engravingQuotas_allowTwoTextAndOneSymbolIndependently_blockThirdText
---

# UTC-012-012: Quota khắc chữ (`<= 2 TEXT`) & biểu tượng (`<= 2 SYMBOL`) độc lập trên 3D

**Date created**: 2026-12-13
**Date updated**: 2026-12-13
**Author**: Ngô Tiến Đạt
**Last updated by**: Ngô Tiến Đạt

## Test design

- Function code/name: `ManagerDesignRuleAdapter#validateCompatibility` — Kiểm tra quota khắc chữ & biểu tượng theo từng loại
- Test requirement: spec.md#OUTER_BAND — Cho phép kết hợp `2 TEXT + 1 SYMBOL` (tổng 3 mục nhưng mỗi loại `<= 2`), đồng thời chặn khi có `3 TEXT`
- Case type: B

### Preconditions

- `ManagerDesignRuleAdapter` khởi tạo với repository mocks cho vật liệu `MAT-SILVER-925` và dáng `SHP-CLASSIC-ROUND`.

### Test data and actions

- Gửi `SaveDesignVersionRequest` 3D với `2 TEXT + 1 SYMBOL` và `3 TEXT`.

### Expected assertions

- `2 TEXT + 1 SYMBOL` trả `valid == true`.
- `3 TEXT` trả `valid == false` kèm `TEXT_ENGRAVING_LIMIT_EXCEEDED`.

### Exception and log expectation

- None — trả về `ValidationResultDto` hợp lệ.

## Execution

<!-- EXECUTION:START -->
- Latest status: PASS
- Executed at: 2026-12-13T21:24:28+07:00
- Executed by: Ngô Tiến Đạt
- Command: ./mvnw.cmd test "-Dtest=RingDesign3dRuleAndFacadeTest" (executed with DatNT 31-class unit batch, JDK 21)
- Surefire evidence: ppswbs_backend/target/surefire-reports/TEST-edu.fpt.sep490_g22.ppswbs_backend.features.ringdesignconfiguration.RingDesign3dRuleAndFacadeTest.xml (testcase engravingQuotas_allowTwoTextAndOneSymbolIndependently_blockThirdText verified PASS within 3/3)
- Actual result: PASS (RingDesign3dRuleAndFacadeTest: 3/3 tests passed, 0 failures, 0 errors, 0 skipped)
- Runs: 3
- PASS: 3
- FAIL: 0
- ERROR: 0
- SKIPPED: 0
<!-- EXECUTION:END -->
