---
id: ITC-008-001
feature: 008-retail-order-and-fulfillment
test_level: integration
test_case_type: B
source_ref: spec.md#FR-08-059,spec.md#FR-08-071,spec.md#FR-08-087
provider_class: edu.fpt.sep490_g22.ppswbs_backend.features.readyringsales.service.StaffShopDeliveryService
provider_method: act
consumer_module: edu.fpt.sep490_g22.ppswbs_backend.features.readyringsales
test_class: edu.fpt.sep490_g22.ppswbs_backend.features.readyringsales.RetailShopDeliveryMySqlIT
test_method: failedInspectionCancelsThePaidOrderAndStoresItsRefundRequest
---

# ITC-008-001: Tích hợp FE-008 Shop Delivery, Delivery Zones (V232) & Retail Refunds (V230) trên MySQL

**Date created**: 2026-12-13
**Date updated**: 2026-12-13
**Author**: Bùi Trọng Thịnh
**Last updated by**: Ngô Tiến Đạt

## 1. Mục tiêu

Kiểm chứng toàn bộ các suite MySQL IT mới của `008` (chưa được phản ánh trong `Report-5.2`):
- `RetailShopDeliveryMySqlIT`: luồng 3 lần giao, lock shipper đồng thời, `INSPECTION_FAILED` hủy đơn + sinh `RetailRefundRequest`, chuyển `SHOP_DELIVERY` sang `PICKUP` hoàn phí ship.
- `RetailDeliveryZoneMySqlIT`: quản lý phường nội thành theo phiên bản `VN-2026-V2` (`V232`), optimistic lock khi 2 Manager lưu song song.
- `RetailRefundMySqlIT`: sinh & xác nhận mã giao dịch hoàn tiền `V230`, đồng bộ loại trừ doanh thu trên FE-010 Dashboard.
- `RetailStockReturnMySqlIT`: hoàn tồn kho chi nhánh khi trả hàng / quá hạn pickup 72h & vòng đời đơn live GHTK (`V231`).

## 2. Lệnh chạy & Kỳ vọng

- Chạy `./mvnw test "-Dtest=RetailShopDeliveryMySqlIT,RetailDeliveryZoneMySqlIT,RetailRefundMySqlIT,RetailStockReturnMySqlIT"` trên `PM_TEST_JDBC_URL` -> 100% PASS.

## 3. Bằng chứng thực thi

<!-- EXECUTION:START -->
- Latest status: NOT_RUN
- Executed at: NOT_RUN
- Executed by: NOT_RUN
- Command: `./mvnw test "-Dtest=RetailShopDeliveryMySqlIT,RetailDeliveryZoneMySqlIT,RetailRefundMySqlIT,RetailStockReturnMySqlIT"`
- Actual result: NOT_RUN
<!-- EXECUTION:END -->
