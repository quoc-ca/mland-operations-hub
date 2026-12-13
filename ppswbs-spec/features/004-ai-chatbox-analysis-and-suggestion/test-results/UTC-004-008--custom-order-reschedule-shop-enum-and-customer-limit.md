---
id: UTC-004-008
feature: 004-ai-chatbox-analysis-and-suggestion
test_level: unit
test_case_type: A
source_ref: tasks.md#T049
source_class: edu.fpt.sep490_g22.ppswbs_backend.features.custommanufacturing.service.CustomOrderShipmentService
source_method: staffTransitionShipment
test_class: edu.fpt.sep490_g22.ppswbs_backend.features.custommanufacturing.service.CustomOrderShipmentServiceTest
test_method: rescheduleRules_MatchFeature008
---

# UTC-004-008: Quy Tắc Dời Lịch (Khớp FE-008) — RESCHEDULE_SHOP enum & RESCHEDULE_CUSTOMER lần 3 trả 409

**Date created**: 2026-12-13
**Date updated**: 2026-12-13
**Author**: Ngô Tiến Đạt
**Last updated by**: Ngô Tiến Đạt

## Test design

- Function code/name: `CustomOrderShipmentService#staffTransitionShipment` (`RESCHEDULE_CUSTOMER` & `RESCHEDULE_SHOP`).
- Test requirement: `tasks.md#T049` (`spec.md §9` mục 18 cập nhật 2026-12-13) — `RESCHEDULE_CUSTOMER` khi `customerReschedules >= 2` phải trả `409 CUSTOM_ORDER_RESCHEDULE_LIMIT` (buộc Staff bấm `FAIL`, không tự động Fail); `RESCHEDULE_SHOP` chỉ nhận `{SHIPPER_UNAVAILABLE, SHOP_MISSED_APPOINTMENT}` (`400 INVALID_RESCHEDULE_REASON` nếu nhập text tự do).
- Case type: A

### Preconditions

- Shipment đang `SCHEDULED`, `customerReschedules = 2`, `pickupLocationId = 1L`.

### Test data and actions

- Action: Gọi `RESCHEDULE_CUSTOMER`, sau đó gọi `RESCHEDULE_SHOP` với reason sai và với `SHIPPER_UNAVAILABLE`.

### Expected assertions

- `RESCHEDULE_CUSTOMER` lần 3 -> `409 CUSTOM_ORDER_RESCHEDULE_LIMIT`.
- `RESCHEDULE_SHOP` free text -> `400 INVALID_RESCHEDULE_REASON`; với `SHIPPER_UNAVAILABLE` -> `SCHEDULED`.

### Exception and log expectation

- 409 Conflict / 400 Bad Request tương ứng.

## Execution

<!-- EXECUTION:START -->
- Latest status: PASS
- Executed at: 2026-12-13T21:24:28+07:00
- Executed by: Ngô Tiến Đạt
- Command: ./mvnw.cmd test "-Dtest=CustomOrderShipmentServiceTest" (executed with DatNT 31-class unit batch, JDK 21)
- Surefire evidence: ppswbs_backend/target/surefire-reports/TEST-edu.fpt.sep490_g22.ppswbs_backend.features.custommanufacturing.service.CustomOrderShipmentServiceTest.xml (testcase rescheduleRules_MatchFeature008 verified PASS within 6/6)
- Actual result: PASS (CustomOrderShipmentServiceTest: 6/6 tests passed, 0 failures, 0 errors, 0 skipped)
- Runs: 6
- PASS: 6
- FAIL: 0
- ERROR: 0
- SKIPPED: 0
<!-- EXECUTION:END -->
