---
id: UTC-004-011
feature: 004-ai-chatbox-analysis-and-suggestion
test_level: unit
test_case_type: A
source_ref: tasks.md#T048
source_class: edu.fpt.sep490_g22.ppswbs_backend.features.custommanufacturing.service.CustomOrderService
source_method: calculateShippingQuote
test_class: edu.fpt.sep490_g22.ppswbs_backend.features.custommanufacturing.service.CustomOrderServiceTest
test_method: calculateShippingQuote_rejectsGhtkAndCancelOrderLocksReadyForPickup
---

# UTC-004-011: Từ chối GHTK (`V238`), khóa hủy `READY_FOR_PICKUP` & lọc phạm vi chi nhánh

**Date created**: 2026-12-13
**Date updated**: 2026-12-13
**Author**: Ngô Tiến Đạt
**Last updated by**: Ngô Tiến Đạt

## Test design

- Function code/name: `CustomOrderService#calculateShippingQuote`, `cancelOrder`, `listAllCustomOrdersForOperations`
- Test requirement: tasks.md#T048 — Từ chối `fulfilmentMethod=GHTK` (`FULFILMENT_METHOD_INVALID`), chặn `cancelOrder` khi `READY_FOR_PICKUP`, và cô lập chi nhánh ở thao tác operations
- Case type: A

### Preconditions

- `testOrder` ở trạng thái `FULL_PAYMENT_PENDING` thuộc `memberAccountId` với báo giá hợp lệ.

### Test data and actions

- Gọi `calculateShippingQuote` với `fulfilmentMethod = "GHTK"`.
- Chuyển `testOrder` sang `READY_FOR_PICKUP` rồi gọi `cancelOrder`.
- Gán `pickupLocationId = 2L` và gọi `listAllCustomOrdersForOperations` / `getCustomOrderForOperations` bằng Staff chi nhánh `1L`.

### Expected assertions

- `GHTK` ném `FULFILMENT_METHOD_INVALID`.
- `cancelOrder` ném `ORDER_ALREADY_PAID`.
- `listAllCustomOrdersForOperations` trả rỗng và `getCustomOrderForOperations` ném `ACCESS_DENIED`.

### Exception and log expectation

- Expected `DesignReviewException` tương ứng cho cả 3 kiểm tra ranh giới.

## Execution

<!-- EXECUTION:START -->
- Latest status: PASS
- Executed at: 2026-12-13T21:24:28+07:00
- Executed by: Ngô Tiến Đạt
- Command: ./mvnw.cmd test "-Dtest=CustomOrderServiceTest" (executed with DatNT 31-class unit batch, JDK 21)
- Surefire evidence: ppswbs_backend/target/surefire-reports/TEST-edu.fpt.sep490_g22.ppswbs_backend.features.custommanufacturing.service.CustomOrderServiceTest.xml (testcase calculateShippingQuote_rejectsGhtkAndCancelOrderLocksReadyForPickup verified PASS within 22/22)
- Actual result: PASS (CustomOrderServiceTest: 22/22 tests passed, 0 failures, 0 errors, 0 skipped)
- Runs: 22
- PASS: 22
- FAIL: 0
- ERROR: 0
- SKIPPED: 0
<!-- EXECUTION:END -->
