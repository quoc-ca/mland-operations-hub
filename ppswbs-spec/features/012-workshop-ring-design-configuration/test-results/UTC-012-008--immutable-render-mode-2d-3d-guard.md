---
id: UTC-012-008
feature: 012-workshop-ring-design-configuration
test_level: unit
test_case_type: A
source_ref: spec.md#3.1
source_class: edu.fpt.sep490_g22.ppswbs_backend.features.ringdesignconfiguration.service.WorkshopRingDesignApplicationService
source_method: saveVersion
test_class: edu.fpt.sep490_g22.ppswbs_backend.features.ringdesignconfiguration.WorkshopRingDesign3dServiceUnitTest
test_method: saveVersion_ShouldReject2dTo3dConversionWithImmutableMode
---

# UTC-012-008: Khóa bất biến chế độ hiển thị không cho chuyển đổi 3D sang 2D

**Date created**: 2026-12-08
**Date updated**: 2026-12-08
**Author**: Ngô Tiến Đạt
**Last updated by**: Ngô Tiến Đạt

## Test design

- Function code/name: `WorkshopRingDesignApplicationService#saveVersion` — bảo vệ nguyên tắc không chuyển đổi qua lại `2D ↔ 3D` đối với một bản thiết kế đã lưu.
- Test requirement: Khi thiết kế hiện có mang `componentSnapshot.renderMode = "3D"` và client gửi request lưu phiên bản mới với `renderMode = "2D"`, hệ thống phải từ chối bằng `RingDesignException` mã `RENDER_MODE_IMMUTABLE`.
- Case type: A

### Preconditions

Mock `RingDesignRepository#findLatestByDesignReference` trả về thiết kế thuộc quyền Member `101` đang ở trạng thái `SAVED` với snapshot `"renderMode": "3D"`.

### Test data and actions

Gọi `service.saveVersion("DSG-3D-UNIT-008", convertReq2d, 101L, null, 1L, "IDEMP-UTC-008")`.

### Expected assertions

- Ném `RingDesignException` có `getCode()` bằng `"RENDER_MODE_IMMUTABLE"`.

### Exception and log expectation

Kỳ vọng ném `RingDesignException` mã `RENDER_MODE_IMMUTABLE` trước khi ghi database.

## Execution

<!-- EXECUTION:START -->
- Latest status: PASS
- Executed at: 2026-12-08T16:41:15Z
- Executed by: Ngô Tiến Đạt
- Command: mvn -q -Dtest=edu.fpt.sep490_g22.ppswbs_backend.features.ringdesignconfiguration.WorkshopRingDesign3dServiceUnitTest#saveVersion_ShouldReject2dTo3dConversionWithImmutableMode test
- Surefire evidence: 	arget/surefire-reports/TEST-edu.fpt.sep490_g22.ppswbs_backend.features.ringdesignconfiguration.WorkshopRingDesign3dServiceUnitTest.xml testcase $(System.Collections.Hashtable.test_method)
- Actual result: PASS
- Runs: 1
- PASS: 1
- FAIL: 0
- ERROR: 0
- SKIPPED: 0
<!-- EXECUTION:END -->
