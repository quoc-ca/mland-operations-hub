# Feature 008 — Retail Order & Fulfillment: Test Audit & Execution Index

**Date created**: 2026-12-13  
**Date updated**: 2026-12-13  
**Feature Owner**: Bùi Trọng Thịnh  
**Last updated by**: Ngô Tiến Đạt  
**UI WIP Policy**: Tạm bỏ qua Vitest frontend & kiểm tra giao diện checkout/order tabs trên browser (`DEFERRED (UI WIP)`); kiểm chứng đầy đủ Backend Unit, Integration (`*IT`), API/System & Business UAT.

---

## 1. `[SPEC-CODE GAP]` & Test Cũ Cần Đánh Dấu (`DEPRECATED`)

| Item / Case cũ | Trạng thái | Lý do | Thay thế |
| --- | --- | --- | --- |
| `E2E-008-002` | `DEPRECATED` | Đã superseded bởi `V237` (xóa role `CARRIER` & cổng `/carrier*`) và Live GHTK (`FR-08-079..086`) | `E2E-008-004` |
| `E2E-008-001` (`PASS` 26/11), `ST_RO_04`, `UAT-RET-001/002` | `PARTIALLY SUPERSEDED` | Bản cũ mô tả tích điểm ngay khi thanh toán & bàn giao cho `/carrier`; nay phải kiểm tra `D-016` (tích điểm khi `DELIVERED`/`PICKED_UP`, hoàn khi hủy) + Live GHTK + `SHOP_DELIVERY` | `E2E-008-004`, `E2E-008-005` |
| `GhtkShipmentServiceTest#aSimulatedShipmentNeverCallsGhtkOnASwitch`, `StaffRetailShipmentServiceTest#theSimulatedNumberIsLeftOutWhileALiveGhtkOrderIsStillToCreate` | `LEGACY FLAG CHECK` | Vẫn test nhánh `GHTK_SHIPMENT_ENABLED=false` (mô phỏng nội bộ trước `V237`) dù hiện tại mọi đơn GHTK dùng chế độ live (`503` nếu tắt) | Lưu ý chủ feature `008` xác nhận giữ hay dọn |
| `GAP-008-01` | `[SPEC-CODE GAP]` | `FR-08-023` (làm mờ PII người nhận sau 30 ngày) & giới hạn độ dài `FR-08-013` chưa triển khai (đã ghi chú hoãn trong `tasks.md` T052) | Theo dõi ở NFR sau |
| `GAP-008-02` | `[SPEC-CODE GAP]` | `008/tasks.md` (`T006`, `T045`) vẫn ghi chú webhook chờ cấu hình `IdentityGateFilter`, thực tế `IntegrationSecurityConfiguration` (`T139`) đã mở đúng | Đóng lại sau khi pass `ITC-008-002` |

---

## 2. Bảng Thực Thi & Log Kết Quả Theo 4 Tầng

| Tầng | Case ID | Lệnh chạy / Tài liệu | Trạng thái | Tester | Ngày chạy | Kết quả |
| --- | --- | --- | --- | --- | --- | --- |
| Unit | `UTC-008-001..005` | `./mvnw test "-Dtest=GhtkShipmentServiceTest,StaffShopDeliveryServiceTest,RetailRefundServiceTest,RetailBenefitOutcomeServiceTest,RetailDeliveryZoneServiceTest,RetailPickupSwitchServiceTest,RetailPickupDeadlineTest"` | NEW (NOT_RUN) | Bùi Trọng Thịnh | | Pass validator |
| Unit *(Base)* | `UTC-008-BASE` | `./mvnw test "-Dtest=PickupCounterCashTest,PickupPreparationAuthorizationTest,PickupOperationsControllerTest,StaffRetailShipmentServiceTest,ShopDeliveryAppointmentRulesTest"` | ACTIVE (50+ classes) | Bùi Trọng Thịnh | | |
| Integration | `ITC-008-001`, `002` | `./mvnw test "-Dtest=RetailShopDeliveryMySqlIT,RetailDeliveryZoneMySqlIT,RetailRefundMySqlIT,RetailStockReturnMySqlIT,GhtkWebhookControllerTest,ManagerRetailRefundControllerTest,RestClientGhtkShipmentGatewayTest"` | NEW (NOT_RUN) | Bùi Trọng Thịnh | | |
| Integration *(Base)* | `ITC-008-BASE` | `./mvnw test "-Dtest=RetailCatalogueMySqlIntegrationTest,RetailCheckoutMySqlIT,RetailCartCheckoutSecurityIT,StaffRetailShipmentControllerTest,RetailPaymentReconciliationControllerTest"` | ACTIVE | Bùi Trọng Thịnh | | |
| System & UAT | `E2E-008-003` | `test-results/E2E-008-003` (`SC-08-004` < 180s) | ACTIVE (`UI WIP DEFERRED`) | Bùi Trọng Thịnh | | |
| System & UAT | `E2E-008-004`, `005` | [E2E-008-004](E2E-008-004--live-ghtk-webhook-return-refund-and-d016-loyalty.md), [E2E-008-005](E2E-008-005--inner-city-shop-delivery-reschedule-switch-and-refund.md) | NEW (NOT_RUN) | Bùi Trọng Thịnh | | Phủ `FR-08-053..087` |
