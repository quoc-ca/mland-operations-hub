---
id: UTC-006-002
feature: 006-loyalty-promotion
test_level: unit
test_case_type: A
source_ref: spec.md#FR-035
source_class: edu.fpt.sep490_g22.ppswbs_backend.features.loyaltypromotion.service.LoyaltyPartLifecycleService
source_method: cancelPaidBranchOrder
test_class: edu.fpt.sep490_g22.ppswbs_backend.features.loyaltypromotion.service.LoyaltyBranchSettlementTest
test_method: aCancelledPaidBranchOrderGivesItsPointsBackOnceAndNeverEarns
---

# UTC-006-002: Loyalty D-016 — Hủy đơn nhánh đã thanh toán trước khi giao hoàn điểm 1 lần và đóng quyền tích điểm

**Date created**: 2026-12-13
**Date updated**: 2026-12-13
**Author**: Đào Trọng Khương
**Last updated by**: Ngô Tiến Đạt

## Test design

- Function code/name: `LoyaltyPartLifecycleService#cancelPaidBranchOrder` — Hoàn lại điểm đã tiêu và đóng cơ hội tích điểm khi đơn nhánh bị hủy sau thanh toán (`RETAIL_BRANCH_CANCELLED_AFTER_PAYMENT`).
- Test requirement: `spec.md#FR-035` (`Session 2026-12-12`) — Hoàn đúng số điểm đã dùng của part đó đúng 1 lần; nếu gọi lại hoặc gọi `completeBranchOrder` sau đó thì không cộng thêm điểm.
- Case type: A

### Preconditions

- Một `AcceptedBenefitPart` đã thanh toán có phân bổ điểm sử dụng.

### Test data and actions

- Action: Gọi `cancelPaidBranchOrder(...)` 2 lần / thử `completeBranchOrder(...)` sau khi đã hủy.

### Expected assertions

- Điểm đã sử dụng được hoàn lại đúng 1 lần; không phát sinh điểm thưởng.

### Exception and log expectation

- Xử lý an toàn, không nhân đôi giao dịch hoàn điểm.

## Execution

<!-- EXECUTION:START -->
- Latest status: NOT_RUN
- Executed at: NOT_RUN
- Executed by: NOT_RUN
- Command: ./mvnw test "-Dtest=LoyaltyBranchSettlementTest#aCancelledPaidBranchOrderGivesItsPointsBackOnceAndNeverEarns"
- Surefire evidence: NOT_RUN
- Actual result: NOT_RUN
- Runs: 0
- PASS: 0
- FAIL: 0
- ERROR: 0
- SKIPPED: 0
<!-- EXECUTION:END -->
