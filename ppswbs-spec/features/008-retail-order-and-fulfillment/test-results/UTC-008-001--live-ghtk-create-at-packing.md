---
id: UTC-008-001
feature: 008-retail-order-and-fulfillment
test_level: unit
test_case_type: N
source_ref: spec.md#FR-08-079
source_class: edu.fpt.sep490_g22.ppswbs_backend.features.readyringsales.service.GhtkShipmentService
source_method: createAtPacking
test_class: edu.fpt.sep490_g22.ppswbs_backend.features.readyringsales.service.GhtkShipmentServiceTest
test_method: packingCreatesTheGhtkOrderWithThePartnerIdOfTheRound
---

# UTC-008-001: Live GHTK — Tạo đơn vận chuyển GHTK khi Staff đóng gói xong

**Date created**: 2026-12-13
**Date updated**: 2026-12-13
**Author**: Bùi Trọng Thịnh
**Last updated by**: Ngô Tiến Đạt

## Test design

- Function code/name: `GhtkShipmentService#createAtPacking` — Gọi `GhtkShipmentGateway` tạo đơn hàng GHTK thật theo `partnerId` của lượt đóng gói (`FR-08-079`).
- Test requirement: `spec.md#FR-08-079` — Khi Staff xác nhận "Đã chuẩn bị xong" trên đơn giao GHTK, hệ thống tạo đơn tại GHTK, lưu nhãn vận đơn và chuyển `READY_FOR_CARRIER`.
- Case type: N

### Preconditions

- Mockito isolation trên `GhtkShipmentGateway` & `RetailShipmentRepository`, cờ `GHTK_SHIPMENT_ENABLED=true`.

### Test data and actions

- Action: Gọi `GhtkShipmentService#createAtPacking(shipment, actorId, actorLabel)`.

### Expected assertions

- Gọi gateway đúng với `partnerId`, lưu `label` GHTK và chuyển `READY_FOR_CARRIER`.

### Exception and log expectation

- Fail-closed `503 RETAIL_INTEGRATION_UNAVAILABLE` nếu thiếu cấu hình GHTK.

## Execution

<!-- EXECUTION:START -->
- Latest status: NOT_RUN
- Executed at: NOT_RUN
- Executed by: NOT_RUN
- Command: ./mvnw test "-Dtest=GhtkShipmentServiceTest#packingCreatesTheGhtkOrderWithThePartnerIdOfTheRound"
- Surefire evidence: NOT_RUN
- Actual result: NOT_RUN
- Runs: 0
- PASS: 0
- FAIL: 0
- ERROR: 0
- SKIPPED: 0
<!-- EXECUTION:END -->
