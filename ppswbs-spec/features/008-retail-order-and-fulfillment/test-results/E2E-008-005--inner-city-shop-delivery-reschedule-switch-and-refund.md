---
format_version: 2
id: E2E-008-005
feature: 008-retail-order-and-fulfillment
test_level: e2e
test_case_type: B
source_ref: spec.md#FR-08-053,spec.md#FR-08-059,spec.md#FR-08-066,spec.md#FR-08-068
target_url: http://localhost:8080/api/v1/manager/retail-delivery-zones/1
actor_role: Manager
browser_tool: browsermcp
health_urls:
  - http://localhost:8080/actuator/health
test_data:
  fixture: retail-shop-delivery-inner-city-and-switch
  account_ref: MANAGER_001
  isolation_key: E2E-008-005-20261213
cleanup:
  required: false
  method: none
---

> **Phạm vi UI WIP:** Tạm bỏ qua kiểm tra giao diện popup chọn ca/khung giờ & danh sách phường (`DEFERRED (UI WIP)`); kiểm chứng trực tiếp API cho vùng giao nội thành (`VN-2026-V2`), chu trình giao 3 lần bởi Staff, chặn dời lịch lần 3 (`409`), đồng kiểm không đạt (`100%` hoàn tiền) và chuyển sang nhận tại shop.

# E2E-008-005: Giao Nội Thành `SHOP_DELIVERY`, Vùng Phủ `VN-2026-V2`, Chu Trình 3 Lần & Chuyển Nhận Tại Shop (`FR-08-053..068`)

**Date created**: 2026-12-13
**Date updated**: 2026-12-13
**Author**: Bùi Trọng Thịnh
**Last updated by**: Ngô Tiến Đạt

## 1. Kịch bản kiểm thử (System FR + UAT `UAT-RET-002` mở rộng)

1. **Vùng nội thành (`FR-08-087`, `V232`):** Manager cập nhật phường nội thành chi nhánh `1` qua `PUT /api/v1/manager/retail-delivery-zones/1` (chỉ nhận phường thuộc tỉnh/TP của chi nhánh theo `VN-2026-V2`, từ chối xã/đặc khu/lệch version). Member checkout địa chỉ thuộc phường đó -> shipping quote trả `SHOP_DELIVERY` `30.000đ` (hoặc `0đ` nếu hàng `>= 2.000.000đ`).
2. **Đóng gói -> Nhận giao -> Hẹn lịch (`FR-08-059..062`):** Staff đóng gói -> Manager thử nhận giao (`TAKE`) bị chặn -> Staff có SĐT nhận giao (`SCHEDULING`) -> hẹn ca cùng ngày đã qua giờ bị chặn (`409 RETAIL_APPOINTMENT_PASSED`); hẹn ca hợp lệ -> `SCHEDULED`.
3. **Dời lịch (`FR-08-063`):** Khách dời lịch 2 lần thành công; lần thứ 3 bị chặn `409 RETAIL_RESCHEDULE_LIMIT` (phải bấm `FAIL`). Shop dời lịch chỉ nhận `{SHIPPER_UNAVAILABLE, SHOP_MISSED_APPOINTMENT}`.
4. **3 lần giao thất bại / `INSPECTION_FAILED` / Switch Pickup (`FR-08-064..068`):**
   - Nhánh 1: `INSPECTION_FAILED` -> `RETURNING`, hoàn `100%` cả ship (`RetailRefundRequest`), Staff bấm nhận hàng về kho -> hoàn tồn kho.
   - Nhánh 2: Trước lần đi giao đầu tiên, Member gọi `POST /api/v1/ready-ring-orders/{id}/pickup-switches` -> chuyển nhận tại cửa hàng + hoàn `30.000đ` phí ship (nếu đơn GHTK đã đóng gói mà GHTK đã lấy hàng -> bị từ chối chuyển).

## 2. Bằng chứng thực thi

<!-- EXECUTION:START -->
- Latest status: NOT_RUN
- Executed at: NOT_RUN
- Executed by: NOT_RUN
- Actual result: NOT_RUN
<!-- EXECUTION:END -->
