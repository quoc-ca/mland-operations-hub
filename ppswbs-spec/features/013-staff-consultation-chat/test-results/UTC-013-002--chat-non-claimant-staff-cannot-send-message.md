---
id: UTC-013-002
feature: 013-staff-consultation-chat
test_level: unit
test_case_type: A
source_ref: tasks.md#T013-073
source_class: edu.fpt.sep490_g22.ppswbs_backend.features.consultationchat.application.ConsultationApplicationService
source_method: sendMessage
test_class: edu.fpt.sep490_g22.ppswbs_backend.features.consultationchat.ConsultationApplicationServiceTest
test_method: staffCannotSendMessageWithoutClaiming
---

# UTC-013-002: Chat Claim Guard — Nhân viên khác không được gửi tin vào hội thoại chưa claim hoặc người khác đang giữ

**Date created**: 2026-12-13
**Date updated**: 2026-12-13
**Author**: Ngô Tiến Đạt
**Last updated by**: Ngô Tiến Đạt

## Test design

- Function code/name: `ConsultationApplicationService#sendMessage` — Kiểm tra quyền `claimedStaffAccountId` trước khi cho phép gửi tin nhắn.
- Test requirement: `tasks.md#T013-073` — Staff không phải người đang giữ claim bị từ chối gửi tin với `403 CHAT_NOT_CLAIMED_BY_YOU`.
- Case type: A

### Preconditions

- Hội thoại đang ở trạng thái `OPEN` nhưng chưa được Staff này claim (hoặc đã có Staff khác claim).

### Test data and actions

- Action: Staff gọi `sendMessage(...)`.

### Expected assertions

- Ném lỗi `403 CHAT_NOT_CLAIMED_BY_YOU`.

### Exception and log expectation

- 403 Forbidden.

## Execution

<!-- EXECUTION:START -->
- Latest status: PASS
- Executed at: 2026-12-13T21:24:28+07:00
- Executed by: Ngô Tiến Đạt
- Command: ./mvnw.cmd test "-Dtest=ConsultationApplicationServiceTest" (executed with DatNT 31-class unit batch, JDK 21)
- Surefire evidence: ppswbs_backend/target/surefire-reports/TEST-edu.fpt.sep490_g22.ppswbs_backend.features.consultationchat.ConsultationApplicationServiceTest.xml (testcase staffCannotSendMessageWithoutClaiming verified PASS within 13/13)
- Actual result: PASS (ConsultationApplicationServiceTest: 13/13 tests passed, 0 failures, 0 errors, 0 skipped)
- Runs: 13
- PASS: 13
- FAIL: 0
- ERROR: 0
- SKIPPED: 0
<!-- EXECUTION:END -->
