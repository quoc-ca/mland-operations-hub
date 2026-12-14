---
id: UTC-008-004
feature: 008-retail-order-and-fulfillment
test_level: unit
test_case_type: N
source_ref: spec.md#FR-08-071
source_class: edu.fpt.sep490_g22.ppswbs_backend.features.readyringsales.service.RetailRefundService
source_method: request
test_class: edu.fpt.sep490_g22.ppswbs_backend.features.readyringsales.service.RetailRefundServiceTest
test_method: amountFollowsTheCauseFromTheFrozenBranchAmounts
---

# UTC-008-004: Retail Refund — Số tiền hoàn tuân thủ nguyên nhân (CARRIER_RETURNED / INSPECTION_FAILED / PICKUP_SWITCH)

**Date created**: 2026-12-13
**Date updated**: 2026-12-13
**Author**: Bùi Trọng Thịnh
**Last updated by**: Ngô Tiến Đạt

## Test design

- Function code/name: `RetailRefundService#request` — Tính và tạo `RetailRefundRequest` từ snapshot số tiền của đơn nhánh (`V230`).
- Test requirement: `spec.md#FR-08-071` — Số tiền hoàn tính chuẩn xác theo từng cause (`INSPECTION_FAILED` full, `CARRIER_RETURNED` chỉ tiền hàng, `PICKUP_SWITCH` chỉ phí ship, `RECONCILIATION` / quá hạn nhận hàng).
- Case type: N

### Preconditions

- Mockito isolation cho `RetailRefundRequestRepository` & `StaffContactFacade`.

### Test data and actions

- Action: Gọi `RetailRefundService#request(order, cause, now)` cho các nguyên nhân khác nhau.

### Expected assertions

- Tạo đúng số tiền hoàn theo bảng snapshot đóng băng của đơn nhánh; mỗi `(orderId, cause)` duy nhất 1 bản ghi.

### Exception and log expectation

- Không tạo request nếu số tiền hoàn = 0.

## Execution

<!-- EXECUTION:START -->
- Latest status: NOT_RUN
- Executed at: NOT_RUN
- Executed by: NOT_RUN
- Command: ./mvnw test "-Dtest=RetailRefundServiceTest#amountFollowsTheCauseFromTheFrozenBranchAmounts"
- Surefire evidence: NOT_RUN
- Actual result: NOT_RUN
- Runs: 0
- PASS: 0
- FAIL: 0
- ERROR: 0
- SKIPPED: 0
<!-- EXECUTION:END -->
