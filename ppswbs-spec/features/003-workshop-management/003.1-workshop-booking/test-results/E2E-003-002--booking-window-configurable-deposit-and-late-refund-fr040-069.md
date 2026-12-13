---
format_version: 2
id: E2E-003-002
feature: 003-workshop-management/003.1-workshop-booking
test_level: e2e
test_case_type: A
source_ref: spec.md#FR-040,spec.md#FR-041a,spec.md#FR-064,spec.md#FR-065
target_url: http://localhost:8080/api/v1/workshop-cart-quotes
actor_role: Member
browser_tool: browsermcp
health_urls:
  - http://localhost:8080/actuator/health
test_data:
  fixture: workshop-booking-dec-2026-amendments
  account_ref: MEMBER_001
  isolation_key: E2E-003-002-20261213
cleanup:
  required: true
  method: release-or-cancel-test-booking-group
---

> **Phạm vi UI WIP:** Tạm bỏ qua kiểm tra layout UI giỏ booking / timer; kiểm chứng nghiệp vụ qua API & CSDL cho `FR-040` (bỏ `FR-040a`), `FR-041a` (15 OTP/giờ), `FR-064` (`EMAIL_NOT_VERIFIED`), và `FR-065..069` (tiền cọc & cửa sổ đặt cấu hình động).

# E2E-003-002: Đặt Chỗ Workshop Mở Rộng — Cọc Linh Hoạt (`FR-065..069`), Chặn Email Chưa Xác Minh, 15 OTP/h & Tự Hoàn Tiền Thanh Toán Trễ (`FR-040`)

**Date created**: 2026-12-13
**Date updated**: 2026-12-13
**Author**: Hồ Hoàng Quốc
**Last updated by**: Ngô Tiến Đạt

## 1. Kịch bản kiểm thử (System FR + UAT `UAT-BOOK-001`)

1. **`FR-064` (`EMAIL_NOT_VERIFIED`):** Member chưa xác minh email thử đặt giữ chỗ nhóm -> bị chặn `403`. Guest không bị chặn cổng này mà dùng OTP + thông tin liên hệ.
2. **`FR-041a` (15 OTP/giờ):** Gửi `POST /api/v1/workshop-booking-groups/{g}/buyer-verifications` đến lần 15 -> cho phép; lần 16 trong giờ -> bị chặn (số cũ 5 đã lỗi thời).
3. **`FR-065..069` (Configurable Deposit & Booking Window):** Sau khi Manager cập nhật `WorkshopBookingSettings` (`003.2`), tạo quote & booking group trên session `PUBLISHED` lẫn `IN_PROGRESS` còn trong ngưỡng trễ cho phép -> tính đúng số tiền cọc mới; nếu phần cọc thấp hơn ngưỡng VNPay -> chuyển thanh toán phần còn lại (`DEFERRED_BELOW_VNPAY_MINIMUM`).
4. **`FR-040` (Late Payment Auto-Refund 2026-12-09):** Giả lập callback VNPay về trễ khi chỗ đã hết hoặc quá cửa sổ -> hệ thống tự mở yêu cầu hoàn tiền ngân hàng 100% ngay lập tức mà **không** đẩy vào hàng đợi duyệt Manager (`FR-040a` đã xóa).

## 2. Bằng chứng thực thi

<!-- EXECUTION:START -->
- Latest status: NOT_RUN
- Executed at: NOT_RUN
- Executed by: NOT_RUN
- Actual result: NOT_RUN
<!-- EXECUTION:END -->
