# Feature 004 — Custom Design Request, Human Review & Custom Manufacturing: Test Audit & Execution Index

**Date created**: 2026-12-13  
**Date updated**: 2026-12-13  
**Feature Owner**: Ngô Tiến Đạt  
**Last updated by**: Ngô Tiến Đạt  
**UI WIP Policy**: Tạm bỏ qua Vitest frontend & kiểm tra giao diện UI; tập trung Backend Unit, Integration (`*IT`), API/System & Business UAT.

---

## 1. `[SPEC-CODE GAP]` Phát Hiện Khi Rà Soát Code vs Spec

| ID | Nội dung lệch | Vị trí | Hành động khi test |
| --- | --- | --- | --- |
| `GAP-004-01` | `CustomOrderService.QUOTE_LOCKED_STATUSES` hiện thiếu `"READY_FOR_PICKUP"`, nên `cancelOrder()` có nguy cơ cho phép hủy một đơn đã thanh toán đang ở trạng thái `READY_FOR_PICKUP` | `CustomOrderService.java:73-74,789` | Kiểm chứng ở `E2E-004-032` & báo sửa code |
| `GAP-004-02` | `CustomManufacturingController` (`listCustomOrdersForOperations`, `getCustomOrderForOperations`, `updateStatus`) chưa lọc/chặn theo `actor.activeLocationIds()` như `CustomOrderShipmentService` | `CustomManufacturingController.java`, `CustomOrderService.java` | Kiểm chứng ở `E2E-004-032` |
| `GAP-004-03` | `CustomOrderRefundService` (dòng 72, 95–96) coi `activeLocationIds.isEmpty()` là không giới hạn chi nhánh thay vì từ chối khi Manager/Staff chưa gán chi nhánh | `CustomOrderRefundService.java:72,95-96` | Kiểm chứng ở `E2E-004-032` |
| `GAP-004-04` | `PriceProposalController` (`/api/v1/price-proposals/.../ai-suggestions`) & `DesignRequestController#prepareQuote` (`POST /{id}/quote`) vẫn tồn tại trong code dù `spec.md §2`/`§5` ghi đã gỡ; `CustomOrderService` vẫn còn trường inject `GhtkFeeQuotePort` không dùng | `PriceProposalController.java`, `DesignRequestController.java`, `CustomOrderService.java:115-123` | Kiểm chứng & dọn sau |
| `GAP-004-05` | `spec.md` phần Clarifications `2026-11-29/30` và `§6.1` vẫn còn câu chữ cũ nhắc phí ship GHTK (trái với `§2` & `§6.2` v2.3 + `V238`); `tasks.md` `T043` ghi nhầm `V225` thay vì `V226` | `004/spec.md`, `004/tasks.md` | Cập nhật spec text |
| `GAP-004-06` | `DesignRequestIT` & `CustomOrderIntegrationTest` vẫn còn import/mock cũ (`TemporaryImageReferenceRepository`, `GhtkFeeQuotePort`, header `X-Guest-Design-Session` ở `HumanReviewFeatureIT`) dù logic đã là Member-only + Cloudinary + `SHOP_DELIVERY` | `DesignRequestIT.java`, `CustomOrderIntegrationTest.java`, `HumanReviewFeatureIT.java` | Dọn mock cũ khi chạy IT |

---

## 2. Test Cũ Đã Đánh Dấu `[DEPRECATED]`

| Nhóm Case cũ | Lý do | Thay thế |
| --- | --- | --- |
| `E2E-004-001`, `002`, `004`, `005`, `ST_CD_05/06`, `AI_TC01..05,10,11,13` | AI pricing / AI design analysis & luồng review cũ đã bị gỡ khỏi phạm vi `004` | `E2E-004-031` |
| `E2E-004-006`, `010`, `011`, `018`, `019`, `023`, `024`, `UTC-004-001/003`, `ST_CD_01/04` | Luồng Guest tạo yêu cầu / Guest 5 lượt/ngày / Guest tracking đã bị loại bỏ (`Member-only`, `401`) | `E2E-004-031` |
| `E2E-004-030`, `ITC-004-003` | Cơ chế gia hạn báo giá mới (`request-new-quote`) sau hết hạn đã bị bỏ (chuyển terminal `CANCELLED`) | `CustomOrderIntegrationTest` (auto-expiry) |
| `test_flow_DatNT.md` Luồng 8 (`Method 1B Mock GHTK / CARRIER`) | Giao hàng custom qua GHTK / `/carrier` đã bị xóa ở `V236`/`V237`/`V238` | `ITC-004-006`, `E2E-004-032` |

---

## 3. Bảng Thực Thi & Log Kết Quả Theo 4 Tầng

| Tầng | Case ID | Lệnh chạy / Tài liệu | Trạng thái | Tester | Ngày chạy | Kết quả |
| --- | --- | --- | --- | --- | --- | --- |
| Unit | `UTC-004-005..008` | `./mvnw test "-Dtest=PersistentReferenceImageStorageTest,CustomOrderShipmentServiceTest,CustomOrderServiceTest,HumanReviewServiceTest"` | NEW (NOT_RUN) | Ngô Tiến Đạt | | Pass validator |
| Unit *(Planned)* | `UTC-004-P01..P03` | Unit test thuần cho `DesignAnalysisService` (Cloudinary compensation + `afterCommit` delete), `CustomOrderRefundService`, `MemberCustomOrderControllerTest` (`V236..V238`) | PLANNED UNIT | Ngô Tiến Đạt | | Xem `Report-5.1` |
| Integration | `ITC-004-005`, `006` | `./mvnw test "-Dtest=DesignRequestClarificationIT,DesignImageAccessIT,DesignQuoteAccessIT,DesignReferenceOwnershipIT,CustomOrderInnerCityDeliveryRedesignTest,MemberCustomOrderControllerTest,CustomOrderIntegrationTest"` | NEW (NOT_RUN) | Ngô Tiến Đạt | | Phủ v2.2 & v2.3 + `V238` |
| Integration *(Base)* | `ITC-004-001..004` *(trừ `003` deprecated)* | `./mvnw test "-Dtest=DesignRequestIT,HumanReviewIT,HumanReviewFeatureIT"` | ACTIVE | Ngô Tiến Đạt | | |
| System & UAT | `E2E-004-031`, `032` | [E2E-004-031](E2E-004-031--member-only-cloudinary-upload-clarification-and-review-loop.md), [E2E-004-032](E2E-004-032--custom-order-pickup-inner-city-shop-delivery-and-refunds.md) (`UAT-DES-002/003` mới) | NEW (NOT_RUN) | Ngô Tiến Đạt | | UI layout `DEFERRED (UI WIP)` |
