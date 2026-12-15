---
id: UTC-012-007
feature: 012-workshop-ring-design-configuration
test_level: unit
test_case_type: N
source_ref: spec.md#4.2
source_class: edu.fpt.sep490_g22.ppswbs_backend.features.ringdesignconfiguration.rules.ManagerDesignRuleAdapter
source_method: evaluate
test_class: edu.fpt.sep490_g22.ppswbs_backend.features.ringdesignconfiguration.RingDesign3dRuleAndFacadeTest
test_method: multiSectorIntegralMassAndDifficultyBonus
---

# UTC-012-007: Tính khối lượng tích phân đa sector, phụ phí vượt 3.0g và cộng điểm multiSectorBonus

**Date created**: 2026-12-08
**Date updated**: 2026-12-08
**Author**: Ngô Tiến Đạt
**Last updated by**: Ngô Tiến Đạt

## Test design

- Function code/name: `ManagerDesignRuleAdapter#evaluate` — tính khối lượng trung bình cộng tích phân $N$ phần nhẫn 3D, phụ phí vượt định mức 3.00g và điểm độ khó theo `Max_i(PROFILE_3D + TEXTURE_3D) + multiSectorBonus * (distinctCount - 1)`.
- Test requirement: Mẫu 3D Bạc 925 size `10`, 2 sector khác biệt (`knife-edge`+`knurled` `4.0×2.0 mm` và `domed`+`polished` `2.0×1.5 mm`) trả về độ khó `3.6500`, khối lượng `3.18 g`, phụ phí vật liệu `21600.00`, tổng giá `921600.00`.
- Case type: N

### Preconditions

Mock `ringMaterialRepository` trả về `MAT-SILVER-925` giá gốc `900000.00`, độ khó `1.0000`.

### Test data and actions

Gọi `adapter.evaluate(req)` với 2 sector khác nhau nêu trên.

### Expected assertions

- `difficultyScore` bằng `"3.6500"`.
- `estimatedWeightGrams` bằng `"3.18"`.
- `excessMaterialCost` bằng `"21600.00"` và `estimatedPrice` bằng `"921600.00"`.

### Exception and log expectation

None — hàm thẩm định thuần trả về `EvaluationResultDto`.

## Execution

<!-- EXECUTION:START -->
- Latest status: PASS
- Executed at: 2026-12-08T16:40:28Z
- Executed by: Ngô Tiến Đạt
- Command: mvn -q -Dtest=edu.fpt.sep490_g22.ppswbs_backend.features.ringdesignconfiguration.RingDesign3dRuleAndFacadeTest#multiSectorIntegralMassAndDifficultyBonus test
- Surefire evidence: 	arget/surefire-reports/TEST-edu.fpt.sep490_g22.ppswbs_backend.features.ringdesignconfiguration.RingDesign3dRuleAndFacadeTest.xml testcase $(System.Collections.Hashtable.test_method)
- Actual result: PASS
- Runs: 1
- PASS: 1
- FAIL: 0
- ERROR: 0
- SKIPPED: 0
<!-- EXECUTION:END -->
