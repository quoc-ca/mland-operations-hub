---
id: UTC-013-003
feature: 013-staff-consultation-chat
test_level: unit
test_case_type: A
source_ref: spec.md#CHAT_IMAGE_STORAGE_UNAVAILABLE
source_class: edu.fpt.sep490_g22.ppswbs_backend.features.consultationchat.application.ConsultationMediaService
source_method: uploadChatMedia
test_class: edu.fpt.sep490_g22.ppswbs_backend.features.consultationchat.ConsultationMediaServiceTest
test_method: uploadChatMedia_dependencyUnavailableThrows503
---

# UTC-013-003: Fail-closed `503 CHAT_IMAGE_STORAGE_UNAVAILABLE` khi upload ảnh chat lỗi

**Date created**: 2026-12-13
**Date updated**: 2026-12-13
**Author**: Ngô Tiến Đạt
**Last updated by**: Ngô Tiến Đạt

## Test design

- Function code/name: `ConsultationMediaService#uploadChatMedia` — Upload ảnh tham khảo trong chat lên Cloudinary qua `SharedMediaFacade`
- Test requirement: spec.md#CHAT_IMAGE_STORAGE_UNAVAILABLE — Khi dịch vụ Cloudinary/storage lỗi (`DEPENDENCY_UNAVAILABLE`), hệ thống phải fail-closed trả HTTP `503 CHAT_IMAGE_STORAGE_UNAVAILABLE`
- Case type: A

### Preconditions

- Mockito mocks cho `SharedMediaFacade` và `PlatformTransactionManager`.

### Test data and actions

- Stub `sharedMediaFacade.upload(...)` ném `SharedMediaException(DEPENDENCY_UNAVAILABLE, ...)`.
- Gọi `mediaService.uploadChatMedia("CONV-1", caller, cmd, "image/jpeg", bytes)`.

### Expected assertions

- Ném `ConsultationException` với `status == HttpStatus.SERVICE_UNAVAILABLE` và `code == "CHAT_IMAGE_STORAGE_UNAVAILABLE"`.

### Exception and log expectation

- Expected `ConsultationException` 503.

## Execution

<!-- EXECUTION:START -->
- Latest status: PASS
- Executed at: 2026-12-13T21:24:28+07:00
- Executed by: Ngô Tiến Đạt
- Command: ./mvnw.cmd test "-Dtest=ConsultationMediaServiceTest" (executed with DatNT 31-class unit batch, JDK 21)
- Surefire evidence: ppswbs_backend/target/surefire-reports/TEST-edu.fpt.sep490_g22.ppswbs_backend.features.consultationchat.ConsultationMediaServiceTest.xml (testcase uploadChatMedia_dependencyUnavailableThrows503 verified PASS within 2/2)
- Actual result: PASS (ConsultationMediaServiceTest: 2/2 tests passed, 0 failures, 0 errors, 0 skipped)
- Runs: 2
- PASS: 2
- FAIL: 0
- ERROR: 0
- SKIPPED: 0
<!-- EXECUTION:END -->
