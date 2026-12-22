# UI Flow Design: 015 Personalized Product Recommendations

**Date created**: 2026-12-01
**Date updated**: 2026-12-01
**Author**: thinh
**Last updated by**: thinh

Trạng thái: DRAFT/PROPOSED. Chưa có Figma; bố cục theo component hiện có (`PublicProductGrid`, thẻ `account-card` trong `ProfilePage`).

## Actors, routes, and authorization

| Actor | Thấy gì | Kiểm soát quyền |
| --- | --- | --- |
| Member ACTIVE | Hộp thoại sau đăng nhập, dải gợi ý, mục Quyền riêng tư, ghi lượt xem | Backend `PersonalizationActorResolver`; client chỉ ẩn/hiện |
| Guest | Không thấy gì mới; không ghi lượt xem | Client không gọi; backend 401 nếu bị gọi |
| Staff / Manager / Admin (không có vai trò MEMBER) | Không thấy gì mới | Backend 403 |

Không thêm route mới. Chèn vào: `/member/cart` (không còn ở `/member/orders`, thinh 2026-12-01), `/products/:productId`, `/me/profile`, một layout route trong `app/router.jsx` bọc cả trang chủ "/" và `AppLayout`.

## Screen and interaction flows

| Màn / luồng | Vào từ, actor | WF | Component / hook | Contract | Trạng thái UI | Phục hồi |
| --- | --- | --- | --- | --- | --- | --- |
| Hộp thoại "Gợi ý dành riêng cho bạn" | Sau đăng nhập, Member NOT_ANSWERED | WF-07, WF-01, WF-02 | `PersonalizationPrompt` trong `PersonalizationPromptRoute` (router) | GET/PUT settings | Đang lưu: hai nút disabled + chỉ báo; lỗi: dòng lỗi trong hộp thoại; thành công: đóng | Lỗi lưu: giữ mở, cho thử lại; đóng không chọn: hỏi lại lần đăng nhập sau |
| Dải "Có thể bạn cũng thích" | `/member/cart` (dưới danh sách giỏ, cả khi giỏ trống); bỏ `/member/orders` (thinh 2026-12-01) | WF-05 | `RecommendationStrip` + `PublicProductGrid standalone` | GET recommendations | Đang tải: khung xương 4 thẻ; rỗng: ẩn dải; lỗi: ẩn dải; có dữ liệu: tối đa 8 thẻ, mỗi thẻ có dòng lý do | Tải lại khi `RETAIL_CART_CHANGED`; không retry tự động |
| Ghi lượt xem | `/products/:productId`, Member | WF-03 | `useRecordProductView` trong `PublicProductDetailPage` | POST product-views | Không hiển thị gì | Lỗi bị bỏ qua |
| Mục "Quyền riêng tư" | `/me/profile`, chỉ khi vai trò MEMBER; đặt sau "Sổ địa chỉ" | WF-01, WF-02, WF-04 | `PrivacySettingsSection` trong `ProfilePage` | GET/PUT settings, DELETE product-views | Đang tải: skeleton dòng; lỗi tải: thông báo + "Thử lại"; đổi công tắc: disabled khi đang lưu, thành công: toast ngắn; xóa: hộp xác nhận → đang xóa → "Đã xóa lịch sử xem hàng" | Lỗi đổi: công tắc trả về giá trị cũ + thông báo; lỗi xóa: thông báo + giữ nút |

### Nội dung hiển thị (vi; bản en dịch tương ứng trong `messages.js`)

| Vị trí | Nội dung |
| --- | --- |
| Tiêu đề hộp thoại | Gợi ý dành riêng cho bạn |
| Thân hộp thoại | Mland có thể dùng đơn bạn đã mua, sản phẩm trong giỏ và sản phẩm bạn xem để gợi ý nhẫn phù hợp. Lượt xem chỉ lưu tối đa 90 ngày. Bạn có thể đổi lựa chọn trong Hồ sơ › Quyền riêng tư. |
| Nút hộp thoại | Bật · Không, cảm ơn |
| Tiêu đề dải | Dành cho bạn |
| Dòng lý do | Cùng loại với {tên} bạn đã mua · Cùng loại với {tên} trong giỏ của bạn · Cùng loại với {tên} bạn đã xem · Bán chạy · Mới về |
| Mục hồ sơ | Quyền riêng tư; "Cá nhân hóa gợi ý" — Dùng đơn hàng, giỏ hàng và lượt xem để gợi ý sản phẩm; "Xóa lịch sử xem hàng" — Xóa toàn bộ sản phẩm bạn đã xem. Đơn hàng và giỏ hàng không bị ảnh hưởng. |
| Xác nhận xóa | Xóa toàn bộ lịch sử xem hàng? Thao tác này không hoàn tác được. · Xóa · Hủy |

## Session, data handling, and accessibility

- Mất phiên (401) ở mọi lời gọi: theo cơ chế chung `useHttp` / `SessionNavigationBoundary` (FE-01); dải và hook ghi lượt xem không tự điều hướng.
- 403 từ API personalization ở dải gợi ý hoặc hook ghi lượt xem: component tự xử lý (ẩn), không gọi `reportAccessDenied` để tránh điều hướng về trang chủ (liên quan FE-DESIGN-0006). Cách tắt báo lỗi chung trên lời gọi cụ thể cần xác nhận khi code với hành vi hiện có của `useHttp`.
- Client không lưu danh sách lượt xem; chỉ lưu cờ "vừa đăng nhập" trong `sessionStorage`, xóa ngay khi đọc.
- Hộp thoại: `role="dialog"`, `aria-modal`, tiêu đề gắn `aria-labelledby`, focus vào nút đầu tiên, Esc đóng (tính là "đóng không chọn"), trả focus khi đóng.
- Công tắc dùng `role="switch"` + `aria-checked`; dòng lý do là văn bản, không chỉ dùng màu.
- Dải gợi ý không đẩy nội dung chính xuống trong lúc tải (đặt dưới nội dung chính).

## Open decisions and dependencies

| Mục | Tác động | Người quyết | Chặn? |
| --- | --- | --- | --- |
| Chưa có Figma cho dải và hộp thoại | Bố cục theo component có sẵn | Quốc (duyệt khi ký) | Không |
| Cách bỏ qua `reportAccessDenied` cho lời gọi personalization | Tránh điều hướng không mong muốn | Người code xác nhận với code `useHttp`; nếu phải sửa `shared/` thì hỏi Sơn | Chỉ chặn nếu phải sửa `shared/` |
