# Workshop Detail (`"/workshops/:packageId"`)

Kế thừa Navbar, Drawer, Notification Stack, `FloatingAiChatButton`, Shared Footer và `padding-inline: 10px` của `AppLayout` từ [redesign-shared-layout.md](./redesign-shared-layout.md).

- **Theme & Typography:** **Atelier Light** (`#FFFFFF` / `#F8F9FA`, chữ `#1A1A1A`, điểm nhấn `#EEDC35`, font `Oswald` cho heading và `Inter` cho body).
- **Song ngữ (`VI / EN`):** Toàn bộ label, rule, trạng thái, thông báo lỗi và popup hỗ trợ đầy đủ 2 ngôn ngữ qua dictionary `messages`.

---

## Cấu trúc nội dung & Dữ liệu

### 1. `Div 1` — Tiêu đề & Mô tả gói
- **Độ rộng:** `col 1 → col 12` (mép trái thẳng hàng với `Div 2` và `Div 4`).
- **Nội dung từ trên xuống:**
  1. Nút/Link `← Quay lại danh sách workshop` (`/workshops`).
  2. `<h1>`: `<Tên workshop>` (`pkg.name`).
  3. Đoạn mô tả chi tiết gói (`pkg.description`).
  4. *(Không đặt nút/link nhảy xuống khu vực Đánh giá ở đây.)*

### 2. `Div 2` & `Div 3` — Hai cột song song trên Laptop
Trên Laptop (`>= 1024px`), `Div 2` và `Div 3` nằm song song nhau trong lưới 12 cột.

#### `Div 2` — Cột trái (Đứng yên)
- **Kích thước & Hành vi:** `col 1 → col 6`, đứng yên theo luồng trang (`position: static; height: auto`, **không sticky** khi scroll).
- **`Sub div 1` (Ảnh Workshop):**
  - **Giai đoạn 1:** Hiển thị **1 ảnh bìa** (`pkg.imageMediaId` qua `PackageImage`, `height: 360px` trên Laptop, `object-fit: cover`, fallback Atelier Light khi thiếu hoặc lỗi tải ảnh).
  - **Giai đoạn 2 (Backlog):** Khi backend Workshop bổ sung API trả danh sách nhiều ảnh, sẽ mở rộng thành lưới ảnh chính (`col 1–6`) + 3 ảnh phụ + nút xem thêm mở popup gallery (`col 3–9`, `80vh`).
- **`Sub div 2` (Thông tin gói):**
  - **Giá:** `WorkshopOfferPrice` (hiển thị giá sau `AUTO_DISCOUNT`/voucher tốt nhất, gạch ngang giá gốc nếu có giảm, kèm ghi chú nhỏ `/ vé` và lưu ý giá cuối tính tại bước đặt chỗ).
  - **Thời lượng:** `{requiredSessionCount} buổi ({requiredSessionCount * 2} giờ)` (quy ước 1 buổi = 2 giờ).
  - **Quy tắc ngắn (dạng chip/bullet có điều kiện):**
    - Khi `minParticipants > 1`: `Tối thiểu {minParticipants} vé`.
    - Khi `requiredSessionCount > 1`: `Cùng một chi nhánh` (`sameLocationRequired = true`) hoặc `Linh hoạt chi nhánh` (`false`).
    - Khi `minimumSameDaySlotGap > 0`: `Cách nhau tối thiểu {minimumSameDaySlotGap} ca nếu học cùng ngày`.
  - **Thanh toán:** `Đặt cọc tối đa 200.000 ₫ mỗi vé giữ chỗ, phần còn lại thanh toán sau workshop.`

#### `Div 3` — Cột phải (Ưu đãi & Đặt chỗ)
- **Kích thước:** `col 7 → col 12`.

- **`Sub div 1` — `Vouchers & Discounts available` (`width: 100%`):**
  - **Điều kiện hiển thị:** **Ẩn hoàn toàn** nếu gói không có `AUTO_DISCOUNT` và không có `VOUCHER` nào.
  - **Tiêu đề:** `<h3>`: `Vouchers & Discounts available`.
  - **Box danh sách ngang:** Hiển thị tối đa 2 card nhỏ đầu tiên theo hàng ngang; tự động format `%` hoặc `đ` theo đúng loại chương trình:
    - `AUTO_DISCOUNT`: `Tự động giảm <giá trị> - <Tên>`
    - `VOUCHER PUBLIC`: `Mã giảm <giá trị> - <Tên>`
    - `VOUCHER CLAIM_REQUIRED`: `Lưu mã giảm <giá trị> - <Tên>`
    - Nếu có nhiều hơn 2 ưu đãi, cuối hàng có icon mở rộng `>`.
  - **Popup chi tiết ưu đãi:** Bấm vào bất kỳ card nhỏ nào hoặc icon `>` đều mở Popup (`col 3 → col 9` Laptop, `80vh`):
    - Khóa scroll nền (`body { overflow: hidden }`, `overscroll-behavior: contain`), đóng bằng nút `×`, phím `Escape` hoặc bấm backdrop.
    - Liệt kê đầy đủ `AUTO_DISCOUNT` và `VOUCHER` của gói (tên chương trình, mã code, mức giảm `%`/`đ`, đơn tối thiểu, phạm vi chi nhánh nếu có).
    - Với voucher `CLAIM_REQUIRED`: tích hợp nút **`Lưu mã`** (`SaveVoucherButton`, hỗ trợ lưu trực tiếp cho Member đã đăng nhập hoặc mời đăng nhập nếu là Guest) và link tới `/promotions`.

- **`Sub div 2` — `Chi nhánh` & `Thời gian` (`width: 100%`):**
  - **Chi nhánh (`<h3>`: `Chi nhánh`):**
    - Lấy danh sách động từ `GET /api/v1/workshop-packages/{packageId}/locations?from=...&to=...` (tuyệt đối không hardcode tên chi nhánh).
    - Khởi tạo: tự động chọn chi nhánh khả dụng đầu tiên (trừ khi vừa gặp conflict `PACKAGE_NOT_AVAILABLE_AT_LOCATION` theo FR-056 hoặc URL có `locationId` hợp lệ).
    - Đồng bộ qua URL (`?locationId=&from=&to=&session=&participants=`).
    - Nếu `locations.length === 0` (`soldNowhere`): hiển thị thông báo gói chưa bán tại chi nhánh nào và **ẩn toàn bộ `Sub div 3`, `Sub div 4`**.
  - **Thời gian (`<h3>`: `Thời gian`):**
    - Mặc định khi vào trang: `hôm nay → hôm nay + 14 ngày`.
    - Hiển thị khoảng ngày đang chọn (`dd/MM – dd/MM`) kèm **Google Icon** (`calendar_month`, Material Symbols Outlined).
    - Khi bấm vào sẽ mở **lịch 1 tháng** dạng popover ngay cạnh (có nút `<` / `>` chuyển giữa các tháng nằm trong phạm vi hợp lệ):
      - Hiển thị lưới đầy đủ các ngày trong tháng; các ngày ngoài `[hôm nay, hôm nay + 30 ngày]` bị disable xám.
      - Tương tác **2-click**: lần 1 chọn mốc đầu (`Từ ngày`), lần 2 chọn mốc cuối (`Đến ngày`, tự đảo nếu chọn ngược).
      - Thể hiện rõ **2 mốc đầu và cuối** (nền đậm `#1A1A1A`, chữ `#FFFFFF`) và **highlight vàng nhẹ** (`#FEF9C3`) cho các ngày nằm trong dải đã chọn.
      - Bấm nút **Áp dụng** để cập nhật dải lọc và đóng lịch.

- **`Sub div 3` — `Lịch khả dụng` (`width: 100%`):**
  - **Điều kiện hiển thị:** Chỉ xuất hiện khi đã chọn `Chi nhánh` và `Thời gian` lọc (và `!soldNowhere`).
  - **Tiêu đề (`<h3>`):** `Lịch khả dụng` kèm tiến độ `(đã chọn X/{requiredSessionCount} ca)`.
  - **Chú thích (Legend):** 3 trạng thái chấm tròn:
    - **Cam:** Còn chỗ (có thể chọn)
    - **Xanh:** Đang chọn
    - **Xám mờ (disabled):** Hết chỗ / không đủ `minParticipants` / không thể chọn
  - **Bảng ma trận (`overflow-x: auto` để cuộn ngang khi nhiều ngày):**
    - **Columns:** Toàn bộ các ngày liên tục trong khoảng `[from, to]` (bao gồm cả ngày không có ca).
    - **Rows:** Các mốc giờ bắt đầu (`HH:mm`) xuất hiện trong dữ liệu ca khả dụng.
    - **Cells:** Nếu ngày & giờ đó có ca thì render nút chấm tròn tương ứng trạng thái (Cam / Xanh / Xám mờ); nếu không có ca thì để trống. Hover và `aria-label` hiển thị khung giờ đầy đủ (`HH:mm – HH:mm`) và số chỗ còn lại (`Còn X chỗ` / `Hết chỗ`).
  - **Tương tác chọn:**
    - Bấm vào ô **Cam** → chuyển sang **Xanh**. Nếu `requiredSessionCount === 1` hoặc đã chọn đủ `requiredSessionCount` ca mà user bấm vào ca **Cam** khác → tự động chuyển/thay thế ca cũ nhất (không bắt buộc unselect trước).
    - Bấm lại vào ô **Xanh** → unselect về **Cam**.
  - **Tóm tắt ca đã chọn:** Ngay dưới bảng hiển thị 1 dòng/thẻ tóm tắt các ca đang chọn (ngày, giờ, chi nhánh, còn X chỗ).
  - **Empty state:** Nếu toàn bộ `[from, to]` có 0 ca (`sessions.length === 0`), hiển thị box thông báo không có lịch khả dụng trong khoảng ngày này.

- **`Sub div 4` — `Số lượng vé` & `CTA` (`width: 100%`):**
  - **Vòng đời hiển thị:**
    - **Ẩn** lúc mới vào trang (khi chưa chọn đủ slot).
    - **Hiện ra** sau khi user đã chọn đủ `requiredSessionCount` slot.
    - Nếu user unselect làm thiếu slot → **giữ lại `Sub div 4` nhưng toàn bộ stepper, input số lượng và 2 nút CTA đều bị disable xám** (kèm dòng nhắc chọn lại đủ ca).
  - **Stepper số lượng vé (`<h3>`: `Số lượng vé`):**
    - Gồm: nút `−`, ô input số, nút `+`, và ghi chú `(tối đa {effectiveMax} vé)`.
    - Cho phép user nhập trực tiếp số lượng; ép giá trị nằm trong `[minParticipants, effectiveMax]` ngay trong `onChange`.
  - **Kiểm tra & CTA:**
    - `Thêm vào giỏ` (nút outline Atelier Light: nền `#FFFFFF`, viền `#1A1A1A`, chữ `#1A1A1A`): kiểm tra trùng ghế đã có trong giỏ (`cartTicketsBySession`). Nếu vượt `remainingCapacity`, hiện lỗi inline `selectionError`; nếu hợp lệ, thêm vào giỏ và hiện `.toast-center` `"Đã thêm vào giỏ hàng thành công"` (tự đóng sau ~1s).
    - `Đặt ngay` (nút primary Atelier Light: nền `#1A1A1A` chữ `#FFFFFF`, hover `#EEDC35` chữ `#1A1A1A`): điều hướng sang `/workshops/:packageId/book` kèm query params (`locationId`, `session`, `participants`, `from`, `to`).

### 3. `Div 4` — Đánh giá (`col 1 → col 12`)
- **Tiêu đề (`<h2>`):** `Đánh giá`.
- **`Sub div 1` (Tổng quan):**
  - `<h2>` / số lớn: `<Điểm sao trung bình> / 5`.
  - `<p>`: `<Tổng số bài đánh giá> Đánh giá`.
- **`Sub div 2` (Danh sách đánh giá):**
  - Nguồn dữ liệu: `GET /api/v1/reviews?packageId={packageId}&limit=10` (cursor pagination).
  - Mỗi box đánh giá (`width: 100%`, `padding: 20px 30px`, có đường kẻ dưới màu xám phân tách):
    - Hàng trên: Bên trái (`left-align`) là khối 2 dòng gồm **Tên người dùng đã che** (`maskedDisplayName`) ở dòng trên và **Ngày đăng review** (`createdAt`) ở dòng dưới; bên phải (`right-align`) là **Mức đánh giá** (số sao).
    - Hàng dưới: **Nội dung** đánh giá (`bodyText`).
  - **Phân trang:** Tối đa **10 reviews mỗi lần tải**; nếu server còn `nextCursor`, hiển thị nút **"Xem thêm đánh giá"** để tải nối tiếp 10 reviews tiếp theo.

---

## Trạng thái UI bắt buộc (`AGENT.md` F04)
Dùng box chuẩn **Atelier Light** (`#F8F9FA`, `border: 1px dashed #E5E7EB`, `border-radius: 14px`, `padding: 24px`):
- **Loading:** `loadingPkg`, `loadingLocations`, `loadingSessions`, `reviews.loading` đều có spinner/trạng thái chờ rõ ràng.
- **Error & Recovery:** `pkgError` (kèm nút `Quay lại danh sách` & `Thử lại`), `locationsError` (nút `Thử lại`), `sessionsError` (nút `Thử lại`), `reviews.error` (nút `Thử lại`).
- **FR-056:** `branchNotice` khi chi nhánh trên URL không còn bán gói (drop chi nhánh, reload danh sách chi nhánh, không retry mù quáng) và `soldNowhere` khi không còn bán ở đâu.

---

## Breakpoints & Responsive

### Laptop (`>= 1024px`)
- `Div 1`: `col 1 → col 12`.
- `Div 2` (`col 1 → col 6`, đứng yên) song song `Div 3` (`col 7 → col 12`).
- `Div 4`: `col 1 → col 12`.
- Popup Voucher: rộng `col 3 → col 9`, `height: 80vh`.

### Tablet (`768px – 1023px`)
- Xếp dọc **1 cột** (`col 1 → col 12`), **tắt `sticky` ở `Div 2`** (thứ tự từ trên xuống: `Div 1 → Div 2 → Div 3 → Div 4`).
- Mọi nút bấm, chấm tròn slot, stepper đạt touch target tối thiểu `44px`.
- Popup Voucher: rộng **`8 columns`** (`66.67%`), `max-height: 85vh`.

### Phone (`<= 767px`)
- Xếp dọc **1 cột** (`col 1 → col 12`), **tắt `sticky` ở `Div 2`**, `padding-bottom: 76px` để né `FloatingAiChatButton`.
- Mọi nút bấm, stepper đạt touch target tối thiểu `44px`; bảng lịch cuộn ngang mượt (`overflow-x: auto`).
- `Sub div 2` của `Div 4` giảm padding ngang còn `16px 12px` để nội dung review không bị bó hẹp.
- Popup Voucher: rộng **`11–12 columns`** (`calc(100vw - 20px)`), `max-height: 85vh`.
