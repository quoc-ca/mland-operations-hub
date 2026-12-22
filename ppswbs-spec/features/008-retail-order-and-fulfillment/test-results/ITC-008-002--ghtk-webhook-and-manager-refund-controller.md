---
id: ITC-008-002
feature: 008-retail-order-and-fulfillment
test_level: integration
test_case_type: A
source_ref: spec.md#FR-08-082,spec.md#FR-08-086
provider_class: edu.fpt.sep490_g22.ppswbs_backend.features.readyringsales.controller.GhtkWebhookController
provider_method: receiveUpdate
consumer_module: edu.fpt.sep490_g22.ppswbs_backend.features.readyringsales
test_class: edu.fpt.sep490_g22.ppswbs_backend.features.readyringsales.controller.GhtkWebhookControllerTest
test_method: aMissingOrWrongSecretIsRefusedAndNothingIsRead
---

# ITC-008-002: Tích hợp Controller & Security — GHTK Webhook Secret, Manager Refunds & No CARRIER Portal

**Date created**: 2026-12-13
**Date updated**: 2026-12-13
**Author**: Bùi Trọng Thịnh
**Last updated by**: Ngô Tiến Đạt

## 1. Mục tiêu

Kiểm chứng các controller & security boundaries mới của `008`:
- `GhtkWebhookControllerTest`: từ chối `hash` secret sai/thiếu; đọc cả form-data và JSON từ GHTK Staging; bypass `IdentityGateFilter` qua `IntegrationSecurityConfiguration`.
- `ManagerRetailRefundControllerTest`: filter & đánh dấu `REFUNDED` cho đơn hoàn tiền bán lẻ theo chi nhánh Manager.
- `RestClientGhtkShipmentGatewayTest`: gửi đúng tag `[2, 10]` và parse response GHTK (`FR-08-080..084`).

## 2. Lệnh chạy & Kỳ vọng

- Chạy `./mvnw test "-Dtest=GhtkWebhookControllerTest,ManagerRetailRefundControllerTest,RestClientGhtkShipmentGatewayTest,RetailDeliveryZoneServiceTest"` -> 100% PASS.

## 3. Bằng chứng thực thi

<!-- EXECUTION:START -->
- Latest status: NOT_RUN
- Executed at: NOT_RUN
- Executed by: NOT_RUN
- Command: `./mvnw test "-Dtest=GhtkWebhookControllerTest,ManagerRetailRefundControllerTest,RestClientGhtkShipmentGatewayTest,RetailDeliveryZoneServiceTest"`
- Actual result: NOT_RUN
<!-- EXECUTION:END -->
