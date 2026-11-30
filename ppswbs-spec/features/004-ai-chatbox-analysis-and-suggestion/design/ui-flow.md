# UI Flow Design: Feature-004 Custom Design Request, Custom Manufacturing & GHTK Fulfillment

**Date created**: 2026-11-29
**Date updated**: 2026-11-30
**Author**: Phan Sơn
**Last updated by**: Phan Sơn

**Trạng thái thiết kế**: `APPROVED FOR IMPLEMENTATION (2026-11-29 v2 — Tech Lead Phan Sơn; xem approval.md)`.

---

## Tác nhân, Route và Phân quyền

| Actor | Route trình duyệt | Quy tắc kiểm tra | Nguồn |
|---|---|---|---|
| Guest | `/design-requests/new` | Hiển thị Empty State yêu cầu đăng nhập + nút tới `/login`; không gọi API bảo vệ | `spec.md` §1; `spec-general.md` §2 |
| Active `MEMBER` | `/design-requests/new`, `/design-requests/:designRequestId`, `/account/my-custom-orders`, `/account/my-custom-orders/:customOrderId`, `/account/my-custom-orders/:customOrderId/checkout` (`approved`) | `RoleArea roles={['MEMBER']}`; các trang vẫn xem được khi chưa verify email, nhưng khởi tạo gửi/sửa yêu cầu hoặc thanh toán/hủy đơn yêu cầu `emailVerified == true` (`403 EMAIL_NOT_VERIFIED` từ BE; FE chặn khởi tạo và hiện notification yêu cầu verify email). `/ai-support` giữ mở cho Guest & Member chưa verify | `spec.md` §2, §6.1 |
| Active `STAFF` / `MANAGER` | `/design-review-requests`, `/design-review-requests/:reviewRequestId`, `/staff/custom-orders`, `/manager/custom-orders` | `RoleArea roles={['STAFF', 'MANAGER']}`; vai trò ngoài allowlist bị `RouteAccessGuard` replace sang `/404` | `spec.md` §2, §6.2 |
| Active `CARRIER` | `/carrier`, `/carrier/orders`, `/carrier/stats` (sở hữu bởi FE-008) | Chỉ `CARRIER`; nhận chung vận đơn CO (`CUST_SHIP_*`) cùng vận đơn bán lẻ | `spec.md` §6.2 |

---

## Luồng màn hình và trạng thái tương tác

| Màn hình / Luồng | Điểm vào & Actor | Workflow | Component / Hook / API | Hợp đồng API | Trạng thái Loading / Empty / Validation / Success / Error | Khôi phục |
|---|---|---|---|---|---|---|
| Tạo & làm rõ yêu cầu thiết kế | Member tại `/design-requests/new`, `/design-requests/:id` | WF-01 | `DesignWorkspacePage`, `DesignDetailPage`, `designReviewApi` | `POST /api/v1/design-requests`, `POST /api/v1/custom-design-requests/{id}` | Kiểm tra ảnh tức thì (tối đa 5 ảnh, chặn `TOO_BLURRY`), checkbox consent bắt buộc; hiển thị badge `Cần làm rõ thêm` + hộp ghi chú chuyên viên | Giữ mô tả & ảnh trong state khi lỗi mạng/409; tải lại version mới khi `If-Match-Version` xung đột |
| Thẩm duyệt Staff & Duyệt giá Manager | Staff / Manager tại `/design-review-requests/:id` | WF-02 | `ReviewDetailPage`, `Design3dDetailModal` (`totalCost` fixed), `designReviewApi` | `POST .../decisions` (gộp báo giá nguyên tử), `POST /api/v1/custom-design-requests/{id}/quote/approve`, `.../quote/reject` | **Staff** thấy Giá ước tính công thức (hoặc `"Chưa có giá công thức"`), lý do Manager trả về (nếu có) và đủ **3 options** (`Accept + giá + validityHours 24–72h`, `Reject + lý do`, `Cần làm rõ + lý do`). **Manager** chỉ thấy Giá ước tính công thức + đề xuất Staff + nút Approve / Reject (bắt buộc nhập lý do). Khi Approve mới sinh `CO` và khóa vòng lặp vĩnh viễn | Hiển thị `CUSTOM_ORDER_QUOTE_LOCKED` nếu đã chốt; lỗi `400` nếu thiếu lý do khi từ chối |
| Đơn gia công thống nhất của Member | Member tại `/account/my-custom-orders`, `/account/my-custom-orders/:id`, `/design-requests/:id` | WF-01, WF-03, WF-06 | `MyCustomOrdersPage` (gọi cả `DR` & `CO`, ẩn `DR` đã lên `CO`), `DesignDetailPage`, `CustomOrderDetailPage`, `designReviewApi` | `GET /api/v1/design-requests`, `GET /api/v1/members/me/custom-orders`, `POST /api/v1/custom-design-requests/{id}`, `POST .../cancel` | Trên **1 danh sách thống nhất**: các `DR` ở `NEED_REVIEW` / `QUOTE_PENDING` / vòng lặp trả về → hiển thị **`Đang xử lý`**. `DR` ở `CLARIFICATION_REQUIRED`: hiện lý do Staff + form nhập giải thích/ảnh gửi lại ngay tại `DR`. `DR` ở `REJECTED`: hiện lý do từ chối. Khi Manager Approve tạo `CO` (`FULL_PAYMENT_PENDING`): ẩn `DR` cũ và hiện `CO` mới với giá duyệt + countdown 24–72h + nút **`Hủy đơn`** trực tiếp & **`Thanh toán`**. Sau thanh toán hiện stepper 6 mốc: `Chuẩn bị gia công` → `Đang gia công` → `Sẵn sàng giao hàng` → `Chờ GHTK lấy hàng` → `Đã giao GHTK` → `Hoàn thành` | Nếu quá hạn 24–72h lúc mở trang, đồng bộ ngay trạng thái `CANCELLED` |
| **Trang Thanh toán đơn CO riêng (`approved`)** | Member từ nút trên `CustomOrderDetailPage` / danh sách → `/account/my-custom-orders/:id/checkout` | WF-04, WF-05, WF-06 | `CustomOrderCheckoutPage` (`approved`), `AddressModal`, `useMemberAddresses`, `designReviewApi` | `POST .../shipping-quote`, `POST .../payment`, `POST .../cancel` | **1) Địa chỉ nhận**: liệt kê sổ địa chỉ FE-001 (chọn sẵn `default`), nút đổi địa chỉ & nút `"Thêm địa chỉ mới"` (`AddressModal`). Nếu chưa có địa chỉ: hiển thị Empty State mời tạo địa chỉ trước khi thanh toán. **2) Phương thức nhận & thanh toán**: hiển thị cố định `"Giao hàng tận nơi (GHTK)"` và `"VNPay online (100%)"` (không hiển thị nhận tại shop / tiền mặt). **3) Bảng tiền**: `Giá chế tác` + `Phí vận chuyển GHTK` (đang tải / lỗi / giá VND) = `Tổng thanh toán VNPay`. **4) Hạn thanh toán**: hiển thị đếm ngược theo `quote.expiresAt`. **5) Hủy đơn**: nút hủy kèm xác nhận | Nếu GHTK báo không hỗ trợ địa chỉ hoặc `503`: khóa nút VNPay, hiện nút đổi địa chỉ hoặc thử lại tính phí. Nếu VNPay return thất bại/quá 10 phút nhưng còn hạn 24–72h: quay lại checkout chọn địa chỉ & thử lại. Nếu hết hạn 24–72h: hiện thông báo đơn đã tự hủy (`CANCELLED`) |
| Quản lý đơn CO (Staff / Manager) | Staff/Manager tại `/staff/custom-orders`, `/manager/custom-orders` | WF-08, WF-09 | `StaffCustomOrdersPage`, `customOrderStatus.js`, `designReviewApi` | `GET /api/v1/staff/custom-orders`, `PATCH .../status`, `POST .../shipment/transitions` | Các tab tách bạch theo đúng giai đoạn: **`Chuẩn bị gia công`** (`PAID`), **`Đang gia công`** (`IN_PRODUCTION`), **`Sẵn sàng giao hàng`** (`READY_FOR_FULFILMENT` / `PREPARING`, nút `"Đóng gói xong & Bàn giao bưu tá GHTK"`), **`Chờ GHTK lấy hàng`** (`READY_FOR_CARRIER`), **`Đã giao GHTK`** (`DELIVERING`), **`Hoàn thành`** (`CLOSED`), **`Đã hủy`** (`CANCELLED`), **`Tất cả`**. Hiển thị đầy đủ tên, SĐT, địa chỉ nhận hàng, phí ship và mã vận đơn GHTK | Nếu đơn quá hạn vừa tự động hủy hoặc trạng thái đã thay đổi từ tab khác (`409`), thông báo và tải lại danh sách |
| Cổng GHTK dùng chung | `CARRIER` tại `/carrier/orders` | WF-10 | `CarrierPages` (FE-008), `CustomOrderShipmentService` | `GET /api/v1/carrier/shipments`, `POST .../transitions` | Tab `Đã tiếp nhận` (`PREPARING`): hiện thông tin người nhận thực + phí ship thực, **`Shop chuẩn bị xong` hiển thị `—` (`readyAt = null`)** cho đến khi Staff bấm bàn giao. Sau đó nhảy sang `Đang lấy hàng` (`READY_FOR_CARRIER`) → `Đang giao hàng` → `Đã giao hàng` (lịch sử đầy đủ cả đơn mới & đơn backfill) | `409` optimistic lock version reloads danh sách |

---

## Phiên đăng nhập, dữ liệu và khả năng tiếp cận

- Tuân thủ hoàn toàn `SessionNavigationBoundary` trong `spec-general.md` §2: `401` dọn phiên và điều hướng theo boundary; `403` giữ phiên và hiển thị từ chối an toàn.
- Không lưu snapshot thanh toán hay thông tin cá nhân vào `localStorage`/`sessionStorage`; dữ liệu form/địa chỉ đang chọn giữ trong React state tạm.
- Các form và modal (`AddressModal`, modal xác nhận hủy đơn / chuyển trạng thái) đảm bảo `role="dialog"`, `aria-modal="true"`, nhãn tiếng Việt/Anh nhất quán UTF-8 và nút disabled khi đang gửi (`isBusy`) tránh double-submit.

---

## Quyết định mở và phụ thuộc

- Đã được Tech Lead **Phan Sơn** phê duyệt trong [approval.md](../approval.md) (`2026-11-29`); sẵn sàng chuyển giao triển khai theo `T001`–`T035` (`tasks.md`).
- Có thể cập nhật frame Figma cho màn hình `CustomOrderCheckoutPage` (kế thừa layout & CSS card từ `MemberCheckoutPage` Feature 008) trong quá trình hoàn thiện UI mà không chặn triển khai.
