---
id: ITC-003-001
feature: 003-workshop-management/003.1-workshop-booking
test_level: integration
test_case_type: B
source_ref: spec.md#FR-040,spec.md#FR-041a
provider_class: edu.fpt.sep490_g22.ppswbs_backend.features.workshopbooking.service.LatePaymentReviewService
provider_method: receive
consumer_module: edu.fpt.sep490_g22.ppswbs_backend.features.workshopsettlement
test_class: edu.fpt.sep490_g22.ppswbs_backend.workshopbooking.LatePaymentReviewIT
test_method: lateBeyondWindow_isRefundedAtOnce
---

# ITC-003-001: Tích hợp 003.1 — Thanh toán trễ tự động hoàn tiền (`FR-040`), Recovery, Confirmation Retry & Security

**Date created**: 2026-12-13
**Date updated**: 2026-12-13
**Author**: Hồ Hoàng Quốc
**Last updated by**: Ngô Tiến Đạt

## 1. Mục tiêu

Kiểm chứng các suite IT của `003.1` đang bị thiếu trong `Report-5.2`:
- `LatePaymentReviewIT` (22 cases: tự động reconfirm trong cửa sổ 60 phút, tự động mở hoàn tiền ngân hàng 100% khi trễ/sai giá/hết chỗ/trùng đặt — **không còn hàng đợi Manager `FR-040a`**).
- `BookingGroupRecoveryMySqlIT`, `GroupConfirmationRetryMySqlIT`, `GroupPaymentFailureMySqlIT`, `BookingTimePaymentListMySqlIT`, `CrossLocationRealModulesMySqlIT`, `GuestGroupRouteSecurityIT`.

## 2. Lệnh chạy & Kỳ vọng

- Chạy `./mvnw test "-Dtest=LatePaymentReviewIT,BookingGroupRecoveryMySqlIT,GroupConfirmationRetryMySqlIT,GroupPaymentFailureMySqlIT,GuestGroupRouteSecurityIT"` -> 100% PASS trên `WORKSHOP_TEST_JDBC_URL`.

## 3. Bằng chứng thực thi

<!-- EXECUTION:START -->
- Latest status: NOT_RUN
- Executed at: NOT_RUN
- Executed by: NOT_RUN
- Command: `./mvnw test "-Dtest=LatePaymentReviewIT,BookingGroupRecoveryMySqlIT,GroupConfirmationRetryMySqlIT,GroupPaymentFailureMySqlIT,GuestGroupRouteSecurityIT"`
- Actual result: NOT_RUN
<!-- EXECUTION:END -->
