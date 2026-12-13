---
id: UTC-006-001
feature: 006-loyalty-promotion
test_level: unit
test_case_type: N
source_ref: spec.md#FR-028
source_class: edu.fpt.sep490_g22.ppswbs_backend.features.loyaltypromotion.service.LoyaltyPartLifecycleService
source_method: completeBranchOrder
test_class: edu.fpt.sep490_g22.ppswbs_backend.features.loyaltypromotion.service.LoyaltyBranchSettlementTest
test_method: aPaidBranchOrderEarnsWhenHandedOverAndThenCannotBeCancelled
---

# UTC-006-001: Loyalty D-016 — Đơn nhánh bán lẻ trả trước tích điểm khi giao xong và khóa hủy hoàn sau đó

**Date created**: 2026-12-13
**Date updated**: 2026-12-13
**Author**: Đào Trọng Khương
**Last updated by**: Ngô Tiến Đạt

## Test design

- Function code/name: `LoyaltyPartLifecycleService#completeBranchOrder` — Kết thúc vòng đời phần đơn nhánh (`RETAIL_BRANCH_COMPLETED`) và cộng điểm thưởng cho Member.
- Test requirement: `spec.md#FR-028` (`Session 2026-12-12` `D-016`) — Đơn bán lẻ trả trước chỉ tích điểm khi hoàn tất bàn giao/nhận tại cửa hàng (không tích tại thời điểm thanh toán), và sau khi đã earn thì không cho phép gọi hoàn hủy sau thanh toán.
- Case type: N

### Preconditions

- Mockito / unit fixture cho `LoyaltyPartLifecycleService` với 1 `AcceptedBenefitPart` ở trạng thái đã giữ/tiêu khi thanh toán, chưa earn.

### Test data and actions

- Action: Gọi `completeBranchOrder(...)` (`RETAIL_BRANCH_COMPLETED`), sau đó thử gọi `cancelPaidBranchOrder(...)`.

### Expected assertions

- Điểm thưởng được cộng đúng 1 lần theo giá trị hàng sau giảm của part; lệnh hủy sau đó không đảo ngược hay trả lại điểm đã earn.

### Exception and log expectation

- Chặn idempotent / state conflict khi cố hủy part đã hoàn thành.

## Execution

<!-- EXECUTION:START -->
- Latest status: NOT_RUN
- Executed at: NOT_RUN
- Executed by: NOT_RUN
- Command: ./mvnw test "-Dtest=LoyaltyBranchSettlementTest#aPaidBranchOrderEarnsWhenHandedOverAndThenCannotBeCancelled"
- Surefire evidence: NOT_RUN
- Actual result: NOT_RUN
- Runs: 0
- PASS: 0
- FAIL: 0
- ERROR: 0
- SKIPPED: 0
<!-- EXECUTION:END -->
