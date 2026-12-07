# Tra cứu vé Workshop (`"/workshop-booking/lookup"`)

Kế thừa Navbar, Drawer, Notification Stack, `FloatingAiChatButton`, Shared Footer và `padding-inline: 10px` của `AppLayout` từ [redesign-shared-layout.md](./redesign-shared-layout.md).

- **Theme & Typography:** **Atelier Light** (`#FFFFFF` / `#F8F9FA`, chữ `#1A1A1A`, điểm nhấn `#EEDC35`, font `Oswald` cho heading và `Inter` cho body).
- **Song ngữ (`VI / EN`):** Toàn bộ label, trạng thái nhóm/vé, thông báo lỗi (`429 Rate Limit`, `404`, `onBlur`) và nút thao tác hỗ trợ đầy đủ `VI / EN`.

---

## Phân luồng người dùng
- **Member (đã đăng nhập):** Hiển thị `Div 2: Vé của tôi` (ẩn form nhập mã thủ công).
- **Guest (chưa đăng nhập):** Hiển thị **Form tra cứu** (`Mã đặt chỗ GRP-...` + `Email` hoặc `Số điện thoại` 2 dòng `+84` để xác minh); tra cứu thành công sẽ mở **Popup chi tiết** giống Member.

---

## Cấu trúc nội dung (`col 1 → col 12`)

### 1. `Div 1` — Tiêu đề (`col 1 → col 12`)
- `<h1>`: `Tra cứu vé Workshop`.

### 2. `Div 2` — `Vé của tôi` (Member) / Form tra cứu (Guest) (`col 1 → col 12`)
- **Với Member (`<h2>`: `Vé của tôi`):**
  - Danh sách card nhóm vé (`width: col 1 → col 12`), mỗi card gồm:
    - Hàng 1: `<h3>` `<Mã nhóm>` (trái) | `<Status nhóm vé>` (phải, cùng dòng).
    - Tên workshop (`packageNames`).
    - Số lượng vé (`X vé`).
    - Chi tiết thời gian các vé bên trong (hiển thị giờ – thứ – ngày tháng năm).
    - Tiền đặt cọc (`groupCollectionVnd`).
    - Nút **`Xem chi tiết`**.
  - **Phân trang:** Tối đa **10 nhóm vé mỗi trang**, thanh điều hướng `‹ Trước | Trang X / Y | Sau ›` (chỉ hiện khi `> 10` nhóm).
- **Với Guest:**
  - Ô nhập `Mã đặt chỗ *` (`GRP-...`) + khu vực xác minh (chọn điền `Email` hoặc `Số điện thoại` dùng `PhoneInput` 2 dòng) + nút `Tra cứu nhóm đặt chỗ`.

### 3. Popup Chi tiết nhóm vé (`col 2 → col 11` Laptop/Tablet, `col 1 → col 12` Phone)
Mở khi Member bấm `Xem chi tiết` hoặc Guest tra cứu thành công; khóa scroll nền (`body { overflow: hidden }`), đóng bằng nút `×`, phím `Escape` hoặc backdrop; giữ auto-polling khi Popup đang mở:
- **`Div 1`:** `<Mã nhóm vé>` + `<Status nhóm vé>` + nút đóng `×` (right-aligned; ẩn header lặp lại bên trong `GroupDetailCard`).
- **`Div 2`:** `<Tên workshop> – <Số lượng vé>` (không hiển thị đơn giá ở đây vì giá chi tiết đã nằm ở từng vé; ẩn dòng `Thanh toán khi đặt` nếu nhóm ở trạng thái `EXPIRED` hoặc `CANCELLED`), kèm các **hành động cấp nhóm**:
  - Khi `PENDING_PAYMENT`: đồng hồ đếm ngược 10 phút + nút `Thanh toán qua VNPay` (`GroupHoldPanel`) + nút `Hủy giữ chỗ`.
  - Khi `CONFIRMED`: nút `Gửi lại email xác nhận`; khi hết hạn/hủy: nút `Đặt lại`.
- **`Div 3` — Lưới các box vé (tối đa 3 box ngang trên Laptop):**
  Mỗi box vé gồm:
  - `div 1`: **Mã vé** (chỉ hiển thị mã, không ghi chú nhỏ).
  - `div 2`: **Status vé** có màu phân biệt theo trạng thái (xanh lá: `CONFIRMED`, xanh dương: `COMPLETED`/`ATTENDED`, vàng: `PENDING_PAYMENT`, đỏ: `EXPIRED`/`CANCELLED`/`NO_SHOW`).
  - `div 3`: Dòng 1 — Tên gói workshop; Dòng 2 — `<Giờ bắt đầu> - <Thứ>, <dd>/<mm>/<yyyy>` (cỡ chữ to rõ `14px` in đậm).
  - `div 4` & `div 5`:
    - Nếu nhóm/vé **chưa thanh toán hoặc đã hủy** (`EXPIRED`, `PENDING_PAYMENT`, `CANCELLED` chưa thu tiền): chỉ hiển thị **`Giá vé`** (ẩn `Đã thanh toán`, `Còn lại`, `Hình thức`, `Người nhận vé`).
    - Nếu **đã thanh toán** (`CONFIRMED`, `COMPLETED` hoặc có folio): hiển thị đầy đủ `Giá vé`, `Đã thanh toán`, `Dịch vụ thêm` (khi `> 0`), `Còn lại`, `Hình thức` và `Email người nhận`.
  - `div 6`: **Mã QR check-in** (`TicketQrCode`).
  - `div 7`: **Link xem hóa đơn chi tiết** (`/workshop-tickets/{ticketCode}/folio`), **mở sang tab/trang mới** (`target="_blank"`).
  - `div 8` *(cụm nút thao tác chia đều trong div)*: Chứa các nút hành động khả dụng của vé (`Viết đánh giá`, `Đổi người nhận`, `Đổi ca`, `Hủy vé` — bấm vào mới xổ form/OTP ngay bên dưới để không làm dài box mặc định). Kèm cảnh báo `mlandRemedyPending` nếu có.

---

## Trạng thái UI bắt buộc (`AGENT.md` F02 / F04)
- **Loading / Empty / Error:** Box chuẩn Atelier Light (`#F8F9FA`, viền đứt `#E5E7EB`, spinner + nút `Thử lại`).
- **Lỗi Guest Lookup:** `404` (không tìm thấy), `401/403`, `429 Rate Limit` (hiển thị bằng ngôn ngữ trang), `onBlur` validate Email/SĐT.

---

## Breakpoints & Responsive
- **Laptop (`>= 1024px`):** Popup rộng `col 2 → col 11`, lưới box vé **3 cột** (`repeat(3, minmax(0, 1fr))`).
- **Tablet (`768px – 1023px`):** Popup rộng `col 2 → col 11`, lưới box vé **2 cột** (`repeat(2, minmax(0, 1fr))`), touch target `>= 44px`.
- **Phone (`<= 767px`):** `padding-bottom: 76px` né `FloatingAiChatButton`; Popup rộng `col 1 → col 12`, lưới box vé **1 cột** (`1fr`), cụm nút trong `div 8` tự wrap/chia đều tối thiểu `44px`.
