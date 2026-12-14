---
id: UTC-004-010
feature: 004-ai-chatbox-analysis-and-suggestion
test_level: unit
test_case_type: A
source_ref: tasks.md#T049
source_class: edu.fpt.sep490_g22.ppswbs_backend.features.custommanufacturing.service.CustomOrderRefundService
source_method: confirmRefunded
test_class: edu.fpt.sep490_g22.ppswbs_backend.features.custommanufacturing.service.CustomOrderRefundServiceTest
test_method: confirmRefunded_rejectsEmptyOrOutOfScopeLocationIdsAndInvalidTxCode
---

# UTC-004-010: Kiểm soát phạm vi chi nhánh & mã GD hoàn tiền (CustomOrderRefundService)

**Date created**: 2026-12-13
**Date updated**: 2026-12-13
**Author**: Ngô Tiến Đạt
**Last updated by**: Ngô Tiến Đạt

## Test design

- Function code/name: `CustomOrderRefundService#confirmRefunded` — Xác nhận hoàn tiền thủ công theo phạm vi chi nhánh Manager
- Test requirement: tasks.md#T049 — Manager không được gán chi nhánh (`activeLocationIds` rỗng) hoặc sai chi nhánh bị chặn `ACCESS_DENIED`; mã giao dịch chứa khoảng trắng bị chặn `CUSTOM_REFUND_TX_INVALID`
- Case type: A

### Preconditions

- Mockito mocks cho `CustomOrderRefundRequestRepository` và `CustomOrderPaymentContextRepository`.
- Yêu cầu hoàn tiền `CREF-10` thuộc `locationId = 2L`, trạng thái `PENDING`.

### Test data and actions

- Gọi `listForManager` và `confirmRefunded` lần lượt bằng Manager `activeLocationIds = []`, Manager `activeLocationIds = [1L]`, và Manager `activeLocationIds = [2L]` (với `txCode = "VNP 123"` rồi `"VNP-OK-1"`).

### Expected assertions

- `listForManager` với `activeLocationIds = []` trả danh sách rỗng.
- `confirmRefunded` với `activeLocationIds = []` hoặc `[1L]` ném `DesignReviewException` mã `ACCESS_DENIED`.
- `confirmRefunded` với `[2L]` và `"VNP 123"` ném `CUSTOM_REFUND_TX_INVALID`; với `"VNP-OK-1"` trả trạng thái `REFUNDED`.

### Exception and log expectation

- Expected `DesignReviewException` (`ACCESS_DENIED`, `CUSTOM_REFUND_TX_INVALID`) trước khi thành công.

## Execution

<!-- EXECUTION:START -->
- Latest status: PASS
- Executed at: 2026-12-13T21:24:28+07:00
- Executed by: Ngô Tiến Đạt
- Command: ./mvnw.cmd test "-Dtest=CustomOrderRefundServiceTest" (executed with DatNT 31-class unit batch, JDK 21)
- Surefire evidence: ppswbs_backend/target/surefire-reports/TEST-edu.fpt.sep490_g22.ppswbs_backend.features.custommanufacturing.service.CustomOrderRefundServiceTest.xml (testcase confirmRefunded_rejectsEmptyOrOutOfScopeLocationIdsAndInvalidTxCode verified PASS within 1/1)
- Actual result: PASS (CustomOrderRefundServiceTest: 1/1 tests passed, 0 failures, 0 errors, 0 skipped)
- Runs: 1
- PASS: 1
- FAIL: 0
- ERROR: 0
- SKIPPED: 0
<!-- EXECUTION:END -->
