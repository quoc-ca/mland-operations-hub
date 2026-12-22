# Feature 003.1 — Workshop Booking: Test Audit & Execution Index

**Date created**: 2026-12-13  
**Date updated**: 2026-12-13  
**Feature Owner**: Hồ Hoàng Quốc  
**Last updated by**: Ngô Tiến Đạt  
**UI WIP Policy**: Tạm bỏ qua kiểm thử Vitest & layout UI; tập trung Backend Unit, Integration (`*IT`), API/System & Business UAT.

---

## 1. `[SPEC-CODE GAP]` & Test Cũ Cần Đánh Dấu

| Item / Case cũ | Trạng thái | Chi tiết |
| --- | --- | --- |
| `GAP-003.1-01` | `[SPEC-CODE GAP]` | `FR-059..FR-062` (MEMBER retirement reader / chặn đặt chỗ khi Member đang bị admin retire) mới có `MockMemberReplacementBookingReader` (`@Profile("local")`); `tasks.md` `T174`–`T178` vẫn đang mở |
| `GAP-003.1-02` | `[SPEC-CODE GAP]` | `LatePaymentReview.PENDING_MANAGER` enum/cột vẫn giữ làm trạng thái trung gian tức thời trước khi chuyển sang `AUTO_RECONFIRMED`/`REFUND_REQUESTED`, dù `FR-040a` (hàng đợi Manager) đã bị xóa ngày 2026-12-09 |
| `Report-5.1/receive_TC.csv` (dòng 24) | `DEPRECATED` | Mô tả cũ `"Queued for manager with AMOUNT in failedConditions"`, sai với `FR-040` (2026-12-09 tự mở hoàn tiền ngân hàng). Đã thay bằng `UTC-003-001` |
| `Report-5.2/Ticket Recipient.csv` (`TR_TC11`) | `DEPRECATED` | Chặn lần gửi OTP thứ 6/giờ; sai với `FR-041a` (2026-12-01 nâng lên 15 lần/giờ) |
| `BuyerVerificationLimitsConfigTest` | `OUTDATED FIXTURE` | Fixture vẫn truyền `5` làm mặc định ở unit test dù spec `FR-041a` quy định `15` |

---

## 2. Bảng Thực Thi & Log Kết Quả Theo 4 Tầng

| Tầng | Case ID | Lệnh chạy / Tài liệu | Trạng thái | Tester | Ngày chạy | Kết quả |
| --- | --- | --- | --- | --- | --- | --- |
| Unit | `UTC-003-001` | `./mvnw test "-Dtest=LatePaymentReviewServiceTest"` | NEW (NOT_RUN) | Hồ Hoàng Quốc | | Pass validator |
| Unit *(Base)* | `UTC-003.1-BASE` | `./mvnw test "-Dtest=BookingGroupRecoveryServiceTest,GroupPaymentServiceTest,GroupConfirmationTest,GroupExpiryReleaseRetryTest,GroupLoyaltyOutcomeServiceTest,GroupRecoveryRateLimiterTest,TicketBenefitAllocatorTest,WorkshopCartBookingTest"` | ACTIVE (35+ Java classes) | Hồ Hoàng Quốc | | |
| Unit *(Planned)* | `UTC-003.1-P01..P03` | Unit test cho `BuyerVerificationService` (15/hr + `remainingAttempts`), `BookingGroupCreationService`, `TicketRecipientService`, `WorkshopCartQuoteService` | PLANNED UNIT | Hồ Hoàng Quốc | | |
| Integration | `ITC-003-001` | [ITC-003-001](ITC-003-001--late-payment-auto-reconfirm-and-instant-bank-refund.md) | NEW (NOT_RUN) | Hồ Hoàng Quốc | | |
| Integration *(Base)* | `ITC-003.1-BASE` | `./mvnw test "-Dtest=GroupBookingFlowMySqlIT,GroupPaymentIpnMySqlIT,GroupBookingDiscountMySqlIT,TicketRecipientIT,WorkshopBookingContractIT,WorkshopBookingMigrationIT"` | ACTIVE | Hồ Hoàng Quốc | | |
| System & UAT | `E2E-003-001` | `test-results/E2E-003-001` (`PASS_WITH_FINDINGS`, BUG-E2E-0066) | ACTIVE (`UI WIP DEFERRED`) | Hồ Hoàng Quốc | | |
| System & UAT | `E2E-003-002`, `UAT-BOOK-001` | [E2E-003-002](E2E-003-002--booking-window-configurable-deposit-and-late-refund-fr040-069.md) | `UAT-BOOK-001`: **PASSED (100%)** / `E2E-003-002`: `NOT_RUN` | Hồ Hoàng Quốc | 2026-12-13 | `UAT-BOOK-001` chạy thử người dùng thật pass 100% (`Report-5.5/UAT.csv` đầu danh sách) |
