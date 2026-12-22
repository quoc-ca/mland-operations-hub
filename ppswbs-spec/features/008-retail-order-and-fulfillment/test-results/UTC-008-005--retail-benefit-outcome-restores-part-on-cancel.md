---
id: UTC-008-005
feature: 008-retail-order-and-fulfillment
test_level: unit
test_case_type: A
source_ref: spec.md#FR-08-074
source_class: edu.fpt.sep490_g22.ppswbs_backend.features.readyringsales.service.RetailBenefitOutcomeService
source_method: process
test_class: edu.fpt.sep490_g22.ppswbs_backend.features.readyringsales.service.RetailBenefitOutcomeServiceTest
test_method: anOrderCancelledAfterPaymentGetsItsPartBack
---

# UTC-008-005: Retail Loyalty Outcome (D-016) — Đơn hủy sau thanh toán kích hoạt hoàn lại phần điểm/voucher của đơn nhánh

**Date created**: 2026-12-13
**Date updated**: 2026-12-13
**Author**: Bùi Trọng Thịnh
**Last updated by**: Ngô Tiến Đạt

## Test design

- Function code/name: `RetailBenefitOutcomeService#process` — Đồng bộ outbox lợi ích `D-016` sang FE-006 (`V234` `benefit_earn_state`).
- Test requirement: `spec.md#FR-08-074` — Đơn bán lẻ đã thanh toán sau đó bị hủy trước khi giao xong phải hoàn phần điểm đã dùng / voucher (nếu đủ điều kiện) đúng 1 lần.
- Case type: A

### Preconditions

- Đơn nhánh có `benefit_earn_state` ở trạng thái đang chờ kết cục, sau đó chuyển hủy sau thanh toán.

### Test data and actions

- Action: Gọi `RetailBenefitOutcomeService#process(orderId)`.

### Expected assertions

- Gọi `LoyaltyFacade#restoreCancelledRetailBenefits` và chuyển `benefit_earn_state` sang trạng thái kết thúc, tránh chạy lặp.

### Exception and log expectation

- Nếu FE-006 lỗi tạm thời thì giữ trạng thái chờ để job retry lại.

## Execution

<!-- EXECUTION:START -->
- Latest status: NOT_RUN
- Executed at: NOT_RUN
- Executed by: NOT_RUN
- Command: ./mvnw test "-Dtest=RetailBenefitOutcomeServiceTest#anOrderCancelledAfterPaymentGetsItsPartBack"
- Surefire evidence: NOT_RUN
- Actual result: NOT_RUN
- Runs: 0
- PASS: 0
- FAIL: 0
- ERROR: 0
- SKIPPED: 0
<!-- EXECUTION:END -->
