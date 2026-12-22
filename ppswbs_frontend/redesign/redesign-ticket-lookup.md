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
    - Hàng 1: `<h3>` `Nhóm vé <3 ký tự sau GRP-> - <dd/mm> - <N> vé` (nếu thiếu `createdAt` thì bỏ `<dd/mm>`; trái) | `<Status nhóm vé>` (phải, cùng dòng). Mã nhóm đầy đủ vẫn hiển thị trong popup chi tiết và `aria-label`.
    - Hàng 2: `<h4>` Danh sách tên các workshop được đặt trong nhóm, cách nhau bằng dấu `; `.
    - Hàng 3: Tiền thanh toán khi đặt — ghi `Đã cọc:` khi đơn là đặt cọc (`DEPOSIT`), còn lại ghi `Thanh toán khi đặt:` (`groupCollectionVnd`).
    - Nút **`Xem chi tiết`**.
  - **Phân trang:** Tối đa **10 nhóm vé mỗi trang**, thanh điều hướng `‹ Trước | Trang X / Y | Sau ›` (chỉ hiện khi `> 10` nhóm).
- **Với Guest:**
  - Ô nhập `Mã đặt chỗ *` (`GRP-...`) + khu vực xác minh (chọn điền `Email` hoặc `Số điện thoại` dùng `PhoneInput` 2 dòng) + nút `Tra cứu nhóm đặt chỗ`.

### 3. Popup Chi tiết nhóm vé (`col 2 → col 11` Laptop/Tablet, `col 1 → col 12` Phone)
Mở khi Member bấm `Xem chi tiết` hoặc Guest tra cứu thành công; khóa scroll nền (`body { overflow: hidden }`), đóng bằng nút `×`, phím `Escape` hoặc backdrop; giữ auto-polling khi Popup đang mở:
- **`Div 1`:**
  - Hàng 1: `<Nhóm vé <3 ký tự sau GRP-> - <dd/mm> - <N> vé>` + `<Status nhóm vé>` + nút đóng `×` (right-aligned; ẩn header lặp lại bên trong `GroupDetailCard`).
  - Hàng 2: `<h3>` `<Mã ID nhóm vé đầy đủ>` (`GRP-...`).
- **`Div 2`:** `<Tên workshop> – <Số lượng vé>` (không hiển thị đơn giá ở đây vì giá chi tiết đã nằm ở từng vé; ẩn dòng `Thanh toán khi đặt` nếu nhóm ở trạng thái `EXPIRED` hoặc `CANCELLED`), kèm các **hành động cấp nhóm**:
  - Khi `PENDING_PAYMENT`: đồng hồ đếm ngược 10 phút + nút `Thanh toán qua VNPay` (`GroupHoldPanel`) + nút `Hủy giữ chỗ`.
  - Khi `CONFIRMED`: nút `Gửi lại email xác nhận`; khi hết hạn/hủy: nút `Đặt lại`.
- **`Div 3` — Lưới các box vé (tối đa 3 box ngang trên Laptop):**
  Mỗi box vé gồm:
  - `div 1`: `<h2>` **`Vé <mã từ L0-...>`** (cạnh phải là **Status vé** có màu phân biệt theo trạng thái: xanh lá `CONFIRMED`, xanh dương `COMPLETED`/`ATTENDED`, vàng `PENDING_PAYMENT`, đỏ `EXPIRED`/`CANCELLED`/`NO_SHOW`); bên dưới là `<h4>` mã đầy đủ của vé.
  - `div 2`: `<h2>` **`<tên gói workshop>`** (không chữ `"Gói:"`, không gắn `Người X`); nếu có chi nhánh thì dòng `<h3>` **`<Chi nhánh>`** nằm riêng trước thời gian và dưới tên gói; dòng `<h3>` **`<Giờ bắt đầu> - <Thứ>, <dd>/<mm>/<yyyy>`**.
  - `div 3`:
    - Nếu nhóm/vé **chưa thanh toán hoặc đã hủy** (`EXPIRED`, `PENDING_PAYMENT`, `CANCELLED` chưa thu tiền): chỉ hiển thị **`Giá vé`** (ẩn `Đã cọc`/`Đã thanh toán`, `Còn trả`, `Người nhận vé`).
    - Nếu **đã thanh toán** (`CONFIRMED`, `COMPLETED` hoặc có folio): 3 dòng chính **`Giá vé`**, **`Đã cọc`** (hoặc **`Đã thanh toán`** nếu không phải cọc), **`Còn trả`** (kèm **`Dịch vụ thêm`** chỉ khi `> 0`); bỏ dòng `Hình thức`; giữ dòng `Người nhận vé` trước QR.
  - `div 6`: **Mã QR check-in** (`TicketQrCode`).
  - `div 7`: **Link xem hóa đơn chi tiết** (`/workshop-tickets/{ticketCode}/folio`), **mở sang tab/trang mới** (`target="_blank"`).
  - `div 8` *(lưới nút thao tác vé)*: Sắp xếp từ trái qua phải, trên xuống dưới, **tối đa 3 nút mỗi dòng** (`align-items: start`), chứa các nút hành động khả dụng của vé (`Đổi lịch`, `Hủy vé`, `Gửi vé` / `Quản lý vé đã gửi`). Khi vé đang có `mlandRemedyPending === true`, hiển thị cảnh báo remedy + link `/remedy` ngay phía trên và **`disabled`** toàn bộ các nút trong `div 8`.
  - `div 8.5` *(panel mở rộng full-width bên trong card vé)*: Nằm ngay bên dưới `div 8`. Khi bấm một nút thao tác cần lựa chọn/nhập thêm (`Đổi ca`, `Hủy vé`, `Quản lý vé đã gửi`), `div 8.5` mở ra chứa form tương ứng. Tại một thời điểm trên mỗi card vé chỉ mở tối đa **1 form** (bấm nút khác chuyển form, bấm lại nút đang mở thì đóng). Lưới `.wkl-ticket-grid` dùng `align-items: start` để các card cùng hàng không bị kéo giãn cao theo.
  - `div 9` *(vùng đánh giá riêng)*: Nằm dưới cùng card vé, chứa riêng nút **`Đánh giá workshop`** (`renderTicketAction`) khi vé đủ điều kiện đánh giá.

---

## Trạng thái UI bắt buộc (`AGENT.md` F02 / F04)
- **Loading / Empty / Error:** Box chuẩn Atelier Light (`#F8F9FA`, viền đứt `#E5E7EB`, spinner + nút `Thử lại`).
- **Lỗi Guest Lookup:** `404` (không tìm thấy), `401/403`, `429 Rate Limit` (hiển thị bằng ngôn ngữ trang), `onBlur` validate Email/SĐT.

---

## Breakpoints & Responsive
- **Laptop (`>= 1024px`):** Popup rộng `col 2 → col 11`, lưới box vé **3 cột** (`repeat(3, minmax(0, 1fr))`).
- **Tablet (`768px – 1023px`):** Popup rộng `col 2 → col 11`, lưới box vé **2 cột** (`repeat(2, minmax(0, 1fr))`), touch target `>= 44px`.
- **Phone (`<= 767px`):** `padding-bottom: 76px` né `FloatingAiChatButton`; Popup rộng `col 1 → col 12`, lưới box vé **1 cột** (`1fr`), cụm nút trong `div 8` tự wrap/chia đều tối thiểu `44px`.
