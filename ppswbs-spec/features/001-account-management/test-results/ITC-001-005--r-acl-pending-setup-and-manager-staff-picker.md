---
id: ITC-001-005
feature: 001-account-management
test_level: integration
test_case_type: A
source_ref: spec.md#FR-053,spec.md#FR-054
provider_class: edu.fpt.sep490_g22.ppswbs_backend.features.accountmanagement.controller.AdminAccountController
provider_method: listAccounts
consumer_module: edu.fpt.sep490_g22.ppswbs_backend.features.workshopoperations
test_class: edu.fpt.sep490_g22.ppswbs_backend.features.accountmanagement.AccountAccessRulesIT
test_method: managerCanListActiveStaffPickerWithoutEmailWhileDeniedOtherFilters
---

# ITC-001-005: Tích hợp R-ACL — Chặn PENDING_SETUP truy cập & quyền Manager đọc danh sách STAFF ACTIVE

**Date created**: 2026-12-13
**Date updated**: 2026-12-13
**Author**: Phan Sơn
**Last updated by**: Ngô Tiến Đạt

## 1. Mục tiêu và Bối cảnh

Kiểm chứng `AccountAccessRulesIT` (`FR-053`, `FR-054`) và đồng bộ `SecurityFilterChainSyncIT`:
- Tài khoản nội bộ `PENDING_SETUP` bị `IdentityGateFilter` chặn với `403 ACCOUNT_PENDING_SETUP` ở các API bảo vệ và bị chặn bootstrap `MEMBER` tại `/api/v1/accounts/me`.
- `MANAGER` đang `ACTIVE` được phép gọi `GET /api/v1/accounts?role=STAFF&status=ACTIVE` (chỉ trả `accountId`, `role`, `status`, `fullName`, timestamps — không rò `loginEmail` hay trạng thái thu hồi), nhưng bất kỳ filter khác (hoặc xem detail/mutate) đều trả `403`.
- Vai trò `CARRIER` không tồn tại trong toàn bộ security chain sau `V237`.

## 2. Các bước thực hiện

1. Chạy `./mvnw test "-Dtest=AccountAccessRulesIT,SecurityFilterChainSyncIT"`.

## 3. Kết quả mong đợi

- `AccountAccessRulesIT` và `SecurityFilterChainSyncIT` pass 100%.

## 4. Bằng chứng thực thi

<!-- EXECUTION:START -->
- Latest status: NOT_RUN
- Executed at: NOT_RUN
- Executed by: NOT_RUN
- Test suite: Maven Surefire — `AccountAccessRulesIT,SecurityFilterChainSyncIT`
- Command: `./mvnw test "-Dtest=AccountAccessRulesIT,SecurityFilterChainSyncIT"`
- Actual result: NOT_RUN
<!-- EXECUTION:END -->
