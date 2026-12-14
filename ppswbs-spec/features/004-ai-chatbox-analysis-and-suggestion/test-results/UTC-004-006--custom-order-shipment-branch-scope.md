---
id: UTC-004-006
feature: 004-ai-chatbox-analysis-and-suggestion
test_level: unit
test_case_type: A
source_ref: tasks.md#T049
source_class: edu.fpt.sep490_g22.ppswbs_backend.features.custommanufacturing.service.CustomOrderShipmentService
source_method: staffTransitionShipment
test_class: edu.fpt.sep490_g22.ppswbs_backend.features.custommanufacturing.service.CustomOrderShipmentServiceTest
test_method: staffTransitionShipment_EnforcesBranchScope
---

# UTC-004-006: Custom Delivery Branch Scope — Từ chối Staff và Manager thao tác vận đơn khác chi nhánh (403 ACCESS_DENIED)

**Date created**: 2026-12-13
**Date updated**: 2026-12-13
**Author**: Ngô Tiến Đạt
**Last updated by**: Ngô Tiến Đạt

## Test design

- Function code/name: `CustomOrderShipmentService#staffTransitionShipment` — Kiểm tra quyền chi nhánh `actor.activeLocationIds().contains(shipment.getPickupLocationId())` (đồng bộ FE-008 `StaffShopDeliveryService`).
- Test requirement: `tasks.md#T049` (đồng bộ `V236`/`V238`) — Cả `STAFF` và `MANAGER` chỉ được chuyển trạng thái vận đơn thuộc chi nhánh mình phụ trách; khác chi nhánh trả `403 ACCESS_DENIED`.
- Case type: A

### Preconditions

- Vận đơn thuộc chi nhánh `pickupLocationId = 2L`; Staff và Manager chỉ có `activeLocationIds = [1L]`.

### Test data and actions

- Action: Lần lượt gọi `staffTransitionShipment(...)` với actor `STAFF` và `MANAGER` ngoài chi nhánh.

### Expected assertions

- Cả hai đều ném `DesignReviewException` với mã `ACCESS_DENIED` (HTTP `403`).

### Exception and log expectation

- 403 `ACCESS_DENIED`.

## Execution

<!-- EXECUTION:START -->
- Latest status: PASS
- Executed at: 2026-12-13T21:24:28+07:00
- Executed by: Ngô Tiến Đạt
- Command: ./mvnw.cmd test "-Dtest=CustomOrderShipmentServiceTest" (executed with DatNT 31-class unit batch, JDK 21)
- Surefire evidence: ppswbs_backend/target/surefire-reports/TEST-edu.fpt.sep490_g22.ppswbs_backend.features.custommanufacturing.service.CustomOrderShipmentServiceTest.xml (testcase staffTransitionShipment_EnforcesBranchScope verified PASS within 6/6)
- Actual result: PASS (CustomOrderShipmentServiceTest: 6/6 tests passed, 0 failures, 0 errors, 0 skipped)
- Runs: 6
- PASS: 6
- FAIL: 0
- ERROR: 0
- SKIPPED: 0
<!-- EXECUTION:END -->
