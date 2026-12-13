---
id: UTC-004-009
feature: 004-ai-chatbox-analysis-and-suggestion
test_level: unit
test_case_type: A
source_ref: tasks.md#T045
source_class: edu.fpt.sep490_g22.ppswbs_backend.designreview.application.DesignAnalysisService
source_method: submitDesignRequest
test_class: edu.fpt.sep490_g22.ppswbs_backend.designreview.application.DesignAnalysisServiceTest
test_method: submitDesignRequest_whenDbFailsAfterUpload_compensatesByDeletingUploadedImages
---

# UTC-004-009: Đền bù xóa ảnh Cloudinary khi ghi DB thất bại (DesignAnalysisService)

**Date created**: 2026-12-13
**Date updated**: 2026-12-13
**Author**: Ngô Tiến Đạt
**Last updated by**: Ngô Tiến Đạt

## Test design

- Function code/name: `DesignAnalysisService#submitDesignRequest` — Tải ảnh lên storage ngoài lock DB và xóa đền bù nếu ghi giao dịch DB thất bại
- Test requirement: tasks.md#T045 — Khi `storagePort.store` thành công nhưng `requestRepository.save` ném ngoại lệ, phải gọi `storagePort.deleteIfExists` cho mọi ảnh vừa tải
- Case type: A

### Preconditions

- Mockito isolation: `DesignRequestRepository`, `AccountFacade`, `ImageRateLimiter`, `ReferenceImageStoragePort`, `ImageQualityService`, `PlatformTransactionManager`.
- Member `uid-1` (`ACTIVE`) có tệp `ring.jpg` hợp lệ, qua kiểm định chất lượng và được lưu Cloudinary giả lập.

### Test data and actions

- Stub `requestRepository.save(any())` ném `DataAccessResourceFailureException`.
- Gọi `service.submitDesignRequest("uid-1", ..., CURRENT_CONSENT_VERSION, ..., List.of(file))`.

### Expected assertions

- Ném lại `DataAccessResourceFailureException`.
- `verify(storagePort).deleteIfExists(stored)` được gọi đúng 1 lần cho tệp vừa upload.

### Exception and log expectation

- Expected `DataAccessResourceFailureException` được ném ra; không để sót ảnh mồ côi trên Cloudinary.

## Execution

<!-- EXECUTION:START -->
- Latest status: PASS
- Executed at: 2026-12-13T21:24:28+07:00
- Executed by: Ngô Tiến Đạt
- Command: ./mvnw.cmd test "-Dtest=DesignAnalysisServiceTest" (executed with DatNT 31-class unit batch, JDK 21)
- Surefire evidence: ppswbs_backend/target/surefire-reports/TEST-edu.fpt.sep490_g22.ppswbs_backend.designreview.application.DesignAnalysisServiceTest.xml (testcase submitDesignRequest_whenDbFailsAfterUpload_compensatesByDeletingUploadedImages verified PASS within 1/1)
- Actual result: PASS (DesignAnalysisServiceTest: 1/1 tests passed, 0 failures, 0 errors, 0 skipped)
- Runs: 1
- PASS: 1
- FAIL: 0
- ERROR: 0
- SKIPPED: 0
<!-- EXECUTION:END -->
