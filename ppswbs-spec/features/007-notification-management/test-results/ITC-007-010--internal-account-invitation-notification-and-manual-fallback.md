---
id: ITC-007-010
feature: 007-notification-management
test_level: integration
test_case_type: A
source_ref: spec.md#FR-030,spec.md#FR-034
provider_class: edu.fpt.sep490_g22.ppswbs_backend.features.notificationmanagement.service.OperationalService
provider_method: getFailedInvitationManualContent
consumer_module: edu.fpt.sep490_g22.ppswbs_backend.features.accountmanagement
test_class: edu.fpt.sep490_g22.ppswbs_backend.features.notificationmanagement.InternalAccountInvitationNotificationIT
test_method: failedInvitationManualContentAndSendGuards
---

# ITC-007-010: Tích hợp Notification R-INV — Thư mời tài khoản nội bộ & Manual Content cho Admin khi gửi mail thất bại

**Date created**: 2026-12-13
**Date updated**: 2026-12-13
**Author**: Bùi Trọng Thịnh
**Last updated by**: Ngô Tiến Đạt

## 1. Mục tiêu

Kiểm chứng `InternalAccountInvitationNotificationIT` (`FR-030`..`FR-034`):
- `INTERNAL_ACCOUNT_INVITATION` thử tối đa 2 lần qua SMTP; chặn resend/cancel nhầm qua operational endpoint; Admin được đọc `GET /api/v1/notification-requests/{id}/manual-invitation` với header `Cache-Control: no-store` khi gửi thất bại, có audit log và không làm lộ link thô ở trạng thái khác.

## 2. Các bước & Kỳ vọng

1. Chạy `./mvnw test "-Dtest=InternalAccountInvitationNotificationIT"`.
2. Tất cả các case pass 100%, phản hồi manual invitation trả về `no-store` và chỉ cho `ADMIN`.

## 3. Bằng chứng thực thi

<!-- EXECUTION:START -->
- Latest status: NOT_RUN
- Executed at: NOT_RUN
- Executed by: NOT_RUN
- Command: `./mvnw test "-Dtest=InternalAccountInvitationNotificationIT"`
- Actual result: NOT_RUN
<!-- EXECUTION:END -->
