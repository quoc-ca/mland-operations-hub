---
format_version: 2
id: E2E-001-030
feature: 001-account-management
test_level: e2e
test_case_type: A
source_ref: spec.md#FR-048,spec.md#FR-049,spec.md#FR-051,spec.md#FR-009
target_url: http://localhost:8080/api/v1/admin/accounts/internal
actor_role: Admin
browser_tool: browsermcp
health_urls:
  - http://localhost:8080/actuator/health
test_data:
  fixture: admin-internal-r-inv-and-no-carrier
  account_ref: ADMIN_001
  isolation_key: E2E-001-030-20261213
cleanup:
  required: true
  method: suspend-or-clean-created-test-account
---

> **Phạm vi UI WIP:** Bỏ qua kiểm tra layout UI console Admin; tập trung xác minh API Admin R-INV, Admin Reset Password, và xác nhận `CARRIER` đã bị gỡ hoàn toàn (`V237`).

# E2E-001-030: Quản trị Admin R-INV (Thư mời bắt buộc, Collision Review, Không còn CARRIER) & Kích hoạt Tài khoản

**Date created**: 2026-12-13
**Date updated**: 2026-12-13
**Author**: Phan Sơn
**Last updated by**: Ngô Tiến Đạt

## 1. Điều kiện

- Backend chạy với `V237+`; có tài khoản `ADMIN_001` đang `ACTIVE` và tài khoản `MEMBER` còn booking/đơn hàng chưa kết thúc.

## 2. Kịch bản kiểm thử (API / System + UAT Business Flow)

1. **Từ chối vai trò `CARRIER` (`V237`):** Admin gửi `POST /api/v1/admin/accounts/internal` với `role = "CARRIER"` -> kỳ vọng bị từ chối `400 VALIDATION_ERROR` (chỉ chấp nhận `STAFF` / `MANAGER`). Xác nhận tài khoản legacy `ghtk.test@mland.vn` không còn quyền `CARRIER`.
2. **Tạo tài khoản `STAFF` bắt buộc thư mời (`FR-048`, `FR-051`):** Gửi tạo tài khoản với email hợp lệ và `locationIds = [1]` -> tạo tài khoản `PENDING_SETUP`, trạng thái thư mời hiện hành (`GET /api/v1/admin/accounts/{id}/setup-invitations/current`), thử gửi lại trong < 5 phút bị chặn `409 INVITATION_COOLDOWN_ACTIVE`.
3. **Chặn truy cập khi `PENDING_SETUP` (`FR-053`):** Tài khoản mới thử đăng nhập trước khi hoàn tất link -> bị từ chối `403 ACCOUNT_PENDING_SETUP`.
4. **Rà soát & chặn thay thế `MEMBER` còn nghĩa vụ (`FR-049`):** Kiểm tra `GET /api/v1/admin/accounts/email-collisions?email=...`, `GET /api/v1/admin/accounts/{memberId}/replacement-review` và `POST .../retire-for-replacement` khi `MEMBER` còn booking/order chưa đóng -> bị chặn fail-closed `409 RETIREMENT_BLOCKED`.
5. **Manager Picker (`FR-054`):** Manager `ACTIVE` gọi `GET /api/v1/accounts?role=STAFF&status=ACTIVE` -> `200 OK` (chỉ trả ID/tên/trạng thái, không có email); thử `role=MANAGER` hoặc `status=PENDING_SETUP` -> `403 FORBIDDEN`.
6. **Ghi chú `[SPEC-CODE GAP]`:** Kiểm tra hiện tượng `AdminAccountService#createInternalAccount` fallback UID giả lập nếu Firebase admin chưa cấu hình và việc gán `role = MEMBER` trong `assignRoleAndLocation`.

## 3. Bằng chứng thực thi

<!-- EXECUTION:START -->
- Latest status: NOT_RUN
- Executed at: NOT_RUN
- Executed by: NOT_RUN
- Test data: NOT_RUN
- Actual result: NOT_RUN
<!-- EXECUTION:END -->
