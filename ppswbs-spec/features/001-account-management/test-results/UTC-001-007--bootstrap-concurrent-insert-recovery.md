---
id: UTC-001-007
feature: 001-account-management
test_level: unit
test_case_type: B
source_ref: spec.md#FR-001
source_class: edu.fpt.sep490_g22.ppswbs_backend.features.accountmanagement.service.AccountBootstrapService
source_method: bootstrapAccount
test_class: edu.fpt.sep490_g22.ppswbs_backend.features.accountmanagement.service.AccountBootstrapServiceTest
test_method: bootstrapAccount_ConcurrentInsertConflict_RecoversInSeparateRequiresNewTx
---

# UTC-001-007: Concurrent bootstrap — bootstrapAccount phục hồi an toàn khi trùng UID trong giao dịch song song

**Date created**: 2026-12-13
**Date updated**: 2026-12-13
**Author**: Phan Sơn
**Last updated by**: Ngô Tiến Đạt

## Test design

- Function code/name: `AccountBootstrapService#bootstrapAccount` — Khởi tạo hoặc nạp tài khoản MEMBER theo `firebaseUid`, xử lý race condition khi hai luồng đồng thời chèn cùng một UID.
- Test requirement: `spec.md#FR-001` — Hai yêu cầu bootstrap đồng thời cùng UID phải hội tụ về đúng 1 bản ghi `Account` trong giao dịch `REQUIRES_NEW` mà không văng 500 `DataIntegrityViolationException`.
- Case type: B

### Preconditions

- Mockito isolation: `AccountRepository`, `ProfileRepository`, `LocationAssignmentRepository`, `TransactionTemplate`, `PlatformTransactionManager`.
- Stub: Lần chèn `Account` mới gặp `DataIntegrityViolationException` do một transaction song song vừa tạo xong `Account` cho cùng UID.

### Test data and actions

- Input: `VerifiedIdentity(uid, email, true, now)`.
- Action: Gọi `accountBootstrapService.bootstrapAccount(identity)`.

### Expected assertions

- Bắt `DataIntegrityViolationException` khi insert song song, đọc lại bản ghi hiện hữu qua transaction `REQUIRES_NEW` và trả về kết quả `200 OK` không nhân bản bản ghi.

### Exception and log expectation

- Không ném exception ra ngoài controller; log cảnh báo ở mức debug/warn (nếu có), không làm rò token hay thông tin nhạy cảm.

## Execution

<!-- EXECUTION:START -->
- Latest status: NOT_RUN
- Executed at: NOT_RUN
- Executed by: NOT_RUN
- Command: ./mvnw test "-Dtest=AccountBootstrapServiceTest#bootstrapAccount_ConcurrentInsertConflict_RecoversInSeparateRequiresNewTx"
- Surefire evidence: NOT_RUN
- Actual result: NOT_RUN
- Runs: 0
- PASS: 0
- FAIL: 0
- ERROR: 0
- SKIPPED: 0
<!-- EXECUTION:END -->
