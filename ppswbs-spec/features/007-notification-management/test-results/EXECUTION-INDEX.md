# Feature 007 — Notification Management: Test Audit & Execution Index

**Date created**: 2026-12-13  
**Date updated**: 2026-12-13  
**Feature Owner**: Bùi Trọng Thịnh  
**Last updated by**: Ngô Tiến Đạt  
**UI WIP Policy**: Tạm bỏ qua Vitest & layout UI; kiểm chứng Unit, Integration, API/System & Business UAT.

---

## 1. `[SPEC-CODE GAP]` Cần Lưu Ý Khi Chạy Test

| ID | Lệch giữa `spec.md`/`tasks.md` và Code | Hành động |
| --- | --- | --- |
| `GAP-007-01` | `FR-019` yêu cầu `redeliverWithRefreshedCredential` gọi lại feature nguồn để xác thực và lấy credential mới, nhưng `OperationalService#redeliverWithRefreshedCredential` hiện đặt `credentialReference = null` và tái sử dụng bản rendition cũ | Kiểm chứng lại hành vi trong `OperationalServiceTest` & `E2E-007-018`, báo chủ feature quyết định |
| `GAP-007-02` | `007/tasks.md` `T046`–`T047` chưa tick `[x]` dù `V213__custom_design_member_email_templates.sql` và `RenditionService#substituteHtml` đã có trong code | Sau khi pass `UTC-007-026` cập nhật status |
| `GAP-007-03` | Tổ chức thư mục cũ `unit/` (25 file) nằm trong subfolder `test-results/unit/`, nên script `validate-unit-test-cases.ps1` chỉ quét `UTC-*.md` ở root `test-results/` | Các file mới (`UTC-007-026`) đặt ở root `test-results/` để pass validator |

---

## 2. Test Cũ Đánh Dấu `[DEPRECATED]`

| Case cũ | Lý do | Thay thế |
| --- | --- | --- |
| `e2e/E2E-007-001` | Kỳ vọng `STAFF`/`MEMBER` mở `/admin/notifications/*` vẫn giữ nguyên URL và hiện text lỗi, trái với quy tắc `/404` masking (`2026-11-20`) | `E2E-007-018` (phần API RBAC; `/404` UI `DEFERRED (UI WIP)`) |

---

## 3. Bảng Thực Thi & Log Kết Quả Theo 4 Tầng

| Tầng | Case ID | Lệnh chạy / Kịch bản | Trạng thái | Tester | Ngày chạy | Kết quả |
| --- | --- | --- | --- | --- | --- | --- |
| Unit | `unit/UTC-007-001..025` | `./mvnw test "-Dtest=NotificationRequestServiceTest,OperationalServiceTest,DeliveryWorkerServiceTest,RecoveryServiceTest,RenditionServiceTest,RetentionServiceTest,TemplateManagementServiceTest,BookingMailDeliveryServiceTest,BookingMailComposerTest,GroupBookingMailComposerTest,SettlementMailComposerTest,TicketQrMailTest"` | ACTIVE | Bùi Trọng Thịnh | | |
| Unit | `UTC-007-026` | `./mvnw test "-Dtest=NotificationRequestServiceTest#fe004TemplatesEnqueueDeduplicateAndFailSafelyOnOmittedLink"` | NEW (NOT_RUN) | Bùi Trọng Thịnh | | |
| Unit *(Planned)* | `UTC-007-P01..P04` | Unit test cho `OperationalService#getFailedInvitationManualContent`, `DeliveryWorkerService` 2-attempt R-INV, `RecoveryService`, `RetentionService` | PLANNED UNIT | Bùi Trọng Thịnh | | |
| Integration | `integration/ITC-007-001..009` | `./mvnw test "-Dtest=NotificationManagementIT"` | ACTIVE | Bùi Trọng Thịnh | | |
| Integration | `ITC-007-010` | `./mvnw test "-Dtest=InternalAccountInvitationNotificationIT"` | NEW (NOT_RUN) | Bùi Trọng Thịnh | | |
| System & UAT | `E2E-007-002..017` | Xem `test-results/e2e/` (`ST_NM_*`) | ACTIVE (`UI WIP DEFERRED`) | Bùi Trọng Thịnh | | |
| System & UAT | `E2E-007-018` | [E2E-007-018](E2E-007-018--r-inv-manual-invitation-and-fe004-email-delivery.md) | NEW (NOT_RUN) | Bùi Trọng Thịnh | | |
