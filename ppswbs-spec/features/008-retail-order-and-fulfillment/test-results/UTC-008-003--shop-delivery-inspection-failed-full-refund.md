---
id: UTC-008-003
feature: 008-retail-order-and-fulfillment
test_level: unit
test_case_type: A
source_ref: spec.md#FR-08-066
source_class: edu.fpt.sep490_g22.ppswbs_backend.features.readyringsales.service.StaffShopDeliveryService
source_method: act
test_class: edu.fpt.sep490_g22.ppswbs_backend.features.readyringsales.service.StaffShopDeliveryServiceTest
test_method: failedInspectionReturnsTheGoodsCancelsTheOrderAndRefundsTheFullPayable
---

# UTC-008-003: Shop Delivery — Khách đồng kiểm không đạt (INSPECTION_FAILED) hoàn 100% cả phí ship & hủy đơn

**Date created**: 2026-12-13
**Date updated**: 2026-12-13
**Author**: Bùi Trọng Thịnh
**Last updated by**: Ngô Tiến Đạt

## Test design

- Function code/name: `StaffShopDeliveryService#act` — Chuyển trạng thái vận đơn `SHOP_DELIVERY` sang `INSPECTION_FAILED`.
- Test requirement: `spec.md#FR-08-066` — Khi khách đồng kiểm không đạt, hàng trả về chi nhánh (`RETURNING`), đơn bị hủy và tạo yêu cầu hoàn tiền 100% tổng tiền đã trả (gồm cả phí giao).
- Case type: A

### Preconditions

- Vận đơn `SHOP_DELIVERY` đang `OUT_FOR_DELIVERY` thuộc chi nhánh Staff thực hiện.

### Test data and actions

- Action: Staff gọi `act(actor, shipmentId, INSPECTION_FAILED)`.

### Expected assertions

- Shipment -> `RETURNING`, Order bị hủy, tạo `RetailRefundRequest` với nguyên nhân `INSPECTION_FAILED` bằng toàn bộ số tiền đã thanh toán.

### Exception and log expectation

- Kiểm tra version & branch scope trước khi thực thi.

## Execution

<!-- EXECUTION:START -->
- Latest status: NOT_RUN
- Executed at: NOT_RUN
- Executed by: NOT_RUN
- Command: ./mvnw test "-Dtest=StaffShopDeliveryServiceTest#failedInspectionReturnsTheGoodsCancelsTheOrderAndRefundsTheFullPayable"
- Surefire evidence: NOT_RUN
- Actual result: NOT_RUN
- Runs: 0
- PASS: 0
- FAIL: 0
- ERROR: 0
- SKIPPED: 0
<!-- EXECUTION:END -->
