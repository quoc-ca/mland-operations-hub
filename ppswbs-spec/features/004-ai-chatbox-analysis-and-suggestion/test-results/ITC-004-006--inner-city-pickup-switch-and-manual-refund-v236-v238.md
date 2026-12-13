---
id: ITC-004-006
feature: 004-ai-chatbox-analysis-and-suggestion
test_level: integration
test_case_type: B
source_ref: tasks.md#T048,tasks.md#T049
provider_class: edu.fpt.sep490_g22.ppswbs_backend.features.custommanufacturing.service.CustomOrderShipmentService
provider_method: staffTransitionShipment
consumer_module: edu.fpt.sep490_g22.ppswbs_backend.features.custommanufacturing
test_class: edu.fpt.sep490_g22.ppswbs_backend.features.custommanufacturing.service.CustomOrderInnerCityDeliveryRedesignTest
test_method: switchToPickupBeforeAttempt1Creates30kShippingRefund_andManagerConfirmsRefundTx
---

# ITC-004-006: Tích hợp FE-004 v2.3 & V238 — PICKUP vs Inner-City SHOP_DELIVERY, Switch-to-Pickup & Manager Manual Refund

**Date created**: 2026-12-13
**Date updated**: 2026-12-13
**Author**: Ngô Tiến Đạt
**Last updated by**: Ngô Tiến Đạt

## 1. Mục tiêu

Kiểm chứng toàn bộ hợp đồng controller/service của `custommanufacturing` sau `V236`/`V237`/`V238` và đồng bộ FE-008:
- `CustomOrderInnerCityDeliveryRedesignTest` (5 cases: từ chối ngoài vùng `CUSTOM_DELIVERY_OUT_OF_ZONE`, `PICKUP` 0đ giữ vô thời hạn, `TAKE`/`SCHEDULE`/`OFFICE_HOURS`/2 reschedules, lần fail 3 trả về `PICKUP` vô thời hạn không hoàn tiền vs `INSPECTION_FAILED` hoàn 100%, `switch-to-pickup` hoàn `30.000đ` & Manager xác nhận `REFUNDED`).
- `MemberCustomOrderControllerTest`: `EMAIL_NOT_VERIFIED` 403 trên mutation trong khi vẫn đọc được danh sách.
- `CustomOrderIntegrationTest` & `CustomOrderServiceTest` & `CustomOrderShipmentServiceTest`.

## 2. Lệnh chạy & Kỳ vọng

- Chạy `./mvnw test "-Dtest=CustomOrderInnerCityDeliveryRedesignTest,MemberCustomOrderControllerTest,CustomOrderIntegrationTest,CustomOrderServiceTest,CustomOrderShipmentServiceTest"` -> 100% PASS trên DB đã chạy `V1..V238`.

## 3. Bằng chứng thực thi

<!-- EXECUTION:START -->
- Latest status: NOT_RUN
- Executed at: NOT_RUN
- Executed by: NOT_RUN
- Command: `./mvnw test "-Dtest=CustomOrderInnerCityDeliveryRedesignTest,MemberCustomOrderControllerTest,CustomOrderIntegrationTest,CustomOrderServiceTest,CustomOrderShipmentServiceTest"`
- Actual result: NOT_RUN
<!-- EXECUTION:END -->
