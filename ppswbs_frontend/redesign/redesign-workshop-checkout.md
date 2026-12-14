# Workshop Checkout (`"/workshops/:packageId/book"`)

Kế thừa Navbar, Drawer, Notification Stack, `FloatingAiChatButton`, Shared Footer và `padding-inline: 10px` của `AppLayout` từ [redesign-shared-layout.md](./redesign-shared-layout.md).

- **Phạm vi:** Thiết kế cho màn `WorkshopBookingPage` (`/workshops/:packageId/book`) theo **Atelier Light**, đồng thời nâng cấp style **Atelier Light** dùng chung cho `CartBenefitPicker` và `CartQuotePanel` (giữ nguyên hành vi `WorkshopCartPage` tại `/workshop-booking/cart`).
- **Theme & Typography:** **Atelier Light** (`#FFFFFF` / `#F8F9FA`, chữ `#1A1A1A`, điểm nhấn `#EEDC35`, xanh lá giảm giá `#15803D`, font `Oswald` cho heading và `Inter` cho body).
- **Song ngữ (`VI / EN`):** Toàn bộ label, bảng vé, lý do ưu đãi, thông báo lỗi và trạng thái hỗ trợ đầy đủ `VI / EN`.

---

## Cấu trúc nội dung & Dữ liệu

### 1. `Div 1` — Điều hướng & Tiêu đề (`col 1 → col 12`)
- Nút/Link `← Quay lại chọn lịch và số vé` (trở về `/workshops/:packageId` kèm query params đã chọn).
- `<h1>`: `Checkout`.
*(Giữ tối giản đúng 2 thành phần trên; không đặt link Giỏ hàng hay thanh trạng thái Member/Guest ở `Div 1`.)*

### 2. `Div 2` — Xác nhận ca đã chọn (`col 1 → col 12`)
- **Tiêu đề (`<h2>`):** `Xác nhận ca đã chọn`.
- **Nội dung (read-only):**
  - Tên chi nhánh đã chọn (`locations`).
  - Danh sách các ca đã chọn (ngày, giờ bắt đầu–kết thúc theo `formatSessionWindow`).
  - Số lượng vé (`participantCount`).
  - *(Muốn đổi ca, người dùng bấm nút quay lại ở `Div 1`. Nếu URL chưa có ca nào, hiển thị empty state kèm nút về trang chọn ca.)*

### 3. `Div 3` — Ưu đãi và Điểm thưởng (`col 1 → col 12`)
Hiển thị cho **cả Guest và Member**:
- **Tiêu đề (`<h2>`):** `Ưu đãi và Điểm thưởng`.
- **Trạng thái Guest (chưa đăng nhập):**
  - Chỉ hiển thị `<h2>` và một box mời **Đăng nhập** (`SignInLink` giữ redirect quay lại đúng URL checkout hiện tại) để sử dụng Voucher và Điểm thưởng.
- **Trạng thái Member (đã đăng nhập):**
  - **`Sub div 1` — `Voucher` (`<h3>`):** Nút chọn / nhập mã Voucher (bấm mở Popup chọn voucher). Trên Phone (`<= 767px`), thiết kế **2 dòng**: dòng trên là icon + tiêu đề `Voucher MLAND`, dòng dưới là tên voucher / gợi ý + mũi tên `›`.
  - **`Sub div 2` — `Điểm của bạn` (`<h3>`):**
    - Trên Laptop/Tablet: `Điểm của bạn` (trái) | `<Số điểm> khả dụng` (phải). Trên Phone (`<= 767px`), thiết kế **2 dòng** (dòng trên: icon + tiêu đề; dòng dưới: số điểm khả dụng + quy đổi).
    - Hàng Switch dùng điểm: trên Phone (`<= 767px`) cũng xếp **2 dòng** (dòng trên: tiêu đề `Dùng X điểm`; dòng dưới: ghi chú + công tắc `switch`).
  - **Popup chọn Voucher (`col 2 → col 11`):**
    - **`Div 1`:** `<h1>`: `Chọn voucher` + icon nút tắt `×` cùng 1 dòng (right-align).
    - **`Div 2`:** Ô nhập mã (full width), xuống dòng là nút **`Tìm mã`**; tìm trong danh sách voucher khả dụng (nếu thấy thì đẩy lên đầu `Div 3` và báo tìm thấy; nếu không thấy thì báo `"Không tìm thấy voucher phù hợp"` và không thêm card tạm).
    - **`Div 3`:** Các card voucher: trên Laptop/Tablet phần ảnh/icon `MLAND` chiếm **`2 columns`**, phần còn lại là thông tin voucher; trên Phone (`<= 767px`) ẩn icon `MLAND` để thông tin voucher rộng tối đa. Voucher đang được select có **nền xanh nhẹ** (`#F0FDF4`, viền `#16A34A`); bấm lại vào card đã select để **unselect**.
    - **Chân Popup:** Nút **`Áp dụng`**; chỉ khi bấm `Áp dụng` mới chốt lựa chọn (hoặc bỏ voucher nếu đã unselect) và đóng Popup.
  - **`Sub div 3` — Lý do / Lưu ý ưu đãi (chỉ hiện khi có `reasons` từ server):** Liệt kê lý do voucher hoặc điểm chưa áp dụng được bằng ngôn ngữ dễ hiểu.

### 4. `Div 4` — Xác nhận vé, Tổng tiền & Liên hệ (`col 1 → col 12`)
- **Tiêu đề (`<h2>`):** `Xác nhận vé`.

#### `Subdiv 1` — Thông tin gói & Bảng vé
- **Header gói:**
  - Trái: `<Tên gói workshop>` (`<h3>` / in đậm).
  - Phải: `<Số lượng vé> vé · <Giá mỗi vé> đ/vé`.
- **Danh sách buổi:** Không ghi `Buổi 1/2/3`, ghi rõ `<giờ bắt đầu> – <giờ kết thúc> - <Thứ>, Ngày <dd> Tháng <mm> Năm <yyyy>` (hỗ trợ cả gói 1 buổi và gói nhiều buổi).
- **Bảng 5 cột (`overflow-x: auto` trong `.wkc-table-wrap` để không tràn ra ngoài card trên màn nhỏ):**
  - `Vé` (`Khách 1`, `Khách 2`, ...) | `Giá vé` | `Tiền cọc` | `Còn lại tại workshop` | `Hình thức`.

#### `Subdiv 2` — Tổng kết tiền, Chính sách cọc & Liên hệ
- **Bảng tổng kết tiền (left-align nhãn, right-align số tiền):**
  - `Tổng tiền`: `<số tiền> đ`
  - `Khuyến mãi`: `-<số tiền> đ` (xanh lá `#15803D`)
  - `Voucher`: `-<số tiền> đ` (xanh ngọc `#0F766E`)
  - `Điểm thưởng`: `-<số tiền> đ` (tím `#7C3AED`)
  - `Tổng sau ưu đãi`: `<số tiền> đ` (in đậm)
  - Đường kẻ phân tách (`border-top`)
  - `Hiện thanh toán cọc`: `<số tiền> đ` (**bôi đen đậm `800`, phóng to `20px`, nền highlight vàng nhẹ `#FEF9C3`**)
  - `Còn lại thanh toán ở workshop`: `<số tiền> đ` (chữ nhỏ `13px`, màu xám `#6B7280`)
- **Banner chính sách (theo `paymentMode`, FR-036/FR-037):**
  - Khi `!deferred`: Box cảnh báo vàng (`#fffbeb`, viền trái `#d97706`) *"Tiền đã cọc **không được hoàn lại** nếu bạn tự hủy hoặc không tham dự"* (kèm câu miễn phí nếu `isFreeGroup`).
  - Khi `deferred` (thanh toán tại quầy): Box xanh dương nhạt (*"Không cần thanh toán online, thanh toán X đ tại quầy khi checkout"*), không hiện câu không hoàn lại.
- **Form thông tin liên hệ:**
  - Ô nhập **Email nhận vé**: rộng `col 1 → col 12` (`100%`, không tràn khung).
  - Mục nhập **Số điện thoại liên hệ**: gồm **2 dòng**: dòng 1 chọn đầu quốc gia (mặc định Việt Nam `+84`), dòng 2 là ô nhập số điện thoại rộng `col 1 → col 12` (`100%`).
  - Validate ngay khi người dùng unfocus (`onBlur`), cập nhật lỗi live sau khi ô đã được chạm vào (`touched`).
  - Nút **`Xác nhận và giữ chỗ`**: **bị disable** khi 1 trong 2 ô chưa hợp lệ hoặc đang gửi request (`confirming`).

### 5. Sau khi Confirm thành công
- Chuyển sang hiển thị kết quả nhóm đặt chỗ (`GroupResultHeading` + `GroupDetailCard` + `GroupAutoRefresh`): mã đặt chỗ (`groupCode`), đếm ngược 10 phút thanh toán, nút `Thanh toán qua VNPay` và danh sách vé QR trong layout Atelier Light `col 1 → col 12`.

---

## Trạng thái UI bắt buộc (`AGENT.md` F02 / F04 / F05)
- **Loading / Error:** `loadingPkg`, `pkgError` (nút Quay lại danh sách), `loadingSessions`, `sessionsError`, `quoting`, `quoteError` (nút `Báo giá lại`), `confirmError`, `failingLines`.
- **FR-056:** Khi `soldNowhere` hoặc `branchNotSold`, ẩn form đặt chỗ và hiện thông báo + nút `Chọn chi nhánh khác` về `/workshops/:packageId`.
- **EmailVerificationGate:** Giữ nguyên kiểm tra xác minh email cho Member (`memberUnverified`).

---

## Breakpoints & Responsive
- **Laptop (`>= 1024px`) & Tablet (`768px – 1023px`):** `Div 1 → Div 4` đều rộng `col 1 → col 12`; Email & SĐT nằm 2 cột song song.
- **Phone (`<= 767px`):** `Div 1 → Div 4` rộng `col 1 → col 12`, `padding-bottom: 76px` để né `FloatingAiChatButton`; Email & SĐT xếp dọc 1 cột; bảng 5 cột giữ `overflow-x: auto`; touch target `>= 44px`.
