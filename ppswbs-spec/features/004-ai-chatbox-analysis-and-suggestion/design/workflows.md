# Workflow Design: Feature-004 Custom Design Request, Custom Manufacturing & GHTK Fulfillment

**Date created**: 2026-11-29
**Date updated**: 2026-12-10
**Author**: Phan Sơn
**Last updated by**: Phan Sơn

**Trạng thái thiết kế**: `WF-01–WF-10 approved 2026-11-29 v2; WF-11 email extension approved 2026-11-30 (xem approval.md); cập nhật lưu ảnh bền vững ở WF-01 approved 2026-12-10 (Tech Lead: Phan Sơn)`.

---

## Danh mục Workflow

| ID | Workflow | Trigger và Actor | Nguồn yêu cầu | Link Data Flow | Trạng thái |
|---|---|---|---|---|---|
| WF-01 | Tạo & Chỉnh sửa làm rõ yêu cầu thiết kế | Member gửi / phản hồi `CLARIFICATION_REQUIRED` | [spec.md](../spec.md) §3–§4 | `designreview` baseline | `existing` |
| WF-02 | Thẩm duyệt 3 options nguyên tử & Vòng lặp Báo giá Staff ↔ Manager | Staff gửi 3 options (Accept+giá+24–72h / Reject / Làm rõ) → Manager Approve (mở thanh toán) hoặc Reject (+ lý do quay về Staff) | [spec.md](../spec.md) §2, §2.1, §4 | `HumanReviewService` + `CustomOrderService` | `existing + approved (2026-11-29 v2)` |
| WF-03 | Xem chi tiết & Mở trang checkout CO | Member mở đơn `FULL_PAYMENT_PENDING` | [spec.md](../spec.md) §6.1 | `CustomOrderDetailPage` → `CustomOrderCheckoutPage` | `approved (2026-11-29)` |
| WF-04 | Tính phí vận chuyển GHTK cho đơn CO | Member chọn/đổi địa chỉ trên CO Checkout | [spec.md](../spec.md) §6.1 | Architecture §Flow 1 | `approved (2026-11-29)` |
| WF-05 | Khởi tạo thanh toán VNPay 100% & Ghi nhận kết quả | Member bấm Thanh toán; VNPay IPN/Return | [spec.md](../spec.md) §6.1 | Architecture §Flow 1 | `existing + approved (2026-11-29)` |
| WF-06 | Hủy đơn CO chủ động bởi Member | Member bấm Hủy đơn khi chưa thanh toán | [spec.md](../spec.md) §2.1, §6.1 | Architecture §Flow 2 | `approved (2026-11-29)` |
| WF-07 | Tự động hủy đơn CO quá hạn 24–72h | Scheduled job định kỳ + Lazy check | [spec.md](../spec.md) §6.1 | Architecture §Flow 2 | `approved (2026-11-29)` |
| WF-08 | Cập nhật tiến độ chế tác (Staff) | Staff chuyển `PAID` → `IN_PRODUCTION` → `READY_FOR_FULFILMENT` | [spec.md](../spec.md) §6.2 | Architecture §Flow 3 | `existing + approved (2026-11-29 v2)` |
| WF-09 | Đóng gói & Bàn giao bưu tá GHTK (Staff) | Staff bấm bàn giao trên `READY_FOR_FULFILMENT` | [spec.md](../spec.md) §6.2 | Architecture §Flow 3 | `existing + approved (2026-11-29)` |
| WF-10 | Bưu tá GHTK lấy hàng & giao thành công (Carrier) | `CARRIER` thao tác trên `/carrier/orders` | [spec.md](../spec.md) §6.2 | Architecture §Flow 3 | `existing + approved (2026-11-29)` |
| WF-11 | Email kết quả duyệt DR / báo giá cho Member | Staff `REJECTED` / `CLARIFICATION_REQUIRED`; Manager duyệt giá | [spec.md](../spec.md) §2.1, §9 (22–24) | Architecture §Email extension | `approved (2026-11-30)` |

---

## WF-01: Tạo & Chỉnh sửa làm rõ yêu cầu thiết kế (`existing + proposed image-storage delta 2026-12-10`)

- **Trigger & Actor**: Authenticated `MEMBER` từ `/design-requests/new` hoặc `/design-requests/:id`.
- **Preconditions**: Tài khoản `ACTIVE` và đã xác thực email (`emailVerified == true`; BE trả `403 EMAIL_NOT_VERIFIED` nếu chưa verify); ảnh đạt kiểm định chất lượng và có consent hợp lệ; sửa làm rõ yêu cầu `CLARIFICATION_REQUIRED` và `If-Match-Version`.
- **Các bước chính**:
  1. `DesignRequestController` xác thực UID, role `MEMBER` và `actor.emailVerified()`.
  2. `DesignAnalysisService` kiểm tra `Idempotency-Key` (submit), snapshot Feature-012 qua facade (nếu có); với `reviseCustomDesignRequest`: **bắt buộc `If-Match-Version`**; kiểm tra đầy đủ MIME/magic-bytes/size ($\le 5\text{MB}$)/dimension ($\le 4096\times 4096$)/blur check (`TOO_BLURRY`), `ImageRateLimiter` (3 lượt/5 phút) và `consentVersion` cho ảnh mới.
  3. **Ngoài DB transaction**: upload ảnh mới qua `ReferenceImageStoragePort.store(...)` (`RoutingReferenceImageStorageAdapter`: chế độ `cloudinary` mặc định theo pattern `002`/`003.3`, hoặc `local` khi cấu hình tường minh).
  4. **Trong DB transaction ngắn**: khóa row `DesignRequest` (`PESSIMISTIC_WRITE` / `@Version` khi `revise`), kiểm tra số ảnh giữ lại + ảnh mới $\le 5$, hard-delete các `DesignRequestImage` bị Member gỡ trong `clarify`, lưu `DesignRequestImage` mới (kèm `storage_provider`, `provider_asset_id`, `provider_version`, `provider_format`) và cập nhật `DesignRequest` (`NEED_REVIEW`) / `CustomDesignRequestRevision`. Không ghi `temporary_image_references` giả khi submit.
  5. Sau commit (`afterCommit`): gọi `ReferenceImageStoragePort.deleteIfExists(...)` best-effort cho các ảnh cũ bị Member gỡ trong `clarify`.
  6. Khi tải ảnh (`GET /api/v1/design-requests/images/{imageReference}`): `getImageForViewer` xác thực owner/Staff/Manager (người khác trả `404`), đọc từ `ReferenceImageStoragePort.load(...)` theo `storage_provider` và trả bytes kèm `Cache-Control: no-store`, `X-Content-Type-Options: nosniff`, `Content-Security-Policy: default-src 'none'; sandbox`.
- **Lỗi & Khôi phục**:
  - `TOO_BLURRY`, quá 5 ảnh đang gắn, thiếu `consentVersion`, `429 IMAGE_RATE_LIMITED`, hoặc `422 DESIGN_REFERENCE_INVALID` từ chối toàn bộ request/revision trước khi upload/lưu DB; `400`/`409` nếu thiếu hoặc stale `If-Match-Version`. FE không nuốt lỗi multipart để fallback sang JSON và không cache ảnh vào `localStorage`.
  - Khi `app.design-review.image-storage=cloudinary` (mặc định) mà thiếu credential hoặc Cloudinary lỗi runtime lúc upload/đọc: **fail-closed `503 IMAGE_STORAGE_UNAVAILABLE`** (không fallback đĩa local), DB không commit (hoặc rollback) và gọi compensation `deleteIfExists(...)` best-effort cho các ảnh mới upload trong cùng request/revision.
  - Bản ghi cũ bị mất byte (trước V225) hoặc ảnh bị hard-delete trả `404 IMAGE_NOT_FOUND` (FE hiển thị SVG fallback). FE không gọi `/api/v1/clarification-images/{requestId}`.

---

## WF-02: Thẩm duyệt 3 options nguyên tử & Vòng lặp Báo giá (`existing + approved (2026-11-29 v2)`)

- **Trigger & Actor**: Chỉ `STAFF` thực hiện 3 options tại `/design-review-requests/:id`; chỉ `MANAGER` thực hiện `Approve` hoặc `Reject` báo giá.
- **Preconditions**: Yêu cầu ở `NEED_REVIEW` (khi Staff xử lý) hoặc `QUOTE_PENDING` (khi Manager duyệt/từ chối). Không cho phép `MANAGER` tự báo giá + tự duyệt. Sau khi Manager đã `Approve` (hoặc Staff `REJECTED`), vòng lặp bị khóa vĩnh viễn.
- **Các bước chính**:
  1. Trên `/design-review-requests/:id`, **Staff** thấy Giá ước tính công thức (từ Feature-012 `estimatedPrice`, hoặc *"Chưa có giá công thức"* nếu chỉ text/ảnh) và lý do Manager trả về trước đó (nếu có).
  2. Staff chọn 1 trong 3 options qua 1 lệnh nguyên tử `POST /api/v1/design-review-requests/{id}/decisions`:
     - `CLARIFICATION_REQUIRED` + lý do bắt buộc → Member nhận *"Cần làm rõ hơn"* và trả lời ngay tại đơn để quay lại `NEED_REVIEW`.
     - `REJECTED` + lý do bắt buộc → Kết thúc yêu cầu (`REJECTED`), Member nhận lý do từ chối.
     - `ACCEPTED` + `quotedAmount` + `quoteValidityHours` (`24–72h`) → Trong cùng 1 transaction, lưu `CustomOrderQuote(gen = N, QUOTE_PENDING)` gắn `designRequestId` (**`customOrderId = null`**, chưa tạo `CustomOrder`), giữ `DesignRequest.reviewStatus = QUOTE_PENDING` (**Member vẫn chỉ thấy `DR` ở trạng thái `"Đang xử lý"`**, không thấy giá nháp).
  3. **Manager** xem Giá ước tính công thức + giá/thời lượng Staff đề xuất:
     - **Approve** (`POST /api/v1/custom-design-requests/{id}/quote/approve`): tính `expiresAt = now + quoteValidityHours`, cập nhật `CustomOrderQuote.status = QUOTE_READY`, chuyển `DesignRequest.reviewStatus = ACCEPTED`, **tạo mới `CustomOrder` (`CO-xxxx`, `FULL_PAYMENT_PENDING`)** gắn `customOrderId` vào quote, khóa vòng lặp và gửi email cho Member. Lúc này Member thấy `CO` mới với giá duyệt + hạn thanh toán.
     - **Reject** (`POST /api/v1/custom-design-requests/{id}/quote/reject` với `managerReason` bắt buộc): đánh dấu `CustomOrderQuote(gen = N).status = REJECTED_BY_MANAGER`, trả `DesignRequest.reviewStatus = NEED_REVIEW` (chưa hề có `CO`). Staff mở lại có đủ 3 options như bước 2 (`gen = N + 1`).
- **Lỗi & Khôi phục**: `MANAGER` gọi `/decisions` hoặc `STAFF` gọi `/quotes/approve|reject` bị chặn `403`. Reject của Manager thiếu `managerReason` trả `400`. Bất kỳ thao tác nào sau khi Manager đã Approve trả `409 CUSTOM_ORDER_QUOTE_LOCKED` / `409 QUOTE_ALREADY_DECIDED`.

---

## WF-03 & WF-04: Mở CO Checkout & Tính phí vận chuyển GHTK (`approved`)

- **Trigger & Actor**: Owning `MEMBER` mở `/account/my-custom-orders/:id/checkout` hoặc đổi địa chỉ nhận hàng.
- **Preconditions**: Tài khoản `ACTIVE`, là chủ sở hữu đơn CO, đơn ở trạng thái `FULL_PAYMENT_PENDING`.
- **Related architecture data flow**: [Architecture §Flow 1](architecture.md#1-tính-phí-ship--thanh-toán-vnpay-từ-trang-co-checkout-wf-04-wf-05).
1. `CustomOrderCheckoutPage` tải chi tiết đơn (`GET /api/v1/members/me/custom-orders/{id}`) và danh sách địa chỉ từ Sổ địa chỉ FE-001 (`useMemberAddresses`), tự động chọn địa chỉ `isDefault = true`.
2. Nếu đơn đã quá hạn `expiresAt`, BE (lazy check) tự chuyển đơn sang `CANCELLED` và trả `422`, UI hiển thị trạng thái đã hủy.
3. Với địa chỉ đã chọn (`addressId`), FE gọi `POST /api/v1/members/me/custom-orders/{id}/shipping-quote`.
4. `MemberCustomOrderController.quoteShipping` gọi `CustomOrderService.calculateShippingQuote` (không mở DB transaction khi gọi HTTP GHTK).
5. Service lấy `MemberAddressSnapshot` từ `AccountFacade.findShippingAddressById`, gọi `GhtkFeeQuotePort.calculateFee` (xuất phát từ `ghtk.quote.*`, trọng lượng 50g, giá trị = `quotedAmount`).
6. Lưu `CustomOrderShippingQuote` với TTL 15 phút và digest ràng buộc `(customOrderId, addressSnapshot, quotedAmount)` rồi trả `shippingQuoteId`, `shippingFee`, `quotedAmount`, `totalPayableAmount`.

### Failure, recovery, and integrity (WF-04)
1. Nếu GHTK không hỗ trợ địa chỉ (`deliveryAvailable = false`): trả `200` với `deliveryAvailable = false` (hoặc `422`), vô hiệu hóa nút Thanh toán và hướng dẫn Member chọn/thêm địa chỉ khác.
2. Nếu GHTK timeout/lỗi kết nối: fail-closed `503`, giữ nguyên địa chỉ đang chọn và cho phép bấm Thử lại.
3. Nếu Member chưa có địa chỉ nào: hiển thị `AddressModal` ngay tại trang checkout để tạo địa chỉ mới (lưu vào FE-001) rồi tự động tính lại phí GHTK.

---

## WF-05: Khởi tạo thanh toán VNPay 100% & Ghi nhận kết quả (`existing + approved`)

- **Trigger & Actor**: Owning `MEMBER` bấm `"Thanh toán VNPay"` trên `CustomOrderCheckoutPage`; sau đó VNPay IPN/Return callback tới `CustomOrderPaymentHandler`.
- **Preconditions**: Đơn ở `FULL_PAYMENT_PENDING`, `now < quote.expiresAt`, có `addressId` và `shippingQuoteId` còn hạn (15 phút) khớp địa chỉ.
1. FE gọi `POST /api/v1/members/me/custom-orders/{id}/payment` kèm `Idempotency-Key` và `{ addressId, shippingQuoteId }`.
2. `CustomOrderService.startFullPayment` kiểm tra lazy expiry; nếu hết hạn 24–72h → chuyển `CANCELLED` và trả `422`.
3. Kiểm tra `CustomOrderShippingQuote` khớp `customOrderId`, `addressId`, còn hạn 15 phút và chưa bị sửa địa chỉ.
4. Tính `vnp_ExpireDate = min(now + 10m, quote.expiresAt)`, đăng ký `PaymentOwnerRegistry` (`CUSTOM_ORDER_FULL_PAYMENT`, `amount = quotedAmount + shippingFee`), lưu `CustomOrderPaymentContext` kèm `addressSnapshotJson` + `shippingFeeVnd`, gọi `vnpayAdapter.createRetailPaymentUrl` và trả `paymentUrl`.
5. Khi VNPay trả kết quả thành công, `CustomOrderPaymentHandler` gọi `CustomOrderService.applyVerifiedFullPayment`: xác minh `amountVnd == quotedAmount + context.shippingFeeVnd`, `quote` còn hạn và đơn chưa thanh toán/hủy → cập nhật `CustomOrder` sang `PAID` (`productionStatus = PENDING`) và **đóng băng vĩnh viễn** `shippingAddress`, `recipientName`, `recipientPhone`, `provinceName`, `districtName`, `wardName`, `shippingFeeVnd` từ `context` vào `CustomOrder`, gửi email xác nhận.

### Failure, recovery, and integrity (WF-05)
1. Nếu khách đóng tab VNPay hoặc quá 10 phút attempt: attempt thành `EXPIRED`, đơn vẫn ở `FULL_PAYMENT_PENDING`; nếu `now < quote.expiresAt`, khách quay lại checkout chọn lại địa chỉ (tính lại `shippingQuoteId`) và tạo attempt mới.
2. Nếu VNPay trả callback muộn khi đơn đã `CANCELLED` hoặc sai số tiền: `CustomOrderPaymentContext` ghi nhận `REVIEW_REQUIRED` để xử lý đối soát thủ công, không chuyển đơn sang `PAID`.
3. Trùng `Idempotency-Key` khi khởi tạo thanh toán trả lại đúng payment attempt đã tạo.

---

## WF-06 & WF-07: Hủy chủ động & Tự động hủy quá hạn 24–72h (`approved`)

- **Trigger & Actor**:
  - `WF-06`: Owning `MEMBER` bấm `"Hủy đơn hàng"` trên chi tiết hoặc checkout CO.
  - `WF-07`: `CustomOrderExpiryScheduler.sweepExpiredOrders()` chạy định kỳ (hoặc lazy check trên `WF-03`/`WF-04`/`WF-05`/`WF-06`).
- **Preconditions**: Đơn ở trạng thái `FULL_PAYMENT_PENDING` (chưa thanh toán thành công).
1. Trong cùng transaction, khóa/cập nhật `CustomOrder` và `CustomOrderQuote`: kiểm tra nếu đã `PAID` trở lên thì từ chối `409` (với `WF-06`).
2. Chuyển `CustomOrder.status = CANCELLED`, `cancelledAt = now`, `cancellationReason` (`MEMBER_CANCELLED` hoặc `QUOTE_EXPIRED_AUTO_CANCEL`), và `CustomOrderQuote.status = CANCELLED`.
3. Đóng các payment attempt `INITIATED` còn treo (nếu có) hoặc chặn callback muộn sang `REVIEW_REQUIRED`.
- **Lỗi & Khôi phục**: Thao tác hủy lặp lại (idempotent) trên đơn đã `CANCELLED` trả `200` với trạng thái hiện tại; nếu đơn vừa thanh toán thành công trước đó vài mili-giây, trả `409 ORDER_ALREADY_PAID`.

---

## WF-08 & WF-09: Chế tác & Bàn giao GHTK phía Staff (`existing + approved`)

- **Trigger & Actor**: Active `STAFF` hoặc `MANAGER` tại `/staff/custom-orders`.
- **Preconditions**: Đơn đã thanh toán (`PAID`). Đường dẫn API chuẩn `/api/v1/staff/custom-orders/*`.
1. `PATCH /api/v1/staff/custom-orders/{id}/status`: chuyển tuần tự `PAID` (`Chuẩn bị gia công`) → `IN_PRODUCTION` (`Đang gia công`) → `READY_FOR_FULFILMENT` (`Sẵn sàng giao hàng`).
2. Khi chuyển sang `READY_FOR_FULFILMENT`, `CustomOrderShipmentService.createShipmentForOrder` tạo 1 bản ghi `custom_order_shipments` trạng thái `PREPARING` (mã `S...`, copy snapshot người nhận + `shippingFeeVnd` từ `CustomOrder`, **`readyAt = null`**) và ghi dòng đầu vào `custom_order_shipment_status_history(PREPARING)`.
3. Staff đóng gói xong, bấm `"Đóng gói xong & Bàn giao bưu tá GHTK"` (`POST /api/v1/staff/custom-orders/{id}/shipment/transitions`) → `CustomOrderShipmentService.staffAdvanceToReadyForCarrier` kiểm tra trạng thái `PREPARING`, cập nhật `shipment.status = READY_FOR_CARRIER`, **`readyAt = now`**, ghi `custom_order_shipment_status_history(READY_FOR_CARRIER)`, và đồng bộ `CustomOrder.status = READY_FOR_CARRIER`, `fulfilmentStatus = READY_FOR_CARRIER`.
- **Lỗi & Khôi phục**: Mọi yêu cầu từ Staff cố chuyển tiếp sang `DELIVERING` hoặc `CLOSED` bị BE từ chối với `409 CUSTOM_ORDER_STATUS_CONFLICT`.

---

## WF-10: Bưu tá GHTK lấy hàng & giao thành công (`existing + approved`)

- **Trigger & Actor**: Active `CARRIER` (`ghtk.test@mland.vn`) trên `/carrier/orders` gọi `GET/POST /api/v1/carrier/shipments`.
- **Preconditions**: Vận đơn `CUST_SHIP_{id}` ở trạng thái `READY_FOR_CARRIER` (khi bấm `PICKED_UP`) hoặc `HANDED_TO_CARRIER` (khi bấm `DELIVERED`), khớp `expectedVersion`.
1. `CarrierShipmentService` định tuyến `CUST_SHIP_*` sang `CustomOrderShipmentService` qua `CustomShipmentCarrierPort`, khóa pessimistic row bằng `lockById`.
2. Action `PICKED_UP`: chuyển `shipment.status = HANDED_TO_CARRIER`, `pickedUpAt = now`, ghi `custom_order_shipment_status_history(HANDED_TO_CARRIER)`, cập nhật `CustomOrder.status = DELIVERING`, `fulfilmentStatus = HANDED_TO_CARRIER`.
3. Action `DELIVERED`: chuyển `shipment.status = DELIVERED`, `deliveredAt = now`, ghi `custom_order_shipment_status_history(DELIVERED)`, cập nhật `CustomOrder.status = CLOSED`, `fulfilmentStatus = DELIVERED`.
- **Lỗi & Khôi phục**: Stale `expectedVersion` trả `409` buộc tải lại danh sách; nhảy cóc từ `PREPARING` sang `PICKED_UP` bị từ chối `409`.

---

## WF-11: Email kết quả duyệt DR / báo giá (`approved 2026-11-30`)

- **Trigger**: Staff chốt `REJECTED` hoặc `CLARIFICATION_REQUIRED`, hoặc Manager duyệt báo giá và tạo CO. Manager trả báo giá về Staff không kích hoạt email cho Member.
- **Trong cùng transaction nghiệp vụ**: FE-004 lấy email tài khoản của Member sở hữu DR; tạo một intent FE-007 với event reference ổn định theo từng quyết định Staff hoặc báo giá được Manager duyệt. Snapshot Staff chỉ có lý do Member được phép xem và liên kết DR; snapshot Manager chỉ có giá chế tác đã duyệt, `expiresAt` và liên kết CO cần đăng nhập. Không dùng email địa chỉ giao hàng, giá nháp, lý do nội bộ hoặc payload thanh toán.
- **Sau commit**: FE-007 xử lý yêu cầu bền vững bằng template tương ứng. Rollback không để lại yêu cầu gửi. Cùng một quyết định được gọi lại không tạo email gốc thứ hai; một lần yêu cầu làm rõ mới trong vòng duyệt sau có event reference mới.
- **Lỗi/khôi phục**: Thiếu email hoặc template tạo operational failure an toàn, không đảo ngược quyết định Staff/Manager. Lỗi SMTP xác định được dùng tối đa ba lần gửi theo FE-007; kết quả không chắc chắn không tự retry. Email duyệt giá đã xếp hàng không có nhánh hủy gửi riêng nếu CO sau đó hết hạn/hủy.
