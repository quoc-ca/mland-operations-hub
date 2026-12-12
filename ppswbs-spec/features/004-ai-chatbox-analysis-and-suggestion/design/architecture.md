# Architecture Design: Feature-004 Custom Design Request, Custom Manufacturing & GHTK Fulfillment

**Date created**: 2026-11-29
**Date updated**: 2026-12-10
**Author**: Phan Sơn
**Last updated by**: Phan Sơn

**Trạng thái thiết kế**: `2026-11-29 v2 baseline approved; email extension approved 2026-11-30 (xem approval.md); 2026-12-10 persistent image storage delta approved (Tech Lead: Phan Sơn, xem approval.md)`.

---

## Phạm vi và bảng truy vết nguồn

| Yêu cầu / kịch bản | Nguồn chuẩn | Phản hồi kiến trúc | Task | Kiểm chứng |
|---|---|---|---|---|
| Nộp yêu cầu thiết kế Member-only, đồng ý lưu ảnh, chất lượng ảnh, làm rõ (`CLARIFICATION_REQUIRED`) & góc nhìn 1 đơn thống nhất (`"Đang xử lý"`) | [spec.md](../spec.md) §1–§4, §9 (1–8, 12) | `designreview` slice + unified Member projection (`MyCustomOrdersPage` hợp nhất, ẩn chi tiết báo giá nội bộ khi `PROCESSING`, phản hồi làm rõ ngay tại đơn) | Đồng bộ lại ở `$speckit-tasks` | QS-01–QS-03 |
| Thẩm duyệt Staff 3 options nguyên tử, vòng lặp Manager Approve / Reject về Staff, giá công thức Feature-012, bỏ `request-new-quote` | [spec.md](../spec.md) §2, §2.1, §4, §9 (6–10) | `HumanReviewService` (STAFF-only) + `CustomOrderService` (no `isManager` bypass; `expiresAt = approvedAt + validityHours`); `BookingDesignSnapshotDto` truyền `estimatedPrice` & `difficultyScore` + fix `Design3dDetailModal` (`totalCost`) | Đồng bộ lại ở `$speckit-tasks` | QS-04, QS-04b |
| Trang checkout riêng cho đơn CO, chọn/tạo địa chỉ sổ FE-001, tính phí GHTK động (fail-closed) | [spec.md](../spec.md) §2.1, §6.1, §9 (10, 14, 19); [interfaces.md](../../001-account-management/contracts/interfaces.md) | `CustomOrderCheckoutPage` + `MemberCustomOrderController` + `GhtkFeeQuotePort` (trong `readyringsales.facade`) + `AccountFacade` | Đồng bộ lại ở `$speckit-tasks` | QS-05–QS-06 |
| Thanh toán VNPay 100% (`quotedAmount + shippingFee`, cửa sổ 10 phút), hủy chủ động & tự động hủy quá hạn 24–72h | [spec.md](../spec.md) §2.1, §6.1, §9 (13–15); [data-model.md](../data-model.md) | `CustomOrderPaymentHandler`, `CustomOrderService` (cancel + lazy check), `CustomOrderExpiryScheduler` | Đồng bộ lại ở `$speckit-tasks` | QS-07–QS-09 |
| Vòng đời Staff (`/api/v1/staff/custom-orders/*`), tách tab `READY_FOR_CARRIER`, fix `readyAt`, cổng GHTK & bảng lịch sử + backfill | [spec.md](../spec.md) §5, §6.2, §9 (16–20); [data-model.md](../data-model.md) | `CustomManufacturingController` (`/api/v1/staff/custom-orders`), `CustomOrderShipmentService`, `CustomOrderShipmentStatusHistory`, migration `V211` | Đồng bộ lại ở `$speckit-tasks` | QS-10–QS-13 |
| Ba email giao dịch cho Member: Manager duyệt giá, Staff từ chối/làm rõ | [spec.md](../spec.md) §2.1, §9 (22–24); [FE-007 spec](../../007-notification-management/spec.md) FR-035–FR-038 | FE-004 sở hữu event/recipient; FE-007 sở hữu template, yêu cầu gửi, retry và vận hành | T036–T038; FE-007 T046–T047 (`approved 2026-11-30`) | Ba trigger, duplicate, rollback, recipient/template failure |

---

## Cây thư mục triển khai và quyền sở hữu

```text
ppswbs_frontend/src/features/designreview/               [existing — plan.md]
  routes.jsx                                             [existing, approved — thêm route checkout CO]
  customOrderStatus.js                                   [existing, approved — tách READY_FOR_CARRIER, DELIVERING, bỏ QUOTE_EXPIRED]
  api/designReviewApi.js                                 [existing, approved — /api/v1/staff/custom-orders/*, shipping-quote, cancel, bỏ requestNewQuote]
  workspace/CustomOrderDetailPage.jsx                    [existing, approved — nút sang trang checkout & nút hủy đơn]
  workspace/CustomOrderCheckoutPage.jsx                  [approved — spec.md §6.1; chọn/tạo địa chỉ, xem phí GHTK, xác nhận VNPay/Hủy]
  workspace/MyCustomOrdersPage.jsx                       [existing, approved — gộp DR+CO 1 màn hình, ẩn DR đã lên CO, bỏ request-new-quote]
  workspace/StaffCustomOrdersPage.jsx                    [existing, approved — bộ tab tách riêng READY_FOR_CARRIER & DELIVERING]

ppswbs_backend/src/.../designreview/                     [existing — intake & human review]
  web/DesignRequestController.java                       [existing, approved — atomic decision+quote, Manager approve/reject theo DR, bỏ isManager bypass]
  application/DesignAnalysisService.java                 [existing, approved — snapshot estimatedPrice & difficultyScore, ẩn draft quote với Member ("Đang xử lý")]
  application/HumanReviewService.java                    [existing, approved — STAFF-only 3 options, giữ non-terminal QUOTE_PENDING khi Staff gửi giá]
  domain/ReferenceImageStoragePort.java                  [existing + proposed — store/load/deleteIfExists trả về StoredImageObject(storageKey, storageProvider, assetId, version, format)]
  domain/DesignRequestImage.java                         [existing + proposed — thêm storageProvider, providerAssetId, providerVersion, providerFormat]
  infrastructure/DesignReviewImageStorageConfiguration.java [proposed — đọc app.design-review.image-storage=cloudinary|local (default cloudinary) và bind composite router giữ cả 2 adapter]
  infrastructure/RoutingReferenceImageStorageAdapter.java [proposed — route store theo mode, route load/deleteIfExists theo storage_provider của từng row]
  infrastructure/CloudinaryReferenceImageStorageAdapter.java [proposed — pattern 002/003.3: UUID public_id, type=authenticated, folder ppswbs/design-requests, fail-closed 503]
  infrastructure/LocalStorageAdapter.java                [existing + proposed — đổi từ ConcurrentHashMap sang java.nio.file.Files (app.storage.local-dir), UUID key + canonicalization]

ppswbs_backend/src/.../features/ringdesignconfiguration/
  dto/BookingDesignSnapshotDto.java                      [existing, approved — truyền thêm estimatedPrice & difficultyScore]

ppswbs_backend/src/.../features/custommanufacturing/     [existing — approved package layout]
  controller/MemberCustomOrderController.java            [existing, approved — thêm shipping-quote & cancel, nhận addressId/shippingQuoteId, bỏ request-new-quote]
  controller/CustomManufacturingController.java          [existing, approved — đổi base route sang /api/v1/staff/custom-orders, PATCH /status, POST /shipment/transitions]
  service/CustomOrderService.java                        [existing, approved — chuyển DR→CO lúc Manager Approve, shipping quote, VNPay tổng tiền gồm phí ship, cancel & lazy expiry]
  service/CustomOrderExpiryScheduler.java                [approved — spec.md §6.1; quét định kỳ các đơn quá hạn expiresAt -> CANCELLED]
  service/CustomOrderPaymentHandler.java                 [existing, approved — kiểm tra tổng tiền có phí ship và đóng băng snapshot địa chỉ vào CustomOrder]
  service/CustomOrderShipmentService.java                [existing, approved — readyAt = null khi PREPARING, ghi readyAt khi READY_FOR_CARRIER, ghi history, trả shippingCharge thực]
  domain/CustomOrder.java                                [existing, approved — tạo mới khi Manager Approve, thêm snapshot người nhận, shippingFeeVnd, cancelledAt, cancellationReason]
  domain/CustomOrderQuote.java                           [existing, approved — thêm designRequestId NOT NULL, customOrderId nullable tới khi Approve, quoteValidityHours (24-72), trạng thái REJECTED_BY_MANAGER]
  domain/CustomOrderPaymentContext.java                  [existing, approved — thêm quotedAmountVnd, shippingFeeVnd, shippingQuoteId, addressSnapshotJson]
  domain/CustomOrderShippingQuote.java                   [approved — data-model.md; quote TTL 15 phút + address binding digest]
  domain/CustomOrderShipment.java                        [existing, approved — thêm shippingFeeVnd, readyAt]
  domain/CustomOrderShipmentStatusHistory.java           [approved — data-model.md; append-only lịch sử chuyển trạng thái]
  dao/CustomOrderShippingQuoteRepository.java            [approved]
  dao/CustomOrderShipmentStatusHistoryRepository.java    [approved]

ppswbs_backend/src/.../features/readyringsales/facade/   [existing — shared Modulith boundary]
  CustomShipmentCarrierPort.java                         [existing]
  GhtkFeeQuotePort.java                                  [approved — spec.md §6.1; port stateless tính phí GHTK]
ppswbs_backend/src/.../features/readyringsales/service/
  GhtkFeeQuoteAdapter.java                               [approved — bọc GhtkFeeTransport + GhtkQuoteProperties, không đụng RetailCart]
  CarrierShipmentService.java                            [existing — gọi CustomShipmentCarrierPort]

ppswbs_backend/src/main/resources/db/migration/
  V211__custom_order_checkout_and_shipment_history.sql   [approved — bổ sung cột/bảng mới và backfill đơn pre-V206]
  V225__design_request_images_persistent_storage.sql     [proposed — thêm storage_provider, provider_version, provider_format vào design_request_images]
```

**Hướng phụ thuộc (Spring Modulith & Frontend)**:
- `custommanufacturing → accountmanagement.facade` (`AccountFacade.findDefaultShippingAddress`, `findShippingAddressById`, `resolveAccount`, `findAccountEmail`, `listActiveStaffEmails`, `listActiveManagerEmails`) — một chiều.
- `custommanufacturing → readyringsales.facade` (`CustomShipmentCarrierPort`, `GhtkFeeQuotePort`) — một chiều (`readyringsales` không import bất kỳ class nào của `custommanufacturing`).
- `custommanufacturing → designreview` (đọc snapshot/request), `paymentintegration`, `common/notification`, `common/payment` — giữ đúng luồng hiện hành, không tạo cycle khi chạy `ApplicationModules.verify()`.
- Frontend `src/features/designreview/` chỉ giao tiếp qua `designReviewApi.js` và dùng lại component/API sổ địa chỉ công khai từ `src/features/accountmanagement/index.ts` (`AddressModal`, `useMemberAddresses`).

---

## Bản thiết kế các Production Unit

| Đường dẫn | Loại / Trạng thái | Trách nhiệm | Class / Export | Method / Props dự kiến | Phụ thuộc được phép | Nguồn |
|---|---|---|---|---|---|---|
| `FE/.../workspace/CustomOrderCheckoutPage.jsx` | Page component / `approved` | Trang checkout riêng cho đơn CO đã duyệt: hiển thị tóm tắt mẫu & báo giá, chọn/thêm địa chỉ từ sổ FE-001 (mặc định default), xem phí GHTK, bấm Thanh toán VNPay hoặc Hủy đơn | `CustomOrderCheckoutPage` | React route element (đọc `customOrderId`, `useMemberAddresses`, `designReviewApi`) | `useDesignReviewApi`, `AddressModal`, `useMemberAddresses`, `useFormat`, `useT` | `spec.md` §6.1 |
| `FE/.../workspace/CustomOrderDetailPage.jsx` | Page component / `existing + approved` | Hiển thị chi tiết đơn thống nhất cho Member: khi `Đang xử lý` ẩn vòng lặp/giá nháp nội bộ; khi `CLARIFICATION_REQUIRED` nhập giải thích gửi lại ngay tại đơn; khi `FULL_PAYMENT_PENDING` hiện giá Manager duyệt + countdown + nút `"Hủy đơn"` & `"Thanh toán"` sang `/checkout` | `CustomOrderDetailPage` | Điều hướng `/account/my-custom-orders/:id/checkout` | `useDesignReviewApi`, Router | `spec.md` §2.1, §6.1 |
| `FE/.../workspace/MyCustomOrdersPage.jsx` | Page component / `existing + approved` | Danh sách 1 đơn thống nhất (gộp `DR` + `CO`, ẩn `DR` đã lên `CO`); hỗ trợ mở làm rõ hoặc hủy trực tiếp / vào thanh toán | `MyCustomOrdersPage` | Gọi `GET /design-requests` + `GET /members/me/custom-orders`, `cancelCustomOrder`, `reviseCustomDesignRequest` | `useDesignReviewApi`, Router | `spec.md` §2.1 |
| `FE/.../review/ReviewDetailPage.jsx` | Page component / `existing + approved` | Màn hình thẩm duyệt: **Staff** thấy giá công thức + lý do Manager trả về (nếu có) + 3 options (`Accept + giá + 24–72h` nguyên tử / `Reject` / `Làm rõ`); **Manager** thấy giá công thức + đề xuất Staff + Approve/Reject (+ lý do bắt buộc) | `ReviewDetailPage` | Tách UI theo role `STAFF` vs `MANAGER` | `useDesignReviewApi`, `Design3dDetailModal` | `spec.md` §2, §4 |
| `FE/.../components/Design3dDetailModal.jsx` | Modal component / `existing + approved` | Hiển thị bản vẽ 2D SVG, thông số & dự toán công thức (fix bug đọc `previewModel.totalCost` bị `0 đ`) | `Design3dDetailModal` | Tính đúng tổng dự toán vật liệu + khắc + đá hoặc `estimatedPrice` | `designPreview` | `spec.md` §2.1 |
| `FE/.../workspace/StaffCustomOrdersPage.jsx` | Page component / `existing + approved` | Hàng đợi vận hành Staff/Manager với các tab tách riêng `PAID` (`"Chuẩn bị gia công"`), `IN_PRODUCTION`, `READY_FOR_FULFILMENT`, `READY_FOR_CARRIER`, `DELIVERING`, `CLOSED` (`"Hoàn thành"`) | `StaffCustomOrdersPage` | Gọi `listOperationalCustomOrders`, `updateCustomOrderStatus`, `transitionCustomOrderShipment` | `useHttp`, `designReviewApi`, `customOrderStatus` | `spec.md` §6.2 |
| `FE/.../api/designReviewApi.js` | API client / `existing + approved` | Đóng gói các HTTP endpoint theo OpenAPI mới; đổi `/custom-orders/*` → `/staff/custom-orders/*`, giữ `/custom-design-requests/{id}/quote/approve|reject`, thêm `quoteCustomOrderShipping`, `cancelCustomOrder`, bỏ `requestNewCustomOrderQuote` | `designReviewApi` | `quoteCustomOrderShipping`, `startCustomOrderPayment(id, { addressId, shippingQuoteId })`, `cancelCustomOrder`, `listOperationalCustomOrders`, `updateCustomOrderStatus`, `advanceCustomOrderShipmentToReadyForCarrier` | `http` client | `contracts/custom-design-order-intake.openapi.yaml` |
| `BE/.../readyringsales/facade/GhtkFeeQuotePort.java` | Modulith facade / `approved` | Giao diện stateless tính phí vận chuyển GHTK từ xưởng trung tâm | `GhtkFeeQuotePort`, `FeeQuoteInput`, `FeeQuoteResult` | `calculateFee(FeeQuoteInput)` | Chỉ DTO chuẩn Java / boundary types | `plan.md` §Constitution; `research.md` D-03 |
| `BE/.../readyringsales/service/GhtkFeeQuoteAdapter.java` | Service / `approved` | Hiện thực `GhtkFeeQuotePort` bằng `GhtkFeeTransport` + `GhtkQuoteProperties` (fail-closed) | `GhtkFeeQuoteAdapter` | `calculateFee(FeeQuoteInput)` | `GhtkFeeTransport`, `GhtkQuoteProperties` | `research.md` D-03 |
| `BE/.../custommanufacturing/controller/MemberCustomOrderController.java` | REST controller / `existing + approved` | Transport & validation cho Member custom orders (`/api/v1/members/me/custom-orders/*`) | `MemberCustomOrderController` | `quoteShipping`, `startFullPayment`, `cancelCustomOrder`, `listMyCustomOrders`, `getMyCustomOrder` | `CustomOrderService`, `AccountFacade` | OpenAPI contract |
| `BE/.../custommanufacturing/controller/CustomManufacturingController.java` | REST controller / `existing + approved` | Transport & authorization cho Staff/Manager (`/api/v1/staff/custom-orders/*`) | `CustomManufacturingController` | `listCustomOrdersForOperations`, `getCustomOrderForOperations`, `updateStatus` (`PATCH`), `advanceShipmentToReadyForCarrier` (`POST .../shipment/transitions`) | `CustomOrderService`, `AccountFacade` | OpenAPI contract; `spec.md` §5 |
| `BE/.../custommanufacturing/service/CustomOrderService.java` | Service / `existing + approved` | Chuyển `DR`→`CO` lúc Manager duyệt giá (`approveQuote`), vòng lặp `rejectQuote` về Staff, tính & lưu shipping quote 15p, khởi tạo VNPay (`quotedAmount + shippingFee`), hủy chủ động & lazy expiry, điều phối giai đoạn sản xuất | `CustomOrderService` | `approveQuoteByDesignRequestId`, `rejectQuoteByDesignRequestId`, `calculateShippingQuote`, `startFullPayment`, `cancelOrder`, `expireOverdueOrders`, `applyVerifiedFullPayment`, `updateProductionOrFulfilmentStatus`, `staffAdvanceShipmentToReadyForCarrier` | Repositories, `AccountFacade`, `GhtkFeeQuotePort`, `CustomOrderShipmentService`, `PaymentGatewayCheckoutPort` | `spec.md` §2.1, §6.1–6.2 |
| `BE/.../custommanufacturing/service/CustomOrderExpiryScheduler.java` | Scheduler / `approved` | Quét định kỳ các đơn `FULL_PAYMENT_PENDING` quá hạn `expiresAt` và chuyển sang `CANCELLED` | `CustomOrderExpiryScheduler` | `sweepExpiredOrders()` (`@Scheduled`) | `CustomOrderService` | `spec.md` §6.1; `research.md` D-04 |
| `BE/.../custommanufacturing/service/CustomOrderShipmentService.java` | Service / `existing + approved` | Quản lý `CustomOrderShipment` + `CustomOrderShipmentStatusHistory`; `readyAt = null` lúc tạo `PREPARING`; ghi `readyAt` khi Staff chuyển `READY_FOR_CARRIER`; cập nhật `DELIVERING`/`CLOSED` theo CARRIER; map `shippingCharge` thực tế | `CustomOrderShipmentService` | `createShipmentForOrder`, `staffAdvanceToReadyForCarrier`, `listForCarrier`, `transitionCustomShipment`, `toCarrierDto` | `CustomOrderShipmentRepository`, `CustomOrderShipmentStatusHistoryRepository`, `CustomOrderRepository` | `spec.md` §6.2; `data-model.md` |

---

## Thư viện và tích hợp

| Tầng | Thư viện / Tích hợp | Trạng thái | Mục đích | Lý do | Nguồn / Phê duyệt |
|---|---|---|---|---|---|
| Frontend | React 19, Vite 7, React Router 7 | `existing` | SPA & routing trang chi tiết/checkout/Staff | Baseline dự án | Constitution |
| Frontend Address UI | `AddressModal`, `useMemberAddresses` (`001-account-management`) | `existing` | Chọn/tạo địa chỉ theo 4 cấp VN-2026-V1 | Tái sử dụng sổ địa chỉ chuẩn, không trùng code | `spec.md` §6.1 |
| Backend Core | Java 21, Spring Boot, Spring Modulith, JPA, Flyway | `existing` | Modulith, persistence, scheduler (`@Scheduled`) | Baseline dự án | Constitution |
| Backend GHTK Fee | `GhtkFeeTransport` + `GhtkQuoteProperties` (qua `GhtkFeeQuotePort`) | `existing` + `approved` facade | Tính phí ship động theo trọng lượng 50g & địa chỉ | Dùng lại adapter GHTK sẵn có của FE-008 | `research.md` D-03 |
| Payment | VNPay via `PaymentGatewayCheckoutPort` & `PaymentOwnerRegistry` | `existing` | Thu 100% tiền chế tác + phí ship | Sole V1 gateway | `spec-general.md` |

---

## Luồng dữ liệu (Data flows)

### 1. Tính phí ship & Thanh toán VNPay từ trang CO Checkout (`WF-04`, `WF-05`)
```text
CustomOrderCheckoutPage → useMemberAddresses (chọn/tạo địa chỉ từ FE-001)
  → designReviewApi.quoteCustomOrderShipping → MemberCustomOrderController.quoteShipping
  → CustomOrderService.calculateShippingQuote (lazy expiry check)
  → AccountFacade.findShippingAddressById → GhtkFeeQuotePort.calculateFee
  → CustomOrderShippingQuoteRepository.save (TTL 15p) → trả phí ship & tổng tiền
error: GHTK lỗi/không hỗ trợ → 503/422 → CheckoutPage khóa nút Thanh toán & giữ địa chỉ đã chọn

Member bấm Thanh toán → designReviewApi.startCustomOrderPayment({ addressId, shippingQuoteId })
  → MemberCustomOrderController.startFullPayment → CustomOrderService.startFullPayment
  → xác thực shippingQuoteId (chưa hết 15p, khớp địa chỉ) & quote.expiresAt (24-72h)
  → PaymentOwnerRegistry.register + vnpayAdapter.createRetailPaymentUrl (vnp_ExpireDate = min(now+10m, expiresAt))
  → CustomOrderPaymentContextRepository.save (freeze addressSnapshot + shippingFee) → trả paymentUrl
```

### 2. Hủy chủ động & Tự động hủy quá hạn (`WF-06`, `WF-07`)
```text
Member bấm Hủy → designReviewApi.cancelCustomOrder → MemberCustomOrderController.cancelCustomOrder
  → CustomOrderService.cancelOrder → khóa quote + order thành CANCELLED (terminal)

CustomOrderExpiryScheduler.sweepExpiredOrders (định kỳ) / lazy check trên đọc-checkout-payment-cancel
  → tìm các đơn FULL_PAYMENT_PENDING có quote.expiresAt <= now
  → chuyển CustomOrder.status = CANCELLED & CustomOrderQuote.status = CANCELLED
```

### 3. Vòng đời chế tác Staff & Đồng bộ GHTK (`WF-08`, `WF-09`, `WF-10`)
```text
StaffCustomOrdersPage → designReviewApi.updateCustomOrderStatus → CustomManufacturingController.updateStatus (PATCH /api/v1/staff/custom-orders/{id}/status)
  → CustomOrderService.updateProductionOrFulfilmentStatus (PAID → IN_PRODUCTION → READY_FOR_FULFILMENT)
  → khi READY_FOR_FULFILMENT: CustomOrderShipmentService.createShipmentForOrder (status=PREPARING, readyAt=null, snapshot + shippingFee từ CustomOrder)
  → ghi CustomOrderShipmentStatusHistory(PREPARING)

Staff bấm Đóng gói & Bàn giao → designReviewApi.advanceCustomOrderShipmentToReadyForCarrier
  → CustomManufacturingController.advanceShipmentToReadyForCarrier (POST /api/v1/staff/custom-orders/{id}/shipment/transitions)
  → CustomOrderService.staffAdvanceShipmentToReadyForCarrier → CustomOrderShipmentService.staffAdvanceToReadyForCarrier
  → đặt shipment.status = READY_FOR_CARRIER, readyAt = now, ghi history; đặt CustomOrder.status = READY_FOR_CARRIER

CarrierPages (/carrier/orders) → CarrierShipmentController.transition → CarrierShipmentService.transition
  → CustomOrderShipmentService.transitionCustomShipment (PICKED_UP → HANDED_TO_CARRIER / CustomOrder.status=DELIVERING; DELIVERED → DELIVERED / CustomOrder.status=CLOSED)
  → ghi CustomOrderShipmentStatusHistory → cập nhật đồng bộ trên StaffCustomOrdersPage & lịch sử GHTK
```

---

## Trạng thái phê duyệt & Tham số triển khai

- **Tech Lead Approval**: Đã được Tech Lead **Phan Sơn** phê duyệt trong [approval.md](../approval.md) (`2026-11-29`) cho toàn bộ phạm vi `T001`–`T035` (`tasks.md`).
- **Chi tiết scheduler**: `CustomOrderExpiryScheduler` chạy mặc định mỗi 1–5 phút (cấu hình được qua `app.custom-order.expiry-cron` / `fixedDelay`) kết hợp lazy expiry check khi đọc/checkout/thanh toán/hủy.

## Email extension boundary (`approved 2026-11-30`)

- `HumanReviewService` (`designreview`) owns Staff `REJECTED`/`CLARIFICATION_REQUIRED` decisions and the corresponding stable event identity. `CustomOrderService` (`custommanufacturing`) owns Manager quote approval/CO creation and the owning Member's account email.
- FE-004 submits structured intents through the existing `NotificationIntentPort` boundary; FE-007 registers the three templates, pins safe snapshots, delivers after commit, and records attempts/failures. The source transaction must not be rolled back by a notification validation or SMTP failure. Any boundary change must preserve `ApplicationModules.verify()` and the constitution's one-way feature ownership.
- Approval email uses quote reference as its stable business event; a Staff decision uses the persisted decision identity so repeated clarification cycles remain distinct. No new public REST endpoint is required.
- T037 removes the two legacy CO quote-approval routes after T011's operational-route migration, leaving the canonical DR approval path as the single source of this event. FE-004 builds the DR/CO destination from `app.frontend-base-url` and an encoded route identifier; invalid link configuration omits the required URL placeholder so FE-007 records an operational failure without reversing the decision.
- FE-007 [notification facade contract](../../007-notification-management/contracts/notification-facade.md) §7 defines the three template snapshots and authenticated destinations. `HumanReviewService` already depends on `AccountFacade`, while `CustomOrderService` currently invokes an optional `NotificationIntentPort` and catches exceptions; T037 must remove silent no-port behavior and keep safe enqueue failures observable without rolling back a valid business decision. Verify the module boundary and transaction behavior before changing that wiring.
- This extension adds no new business state or schema to DR or CO. Template placeholder allowlists and implementation units have separate 2026-11-30 FE-004/FE-007 approval for T036–T038/T046–T047. Existing 2026-11-29 approval covers only T001–T035.

## Persistent Reference Image Storage boundary (`PROPOSED 2026-12-10`)

| Đường dẫn | Loại / Trạng thái | Trách nhiệm | Class / Export | Method / Props dự kiến | Phụ thuộc được phép | Nguồn |
|---|---|---|---|---|---|---|
| `BE/.../designreview/domain/ReferenceImageStoragePort.java` | Domain port / `existing + proposed` | Hợp đồng lưu/đọc/xóa byte ảnh tham chiếu kèm metadata provider (tách khỏi `DataRetentionCleanupJob`) | `ReferenceImageStoragePort`, `StoredImageObject` | `store(...)`, `load(...)`, `deleteIfExists(...)` | Chỉ Java DTO chuẩn | `spec.md` §7 |
| `BE/.../designreview/infrastructure/DesignReviewImageStorageConfiguration.java` | Config / `proposed` | Đọc `app.design-review.image-storage=cloudinary\|local` (default `cloudinary`), khởi tạo cả 2 adapter và bind router | `DesignReviewImageStorageConfiguration` | `referenceImageStoragePort(...)` | `com.cloudinary.Cloudinary`, `HttpClient` | `spec.md` §7 |
| `BE/.../designreview/infrastructure/RoutingReferenceImageStorageAdapter.java` | Infra router / `proposed` | `store` dùng writer theo mode cấu hình; `load`/`deleteIfExists` route theo `storage_provider` của từng row | `RoutingReferenceImageStorageAdapter` | `store(...)`, `load(...)`, `deleteIfExists(...)` | `CloudinaryReferenceImageStorageAdapter`, `LocalStorageAdapter` | `spec.md` §7 |
| `BE/.../designreview/infrastructure/CloudinaryReferenceImageStorageAdapter.java` | Infra adapter / `proposed` | Pattern `002`/`003.3`: UUID `public_id`, `type=authenticated` (`ppswbs/design-requests`), verify MD5 `etag`, đọc qua signed URL, fail-closed `503` | `CloudinaryReferenceImageStorageAdapter` | `store(...)`, `load(...)`, `deleteIfExists(...)` | `Cloudinary`, `HttpClient`, `DesignReviewException` | `spec.md` §7 |
| `BE/.../designreview/infrastructure/LocalStorageAdapter.java` | Infra adapter / `existing + proposed` | Dev/test adapter (`app.design-review.image-storage=local`): lưu/đọc file UUID trên đĩa (`app.storage.local-dir`) qua `java.nio.file.Files` + canonicalization | `LocalStorageAdapter` | `store(...)`, `load(...)`, `deleteIfExists(...)` | `java.nio.file.Files` | `spec.md` §7 |
| `FE/.../designreview/api/designReviewApi.js` | API client / `existing + proposed` | Loại bỏ `/api/v1/clarification-images/*` và fallback JSON khi multipart lỗi; giữ `getDesignImage` | `designReviewApi` | `reviseCustomDesignRequest(...)`, `getDesignImage(imageReference)` | `http` client | OpenAPI contract |
| `FE/.../designreview/workspace/DesignDetailPage.jsx` | Page / `existing + proposed` | Bỏ cache `localStorage` `mland_clarify_images_*`; cho phép gỡ/thay ảnh cũ trong `CLARIFICATION_REQUIRED` ($\le 5$ ảnh đang gắn) | `DesignDetailPage` | `handleClarifySubmit(...)` | `designReviewApi` | `spec.md` §7 |

- **Luồng dữ liệu lưu/đọc ảnh (`PROPOSED`)**: `DesignRequestController` → `DesignAnalysisService` (validate MIME/size/blur, `ImageRateLimiter`, `consentVersion`; với `revise`: bắt buộc `If-Match-Version`, khóa row DR, check số ảnh giữ lại + ảnh mới $\le 5$) → **ngoài DB transaction**: `ReferenceImageStoragePort.store` (`RoutingReferenceImageStorageAdapter`) → **DB transaction ngắn**: lưu/hard-delete `DesignRequestImage` (kèm `storage_provider`, `provider_asset_id`, `provider_version`, `provider_format`). Nếu DB lỗi: compensation `deleteIfExists` ảnh mới; nếu DB commit: `afterCommit` `deleteIfExists` ảnh cũ bị gỡ. Khi xem ảnh: `DesignRequestController.getImage` → `getImageForViewer` (owner/Staff/Manager; khác trả `404`) → `ReferenceImageStoragePort.load(...)` → stream bytes kèm `Cache-Control: no-store`, `X-Content-Type-Options: nosniff`, `Content-Security-Policy: default-src 'none'; sandbox`.
