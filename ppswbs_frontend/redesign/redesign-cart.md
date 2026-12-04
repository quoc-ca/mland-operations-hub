# Workshop Cart (`"/workshop-booking/cart"`)

Kế thừa Navbar, Drawer, Notification Stack, `FloatingAiChatButton`, Shared Footer và `padding-inline: 10px` của `AppLayout` từ [redesign-shared-layout.md](./redesign-shared-layout.md).

- **Theme & Typography:** **Atelier Light** (`#FFFFFF` / `#F8F9FA`, chữ `#1A1A1A`, điểm nhấn `#EEDC35`, xanh lá `#15803D`, xanh ngọc `#0F766E`, tím `#7C3AED`, font `Oswald` cho heading và `Inter` cho body).
- **Song ngữ (`VI / EN`):** Toàn bộ label, bảng giỏ, lý do ưu đãi, thông báo lỗi và trạng thái hỗ trợ đầy đủ `VI / EN`.

---

## Điều hướng & Tabs (`CartTabs`)
- **Độ rộng:** `col 1 → col 12`.
- **2 Tab (không có dòng chú thích nhỏ `.cart-tab-hint`):**
  1. **`Workshop (Y)`** (`/workshop-booking/cart`) — đặt trước.
  2. **`Sản phẩm (X)`** (`/member/cart`) — đặt sau *(giữ nguyên giao diện/hành vi hiện tại của tab Sản phẩm)*.
- **Ưu tiên khi vào Cart:** Icon Cart trên Navbar điều hướng tới `/workshop-booking/cart` để hiển thị tab Workshop trước.

---

## Cấu trúc nội dung Tab Workshop (`col 1 → col 12`)

### 1. `Div 1` — Tiêu đề (`col 1 → col 12`)
- `<h1>`: `Giỏ Workshops` *(bỏ `eyebrow`, `lead` và thanh thông báo trạng thái Member/Guest)*.
- **Khi giỏ trống (`lines.length === 0`):** Ẩn `Div 2` và `Div 3`, chỉ hiển thị box Empty state chuẩn Atelier Light kèm nút `Xem các gói workshop`.

### 2. `Div 2` — `Ưu đãi & Điểm thưởng` (`col 1 → col 12`, nằm trên `Div 3`)
Hiển thị khi giỏ có ít nhất 1 dòng (`lines.length > 0`), cho cả **Guest** và **Member**:
- **Tiêu đề (`<h2>`):** `Ưu đãi & Điểm thưởng`.
- **Với Guest (chưa đăng nhập):** Hiện `<h2>` và box mời **Đăng nhập** (`SignInLink` giữ redirect quay lại `/workshop-booking/cart`) để dùng Voucher và Điểm thưởng.
- **Với Member (đã đăng nhập):** Dùng `CartBenefitPicker` chuẩn Atelier Light (các sub-card 2 dòng + Popup chọn Voucher `col 2 – col 11`).

### 3. `Div 3` — Bảng danh sách vé & Thanh tổng kết (`col 1 → col 12`)
- **Cơ chế chọn:** Giữ nguyên tick chọn từng dòng để báo giá & giữ chỗ; các dòng không tick vẫn giữ nguyên trong giỏ.
- **Bảng 5 cột (`overflow-x: auto` trong `.wkc-cart-table-wrap` để cuộn ngang gọn trên màn nhỏ, không tràn khung):**
  1. **Checkbox** (đầu dòng; header có checkbox chọn tất cả các dòng hợp lệ).
  2. **`Gói workshop`** — gọn **3 dòng**:
     - Dòng 1: Tên workshop (`line.packageName`).
     - Dòng 2: Tên cơ sở (`locationName`).
     - Dòng 3: Thời gian bắt đầu–kết thúc - Thứ, Ngày Tháng Năm (không ghi `Buổi 1/2/3`).
  3. **`Số vé`**: Stepper `− / input / +`. Giới hạn `max` cập nhật theo **số chỗ còn lại thực tế hiện tại** (`seatsLeft` từ `useCartAvailabilityDetails`, fallback `cartLineMax(line)`), kèm ghi chú tối đa còn trống.
  4. **`Thành tiền`**:
     - Giá gốc gạch ngang (nếu có giảm) + giá sau ưu đãi nổi bật.
     - **Mỗi khoản trừ tiền là 1 dòng riêng** với màu phân biệt:
       - `Giảm tự động`: `-<số tiền> đ` (xanh lá `#15803D`)
       - `Voucher`: `-<số tiền> đ` (xanh ngọc `#0F766E`)
       - `Điểm`: `-<số tiền> đ` (tím `#7C3AED`)
  5. **(Cột trống cuối):** Nút **`Xóa`** cho từng dòng.
- **Cuối danh sách:** Giữ nút **`Xóa toàn bộ`** (mở `ConfirmDialog` xác nhận) và cảnh báo trùng ghế (`sharedSeatWarnings`) / lỗi báo giá (`quoteError`).
- **Thanh tổng kết Sticky cuối bảng:**
  - **Hành vi sticky:** Khi mới vào trang, thanh tổng kết **chưa bám đáy** (`position: static`). Chỉ khi user lướt xuống chạm tới vùng thanh tổng kết (`IntersectionObserver`), thanh mới bật `position: sticky; bottom: 0` để bám theo khi thao tác.
  - **Nội dung:** Checkbox `Chọn tất cả (N)`, Tổng sau ưu đãi (`X vé` + tổng tiền + chi tiết đã trừ), và nút CTA **`Chốt thông tin thanh toán`** (mở `CartQuoteDialog` chứa `CartQuotePanel` chuẩn Atelier Light; sau khi xác nhận chuyển sang `GroupResultHeading` + `GroupDetailCard`).

---

## Breakpoints & Responsive
- **Laptop (`>= 1024px`) & Tablet (`768px – 1023px`):** `Div 1 → Div 3` rộng `col 1 → col 12`; bảng 5 cột hiển thị đầy đủ.
- **Phone (`<= 767px`):** `Div 1 → Div 3` rộng `col 1 → col 12`, `padding-bottom: 76px` né `FloatingAiChatButton`; bảng 5 cột nằm trong khung `overflow-x: auto` để **cuộn ngang mượt, không tràn khung**; thanh tổng kết cuối xếp dọc nút `Chốt thông tin thanh toán` full-width (`min-height: 48px`).
