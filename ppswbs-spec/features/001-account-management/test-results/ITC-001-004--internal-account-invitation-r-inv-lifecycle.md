---
id: ITC-001-004
feature: 001-account-management
test_level: integration
test_case_type: A
source_ref: spec.md#FR-048,spec.md#FR-049,spec.md#FR-050,spec.md#FR-051
provider_class: edu.fpt.sep490_g22.ppswbs_backend.features.accountmanagement.controller.AdminAccountController
provider_method: createInternalAccount
consumer_module: edu.fpt.sep490_g22.ppswbs_backend.features.notificationmanagement
test_class: edu.fpt.sep490_g22.ppswbs_backend.features.accountmanagement.InternalAccountInvitationIT
test_method: fullInvitationSetupLifecycleAndMemberCollisionReview
---

# ITC-001-004: Tích hợp R-INV — Cấp tài khoản nội bộ bắt buộc thư mời, kiểm tra trùng MEMBER & hoàn tất thiết lập

**Date created**: 2026-12-13
**Date updated**: 2026-12-13
**Author**: Phan Sơn
**Last updated by**: Ngô Tiến Đạt

## 1. Mục tiêu và Bối cảnh

Kiểm chứng toàn bộ luồng tích hợp `InternalAccountInvitationIT` qua MockMvc + DB theo `FR-048`–`FR-052`:
- Admin tạo tài khoản `STAFF`/`MANAGER` ở trạng thái `PENDING_SETUP` gắn UID Firebase thật và bắt buộc sinh bản ghi thư mời (`INVITATION_COOLDOWN_ACTIVE` nếu resend < 5 phút).
- Rà soát trùng email với `MEMBER` (`reviewMemberReplacement`, `exportMemberReplacement`, `retireMemberForReplacement` bị chặn `409 RETIREMENT_BLOCKED` khi còn đơn bán lẻ/booking chưa kết thúc).
- Đổi mã thư mời công khai (`POST /api/v1/internal-account-invitations/exchanges`, `Cache-Control: no-store`) và kích hoạt tài khoản qua `POST /api/v1/internal-account-invitations/completions`.

## 2. Tiền điều kiện

- Test context chạy `InternalAccountInvitationIT` với MockMvc, MySQL test DB, Firebase & `InvitationDeliveryFacade` stubbed.
- Có sẵn Admin `ACTIVE`, Location `ACTIVE`, và kịch bản trùng email với `MEMBER`.

## 3. Các bước thực hiện

1. Chạy `./mvnw test "-Dtest=InternalAccountInvitationIT"`.
2. Kiểm tra tất cả trường hợp: cấp mới `PENDING_SETUP`, từ chối resend trong thời gian cooldown, rà soát/chặn thay thế `MEMBER` còn nghĩa vụ, exchange + completion kích hoạt thành `ACTIVE`.

## 4. Kết quả mong đợi

- `InternalAccountInvitationIT` pass 100%, không tạo tài khoản `CARRIER`, không kích hoạt `PENDING_SETUP` khi chưa qua luồng completion hợp lệ.

## 5. Bằng chứng thực thi

<!-- EXECUTION:START -->
- Latest status: NOT_RUN
- Executed at: NOT_RUN
- Executed by: NOT_RUN
- Test suite: Maven Surefire — `InternalAccountInvitationIT`
- Command: `./mvnw test "-Dtest=InternalAccountInvitationIT"`
- Actual result: NOT_RUN
<!-- EXECUTION:END -->
