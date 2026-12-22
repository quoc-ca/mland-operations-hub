# Feature-004 — Custom Design Request and Human Review

Date created: 2026-11-20
Date updated: 2026-12-14
Author: Ngô Tiến Đạt
Last updated by: Ngô Tiến Đạt

Status: `2026-11-29 v2 baseline APPROVED FOR IMPLEMENTATION (T001–T035); 2026-11-30 email extension APPROVED FOR IMPLEMENTATION (T036–T038) & v2.1 Gate/UX (T039–T042 — Tech Lead: Phan Sơn; see approval.md); 2026-12-10 v2.2 Persistent Image Storage & Clarification Validation APPROVED FOR IMPLEMENTATION (T043–T046 — Tech Lead: Phan Sơn; see approval.md); 2026-12-12 v2.3 Inner-City Delivery & Pickup Policy Redesign RATIFIED (T047–T052)`

## 1. Purpose and boundary

Feature-004 lets an authenticated, active Member submit and follow a custom
manufacturing design request. The request may contain a text description, up to
five reference images, and/or an immutable snapshot of a Member-owned
Feature-012 configured design.

Guest users may see the feature entry point, its explanation and a sign-in CTA.
They must not create, upload, track, revise, or read a private design request.
When a Guest attempts a protected action, the frontend shows the sign-in flow
and preserves a safe return route; the backend remains the final authority.

Feature-004 performs human review and quote handoff. It does not use AI to
assess images, decide feasibility, set a price, approve a request, or reject a
request. It does not own Feature-012 validation, workshop booking, payment
settlement, production, or fulfilment.

Before a Member uploads or submits any reference image, the system must record
affirmative, versioned consent (`consentVersion = '2026-12-10-v2'` `[PROPOSED 2026-12-10]`)
for persistent storage (5-year manufacturing-history retention) and sharing the
image with authorized Staff/Manager reviewers. The consent message describes human
design-request review and manufacturing-history retention only and must not claim
that an AI provider analyzes the image. Without consent, the image cannot be stored
or submitted.

## Clarifications

### Session 2026-12-14 (Scoped Staff & Manager Notification on Payment / In-Production)

- Q: Quy tắc chỉ gửi email `CUSTOM_ORDER_IN_PRODUCTION_ALERT` cho Staff và Manager đã từng tương tác với đơn (không tính chat Feature 013) nên áp dụng cho sự kiện nào? → A: **Áp dụng thống nhất cho cả hai sự kiện**: khi khách thanh toán đủ (`full payment`) và khi đơn chuyển trạng thái sang `IN_PRODUCTION`.
- Q: Nếu toàn bộ Staff và Manager từng tương tác với yêu cầu/đơn chế tác đó đều đã bị vô hiệu hóa tài khoản (`inactive`), thiếu email, hoặc đơn cũ không có dữ liệu nhân sự tương tác thì hệ thống xử lý thế nào? → A: **Lọc bỏ tài khoản `inactive`/thiếu email; nếu danh sách người nhận cuối cùng rỗng thì fallback gửi tới toàn bộ Manager đang `active` có email hợp lệ để đảm bảo đơn đã thanh toán luôn có quản lý tiếp nhận.**

### Session 2026-12-10 (`PROPOSED` — Persistent Reference Image Storage & Clarification Validation)

- Q: Ảnh tham chiếu (`design_request_images`) được lưu bền vững ở đâu và chọn chế độ lưu trữ thế nào? → A: **Áp dụng pattern của Feature `002`/`003.3` kết hợp property tường minh `app.design-review.image-storage=cloudinary|local` (mặc định `cloudinary`): dùng `CloudinaryReferenceImageStorageAdapter` (`type=authenticated`, folder riêng `ppswbs/design-requests`, `public_id` dùng UUID `<folder>/<uuid>` không nhúng tên file user); chế độ `local` (`java.nio.file.Files` tại `app.storage.local-dir`) chỉ bật chủ động ở dev/test. Đọc/xóa qua router giữ cả 2 adapter và điều phối theo `storage_provider` của từng row.**
- Q: Khi ở chế độ `cloudinary` (mặc định) mà thiếu `CLOUDINARY_*` hoặc Cloudinary lỗi runtime thì xử lý thế nào? → A: **Fail-closed (`503 IMAGE_STORAGE_UNAVAILABLE`)**, không tự fallback xuống ổ đĩa local. Upload/xóa Cloudinary thực hiện **ngoài DB transaction** (tương tự `003.3`): validate + blur check xong mới upload Cloudinary rồi mới mở DB transaction ngắn lưu DB; nếu DB lỗi thì gọi xóa compensation best-effort các ảnh vừa upload.
- Q: Quy tắc thay/xóa ảnh cũ, giới hạn số lượng và chống race condition khi khách hàng `clarify` (revision)? → A: **Khi `CLARIFICATION_REQUIRED`, Member thấy ảnh hiện có và có thể gỡ ảnh cũ / thêm ảnh mới miễn tổng số ảnh đang gắn $\le 5$. Ảnh bị gỡ được hard-delete khỏi `design_request_images` trong DB và xóa file trên Cloudinary/disk sau khi DB commit (`afterCommit`). Bắt buộc gửi `If-Match-Version` khi `revise` và khóa row `DesignRequest` (`PESSIMISTIC_WRITE` hoặc `@Version`) trước khi đếm ảnh.**
- Q: Kiểm định ảnh, rate limit và consent khi `clarify` có ảnh mới? → A: **Áp dụng đầy đủ 3 lớp như lúc tạo mới: (1) MIME/magic-bytes/size $\le 5\text{MB}$/dimension $\le 4096\times 4096$/blur check (`TOO_BLURRY`), (2) `ImageRateLimiter` (3 lượt/5 phút), (3) `consentVersion` (bắt buộc nếu DR chưa có consent hợp lệ với bản consent mới). Không nuốt exception; lỗi ảnh reject toàn bộ revision trước khi lưu DB.**
- Q: Chính sách retention cho `design_request_images` và wording consent là gì? → A: **Retention 5 năm gắn theo `design_request` (tương tự `003.3`; chưa triển khai cron xóa 5 năm trong bản vá này). Sửa wording consent ở `spec.md §1` (bỏ `"temporary storage"`, nêu rõ lưu phục vụ thẩm duyệt & lịch sử chế tác 5 năm, tăng `consentVersion`). Ngừng ghi `temporary_image_references` giả lúc submit và tách `ReferenceImageStoragePort` khỏi `DataRetentionCleanupJob`.**
- Q: Xử lý lỗi FE và lời gọi orphan `/api/v1/clarification-images/{requestId}` ở FE như thế nào? → A: **Loại bỏ hoàn toàn `/api/v1/clarification-images/{requestId}`, xóa cơ chế tự fallback JSON khi multipart lỗi trong `designReviewApi.js` (có ảnh → trả thẳng `422`/`503`/`409` ra UI), và xóa lưu/đọc `localStorage` `mland_clarify_images_*`; đồng bộ OpenAPI khớp controller BE (`images`/`image`, `designVersion`, `clarificationResponse`, `If-Match-Version`).**
- Q: Schema `design_request_images` có bổ sung metadata provider không? → A: **Có — bổ sung `storage_provider` (`CLOUDINARY` | `LOCAL_DISK`, default `LOCAL_DISK` cho dữ liệu cũ), `provider_asset_id`, `provider_version`, `provider_format` qua migration append-only mới (`V225`; `storage_path` đã có từ `V191`).**

### Session 2026-11-30

- Q: Email Manager duyệt báo giá cần hiển thị gì? → A: Gửi email cho Member có giá chế tác đã duyệt, hạn thanh toán và liên kết đến CO; phí GHTK được tính khi checkout.
- Q: Email duyệt giá còn chờ gửi khi đơn đã hết hạn hoặc bị hủy được xử lý thế nào? → A: Không thêm xử lý gửi trễ riêng trong phạm vi này; email ghi hạn thanh toán cố định để Member nhận biết hiệu lực.
- Q: Khi nào gửi email và email Staff từ chối/yêu cầu làm rõ có ghi lý do không? → A: Gửi cho Member khi Manager duyệt, Staff từ chối hoặc Staff yêu cầu làm rõ; hai email Staff ghi lý do đã được phép hiển thị cho Member. Một lần gửi đầu và tối đa hai lần retry khi xác định gửi thất bại.
- Q: Có nhắc trước hạn và phiên VNPay chưa xác nhận thành công có tính là chưa thanh toán không? → A: Quyết định ban đầu là nhắc một lần lúc còn 5 giờ nếu CO chưa thanh toán hoặc hủy; **đã được thay thế bởi quyết định bỏ hẳn email nhắc dưới đây**.
- Q: Có tiếp tục gửi email nhắc thanh toán trước hạn không? → A: Bỏ hẳn email nhắc thanh toán; chỉ giữ email Manager duyệt báo giá, Staff từ chối DR và Staff yêu cầu làm rõ DR.

### Session 2026-11-29

- Q: Quy trình báo giá, hủy đơn và quá hạn 24–72h hoạt động thế nào? *(Ghi chú: phần 1 lần đã được cập nhật lại bởi Session 2026-11-29 v2 bên dưới)* → A: Bỏ hoàn toàn chức năng yêu cầu báo giá mới (`request-new-quote`) từ phía Member. Quá hạn 24–72h (`expiresAt`), hệ thống tự động hủy sang `CANCELLED` (terminal) bằng cả scheduled job định kỳ lẫn kiểm tra lazy khi xem/checkout/thanh toán/hủy.
- Q: Trang thanh toán, địa chỉ nhận hàng, phương thức nhận và phí vận chuyển của đơn CO được xử lý ra sao? → A: Đơn CO có trang checkout riêng (không gộp vào `/member/checkout` của Feature 008), chỉ giao qua GHTK và chỉ thanh toán VNPay online 100% (không nhận tại shop, không tiền mặt tại quầy). Giao diện chọn/tạo địa chỉ theo mẫu Feature 008 (Sổ địa chỉ FE-001), mặc định chọn sẵn địa chỉ `default`; tái sử dụng GHTK fee adapter của Feature 008 (xuất phát từ xưởng trung tâm HN `ghtk.quote.*`, 50g/nhẫn, giá trị đơn = `quotedAmount`, fail-closed); tổng VNPay = `quotedAmount + shippingFee`. Snapshot địa chỉ và phí ship đóng băng khi tạo payment attempt; retry attempt trong hạn 24–72h được chọn lại địa chỉ, sau khi thanh toán thành công không thể sửa.
- Q: GHTK nhìn thấy đơn CO lúc nào và luồng trạng thái phía Staff tách ra sao? *(Ghi chú: nhãn `PAID` đã được chuẩn hóa thành `Chuẩn bị gia công` ở Session 2026-11-29 v2 bên dưới)* → A: Giữ 2 màn hình Staff riêng (`/staff/custom-orders` và `/staff/retail-orders`), dùng chung cổng GHTK (`/carrier/orders`). GHTK thấy đơn ngay khi Staff chuyển sang `READY_FOR_FULFILMENT` ở tab `Đã tiếp nhận` (`PREPARING`), nhưng `readyAt` chỉ ghi nhận khi Staff bấm bàn giao `READY_FOR_CARRIER` (bỏ gán cứng `readyAt = createdAt`). Bổ sung bảng lịch sử append-only `custom_order_shipment_status_history` và backfill cho đơn cũ trước `V206`.
- Q: Đường dẫn API quản lý đơn CO của Staff theo chuẩn nào? → A: Giữ chuẩn Spec 004 (`/api/v1/staff/custom-orders/*`); code BE/FE/tests sẽ được cập nhật đổi theo spec.

### Session 2026-11-29 (v2 — Vòng lặp Thẩm duyệt/Báo giá, DR→CO lúc Manager duyệt, Giá công thức, Góc nhìn 1 đơn Member & Nhãn hậu thanh toán)

- Q: Khi Staff Accept + báo giá và Manager Reject báo giá thì quy trình và trạng thái phía Member hoạt động thế nào? → A: Hợp nhất Staff `Accept + nhập giá + thời lượng hiệu lực (24–72h)` thành 1 lệnh nguyên tử chuyển `DR` sang nội bộ `QUOTE_PENDING` (chưa thành `ACCEPTED` và **chưa tạo `CO`**). Manager **chỉ** phê duyệt (`Approve` tại `/custom-design-requests/{id}/quote/approve`, lúc này mới tạo mới **`CustomOrder` (`CO-xxxx`, `FULL_PAYMENT_PENDING`)**, tính `expiresAt = approvedAt + quoteValidityHours` và chốt `DR = ACCEPTED`) hoặc **Reject (+ lý do bắt buộc)** để xoay vòng `DR` về lại cho Staff đủ **3 options** (`Accept + giá`, `Reject + lý do`, `Yêu cầu làm rõ + lý do`). Trong toàn bộ thời gian `DR` còn ở `NEED_REVIEW` / `QUOTE_PENDING` / xoay vòng nội bộ, **Member luôn chỉ thấy `"Đang xử lý"`** (ẩn giá nháp và lý do trả về nội bộ).
- Q: Có thống nhất `DR` và `CO` phía Member như thế nào để không phát sinh `CO` ma? → A: Trước khi Manager duyệt giá, mọi thứ chỉ tồn tại dưới dạng `DR` (`CustomOrderQuote` gắn theo `design_request_id`, `custom_order_id = null`). Chỉ khi Manager Approve mới chuyển `DR` thành `CO` mới. Phía Member trên `/account/my-custom-orders` gọi cả danh sách `DR` và `CO` gộp vào **1 màn hình thống nhất** (tự ẩn `DR` đã lên `CO` để không trùng dòng).
- Q: Giá ước tính công thức gợi ý lấy từ đâu và hiển thị cho ai? → A: Cả **Staff và Manager** đều phải thấy giá ước tính công thức tham khảo từ Feature-012 (`RingDesign.estimatedPrice` & `difficultyScore` snapshot qua facade, đồng thời sửa bug `0 đ` trong modal chi tiết 3D). Đơn chỉ có text/ảnh tự do (không đính kèm mẫu 3D) hiển thị `"Chưa có giá công thức (không đính kèm mẫu 3D)"`.
- Q: Phân quyền Staff vs. Manager và giao diện phía Member? → A: Tách bạch vai trò: chỉ `STAFF` thực hiện 3 options thẩm duyệt/gửi báo giá; chỉ `MANAGER` thực hiện `Approve` hoặc `Reject` báo giá (bỏ cơ chế Manager tự duyệt báo giá mình nhập). Phía Member hợp nhất thành **1 danh sách & 1 vòng đời đơn thống nhất** (bỏ chia 2 tab rời rạc *Yêu cầu thiết kế* vs. *Đơn gia công*): trả lời làm rõ ngay tại đơn khi `Cần làm rõ hơn`; hủy trực tiếp hoặc vào trang checkout GHTK+VNPay riêng khi đã được duyệt giá.
- Q: Nhãn 6 trạng thái sau thanh toán? → A: **`Chuẩn bị gia công`** (`PAID`) → **`Đang gia công`** (`IN_PRODUCTION`) → **`Sẵn sàng giao hàng`** (`READY_FOR_FULFILMENT`) → **`Chờ GHTK lấy hàng`** (`READY_FOR_CARRIER`) → **`Đã giao GHTK`** (`DELIVERING`) → **`Hoàn thành`** (`CLOSED`).

## 2. Actors and permissions

| Capability | Guest | Member | Staff | Manager | Admin | Carrier |
|---|---|---|---|---|---|---|
| See feature entry/description | Allow | Allow | Allow | Allow | Allow | Deny |
| Start custom request | Deny; prompt sign-in | Allow for own account | Deny as customer | Deny as customer | Deny | Deny |
| Upload/read request images | Deny | Own request only | Authorized review projection | Authorized review projection | Technical projection only | Deny |
| View own request/status/feedback | Deny | Own requests only | Review scope | Review scope | Full view (Admin oversight) | Deny |
| Submit revision after clarification | Deny | Own request only | Deny | Deny | Deny | Deny |
| Review request (3 options: Accept+quote, Reject, Clarify) | Deny | Deny | Allow (only STAFF) | Deny (reviews submitted quote only) | Deny | Deny |
| Write decision explanation | Deny | Deny | Mandatory for REJECTED & CLARIFICATION_REQUIRED; optional note on ACCEPTED+quote | Mandatory for Quote REJECT (loops back to Staff) | Deny | Deny |
| Prepare/approve/reject quote | Deny | View `"Đang xử lý"` while pending; view approved price & pay/cancel only after Manager approval | Prepare quote atomically on Accept (`24–72h` validity duration); resubmit if Manager rejects | Approve business quote (`QUOTE_READY`) or Reject + mandatory reason (loops back to Staff) | Deny | Deny |
| View Feature-012 advisory formula estimate | Deny | Optional at submission | Allow (`estimatedPrice` & `difficultyScore` when 3D attached) | Allow (`estimatedPrice` & `difficultyScore` when 3D attached) | Technical view | Deny |
| Pay or cancel approved custom order | Deny | Own order: choose `SHOP_DELIVERY` (verified inner-city address + delivery window, 30,000đ) or `PICKUP` (branch selection, 0đ), pay 100% via VNPay (10-min attempt within 24–72h) or cancel (`CANCELLED`); no GHTK | Deny | Deny | Deny | Deny |
| Pack & advance custom shipment | Deny | `SHOP_DELIVERY`: switch to store `PICKUP` before first attempt (`SWITCHED_TO_PICKUP`) | `SHOP_DELIVERY` (branch-scoped via `activeLocationIds`): Pack (`AWAITING_SHIPPER`), Take/Assign (`SCHEDULING`), Schedule/Reschedule (`SCHEDULED`), Depart (`OUT_FOR_DELIVERY`), Complete/Fail/Inspection-Failed (`DELIVERED`/`RETURNING`), Confirm `RETURNED` -> `READY_FOR_PICKUP`; `PICKUP`: Mark `READY_FOR_PICKUP` -> `PICKED_UP` | Confirm manual VNPay refund (`REFUNDED`) on `PENDING` refund requests; oversee branch operations (branch-scoped via `activeLocationIds`); may NOT act as shipper | Deny | Retired in `V237` (2026-12-13); legacy `GHTK` custom orders removed in `V238` |

All Member actions require Firebase identity, an active Mland Member account,
**verified email (`emailVerified == true` — server returns `403 EMAIL_NOT_VERIFIED` when unverified; FE keeps pages viewable and blocks action initiation with a verification-required notification)**,
resource ownership and current request/version state. Client-supplied role, owner, status, quote, or
reviewer fields are ignored.

### 2.1 Access and state rules (2026-11-26)

Approved in session by Hồ Hoàng Quốc and Feature owner Ngô Tiến Đạt on 2026-11-26 for implementation:

- **Quote read:** only the request owner, Staff and Manager may read a request's quote. Everyone else, Admin included, receives `404`, whether or not a quote exists. The owner receives `204` while no quote exists.
- **Feature-012 reference:** submission and clarification revision accept a design reference only when the design belongs to the current Member and its latest version is not `ARCHIVED`. A missing, foreign, legacy Guest or archived design is refused with `422 DESIGN_REFERENCE_INVALID`, the same answer for each case, and nothing is saved.
- **Quote lock & Internal Review–Quote Loop Rule (Updated 2026-11-29 v2):**
  - Quoting follows a **two-role internal control loop prior to Member release**: only `STAFF` executes the 3 review choices (`ACCEPTED` + `quotedAmount` + `quoteValidityHours` 24–72h in one atomic command → `QUOTE_PENDING`, or `REJECTED + reason`, or `CLARIFICATION_REQUIRED + reason`). `MANAGER` never self-quotes/self-approves and exclusively either **Approves** or **Rejects (with mandatory reason)** Staff's submitted quote.
  - While `MANAGER` rejects a quote (`CustomOrderQuote.status = REJECTED_BY_MANAGER`), **no `CustomOrder` exists yet**; `DesignRequest` returns to Staff `NEED_REVIEW` (with the Manager's rejection reason visible to Staff) and all 3 Staff options become available again (`quoteGeneration` increments `1 -> 2 -> ...`).
  - Only when `MANAGER` **Approves** does `DesignRequest.reviewStatus` become `ACCEPTED`, **`CustomOrder` (`CO-xxxx`, `FULL_PAYMENT_PENDING`) is newly created** and linked to that quote, and `quote.expiresAt = approvedAt + quoteValidityHours` (`24–72h`). From that approval onward (or once `PAID`, `IN_PRODUCTION`, `READY_FOR_FULFILMENT`, `READY_FOR_CARRIER`, `DELIVERING`, `CLOSED`, `REJECTED`, or `CANCELLED`), creating, updating, approving, or re-requesting a quote is permanently locked (`409 CUSTOM_ORDER_QUOTE_LOCKED`). Approval/rejection applies only to the latest pending quote of that request; an older or non-pending quote returns `409 QUOTE_ALREADY_DECIDED`.
- **Member Unified View & Information Hiding ("Đang xử lý") (Updated 2026-11-29 v2):**
  - The Member tracks requests and orders seamlessly on **one unified view** at `/account/my-custom-orders` (removing the split `Đơn hàng` / `Yêu cầu thiết kế` tabs). Frontend queries both `DR` (`GET /api/v1/design-requests`) and `CO` (`GET /api/v1/members/me/custom-orders`), suppressing any `DR` that has converted into a `CO` so the Member sees 1 continuous item per submission.
  - Throughout `NEED_REVIEW`, internal `QUOTE_PENDING`, and any `REJECTED_BY_MANAGER` return loops, the Member `DR` projection exposes **only `"Đang xử lý"` (`PROCESSING`)** — omitting `quotedAmount`, `quoteReference`, and internal Manager rejection notes. The Member only sees outcome states: `"Cần làm rõ hơn"` (`CLARIFICATION_REQUIRED`, with inline reply + resubmit on the same `DR`), `"Bị từ chối"` (`REJECTED` by Staff on `DR`), or `"Chờ thanh toán"` (`FULL_PAYMENT_PENDING` on the newly created `CO`, displaying the approved price and 24–72h payment deadline with direct `"Hủy đơn"` and `"Thanh toán"` actions).
- **Advisory Feature-012 Formula Estimate for Staff & Manager (Added 2026-11-29 v2):**
  - When a submission attaches a Feature-012 3D design, the Feature-012 facade propagates `estimatedPrice` and `difficultyScore` into the immutable snapshot and request view so both `STAFF` and `MANAGER` see the formula reference price directly in the review/quote workspace and 3D modal (`totalCost` calculation fixed). Text/image-only submissions without a 3D model clearly display `"Chưa có giá công thức (không đính kèm mẫu 3D)"`; Feature-004 never uses AI to generate prices.
- **Dedicated CO Checkout (`PICKUP` vs. `SHOP_DELIVERY` Only — NO GHTK), Cancellation & 24–72h Auto-Expiry (Updated 2026-12-12 v2.3):**
  - **Mandatory Creation Disclaimer**: On the Custom Design Request creation screen (`/design-requests/new`), a prominent static disclaimer AND a mandatory confirmation checkbox state that **Custom Design Orders support home delivery strictly within the shop's configured inner-city wards (or store pickup)**, regardless of whether reference images or only a 2D/3D design is submitted.
  - After Manager approves the quote (`FULL_PAYMENT_PENDING`), the Member navigates to `/account/my-custom-orders/:id/checkout` (separate from Feature 008 `/member/checkout`).
  - Custom orders do **NOT** use GHTK and pay **100% via VNPay online only** (no cash at counter, no deposit). Quote & VNPay transfer amount is bounded between **5,000 VND** (VNPay minimum) and **1,000,000,000 VND** (`QUOTE_AMOUNT_INVALID` if `< 5,000` or `> 1,000,000,000`). Instead, the Member chooses either:
    - **`PICKUP`** (*Nhận tại cửa hàng*): `0đ` shipping fee; Member selects one active branch (`workshop_locations` via `WorkshopOperationsFacade.listActiveLocations()`).
    - **`SHOP_DELIVERY`** (*Shop giao nội thành*): Flat **30,000 VND** fee covering up to 3 delivery attempts; Member selects a saved FE-001 address whose `(provinceCode, communeCode)` lies inside the **union of inner-city wards configured across all branches** in Feature 008 (`retail_branch_delivery_zones` + `retail_inner_city_wards` via `readyringsales :: facade`) and chooses a delivery window (`ANY_TIME` 8:00–20:00 daily default, or `OFFICE_HOURS` 8:00–17:00 Mon–Fri). Out-of-zone addresses are rejected for delivery (`CUSTOM_DELIVERY_OUT_OF_ZONE`) and prompted to select an inner-city address or switch to `PICKUP`.
  - Selecting payment locks an immutable recipient snapshot (or pickup branch) and `shippingFee` onto that payment attempt; once paid, shipping details cannot be edited. The branch for `SHOP_DELIVERY` is derived automatically from the first branch whose inner-city zone covers the saved address.
  - **VNPay 10-Minute Gateway Session vs. 24–72h Window**: Manager-approved quote validity lasts **24 to 72 hours** (`quote.expiresAt`). Each VNPay payment attempt URL (`vnp_ExpireDate`) is capped at $\min(\text{now} + 10\text{ minutes}, \text{quote.expiresAt})$. While `FULL_PAYMENT_PENDING` and `now < quote.expiresAt`, retrying allows changing fulfilment method/address/window.
  - **Explicit Cancellation & Automatic Expiry (`CANCELLED`)**: Before payment, Member cancellation or 24–72h expiry transitions quote and order to `CANCELLED` (no re-quote).
- **Inner-City Shop Delivery & Store Pickup Fulfillment (`custom_order_shipments` — Updated 2026-12-12 v2.3):**
  - Managed via `custom_order_shipments` and append-only `custom_order_shipment_status_history`. Legacy `GHTK` custom-order records and `CARRIER` portal compatibility were permanently removed in `V237`/`V238`; all custom orders follow `PICKUP` or inner-city `SHOP_DELIVERY` rules below (with branch-scope validation against `actor.activeLocationIds()` for both `STAFF` and `MANAGER`):
  - **`PICKUP` Lifecycle (Indefinite Hold, No Refund)**: When Staff moves `IN_PRODUCTION` $\rightarrow$ `READY_FOR_FULFILMENT`, shipment is created in `READY_FOR_PICKUP` ("Sẵn sàng nhận tại cửa hàng") at the chosen branch, held **indefinitely** (`pickup_deadline = NULL`, no 72h auto-cancel, **no refund** if uncollected). Staff marks `PICKED_UP` $\rightarrow$ `CustomOrder.status = 'CLOSED'`.
  - **`SHOP_DELIVERY` Lifecycle (Up to 3 Attempts, Simplified Delivery Confirmation & Failure Rules — Updated 2026-12-22):**
    - `PREPARING` (order `READY_FOR_FULFILMENT`) $\rightarrow$ `AWAITING_SHIPPER` (*Chờ nhận giao*, packed by Staff) $\rightarrow$ `SCHEDULING` (*Chờ hẹn giao*, active branch Staff with phone takes delivery once, freezing shipper name/phone snapshot; Manager cannot be shipper; any active Staff in branch can record subsequent steps) $\rightarrow$ `SCHEDULED` (*Đã hẹn giao*, appointment date bounded `today..today+3d` in both UI date picker and backend; allows same-day delivery whenever the chosen slot `MORNING` 08:00–12:00 / `AFTERNOON` 12:00–17:00 / `EVENING` 17:00–20:00 has not yet ended; max 2 customer reschedules, 3rd returns `409 CUSTOM_ORDER_RESCHEDULE_LIMIT` requiring Staff to click `FAIL` — UI hides `Khách hẹn lại` when `customerReschedules >= 2`; shop-caused reschedule unlimited with required enum reason `SHIPPER_UNAVAILABLE` | `SHOP_MISSED_APPOINTMENT`) $\rightarrow$ `OUT_FOR_DELIVERY` (*Đang giao*, attempt *n* of 3; Staff **cannot** depart (`DEPART`) or confirm delivered before the scheduled appointment date & slot start time has arrived, returning `409 DELIVERY_BEFORE_APPOINTMENT`) $\rightarrow$ `DELIVERED` (*Đã giao*, one-click Staff confirmation with no inspection, signature, or proxy-receiver (`nhận hộ`) step $\rightarrow$ `CustomOrder.status = 'CLOSED'`).
    - **Attempts 1 & 2 Failed** (`DELIVERY_FAILED` — *Không giao hàng được*, the sole supported delivery failure reason): return to `SCHEDULING` (no extra fee; 30,000đ covers all 3 attempts).
    - **Attempt 3 Failed (Customer Unable to Receive — Switch to Indefinite Pickup, No Refund)**: Shipment transitions to `RETURNING` (*Chờ nhận lại hàng về xưởng*); once Staff confirms `RETURNED` (workshop receives made-to-order piece back, **no retail stock mutation**), order switches to **`READY_FOR_PICKUP`** (`SWITCHED_TO_PICKUP` / `PICKUP` mode at the ward's assigned branch), held **indefinitely** with **no refund**!
    - **Member Switch to Pickup (`SWITCHED_TO_PICKUP`)**: While `SHOP_DELIVERY` is in `PREPARING`, `AWAITING_SHIPPER`, `SCHEDULING`, or `SCHEDULED`, Member may switch to store pickup at the ward's assigned branch (`READY_FOR_PICKUP`, held indefinitely). Only when `failedAttempts == 0` (no delivery attempt started) does the system create a `PENDING` shipping-fee refund request (`30,000 VND`) for Manager manual VNPay refund.
    - **No On-Delivery Inspection / Inspection Refund**: `INSPECTION_FAILED` is removed from custom order delivery; Staff confirms completion directly via `DELIVERED`, or if the customer does not receive the order (`DELIVERY_FAILED`), the order enters indefinite `READY_FOR_PICKUP` after return with no refund.
- **Design Detail Inspection for Staff and Manager:**
  - Staff and Manager access design details via modal triggers on `/design-review-requests/:id` and `/staff/custom-orders`.
  - The modal presents the 2D visual SVG preview and full technical specifications (material, band shape, dimensions, size, gemstones, laser engraving text and images, and cost estimate) identical to the Member's saved design detail page (`DesignEvaluationPage`), without requiring 3D WebGL (out of scope).
- **Notification alerts for Member, Staff, and Manager:**
  - Manager-approved quote: Member receives a transactional email via `CUSTOM_ORDER_QUOTE_APPROVED` only after the DR is accepted and the linked CO is created in `FULL_PAYMENT_PENDING`. The email states the approved manufacturing price, `expiresAt`, and an authenticated CO link. It must not present the price as the final payable total because GHTK shipping is calculated at checkout.
  - Staff rejection or clarification request: Member receives a transactional email via `DESIGN_REQUEST_REJECTED` or `DESIGN_REQUEST_CLARIFICATION_REQUIRED` after the corresponding DR transition. It includes the Member-visible reason and an authenticated link to that DR. A new clarification decision in a later review cycle is a new notification event.
  - FE-004 selects the email recorded on the owning Member account, not a shipping-address contact, and requests no more than one original email per business event and template. Email requests become deliverable only after the business transition commits. Template, recipient, or SMTP failure must not reverse a valid Staff/Manager decision; FE-007 records a safe operational failure and handles definite SMTP failures with one initial attempt plus at most two retries. No special late-delivery cancellation is introduced for an already queued approval email.
  - Manager rejection of an internal Staff quote is not a Member email trigger. Emails must not expose a draft quote, Manager's internal rejection reason, another Member's data, a token, or a payment payload.
  - Order Paid and In-Production: Member is notified via `CUSTOM_ORDER_IN_PRODUCTION`. For internal alerts via `CUSTOM_ORDER_IN_PRODUCTION_ALERT` (triggered both upon order full payment and upon status advancement to `IN_PRODUCTION`), FE-004 **scopes recipients exclusively to Staff and Managers who previously interacted with that `DesignRequest` or `CustomOrder`**, rather than broadcasting to all Staff/Managers:
    - **Included interaction sources (across all review and quote cycles):**
      1. Staff/Managers recorded as review/clarification/decision actors on `custom_design_reviews` for the linked `DesignRequest`.
      2. Staff (`staffAccountId`) who submitted a quote proposal and Managers (`managerAccountId`) who approved or rejected a quote on `custom_order_quotes` for that `CustomOrder` / `DesignRequest`.
      3. Staff/Managers recorded as actors on prior `CustomOrder` lifecycle transitions (including the actor advancing the order to `IN_PRODUCTION`).
    - **Excluded source:** Staff/Managers who only participated in Feature-013 consultation chat (`consultation_chat`) must **not** be included in the recipient list from chat participation alone.
    - **Active-account filter, deduplication & fallback:** Collected `accountId`s are deduplicated, filtered to accounts in `ACTIVE` status with a valid non-blank email, and deduplicated by normalized email. If the resulting recipient set is empty (e.g., legacy data without actor IDs or all prior actors are inactive/missing email), the system falls back to all `ACTIVE` Managers with a valid email.
    - **Idempotency & isolation:** Each recipient alert uses an event- and recipient-scoped idempotency key (`ORDER_PAID_INVOLVED_<customOrderReference>_<email>` on full payment; `ORDER_IN_PROD_INVOLVED_<customOrderReference>_<email>` on `IN_PRODUCTION`). Missing emails, inactive templates, or SMTP failures must never roll back payment verification or order state transitions.
- **Legacy Basic AI Support:** while the legacy route `/ai-support` remains, all Guest prompts together are capped per day (default 100, configurable) in addition to the per-session limit; exceeding it returns the existing `429` quota answer. Member limits are unchanged. Basic AI Support remains exempt from the Member email-verification gate so Guests and unverified Members can still ask public questions.

> [!NOTE]
> **Legacy Route Removal (26/11/2026):** Tuyến đường riêng lẻ `/price-proposals/:proposalId/ai-suggestions` là dead route/thử nghiệm prototype cũ không có liên kết từ giao diện người dùng và đã được loại bỏ hoàn toàn. Toàn bộ thao tác soạn và duyệt báo giá được tích hợp trực tiếp trên trang quản lý yêu cầu thiết kế (`/design-review-requests/:id`) và danh sách đơn chế tác (`/staff/custom-orders`, `/manager/custom-orders`).

## 3. Customer flow

```text
Guest sees feature entry
  → selects protected action
  → sign-in prompt
  → Member authentication
  → request form
  → optional description and/or up to five images
  → immediate image-quality feedback
  → submit with Idempotency-Key
  → server validation and persistence
  → NEED_REVIEW
  → Member views status and staff/manager explanation
```

Submission requires at least one of: text description, attached 3D ring design from Feature-012, or reference images (1 to 5). If any of these three is provided, submission is valid. Each image is validated in the
browser for type, size and readable quality, then revalidated by the backend.
`TOO_BLURRY` blocks submission. The backend owns all quality thresholds.

Feature-012 design attachment is optional. If supplied, it must belong to the
current Member and be in any non-`ARCHIVED` state. Feature-004 stores its own
immutable snapshot at submission time; later edits to the source design do not
alter the request. An archived design cannot be attached.

## 4. Human review lifecycle

```text
NEED_REVIEW ──(Staff: Clarify + reason)──────────────▶ CLARIFICATION_REQUIRED ──(Member revises on same order)──▶ NEED_REVIEW
NEED_REVIEW ──(Staff: Reject + reason)───────────────▶ REJECTED (terminal)
NEED_REVIEW ──(Staff: Accept + price + validityHours)▶ QUOTE_PENDING [Member still sees: "Đang xử lý"]
QUOTE_PENDING ──(Manager: Reject + mandatory reason)──▶ NEED_REVIEW (loops back to Staff 3 options; quote = REJECTED_BY_MANAGER)
QUOTE_PENDING ──(Manager: Approve)────────────────────▶ ACCEPTED / FULL_PAYMENT_PENDING (expiresAt = approvedAt + validityHours)
```

Staff review and quote proposal are executed atomically in a single command (only `STAFF` may perform the 3 review options; self-approval by `MANAGER` is disabled).
Selecting `ACCEPTED` requires a positive price and a `quoteValidityHours` duration (24 to 72 hours), moving the internal state to `QUOTE_PENDING` without transitioning the public Member view to `ACCEPTED`.
`MANAGER` reviews the submitted quote alongside the advisory Feature-012 formula estimate (when attached) and either:
- **Approves** the quote → locks the loop permanently, calculates `expiresAt = now + quoteValidityHours`, and opens the order (`FULL_PAYMENT_PENDING`) for Member payment or direct cancellation; or
- **Rejects** with a mandatory non-empty reason → preserves the order/request without cancellation and returns it to `NEED_REVIEW` so Staff can re-evaluate all 3 options.
Only Staff/Manager see internal `QUOTE_PENDING` and `REJECTED_BY_MANAGER` details; the Member always sees `"Đang xử lý"` until an external outcome arrives (`ACCEPTED`/`FULL_PAYMENT_PENDING`, `CLARIFICATION_REQUIRED`, or `REJECTED`).
Admin has technical/audit access only and cannot make a business decision.

Member reads unified status, explanation, and next action directly on the same order.
A terminal request (`ACCEPTED` after Manager approval, `REJECTED`, or `CANCELLED`) cannot receive another review/quote decision; stale or concurrent commands return `409`.

### Clarification Required (CLARIFICATION_REQUIRED) and Revision Lifecycle (2026-11-28)

When a reviewer returns `CLARIFICATION_REQUIRED`:
- **Accurate Member Status**: On the Member custom order detail view (`/design-requests/:id`) and list view (`/my/designs?tab=custom` / `/account/my-custom-orders`), the status MUST clearly display as **"Cần làm rõ thêm"** (`status.CLARIFICATION_REQUIRED`) with a distinct warning badge, NOT falling back to "Đang chờ nhân viên thẩm duyệt" (`status.NEED_REVIEW`).
- **Prominent Reviewer Guidance**: The reviewer's feedback and explanation (`decisionExplanation`) is highlighted in an informative callout box so the Member clearly understands what details or specifications must be clarified.
- **Revision and Re-submission Action**: The Member is provided an explicit action ("Phản hồi & Chỉnh sửa yêu cầu" / "Phản hồi làm rõ") allowing them to update the description, attach clarification responses, and re-submit via `POST /api/v1/design-requests/{id}`.
- **State Transition on Revision**: Upon successful submission, the request version is incremented (`If-Match-Version`), and the request automatically transitions from `CLARIFICATION_REQUIRED` back to `NEED_REVIEW` ("Đang chờ nhân viên thẩm duyệt") for staff/manager re-evaluation.

## 5. Member-only API baseline

```text
POST /api/v1/design-requests
GET  /api/v1/design-requests
GET  /api/v1/design-requests/{designRequestId}
POST /api/v1/custom-design-requests/{id}
GET  /api/v1/design-review-requests
GET  /api/v1/design-review-requests/{reviewRequestId}
POST /api/v1/design-review-requests/{reviewRequestId}/decisions
POST /api/v1/custom-design-requests/{id}/quote/approve
POST /api/v1/custom-design-requests/{id}/quote/reject
GET  /api/v1/members/me/custom-orders
GET  /api/v1/members/me/custom-orders/{customOrderId}
POST /api/v1/members/me/custom-orders/{customOrderId}/shipping-quote
POST /api/v1/members/me/custom-orders/{customOrderId}/payment
POST /api/v1/members/me/custom-orders/{customOrderId}/cancel
POST /api/v1/members/me/custom-orders/{customOrderId}/switch-to-pickup
GET  /api/v1/staff/custom-orders
GET  /api/v1/staff/custom-orders/{customOrderId}
PATCH /api/v1/staff/custom-orders/{customOrderId}/status
POST /api/v1/staff/custom-orders/{customOrderId}/shipment/transitions
GET  /api/v1/manager/custom-refunds
POST /api/v1/manager/custom-refunds/{refundId}/refunded
```

`POST`, `PATCH` and other mutations require `Idempotency-Key`; versioned
commands require `If-Match-Version`. No Guest token, Guest design session,
tracking link, or Guest daily quota is part of the current contract. Any legacy
tracking endpoint must be removed or return a documented authentication error;
it must not reveal old request data.

The old Basic AI Support, AI image analysis and AI price-suggestion routes are
not Feature-004 capabilities. If legacy routes remain in the repository, they
must be explicitly deprecated or separately protected and cannot be used as
acceptance evidence for this feature.

## 6. Quote, payment and custom-order fulfillment handoff

### 6.1 Full Payment, Dedicated CO Checkout & 10-Minute VNPay Session Lifecycle *(GHTK rules below superseded by Session 2026-12-13 v2.3 §6.2 & `V236`/`V238`)*
- `STAFF` proposes `quotedAmount` and `quoteValidityHours` (24 to 72 hours) atomically on `ACCEPTED`. `quote.expiresAt` is computed as `approvedAt + quoteValidityHours` **only when `MANAGER` approves the quote**, moving the order to `FULL_PAYMENT_PENDING`. Until Manager approval, the Member sees `"Đang xử lý"` and cannot pay or view draft prices.
- From the unified order list/detail (`/account/my-custom-orders` or `/account/my-custom-orders/:id`), the Member may either cancel the order directly (`POST /api/v1/members/me/custom-orders/{id}/cancel`) or navigate to the dedicated CO checkout page (`/account/my-custom-orders/:id/checkout`), separate from Feature 008 retail checkout. Payment is **100% VNPay online only** (no cash at counter, no deposit, no cart line); delivery options follow `§6.2` (`PICKUP` 0đ or inner-city `SHOP_DELIVERY` 30,000đ).
- **Shipping Address & Inner-City Fee (`v2.3`)**: Per Session 2026-12-13 v2.3 (`§6.2`), custom orders reject `GHTK` and choose either store `PICKUP` or inner-city `SHOP_DELIVERY` (verified against active retail delivery zones, fixed `30,000đ`). The payable total is `quotedAmount + shippingFee`.
- **VNPay 10-Minute Attempt Window**: When the Member initiates payment (`POST /api/v1/members/me/custom-orders/{id}/payment` with `addressId` and `shippingQuoteId`), the system freezes the recipient snapshot and `shippingFee` on the payment attempt and generates a VNPay URL with:
  $$\text{vnp\_ExpireDate} = \min(\text{now} + 10\text{ minutes}, \text{quote.expiresAt})$$
- **Payment Abort & Re-Attempt**: If the Member abandons the payment gateway or the 10-minute window elapses while `now < quote.expiresAt`, the attempt transitions to `EXPIRED` while the order stays `FULL_PAYMENT_PENDING`. The Member can revisit the CO checkout page, optionally pick another address (recalculating `shippingFee`), and start a new 10-minute VNPay attempt. Once payment is verified (`PAID`), the shipping address and fee are permanently frozen.
- **Explicit Cancellation & Terminal Auto-Expiry (`CANCELLED`)**: While unpaid in `FULL_PAYMENT_PENDING`, the Member may explicitly cancel (`POST /api/v1/members/me/custom-orders/{id}/cancel` $\rightarrow$ `CANCELLED`). If the 24–72h validity elapses without verified payment, both a periodic scheduled job and lazy checks on read/checkout/payment/cancel automatically transition the quote and order to terminal `CANCELLED`. Payment attempts after cancellation/expiry are rejected with `422`. There is no re-quote or price-update action.

### 6.2 Fulfillment & Inner-City Shop Delivery Lifecycle *(Updated 2026-12-13 — `V236`/`V237`/`V238`)*
- **Bounded Context & Schema Isolation**: Custom manufacturing fulfillment uses independent entities `custom_order_shipments`, `custom_order_refund_requests`, and append-only `custom_order_shipment_status_history` without mutating Feature 008 tables. The legacy simulated `/carrier` portal and `CustomShipmentCarrierPort` are removed in Migration `V237`.
- **Legacy `GHTK` Removal**: Legacy `GHTK` custom orders (`READY_FOR_CARRIER`, `HANDED_TO_CARRIER`, `carrier_service = 'GHTK'`) were permanently removed in `V238`. Custom orders only use `PICKUP` or inner-city `SHOP_DELIVERY`.
- **Legacy Backfill**: Pre-V206 `custom_orders` already in `READY_FOR_FULFILMENT` or `CLOSED` without a shipment record remain backfilled by migration `V211`.

## 7. Privacy, security and retention

- Public/Member/reviewer/audit projections are separate DTOs.
- No raw image, storage key, Firebase token, private contact data or internal
  database ID is returned to a Guest or another Member.
- Images are retained according to the approved manufacturing-history policy.
  - `[PROPOSED 2026-12-10]` **Persistent Storage & Fail-Closed Delivery**: Committed `design_request_images` bytes are stored persistently via explicit `app.design-review.image-storage=cloudinary|local` (default `cloudinary`). Cloudinary mode (`type=authenticated`, folder `ppswbs/design-requests`, UUID `public_id`) follows the `002`/`003.3` adapter pattern and fails closed (`503 IMAGE_STORAGE_UNAVAILABLE`) when credentials are missing or runtime calls fail, without silent fallback to local disk. Local-disk mode (`app.storage.local-dir`) is enabled only explicitly for dev/test. Reads/deletes route through a composite router by row `storage_provider`. Uploads run outside DB transaction locks with best-effort compensation delete on DB failure.
  - `[PROPOSED 2026-12-10]` **5-Year Retention & Revision Invariants (pending Tech Lead/PO approval)**: Committed `design_request_images` carry a 5-year retention policy tied to the `design_request` (matching `003.3`; no 5-year purge cron is added in this patch, and committed rows are never purged by `DataRetentionCleanupJob`). During `CLARIFICATION_REQUIRED`, Members may remove prior images and add new ones up to **5 active images per `design_request`**; removed images are hard-deleted from `design_request_images` in DB and deleted from storage `afterCommit`. `revise` requires `If-Match-Version` + DB row lock on `DesignRequest` and enforces the full MIME/size/`TOO_BLURRY` validation, `ImageRateLimiter`, and `consentVersion` checks when new images are attached. Legacy pre-fix or hard-deleted records return `404 IMAGE_NOT_FOUND` (FE renders SVG fallback). FE removes `/api/v1/clarification-images/{requestId}`, JSON fallback on multipart errors, and `localStorage` image caching.
- Request, revision, decision and quote audit records are append-only.
- Feature-004 never directly accesses Feature-012 repositories.
- All authorization is enforced server-side; frontend gating is only UX.

## 8. Explicit non-goals

- Guest request creation or private request tracking.
- AI analysis, AI pricing or automated approval/rejection.
- Workshop booking or ticket mutation.
- Catalogue pricing publication.
- Deposit or cart support for custom orders.
- Direct access to Feature-012 persistence.

## 9. Acceptance scenarios

1. Guest can see the feature entry and sign-in CTA but cannot submit a request.
2. Guest interaction with the form/upload/status action opens sign-in and sends
   no protected request API call.
3. Active Member submits description-only, image-only, or mixed input.
4. A request with more than five images or a blurry image is rejected before
   persistence and before review creation.
5. A valid request starts at `NEED_REVIEW`.
6. Staff decisions without an explanation (`REJECTED`, `CLARIFICATION_REQUIRED`) and Manager quote rejections without a mandatory reason are rejected (`400`).
7. Throughout `NEED_REVIEW`, internal `QUOTE_PENDING`, and any Manager-rejection return loop, the Member unified order view shows strictly `"Đang xử lý"` (`PROCESSING`) with no draft price or internal Manager feedback; outcomes surface to the Member only upon `CLARIFICATION_REQUIRED`, `REJECTED`, or Manager-approved `FULL_PAYMENT_PENDING`.
8. Member cannot read or revise another Member's request.
9. Admin cannot accept, reject, clarify, quote, approve, or pay through Feature-004; Manager cannot self-approve a self-submitted quote or bypass Staff review (`403`), and Staff cannot approve/reject own submitted quote (`403`).
10. Selecting `ACCEPTED` + price + `quoteValidityHours` (24–72h) executes atomically; Manager quote approval sets `expiresAt = approvedAt + quoteValidityHours` and permanently locks further quoting. Manager quote rejection (`REJECTED_BY_MANAGER` + mandatory reason) preserves the order and loops the request back to Staff with all 3 options (`Accept + quote`, `Reject + reason`, `Clarify + reason`) and displays the rejection reason to Staff. Both Staff and Manager see the advisory Feature-012 formula estimate (`estimatedPrice`, `difficultyScore`) when a 3D design is attached (and `"Chưa có giá công thức (không đính kèm mẫu 3D)"` otherwise).
11. Quote payment is full amount (`quotedAmount + shippingFee`, minimum **5,000 VND** and maximum **1,000,000,000 VND** for quote/VNPay transfer) only via VNPay on `/account/my-custom-orders/:id/checkout` using either `PICKUP` (branch chosen, `0đ`) or `SHOP_DELIVERY` (address inside union of FE-008 inner-city wards across branches, `30,000đ`, window `ANY_TIME`/`OFFICE_HOURS`); out-of-zone addresses are rejected for delivery (`422 CUSTOM_DELIVERY_OUT_OF_ZONE`) without calling GHTK. Creating a custom design request requires confirming the inner-city delivery / pickup disclaimer.
12. A Feature-012 reference is copied as an immutable snapshot (with formula `estimatedPrice` & `difficultyScore`) and never changes when the original design changes.
13. Duplicate commands and stale versions return typed `409` responses.
14. VNPay payment URL generation sets `vnp_ExpireDate` to `min(now + 10m, quote.expiresAt)`, decoupled from the Manager-approved 24–72h validity.
15. An abandoned or expired 10-minute VNPay attempt allows the Member to re-select `PICKUP` / branch or an inner-city address / window, recompute shipping fee, and generate a fresh 10-minute payment attempt while `now < quote.expiresAt`.
16. An unpaid order reaching the 24–72h deadline (via scheduled job or lazy check) or explicitly cancelled directly from the Member order list/detail/checkout transitions to terminal `CANCELLED` and rejects further payment attempts with `422`.
17. Transitioning a `SHOP_DELIVERY` custom order to `READY_FOR_FULFILMENT` creates a `custom_order_shipments` record in `PREPARING` (`carrier_service = 'SHOP_DELIVERY'`, flat `30,000đ`, `delivery_window`, frozen address/branch); transitioning a `PICKUP` custom order creates a shipment in `READY_FOR_PICKUP` (held indefinitely at the branch, no 72h expiry, no refund).
18. Staff executes `SHOP_DELIVERY` transitions (branch-scoped via `actor.activeLocationIds()` for both `STAFF` and `MANAGER`: `PACKED` $\rightarrow$ `AWAITING_SHIPPER`, `TAKE` $\rightarrow$ `SCHEDULING` with Staff name/phone snapshot, `SCHEDULE` / `RESCHEDULE_CUSTOMER` (max 2; 3rd returns `409 CUSTOM_ORDER_RESCHEDULE_LIMIT` requiring explicit `FAIL`) / `RESCHEDULE_SHOP` (reason in `{SHIPPER_UNAVAILABLE, SHOP_MISSED_APPOINTMENT}`) $\rightarrow$ `SCHEDULED` with same-day past-slot guard, `DEPART` $\rightarrow$ `OUT_FOR_DELIVERY` max 3 attempts, `DELIVERED` with đồng kiểm + signature + non-recipient order code check $\rightarrow$ `CLOSED`). Attempt 1 & 2 failures return to `SCHEDULING`. Attempt 3 failure moves shipment to `RETURNING`; Staff `RECEIVED_BACK` (`RETURNED`, no retail stock) converts the order to **indefinite store `PICKUP` (`READY_FOR_PICKUP`) with NO refund**. Member `SWITCHED_TO_PICKUP` before attempt 1 refunds `30,000đ` manually via `PENDING` refund request. `INSPECTION_FAILED` (shop fault) cancels the order (`RETURNING` $\rightarrow$ `RETURNED`) and creates a 100% (`quotedAmount + 30,000đ`) `PENDING` refund request confirmed manually by Manager (`REFUNDED` + VNPay tx code).
19. Legacy `GHTK` custom orders (`READY_FOR_CARRIER`, `HANDED_TO_CARRIER`) and the `/carrier` role/portal were permanently removed in `V237` and `V238`.
20. Submitting a checkout quote or payment for `SHOP_DELIVERY` with an out-of-zone address fails closed with `422 CUSTOM_DELIVERY_OUT_OF_ZONE`, and an unconfigured delivery zone facade fails safely without creating payment links.
21. Pre-V206 `custom_orders` in `READY_FOR_FULFILMENT` or `CLOSED` without a shipment record are backfilled by migration.
22. Manager approval creates the CO and, when the Member account email and active template are valid, exactly one original `CUSTOM_ORDER_QUOTE_APPROVED` email request in the same transaction, deliverable only after commit; its content includes approved manufacturing price, payment deadline, and authenticated CO link, without an uncalculated GHTK fee. An invalid email or unavailable template produces an FE-007 operational failure instead of a request. A rejected, stale, or rolled-back approval creates none.
23. Each committed Staff `REJECTED` or `CLARIFICATION_REQUIRED` decision creates exactly one original email request when the Member account email and active template are valid, with the Member-visible reason and authenticated DR link; an invalid email or unavailable template produces an FE-007 operational failure instead. A later clarification cycle may create a new request. Manager rejection of an internal quote creates no Member email.
24. Missing/invalid Member email, inactive or missing template, invalid link origin, rollback, duplicate event, and definite SMTP failures are testable without changing the valid DR/CO outcome. FE-007 records safe operational failure or performs one initial SMTP attempt plus at most two retries according to its general delivery rules. No payment-deadline reminder email is generated.
25. `[PROPOSED 2026-12-10]` Reference images uploaded during request creation or clarification survive backend restarts (`GET /api/v1/design-requests/images/{imageReference}` returns `200` with `Cache-Control: no-store`, `X-Content-Type-Options: nosniff`, `Content-Security-Policy: default-src 'none'; sandbox` for owner/Staff/Manager, `404` for unauthorized callers, legacy missing bytes, or hard-deleted images).
26. `[PROPOSED 2026-12-10]` With `app.design-review.image-storage=cloudinary` (default), missing credentials or runtime Cloudinary failure fails closed (`503 IMAGE_STORAGE_UNAVAILABLE`), performs storage outside DB locks, cleans up newly uploaded objects on DB failure, and leaves no orphan DB row; with `app.design-review.image-storage=local`, the local-disk adapter persists and reloads bytes across restarts using UUID keys.
27. `[PROPOSED 2026-12-10]` Clarification revision requires `If-Match-Version` and locks the `DesignRequest` row, allows removing old images (hard-deleted from DB + `afterCommit` from storage) and adding new ones up to 5 active images, enforces full format/size/`TOO_BLURRY`, `ImageRateLimiter`, and `consentVersion` checks before persistence, surfaces errors directly without FE JSON fallback or `localStorage` caching, and never calls `/api/v1/clarification-images/{requestId}`.
28. Upon `CustomOrder` full payment verification and upon advancement to `IN_PRODUCTION`, `CUSTOM_ORDER_IN_PRODUCTION_ALERT` is submitted exclusively to deduplicated `ACTIVE` Staff and Managers who previously interacted with the `DesignRequest` or `CustomOrder` (via `custom_design_reviews`, `custom_order_quotes`, or order transitions), excluding unrelated active Staff/Managers and excluding Staff who only participated via Feature-013 consultation chat; inactive/email-less actors are skipped, and if no active interacting recipient remains, the alert falls back to all `ACTIVE` Managers without blocking or rolling back payment or status transitions.

## 10. Frontend redesign handoff — pending approval

The custom-design request page must use the existing Mland shell, typography,
paper/white/gold palette, cards, field styling and bilingual copy patterns.
The contextual consultation entry point must use the same outer chat width,
spacing and responsive breakpoint as the general consultation chat. Context
attachment may change header content, not chat geometry.

The draft Figma frames are pending user approval, not an approved baseline:

- F04 desktop: 588:43
- F04 mobile: 590:43

The draft preserves the current Member-only submission, optional Feature-012
reference, five-image limit, immediate quality feedback and human-review flow.
