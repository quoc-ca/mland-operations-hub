---
format_version: 2
id: E2E-008-004
feature: 008-retail-order-and-fulfillment
test_level: e2e
test_case_type: N
source_ref: spec.md#FR-08-079,spec.md#FR-08-082,spec.md#FR-08-070,spec.md#FR-08-074
target_url: http://localhost:8080/api/v1/staff/retail-shipments
actor_role: Staff
browser_tool: browsermcp
health_urls:
  - http://localhost:8080/actuator/health
test_data:
  fixture: retail-live-ghtk-webhook-and-d016
  account_ref: STAFF_001
  isolation_key: E2E-008-004-20261213
cleanup:
  required: true
  method: test-db-reset-or-cancel-staging-ghtk
---

> **Phạm vi UI WIP:** Tạm bỏ qua kiểm tra giao diện màn hình Staff/Member Orders UI (`DEFERRED (UI WIP)`); kiểm chứng trực tiếp quy trình Backend API từ lúc đặt hàng ngoại thành GHTK -> Staff đóng gói gọi GHTK thật/staging -> nhận Webhook -> `D-016` tích điểm hoặc `CARRIER_RETURNED` hoàn tiền + hoàn kho.

# E2E-008-004: Đơn Bán Lẻ Live GHTK — Đóng Gói Tạo Đơn GHTK, Webhook Cập Nhật Trạng Thái, Hoàn Hàng (`CARRIER_RETURNED`) & Tích Điểm `D-016`

**Date created**: 2026-12-13
**Date updated**: 2026-12-13
**Author**: Bùi Trọng Thịnh
**Last updated by**: Ngô Tiến Đạt

## 1. Kịch bản kiểm thử (System FR + UAT `UAT-RET-001` mới thay cho `/carrier`)

1. **Thanh toán VNPay & Chưa tích điểm (`D-016`, `FR-08-074`):** Member có `emailVerified=true` thanh toán đơn ngoại thành -> `PREPARING`; ví điểm **chưa** được cộng điểm thưởng. (Thử thanh toán/tạo đơn khi chưa verified email -> `403 EMAIL_NOT_VERIFIED`).
2. **Đóng gói gọi GHTK (`FR-08-079`, `FR-08-080`):** Staff chi nhánh bấm chuẩn bị xong (`POST /api/v1/staff/retail-shipments/{id}/transitions` -> `READY_FOR_CARRIER`):
   - Khi `GHTK_SHIPMENT_ENABLED=true`: hệ thống tạo vận đơn GHTK thật (gắn tag `2, 10`), lưu `label`, chuyển `READY_FOR_CARRIER`.
   - Khi tắt cấu hình GHTK: từ chối `503 RETAIL_INTEGRATION_UNAVAILABLE`, giữ nguyên `PREPARING`.
3. **Webhook GHTK (`FR-08-082`, `FR-08-086`):** Gửi `POST /api/v1/integrations/ghtk/shipment-updates?hash=...` sai secret -> từ chối `401/403`; đúng secret với mã giao thành công -> đơn chuyển `DELIVERED` / `CLOSED` và **lúc này mới cộng điểm thưởng `D-016`**.
4. **Nhánh GHTK Trả Hàng (`CARRIER_RETURNED`, `FR-08-070`, `FR-08-071`):** Trên một đơn GHTK khác, webhook báo trạng thái hoàn về shop -> đơn hủy, tồn kho chi nhánh được cộng lại, tạo `RetailRefundRequest` với nguyên nhân `CARRIER_RETURNED` (chỉ hoàn tiền hàng, không hoàn ship), Manager xác nhận mã hoàn tiền (`POST /api/v1/manager/retail-refunds/{id}/refunded`).
5. **Xác nhận gỡ `/carrier` (`V237`):** Không còn endpoint `/api/v1/carrier/shipments` (`404`).

## 2. Bằng chứng thực thi

<!-- EXECUTION:START -->
- Latest status: NOT_RUN
- Executed at: NOT_RUN
- Executed by: NOT_RUN
- Actual result: NOT_RUN
<!-- EXECUTION:END -->
