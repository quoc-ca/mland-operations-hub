---
id: UTC-013-001
feature: 013-staff-consultation-chat
test_level: unit
test_case_type: A
source_ref: tasks.md#T013-075
source_class: edu.fpt.sep490_g22.ppswbs_backend.features.consultationchat.application.ConsultationApplicationService
source_method: createConversation
test_class: edu.fpt.sep490_g22.ppswbs_backend.features.consultationchat.ConsultationApplicationServiceTest
test_method: unverifiedMemberDeniedCreateAndSendWithEmailNotVerified
---

# UTC-013-001: Chat Consultation — Chặn Member chưa xác minh email tạo hội thoại hoặc gửi tin nhắn (403 EMAIL_NOT_VERIFIED)

**Date created**: 2026-12-13
**Date updated**: 2026-12-13
**Author**: Ngô Tiến Đạt
**Last updated by**: Ngô Tiến Đạt

## Test design

- Function code/name: `ConsultationApplicationService#createConversation` / `#sendMessage` — Kiểm tra `caller.emailVerified()` cho Member (`T013-075`).
- Test requirement: `tasks.md#T013-075` — Member có `emailVerified=false` bị chặn `403 EMAIL_NOT_VERIFIED` khi tạo cuộc trò chuyện hoặc gửi tin nhắn.
- Case type: A

### Preconditions

- Mockito isolation: `AccountActorAdapter` truyền `emailVerified = false` cho Member.

### Test data and actions

- Action: Gọi `createConversation(...)` và `sendMessage(...)`.

### Expected assertions

- Cả hai đều ném `ConsultationException` (`EMAIL_NOT_VERIFIED`, HTTP `403`).

### Exception and log expectation

- 403 Forbidden (`EMAIL_NOT_VERIFIED`).

## Execution

<!-- EXECUTION:START -->
- Latest status: PASS
- Executed at: 2026-12-13T21:24:28+07:00
- Executed by: Ngô Tiến Đạt
- Command: ./mvnw.cmd test "-Dtest=ConsultationApplicationServiceTest" (executed with DatNT 31-class unit batch, JDK 21)
- Surefire evidence: ppswbs_backend/target/surefire-reports/TEST-edu.fpt.sep490_g22.ppswbs_backend.features.consultationchat.ConsultationApplicationServiceTest.xml (testcase unverifiedMemberDeniedCreateAndSendWithEmailNotVerified verified PASS within 13/13)
- Actual result: PASS (ConsultationApplicationServiceTest: 13/13 tests passed, 0 failures, 0 errors, 0 skipped)
- Runs: 13
- PASS: 13
- FAIL: 0
- ERROR: 0
- SKIPPED: 0
<!-- EXECUTION:END -->
