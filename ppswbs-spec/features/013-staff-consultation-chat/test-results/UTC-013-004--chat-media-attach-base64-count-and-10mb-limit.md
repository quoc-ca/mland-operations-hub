---
id: UTC-013-004
feature: 013-staff-consultation-chat
test_level: unit
test_case_type: B
source_ref: spec.md#CHAT_IMAGE_BASE64_NOT_ALLOWED
source_class: edu.fpt.sep490_g22.ppswbs_backend.features.consultationchat.application.ConsultationMediaService
source_method: attachMessageImages
test_class: edu.fpt.sep490_g22.ppswbs_backend.features.consultationchat.ConsultationMediaServiceTest
test_method: attachMessageImages_rejectsBase64Over3AndOver10Mb
---

# UTC-013-004: Chặn `data:image/...`, quá 3 ảnh hoặc tổng dung lượng `> 10 MB` trong tin nhắn chat

**Date created**: 2026-12-13
**Date updated**: 2026-12-13
**Author**: Ngô Tiến Đạt
**Last updated by**: Ngô Tiến Đạt

## Test design

- Function code/name: `ConsultationMediaService#attachMessageImages` — Kiểm tra số lượng, định dạng URL Cloudinary và tổng dung lượng ảnh đính kèm
- Test requirement: spec.md#CHAT_IMAGE_BASE64_NOT_ALLOWED — Chặn base64 (`CHAT_IMAGE_BASE64_NOT_ALLOWED`), chặn > 3 ảnh (`CHAT_MEDIA_LIMIT_EXCEEDED`) và chặn tổng > 10 MB (`CHAT_MEDIA_TOO_LARGE`)
- Case type: B

### Preconditions

- Mockito mocks cho `SharedMediaFacade` (`findByteCount` trả 4MB, 4MB, 3MB).

### Test data and actions

- Gọi `attachMessageImages` lần lượt với `data:image/png;base64,...`, danh sách 4 URL, và danh sách 3 URL có tổng `11 MB`.

### Expected assertions

- Ném lần lượt `CHAT_IMAGE_BASE64_NOT_ALLOWED`, `CHAT_MEDIA_LIMIT_EXCEEDED`, `CHAT_MEDIA_TOO_LARGE`.

### Exception and log expectation

- Expected `ConsultationException` 400 cho từng trường hợp vi phạm.

## Execution

<!-- EXECUTION:START -->
- Latest status: PASS
- Executed at: 2026-12-13T21:24:28+07:00
- Executed by: Ngô Tiến Đạt
- Command: ./mvnw.cmd test "-Dtest=ConsultationMediaServiceTest" (executed with DatNT 31-class unit batch, JDK 21)
- Surefire evidence: ppswbs_backend/target/surefire-reports/TEST-edu.fpt.sep490_g22.ppswbs_backend.features.consultationchat.ConsultationMediaServiceTest.xml (testcase attachMessageImages_rejectsBase64Over3AndOver10Mb verified PASS within 2/2)
- Actual result: PASS (ConsultationMediaServiceTest: 2/2 tests passed, 0 failures, 0 errors, 0 skipped)
- Runs: 2
- PASS: 2
- FAIL: 0
- ERROR: 0
- SKIPPED: 0
<!-- EXECUTION:END -->
