---
id: UTC-004-007
feature: 004-ai-chatbox-analysis-and-suggestion
test_level: unit
test_case_type: B
source_ref: tasks.md#T049
source_class: edu.fpt.sep490_g22.ppswbs_backend.features.custommanufacturing.service.CustomOrderShipmentService
source_method: staffTransitionShipment
test_class: edu.fpt.sep490_g22.ppswbs_backend.features.custommanufacturing.service.CustomOrderShipmentServiceTest
test_method: schedule_RejectsPassedSameDaySlot_AllowsUpcomingSlot
---

# UTC-004-007: Lịch Hẹn Cùng Ngày — Chặn ca đã qua giờ kết thúc (APPOINTMENT_SLOT_PASSED) và cho phép ca sắp tới

**Date created**: 2026-12-13
**Date updated**: 2026-12-13
**Author**: Ngô Tiến Đạt
**Last updated by**: Ngô Tiến Đạt

## Test design

- Function code/name: `CustomOrderShipmentService#staffTransitionShipment` (`SCHEDULE`) — Kiểm tra khung giờ hẹn trong ngày theo `Asia/Ho_Chi_Minh`.
- Test requirement: `tasks.md#T049` (đồng bộ FE-008 `FR-08-061`) — Ở `13:00` giờ VN trong ngày hôm nay, chọn ca `MORNING` (kết thúc `12:00`) bị từ chối `400 APPOINTMENT_SLOT_PASSED`, trong khi `AFTERNOON` (`12:00`–`17:00`) được chấp nhận sang `SCHEDULED`.
- Case type: B

### Preconditions

- Clock cố định tại `2026-12-13 13:00+07:00`; shipment ở trạng thái `SCHEDULING`, `pickupLocationId = 1L`.

### Test data and actions

- Action: Gọi `SCHEDULE` với `2026-12-13` + `MORNING`, sau đó `2026-12-13` + `AFTERNOON`.

### Expected assertions

- `MORNING` -> `400 APPOINTMENT_SLOT_PASSED`; `AFTERNOON` -> `SCHEDULED`.

### Exception and log expectation

- 400 Bad Request cho ca đã qua giờ.

## Execution

<!-- EXECUTION:START -->
- Latest status: PASS
- Executed at: 2026-12-13T21:24:28+07:00
- Executed by: Ngô Tiến Đạt
- Command: ./mvnw.cmd test "-Dtest=CustomOrderShipmentServiceTest" (executed with DatNT 31-class unit batch, JDK 21)
- Surefire evidence: ppswbs_backend/target/surefire-reports/TEST-edu.fpt.sep490_g22.ppswbs_backend.features.custommanufacturing.service.CustomOrderShipmentServiceTest.xml (testcase schedule_RejectsPassedSameDaySlot_AllowsUpcomingSlot verified PASS within 6/6)
- Actual result: PASS (CustomOrderShipmentServiceTest: 6/6 tests passed, 0 failures, 0 errors, 0 skipped)
- Runs: 6
- PASS: 6
- FAIL: 0
- ERROR: 0
- SKIPPED: 0
<!-- EXECUTION:END -->
