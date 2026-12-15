# HomePage (`"/"`)

# Laptop (`>= 1024px`)

### Hàng tiện ích Fixed ngay dưới Navbar (chỉ hiển thị trên `"/"`)
- Vị trí: `position: fixed; top: 74px` (cách đáy Navbar `10px`), trượt theo scroll, không tạo dải trống đẩy Hero xuống.
- **Bên trái (`col 1 → col 5`, lề trái `24px`):** Thanh nhắc lịch workshop sắp tới cho Member đã đăng nhập có vé sắp tới (nền trắng, `padding: 8px 12px` để chữ không chạm viền pill).
  - Nội dung: `Buổi workshop sắp tới: <thời gian> Thứ <>, <ngày cụ thể>`
- **Bên phải (`col 12`, lề phải `24px`, right-aligned):** Nút tròn **Đơn hàng** (icon box bên trong, nền trắng đồng bộ với thanh nhắc lịch) dành cho Member.
  - Badge: Tổng số lượng đơn hàng có trạng thái khác `"Đã giao"` và `"Đã hủy"`.
  - Hover: Transition mở rộng từ **phải sang trái (`R → L`)** lên `width: 148px` (`padding: 0 14px 0 18px`), hiển thị chữ `"Đơn hàng"` bên trái icon.
  - Click: Điều hướng tới `/member/orders`.
- *(Đã bỏ khối 6 thẻ Ecosystem Hub khỏi `/`)*

### Div 1: Hero Slideshow
- Độ rộng: `col 1 → col 12`
- Chiều cao: `80vh` (`min-height: 540px; max-height: 860px`)
- Nội dung: Slideshow các **Card 2 layer** giới thiệu Workshop (cấu hình tĩnh phía frontend + i18n, không thêm API/CMS backend), chạy loop từ **trái qua phải (`L → R`)**, thời gian nghỉ giữa các ảnh là **10s**.
  - **Layer 1:** Ảnh giới thiệu workshop.
  - **Layer 2:** Actions & nội dung phủ dùng chính grid 12 cột với `padding: 64px 0 56px` (đủ né Utility Row nổi ở mép trên); nội dung & CTA tự căn vào các cột (`col 2 → col 11` tùy bố cục từng ảnh).

### Div 2: Gói Workshop nổi bật
- Độ rộng: `col 1 → col 12` (`padding-inline: 0`, chỉ giữ khoảng cách dọc trên/dưới `64px 0`; bọc `overflow-x: clip` để tránh tràn ngang khi chạy animation).
- Căn cột nội dung: Tiêu đề `h1` và stack 3 box nằm trong **`col 2 → col 11`** (giữ cấu trúc 10 cột và `padding: 24px` nội bộ của từng box).
- Tiêu đề `h1`: `"Gói Workshop nổi bật"`
- Dữ liệu: Lấy tối đa **3 gói `PUBLISHED` đầu tiên từ API** (kèm Giá & Badge ưu đãi nếu có theo Feature 006); nếu API lỗi hoặc rỗng thì dùng 3 gói fallback tĩnh (`Signature Workshop - Silver 925`, `Signature Workshop - Brass`, `Silver Clay Workshop - 5g`) với **ký tự `"—"` / `"Đang cập nhật giá"` thay cho giá cứng**.
- Cấu trúc mỗi box (3 box xếp dọc từ trên xuống):
  - Ảnh (`width: 3 columns`), `H3` tên workshop, mô tả ngắn gọn, thời gian làm, giá gói & badge ưu đãi (nếu có), button `"Đặt chỗ"`.
  - **Popup chi tiết ưu đãi / mã giảm (`WorkshopOfferModal`):** Bấm vào cụm badge ưu đãi (`WorkshopOfferBadges`) mở Popup chi tiết (rộng **`col 3 → col 10`** / `8 columns` trên Laptop, `8 columns` trên Tablet; hiển thị tên chương trình, mã code, mức giảm, đơn tối thiểu, link `/promotions`, đóng bằng `×` / `Escape` / backdrop; khóa scroll trang bên ngoài khi mở).
- Bố cục & Transition khi scroll:
  - Box 1, 3: nội dung từ trái sang phải; scroll xuống transition `L → R`.
  - Box 2: nội dung từ phải sang trái; scroll xuống transition `R → L`.

### Div 3: Nhẫn có sẵn (Sản phẩm)
- Độ rộng: `col 1 → col 12` (`padding: 64px 0`); Header (`Nhẫn có sẵn` + `"Xem tất cả"`) và Carousel nằm trong **`col 2 → col 11`**, nút mũi tên `← / →` đặt ở mép 2 bên carousel (`col 1` / `col 12`).
- Trạng thái loading: Khi chưa có sản phẩm từ server hiển thị **loader**.
- Dữ liệu & Thứ tự:
  - Giữ **giá sau giảm tự động & nhãn ưu đãi** theo Feature 006.
  - Giữ **`usePreferredCategories()`** theo Feature 015 để ưu tiên hiển thị danh mục Member quan tâm lên đầu.
  - Giới hạn tối đa **9 hoặc 12 sản phẩm** (3–4 trang carousel), phần còn lại điều hướng qua `"Xem tất cả"` sang `/products`.
  - Khi **Hết hàng**, nút icon `Cart` bị `disabled`; khi **Còn hàng**, bấm mở `QuickAddDialog`.
- Hiển thị khi có sản phẩm: **Carousel trượt ngang** hiển thị **trọn vẹn đúng 3 sản phẩm** trên 1 khung nhìn (chia đều trong `col 2 → col 11`, **không lòi mẩu sản phẩm thứ 4**). Bấm `← / →` trượt mượt cả cụm 3 card bằng `transform: translateX(...)`.

### Div 4: Đánh giá khách hàng
- Độ rộng: `col 1 → col 12` (`padding: 64px 0`); nội dung (3 card đánh giá + nút `"Xem thêm"`) căn **`col 2 → col 11`**.
- Dữ liệu: Lấy ngẫu nhiên **3 comment đánh giá `PUBLIC`** từ API công khai của Feature 011 (tên đã che, sao `1–5`, nội dung text; click card đi `/reviews/:reviewId`).
- Trạng thái tải, rỗng & lỗi:
  - Chưa có dữ liệu: **loader**.
  - **0 đánh giá:** *"Hãy là những người đánh giá đầu tiên"* (không chờ 15s); có 1–2 đánh giá thì hiển thị đúng 1–2 card.
  - Quá **15 giây** chưa có dữ liệu: *"Hiện chưa lấy được reviews"* + nút **Thử lại**.
- Action: Nút `"Xem thêm"` điều hướng tới `/reviews`.

### Footer
- Kế thừa bố cục, nội dung (Cơ sở 1: `2F, 83 Mã Mây, Hà Nội`, SĐT: `0362904178`, Instagram, Facebook) và padding từ **Shared Footer** trong [redesign-shared-layout.md](./redesign-shared-layout.md#5-shared-footer-dùng-chung-trên-mọi-màn-hình).

---

# Tablet (`768px – 1023px`) & Phone (`<= 767px`)

### Utility ngoài Navbar trên `"/"`
- **Không hiển thị** nút tròn Đơn hàng ở góc trên phải (đã đưa vào Drawer).
- **Thông báo lịch workshop sắp tới:** Nằm ngay dưới nút Hamburger `8px` (`top: 68px; left: 15px` Tablet; `top: 64px; left: 10px` Phone), `padding: 8px 12px`, `max-width: calc(100vw - 20px)` trên Phone.

### Div 1: Hero Slideshow
- **Chiều cao:** Tablet `65vh` (`min-height: 500px; max-height: 680px`); Phone `70vh` (`min-height: 480px; max-height: 620px`).
- **Layer 2 (`padding`):** Tablet `120px 15px 68px`; Phone `112px 10px 64px` (né Hamburger + Thông báo workshop ở trên và controls ở dưới).
- **Bố cục:** Gom 3 layout (`left` / `split` / `center`) về 1 cột `col 1 → col 12`; 2 nút CTA `flex-wrap: wrap; gap: 10px`.
- **Typography & CTA:** Tablet Hero title `36px`; Phone Hero title `28px`; nút `min-height: 44px`, `padding: 10px 18px` (Tablet) / `10px 16px` (Phone).

### Div 2: Gói Workshop nổi bật
- **Tablet (`768px – 1023px`):** Giữ `col 1 → col 12` (trong `padding: 48px 15px`), bố cục 10-col xen kẽ LTR/RTL, transition trượt, bấm badge ưu đãi mở Popup chi tiết và `padding` nội bộ box (`24px`) như Laptop; `h1` `30px` (`margin-bottom: 24px`), stack `gap: 20px`.
- **Phone (`<= 767px`):** Section `padding: 36px 10px` (`col 1 → col 12`), `h1` `24px` (`margin-bottom: 20px`), stack `gap: 16px`, box `padding: 14px`.
  - Bố cục mỗi box xếp **dọc 1 cột**, cả 3 box **thống nhất căn trái (`left-aligned`)** (không so le L–R–L như Tablet/Laptop): `Ảnh → Tên workshop → Mô tả → Thời gian → Giá → Nút "Đặt chỗ"` (full-width `100%`, `min-height: 44px`).
  - **Lược bớt badge mã giảm (`WorkshopOfferBadges`)** trên Phone (giữ giá sau giảm nếu có; popup ưu đãi chỉ bấm từ Laptop và Tablet).
  - **Scroll transition:** Cả 3 box dùng thống nhất hiệu ứng trượt **từ trái sang phải (`L → R`)** khi scroll (không dùng hiệu ứng so le L–R–L).

### Div 3: Nhẫn có sẵn (Carousel)
- **Tablet (`768px – 1023px`):** Section `padding: 48px 0` (Header `padding-inline: 15px`, `margin-bottom: 24px`, `h2` `26px`). Hiển thị **2 card / trang**, mỗi card **`5 columns`** (`col 2 → col 11`, `gap: 16px`), nút `← / →` đặt ở `col 1` và `col 12` như Laptop; card `padding: 16px`.
- **Phone (`<= 767px`):** Section `padding: 36px 0` (Header `padding-inline: 10px`, `margin-bottom: 20px`, `h2` `22px`). Hiển thị **1 card / trang** chiếm **`col 3 → col 10`**, 2 nút `← / →` đặt ở **`col 1 → col 2`** và **`col 11 → col 12`**. Carousel **tự động chuyển (`5s`)**, tạm dừng khi chạm/mở `QuickAddDialog`, **không hiển thị số trang** ở dưới; card `padding: 14px`; nút `Cart` tối thiểu `44×44px`.

### Div 4: Đánh giá khách hàng
- **Tablet (`768px – 1023px`):** Section `padding: 48px 15px`; giữ **3 cột** (`gap: 14px`), mỗi card `padding: 16px`.
- **Phone (`<= 767px`):** Section `padding: 36px 10px`; xếp **1 cột dọc** (`gap: 12px`), mỗi card `padding: 16px`.

### Footer
- Kế thừa **Shared Footer** trong [redesign-shared-layout.md](./redesign-shared-layout.md#5-shared-footer-dùng-chung-trên-mọi-màn-hình) (`padding: 40px 15px 32px` Tablet / `32px 10px 76px` Phone).
