# Feature 004 — Custom Design Request, Human Review & Custom Manufacturing: Test Audit & Execution Index

**Date created**: 2026-12-13  
**Date updated**: 2026-12-13  
**Feature Owner**: Ngô Tiến Đạt  
**Last updated by**: Ngô Tiến Đạt  
**UI WIP Policy**: Tạm bỏ qua Vitest frontend & kiểm tra giao diện UI; tập trung Backend Unit, Integration (`*IT`), API/System & Business UAT.

---

## 1. `[SPEC-CODE GAP]` Phát Hiện Khi Rà Soát Code vs Spec

| ID | Nội dung lệch | Vị trí | Trạng thái xử lý (2026-12-13) |
| --- | --- | --- | --- |
| `GAP-004-01` | `CustomOrderService.QUOTE_LOCKED_STATUSES` trước đây thiếu `"READY_FOR_PICKUP"`, `"RETURNING"`, `"RECEIVED_BACK"` | `CustomOrderService.java` | **FIXED** (`UTC-004-011` / `CustomOrderServiceTest` `22/22 PASS`) |
| `GAP-004-02` | `CustomManufacturingController` (`list`, `get`, `updateStatus`) trước đây chưa kiểm tra `actor.activeLocationIds()` | `CustomManufacturingController.java`, `CustomOrderService.java` | **FIXED** (biên dịch & chạy Unit/IT pass) |
| `GAP-004-03` | `CustomOrderRefundService` trước đây coi `activeLocationIds.isEmpty()` là không giới hạn chi nhánh | `CustomOrderRefundService.java` | **FIXED** (`UTC-004-010` / `CustomOrderRefundServiceTest` `1/1 PASS`) |
| `GAP-004-04` | `PriceProposalController` & `DesignRequestController#prepareQuote` vẫn giữ legacy; `CustomOrderService` có field `GhtkFeeQuotePort` dư | `PriceProposalController.java`, `CustomOrderService.java` | **PARTIAL FIX / KEPT LEGACY**: đã gỡ `GhtkFeeQuotePort`; giữ controller legacy theo quyết định chủ feature |
| `GAP-004-05` | `004/spec.md §6.1` còn nhắc phí ship GHTK; `004/tasks.md` `T043` ghi nhầm `V225` | `004/spec.md`, `004/tasks.md` | **FIXED** (`V226`, tick `T043–T046`) |
| `GAP-004-06` | `CustomOrderIntegrationTest` còn mock `@MockitoBean GhtkFeeQuotePort` không dùng | `CustomOrderIntegrationTest.java` | **FIXED** (`CustomOrderIntegrationTest` `13/13 PASS`) |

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
| Unit | `UTC-004-005..011` | `./mvnw.cmd test "-Dtest=PersistentReferenceImageStorageTest,CustomOrderShipmentServiceTest,CustomOrderServiceTest,DesignAnalysisServiceTest,CustomOrderRefundServiceTest,HumanReviewServiceTest"` | PASS | Ngô Tiến Đạt | 2026-12-13 | `36/36 PASS` (`PersistentReferenceImageStorageTest` `3/3`, `CustomOrderShipmentServiceTest` `6/6`, `CustomOrderServiceTest` `22/22`, `DesignAnalysisServiceTest` `1/1`, `CustomOrderRefundServiceTest` `1/1`, `HumanReviewServiceTest` `3/3`) |
| Integration | `ITC-004-005`, `006` | `./mvnw.cmd test "-Dtest=DesignRequestClarificationIT,DesignImageAccessIT,DesignQuoteAccessIT,DesignReferenceOwnershipIT,CustomOrderInnerCityDeliveryRedesignTest,MemberCustomOrderControllerTest,CustomOrderIntegrationTest"` | PASS | Ngô Tiến Đạt | 2026-12-13 | `34/34 PASS` (`2+3+5+4+5+2+13`; `0` fail, `0` err, `0` skip) |
| Integration *(Base)* | `DesignRequestIT`, `HumanReview*`, `AiSupport*`, `DataRetentionIT`, `PriceProposalIT` | `./mvnw.cmd test "-Dtest=DesignRequestIT,HumanReviewIT,HumanReviewFeatureIT,AiSupportIT,AiGuestQuotaPoolIT,DataRetentionIT,PriceProposalIT"` | PASS | Ngô Tiến Đạt | 2026-12-13 | `61/61 PASS` (`15+9+3+14+3+2+15`) |
| System & UAT | `E2E-004-031`, `032` | [E2E-004-031](E2E-004-031--member-only-cloudinary-upload-clarification-and-review-loop.md), [E2E-004-032](E2E-004-032--custom-order-pickup-inner-city-shop-delivery-and-refunds.md) (`UAT-DES-002/003` mới) | `NOT_RUN` *(v2 template)* | Ngô Tiến Đạt | | UI layout `DEFERRED (UI WIP)` |
