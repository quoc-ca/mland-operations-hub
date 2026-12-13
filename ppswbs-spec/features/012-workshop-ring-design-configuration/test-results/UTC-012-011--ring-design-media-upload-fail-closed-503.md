---
id: UTC-012-011
feature: 012-workshop-ring-design-configuration
test_level: unit
test_case_type: A
source_ref: tasks.md#T054
source_class: edu.fpt.sep490_g22.ppswbs_backend.features.ringdesignconfiguration.service.DesignMediaService
source_method: uploadDesignMedia
test_class: edu.fpt.sep490_g22.ppswbs_backend.features.ringdesignconfiguration.DesignMediaServiceTest
test_method: uploadDesignMedia_failsClosed503WhenStorageUnavailable
---

# UTC-012-011: Ring Design Cloudinary (Phase 13) — Upload ảnh preview/khắc trả 503 khi kho Cloudinary không sẵn sàng

**Date created**: 2026-12-13
**Date updated**: 2026-12-13
**Author**: Ngô Tiến Đạt
**Last updated by**: Ngô Tiến Đạt

## Test design

- Function code/name: `DesignMediaService#uploadDesignMedia` — Tải ảnh preview hoặc ảnh khắc lên Cloudinary qua `SharedMediaFacade`.
- Test requirement: `tasks.md#T054` — Từ chối fail-closed HTTP `503` khi kho media không khả dụng; không fallback inline base64 hay local.
- Case type: A

### Preconditions

- `SharedMediaFacade` trả lỗi dependency unavailable.

### Test data and actions

- Action: Member gọi `DesignMediaService#uploadDesignMedia(...)`.

### Expected assertions

- Ném lỗi `503`, không lưu URL giả hay base64.

### Exception and log expectation

- 503 Service Unavailable.

## Execution

<!-- EXECUTION:START -->
- Latest status: PASS
- Executed at: 2026-12-13T21:24:28+07:00
- Executed by: Ngô Tiến Đạt
- Command: ./mvnw.cmd test "-Dtest=DesignMediaServiceTest" (executed with DatNT 31-class unit batch, JDK 21)
- Surefire evidence: ppswbs_backend/target/surefire-reports/TEST-edu.fpt.sep490_g22.ppswbs_backend.features.ringdesignconfiguration.DesignMediaServiceTest.xml (testcase uploadDesignMedia_failsClosed503WhenStorageUnavailable verified PASS within 3/3)
- Actual result: PASS (DesignMediaServiceTest: 3/3 tests passed, 0 failures, 0 errors, 0 skipped)
- Runs: 3
- PASS: 3
- FAIL: 0
- ERROR: 0
- SKIPPED: 0
<!-- EXECUTION:END -->
