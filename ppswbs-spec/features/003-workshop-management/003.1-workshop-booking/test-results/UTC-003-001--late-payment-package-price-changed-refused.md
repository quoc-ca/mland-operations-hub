---
id: UTC-003-001
feature: 003-workshop-management/003.1-workshop-booking
test_level: unit
test_case_type: A
source_ref: spec.md#FR-040
source_class: edu.fpt.sep490_g22.ppswbs_backend.features.workshopbooking.service.LatePaymentReviewService
source_method: receive
test_class: edu.fpt.sep490_g22.ppswbs_backend.workshopbooking.LatePaymentReviewServiceTest
test_method: condition3_fails_when_package_price_changed
---

# UTC-003-001: Late Payment Review — Từ chối tái xác nhận khi giá gói workshop thay đổi sau snapshot

**Date created**: 2026-12-13
**Date updated**: 2026-12-13
**Author**: Hồ Hoàng Quốc
**Last updated by**: Ngô Tiến Đạt

## Test design

- Function code/name: `LatePaymentReviewService#receive` — Đánh giá 5 điều kiện tái xác nhận giao dịch VNPay đến trễ (`FR-040`).
- Test requirement: `spec.md#FR-040` (sửa đổi 2026-12-09) — Nếu giá gói hoặc chính sách ưu đãi thay đổi so với snapshot lúc giữ chỗ (`condition 3`), hệ thống không tái xác nhận vé mà tự động mở yêu cầu hoàn tiền 100% (`REFUND_REQUESTED`, không đưa vào hàng đợi duyệt thủ công của Manager).
- Case type: A

### Preconditions

- Mockito isolation cho `LatePaymentReviewService`, snapshot booking ghi giá gói cũ khác giá hiện hành.

### Test data and actions

- Action: Gọi `LatePaymentReviewService#receive(...)`.

### Expected assertions

- `failedConditions` chứa mismatch giá; chuyển trạng thái tự động mở yêu cầu hoàn tiền ngân hàng 100%, không để `PENDING_MANAGER`.

### Exception and log expectation

- None.

## Execution

<!-- EXECUTION:START -->
- Latest status: NOT_RUN
- Executed at: NOT_RUN
- Executed by: NOT_RUN
- Command: ./mvnw test "-Dtest=LatePaymentReviewServiceTest#condition3_fails_when_package_price_changed"
- Surefire evidence: NOT_RUN
- Actual result: NOT_RUN
- Runs: 0
- PASS: 0
- FAIL: 0
- ERROR: 0
- SKIPPED: 0
<!-- EXECUTION:END -->
