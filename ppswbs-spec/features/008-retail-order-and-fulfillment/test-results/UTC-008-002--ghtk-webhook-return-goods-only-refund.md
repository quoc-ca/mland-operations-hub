---
id: UTC-008-002
feature: 008-retail-order-and-fulfillment
test_level: unit
test_case_type: A
source_ref: spec.md#FR-08-070
source_class: edu.fpt.sep490_g22.ppswbs_backend.features.readyringsales.service.GhtkShipmentService
source_method: onWebhook
test_class: edu.fpt.sep490_g22.ppswbs_backend.features.readyringsales.service.GhtkShipmentServiceTest
test_method: aReturnCancelsThePaidOrderWithTheGoodsOnlyRefund
---

# UTC-008-002: Webhook GHTK Trả Hàng (CARRIER_RETURNED) — Hủy đơn & tạo yêu cầu hoàn tiền chỉ tiền hàng (không hoàn ship)

**Date created**: 2026-12-13
**Date updated**: 2026-12-13
**Author**: Bùi Trọng Thịnh
**Last updated by**: Ngô Tiến Đạt

## Test design

- Function code/name: `GhtkShipmentService#onWebhook` — Xử lý webhook GHTK trạng thái trả hàng về shop.
- Test requirement: `spec.md#FR-08-070` — GHTK trả hàng về (`CARRIER_RETURNED`) phải hủy đơn, hoàn kho, và chỉ tạo yêu cầu hoàn tiền hàng (không hoàn phí ship GHTK).
- Case type: A

### Preconditions

- Vận đơn GHTK đang giao bị hoàn về theo mã trạng thái trả hàng từ webhook GHTK.

### Test data and actions

- Action: Gọi `GhtkShipmentService#onWebhook(...)`.

### Expected assertions

- Hủy đơn paid, kích hoạt hoàn tiền nguyên nhân `CARRIER_RETURNED` (chỉ giá hàng) và hoàn tồn kho chi nhánh.

### Exception and log expectation

- Idempotent khi GHTK gửi lặp webhook.

## Execution

<!-- EXECUTION:START -->
- Latest status: NOT_RUN
- Executed at: NOT_RUN
- Executed by: NOT_RUN
- Command: ./mvnw test "-Dtest=GhtkShipmentServiceTest#aReturnCancelsThePaidOrderWithTheGoodsOnlyRefund"
- Surefire evidence: NOT_RUN
- Actual result: NOT_RUN
- Runs: 0
- PASS: 0
- FAIL: 0
- ERROR: 0
- SKIPPED: 0
<!-- EXECUTION:END -->
