---
id: UTC-003-001
feature: 003-workshop-management/003.3-workshop-settlement-and-changes
test_level: unit
test_case_type: B
source_ref: spec.md#FR-033
source_class: edu.fpt.sep490_g22.ppswbs_backend.features.workshopsettlement.service.FolioCollectionService
source_method: collectCash
test_class: edu.fpt.sep490_g22.ppswbs_backend.workshopsettlement.FolioCollectionServiceTest
test_method: theWholeOddBalanceUnderFiveThousandIsTakenAsCashRoundedUpAndTheRoundingIsKept
---

# UTC-003-001: Settlement V223 — Thu tiền mặt cả phần dư lẻ dưới 5.000đ làm tròn lên nghìn đồng và giữ nguyên vết làm tròn

**Date created**: 2026-12-13
**Date updated**: 2026-12-13
**Author**: Hồ Hoàng Quốc
**Last updated by**: Ngô Tiến Đạt

## Test design

- Function code/name: `FolioCollectionService#collectCash` — Thu tiền mặt phần còn lại của folio theo quy tắc bội số `1.000đ` (`V223`, 2026-12-09).
- Test requirement: `spec.md#FR-033` — Thu tiền mặt thông thường phải là bội số 1.000đ; ngoại lệ khi toàn bộ số dư còn lại `< 5.000đ` bị lẻ thì cho phép thu hết bằng làm tròn lên hàng nghìn và lưu vết làm tròn.
- Case type: B

### Preconditions

- Mockito isolation trên `FolioCollectionService`, folio có tổng dư `< 5.000đ` và không chia hết cho 1.000đ.

### Test data and actions

- Action: Gọi `FolioCollectionService#collectCash(...)` thu trọn phần dư lẻ đó.

### Expected assertions

- Giao dịch thu thành công, số tiền bàn giao làm tròn lên hàng nghìn và lưu lại mức làm tròn; không chấp nhận nếu chỉ thu một phần lẻ dưới 5.000đ mà không phải toàn bộ số dư.

### Exception and log expectation

- None.

## Execution

<!-- EXECUTION:START -->
- Latest status: NOT_RUN
- Executed at: NOT_RUN
- Executed by: NOT_RUN
- Command: ./mvnw test "-Dtest=FolioCollectionServiceTest#theWholeOddBalanceUnderFiveThousandIsTakenAsCashRoundedUpAndTheRoundingIsKept"
- Surefire evidence: NOT_RUN
- Actual result: NOT_RUN
- Runs: 0
- PASS: 0
- FAIL: 0
- ERROR: 0
- SKIPPED: 0
<!-- EXECUTION:END -->
