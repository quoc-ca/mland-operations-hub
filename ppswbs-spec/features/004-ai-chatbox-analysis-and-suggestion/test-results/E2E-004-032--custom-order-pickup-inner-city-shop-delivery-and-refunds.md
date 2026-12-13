---
format_version: 2
id: E2E-004-032
feature: 004-ai-chatbox-analysis-and-suggestion
test_level: e2e
test_case_type: B
source_ref: spec.md#62-fulfillment--inner-city-shop-delivery-lifecycle-updated-2026-12-13--v236v237v238
target_url: http://localhost:8080/api/v1/members/me/custom-orders
actor_role: Member
browser_tool: browsermcp
health_urls:
  - http://localhost:8080/actuator/health
test_data:
  fixture: custom-order-v236-v238-delivery-and-refund
  account_ref: MEMBER_001
  isolation_key: E2E-004-032-20261213
cleanup:
  required: true
  method: clean-test-co-or-reset-db
---

> **Phạm vi UI WIP:** Tạm bỏ qua kiểm tra giao diện màn Checkout / `/staff/custom-orders` (`DEFERRED (UI WIP)`); kiểm chứng trực tiếp API cho `V236`/`V237`/`V238` (bỏ hoàn toàn `GHTK`/`CARRIER`), checkout `PICKUP` vs `SHOP_DELIVERY` nội thành, đồng bộ FE-008 (`activeLocationIds`, same-day passed slot, `RESCHEDULE_SHOP` enum, `409 CUSTOM_ORDER_RESCHEDULE_LIMIT`) và quy trình hoàn tiền thủ công.

# E2E-004-032: Đơn Gia Công v2.3 (`V236`–`V238`) — PICKUP vs Giao Nội Thành, Đồng Bộ Rule FE-008 & Hoàn Tiền Thủ Công

**Date created**: 2026-12-13
**Date updated**: 2026-12-13
**Author**: Ngô Tiến Đạt
**Last updated by**: Ngô Tiến Đạt

## 1. Kịch bản kiểm thử (System FR + UAT `UAT-DES-003` mới)

1. **Checkout & GHTK Removal (`V236`, `V238`):**
   - Xác nhận DB sau `V238` (bản sửa `c35fa1d9`): các đơn custom legacy qua GHTK đã bị dọn sạch mà vẫn bảo toàn `custom_order_idempotency_records` (do `V192` không lưu `custom_order_id`).
   - `GET /api/v1/members/me/custom-orders/pickup-branches` trả danh sách chi nhánh active (`0đ`, giữ vô thời hạn).
   - `POST /api/v1/members/me/custom-orders/{id}/shipping-quote` với `fulfilmentMethod = "GHTK"` -> **bị từ chối `400 FULFILMENT_METHOD_INVALID`**; với `SHOP_DELIVERY` ngoài vùng nội thành -> `422 CUSTOM_DELIVERY_OUT_OF_ZONE`; trong vùng nội thành -> `30.000đ`.
2. **Thanh toán 100% VNPay & Hết hạn 10p/24–72h:** Thanh toán đủ chuyển `PAID`; để quá hạn 24–72h tự hủy `CANCELLED`.
3. **Đồng bộ Branch Scope & Schedule Rules với FE-008 (`2026-12-13`):**
   - Chuyển sang `READY_FOR_FULFILMENT` tạo shipment `SHOP_DELIVERY` tại `pickupLocationId = 1`.
   - `STAFF`/`MANAGER` thuộc chi nhánh `2` gọi `POST /api/v1/staff/custom-orders/{co}/shipment/transitions` -> bị chặn **`403 ACCESS_DENIED`**.
   - Staff chi nhánh `1`: `PACKED` (`AWAITING_SHIPPER`) -> `TAKE` (`SCHEDULING`, kiểm tra SĐT bắt buộc & Manager bị chặn `MANAGER_CANNOT_TAKE_SHIPPER`) -> `SCHEDULE` chọn ca cùng ngày đã qua giờ -> bị chặn **`400 APPOINTMENT_SLOT_PASSED`**; chọn ca hợp lệ -> `SCHEDULED`.
4. **Reschedule Rules (`2026-12-13`):**
   - `RESCHEDULE_SHOP` nhập text tự do -> bị chặn `400 INVALID_RESCHEDULE_REASON`; dùng `SHIPPER_UNAVAILABLE` / `SHOP_MISSED_APPOINTMENT` -> thành công.
   - `RESCHEDULE_CUSTOMER` thành công 2 lần; lần thứ 3 trả **`409 CUSTOM_ORDER_RESCHEDULE_LIMIT`** (không tự động fail).
5. **3 Nhánh Kết Thúc & Hoàn Tiền (`CustomOrderRefundService`):**
   - *Nhánh A (`SWITCHED_TO_PICKUP` trước attempt 1):* Member đổi sang `PICKUP` -> đơn thành `READY_FOR_PICKUP`, tạo `CustomOrderRefundRequest` `30.000đ` (`PENDING`), Manager chi nhánh xác nhận `REFUNDED` + mã GD VNPay.
   - *Nhánh B (`INSPECTION_FAILED`):* Đang `OUT_FOR_DELIVERY`, ghi nhận đồng kiểm không đạt -> hủy đơn, tạo hoàn tiền 100% (`quotedAmount + 30.000đ`), Manager xác nhận.
   - *Nhánh C (Fail lần 3 -> `RECEIVED_BACK`):* 3 lần giao thất bại -> `RETURNING` -> `RECEIVED_BACK` chuyển đơn thành `PICKUP` vô thời hạn và **không hoàn tiền**.
6. **Kiểm tra `[SPEC-CODE GAP]`:** Kiểm tra `GAP-004-01` (`cancelOrder()` trên đơn `READY_FOR_PICKUP` đã thanh toán), `GAP-004-02` (branch-scope trên `list`/`get`/`updateStatus` của `CustomManufacturingController`), và `GAP-004-03` (Manager có `activeLocationIds = []` trong `CustomOrderRefundService`).

## 2. Bằng chứng thực thi

<!-- EXECUTION:START -->
- Latest status: NOT_RUN
- Executed at: NOT_RUN
- Executed by: NOT_RUN
- Actual result: NOT_RUN
<!-- EXECUTION:END -->
