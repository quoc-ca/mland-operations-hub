---
id: UTC-011-004
feature: 011-review-management
test_level: unit
test_case_type: B
source_ref: tasks.md#T060
source_class: edu.fpt.sep490_g22.ppswbs_backend.features.reviewmanagement.service.ReviewEligibilityService
source_method: getMemberEligibleSources
test_class: edu.fpt.sep490_g22.ppswbs_backend.features.reviewmanagement.ReviewEligibilityServiceTest
test_method: getMemberEligibleSources_blocksBalanceDueAndAllowsDeliveredRetail
---

# UTC-011-004: Kiểm tra nguồn hợp lệ của Member — Chặn vé còn nợ (`BALANCE_DUE`) & cho phép đơn retail đã giao

**Date created**: 2026-12-13
**Date updated**: 2026-12-13
**Author**: Ngô Tiến Đạt
**Last updated by**: Ngô Tiến Đạt

## Test design

- Function code/name: `ReviewEligibilityService#getMemberEligibleSources` — Tổng hợp danh sách nguồn đánh giá hợp lệ cho Member
- Test requirement: tasks.md#T060 — Vé workshop check-in còn công nợ folio trả `eligible = false`, `reasonCode = BALANCE_DUE`, trong khi dòng đơn retail `DELIVERED` trả `eligible = true`
- Case type: B

### Preconditions

- Mockito mocks cho `WorkshopAttendanceReviewPort`, `RetailFulfilmentReviewPort`, `ReviewRepository`.

### Test data and actions

- Stub `findEligibleByMemberId(77L)` trả 1 vé `TICK-UNPAID` (`BALANCE_DUE`) và 1 dòng đơn hàng `LINE-DELIVERED-1` (`eligible = true`).
- Gọi `eligibilityService.getMemberEligibleSources(77L)`.

### Expected assertions

- `guestEligibilityHandle` là `null`.
- Phần tử đầu tiên có `eligible == false` và `reasonCode == "BALANCE_DUE"`.
- Phần tử thứ hai có `eligible == true` và `sourceReference == "LINE-DELIVERED-1"`.

### Exception and log expectation

- None — danh sách tổng hợp trả về đầy đủ cả nguồn bị chặn kèm lý do rõ ràng cho Member.

## Execution

<!-- EXECUTION:START -->
- Latest status: PASS
- Executed at: 2026-12-13T21:24:28+07:00
- Executed by: Ngô Tiến Đạt
- Command: ./mvnw.cmd test "-Dtest=ReviewEligibilityServiceTest" (executed with DatNT 31-class unit batch, JDK 21)
- Surefire evidence: ppswbs_backend/target/surefire-reports/TEST-edu.fpt.sep490_g22.ppswbs_backend.features.reviewmanagement.ReviewEligibilityServiceTest.xml (testcase getMemberEligibleSources_blocksBalanceDueAndAllowsDeliveredRetail verified PASS within 5/5)
- Actual result: PASS (ReviewEligibilityServiceTest: 5/5 tests passed, 0 failures, 0 errors, 0 skipped)
- Runs: 5
- PASS: 5
- FAIL: 0
- ERROR: 0
- SKIPPED: 0
<!-- EXECUTION:END -->
