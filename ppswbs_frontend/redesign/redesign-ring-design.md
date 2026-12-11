# 2D design

## Laptop
- **Toàn trang `100vh`**: bỏ Navbar (`MainTopbar`) và Footer (`SiteFooter`) cho các trang thiết kế nhẫn (`/design/configure`, `/design/blank`, `/design/configure-3d`); khóa cuộn cả trang (`height: 100vh; overflow: hidden`).

### Div 0 (Top Action & Status Bar)
- `width`: col 1 - col 12.
- Bố cục thanh ngang:
  - **Bên trái**: nút `Back`, badge trạng thái `DRAFT`, badge `Advisory Estimate`, và badge ngắn `Unsaved` (chỉ hiện khi `isDirty`).
  - **Bên phải** (`right-align`, 1 dòng không xuống hàng):
    - `Save & Evaluate`
    - `Save & View in Saved Designs`
- **Hành vi**: giữ nguyên toàn bộ logic API, auth, guest session, email verification gate và validation hiện tại; disable cả 2 nút khi `!clientValidation.isValid` hoặc đang `saving`.
- **Banner thông báo**: banner mảnh ngay dưới Div 0 chỉ hiện khi cần báo lỗi API (`optionsError` / `commandError`) hoặc cảnh báo Guest.

### Div 1 (Front / Top View Preview)
- `width`: col 1 - col 6.
- Chiếm toàn bộ chiều cao còn lại dưới `Div 0`; khung Front View giữ **tỉ lệ vuông (`aspect-ratio: 1 / 1`)**, căn giữa và mở rộng SVG lấp đầy khung vuông.
- Bỏ phần chữ `Size X · Y mm · Z stones` ở header của Front View, giữ nhãn `TOP / FRONT VIEW`; chặn `user-select` trên canvas.
- Hỗ trợ kéo thả vị trí từng viên đá quanh vòng nhẫn.

### Div 2 (Side View, Dimensions & Summary)
- `width`: col 7 - col 12.
- Cùng chiều cao với `Div 1`, **cho phép cuộn dọc bên trong `Div 2`** (`overflow-y: auto`) trên 1 thanh cuộn duy nhất.

#### Sub div 1 (Side View)
- Hiển thị **Side View** kích thước lớn, dùng chung 1 tỉ lệ `px/mm` cho cả `thicknessMm` (trái) và `bandWidthMm` (phải) để hiển thị đúng tương quan kích thước.
- Vị trí các viên đá trên Side View chiếu đồng bộ theo hoành độ `cos(angleDeg)` từ Front View (tối đa 10 viên; viên ở nửa sau mờ hơn).

#### Sub div 2 (Sliders & Ring Size)
- 2 thanh sliders điều chỉnh **Thickness** (`1.0 - 3.0 mm`, step `0.1`) và **Band Width** (`1.5 - 6.0 mm`, step `0.1`).
- Ô nhập **Ring Size** (`input[type="number"]`, `min: 6`, `max: 29`) kèm nút `-` / `+` ở hai bên và nút mở popup **Ring Size Guide & Chart**.
  - Cho phép gõ tự do khi đang nhập; nếu trống hoặc ngoài khoảng `6..29` thì hiện lỗi validation dưới ô nhập và giữ preview ở giá trị hợp lệ gần nhất (clamp khi `blur`).
  - Kèm chú thích nhỏ hiển thị giá trị mm tương ứng (ví dụ: `Ø ~15.3 mm · C 48 mm`).

#### Sub div 3 (Summary)
- Nằm nối tiếp trong `Div 2` (không tạo scrollbar lồng nhau).
- Trình bày dạng bảng key-value gọn 2 cột gồm các thông tin:
  - **Material**
  - **Band Shape**
  - **Estimated Weight** (`~g`, kèm chi tiết vượt định mức `3.0 g` hoặc badge đạt định mức)
  - **Gemstones**
  - **Engraving** (text/symbol + ảnh khắc laser nếu có; ẩn dòng phụ `(+80.000 đ)` khi chưa có nội dung khắc)
- Kèm dòng **Tổng chi phí ước tính** nổi bật và ghi chú advisory.

### Div 3 (Floating Edge Trigger, 6-Tab Selector Drawer & 6-Col Tab Content Drawer)
- Không dùng thanh tab dính ở đáy màn hình nữa; `Div 3` hoạt động theo cơ chế **nút trigger nổi cạnh phải + drawer trượt từ phải sang trái** (tương tự cơ chế drawer của `redesign-review-design-request.md`):
- **Nút trigger nổi bên phải màn hình**:
  - Mặc định: `width: 0.25 col` (`2.0833vw`), `height: 50vh`, căn giữa dọc (`top: 25vh`), nền xanh nước biển nhẹ, dùng Material Symbols icon mờ (`opacity: 0.45`), kèm chấm đỏ nếu có tab đang lỗi validation.
  - Khi user hover vào vùng `col 9 - col 12`: nút trigger mở rộng mượt lên `width: 0.5 col` (`4.1667vw`), giữ `height: 50vh`, và icon hiển thị đậm rõ hơn (`opacity: 1`, nét đậm).
- **Drawer chọn 6 Tab (Tab Selector Drawer)**:
  - Khi bấm vào nút trigger, mở ra drawer cao `100vh` ở cạnh phải (`width: ~3 cols / 300px`, có backdrop mờ) liệt kê 6 tab theo hàng dọc (kèm chấm đỏ nếu tab đó đang có lỗi validation) và nút đóng `×`.
  - Khi bấm vào một tab, drawer chọn 6 tab **transition trượt thu vào** sang phải rồi drawer nội dung của tab đó **trượt mở ra mượt** từ phải sang trái.
- **Drawer nội dung Tab (Tab Content Drawer)**:
  - Mở ra từ `col 12` tới `col 7` (`width: 6 cols` / `50vw`, `height: 100vh`, `overflow-y: auto`), có backdrop mờ.
  - Header có nút **Quay lại (`←`)** để thu drawer nội dung và mở lại drawer chọn 6 tab, kèm nút `×` (hoặc bấm backdrop / nhấn `Esc`) để đóng hẳn.
  - Nội dung của tất cả 6 tab bên trong drawer đều **trình bày 1 cột dọc xuống (`100% width`)**, không dùng cuộn ngang.
  - Bỏ hoàn toàn hiệu ứng `transform` / `transition` khi hover trên các card option ở tất cả các tab.
  - Các tooltip `?` bung xuống dưới để không bị mép trên drawer che khuất.

#### Sub div 1 — Tab 1: Ring Materials
- H3: `Ring Materials`
- Bố cục **1 cột dọc** (`100% width` trong drawer 6-col).
- Mỗi card hiển thị: swatch màu kim loại tròn nhỏ, `h4` tên vật liệu theo đúng 1 ngôn ngữ đang chọn (`en` hoặc `vi`, không song ngữ), mô tả ngắn, giá thành; giữ trạng thái `selected` và `disabled` (`DIFFICULTY_SCORE_PENDING`).

#### Sub div 2 — Tab 2: Band Shape
- H3: `Band Shape`
- Bố cục **1 cột dọc** (`100% width`, bỏ cuộn ngang).
- Mỗi card hiển thị: `h4` tên dáng (1 ngôn ngữ đang chọn), mô tả ngắn; giữ trạng thái `selected` và `disabled`.

#### Sub div 3 — Tab 3: Gemstones
- H3: `Gemstones` + icon `?` tooltip giải thích mỗi viên đá tính `50.000đ` (không hiện pill giá vàng, không hiện bộ đếm tổng cạnh H3).
- Bố cục **1 cột dọc** (`100% width`); các box gồm 2 phần:
  - **a - Thông tin**: chia 2 dòng trên/dưới — trên: Tên đá; dưới: Mô tả thông tin.
  - **b - Điều khiển số lượng**: khi `qty = 0` hiện nút `+ Add`; khi `qty >= 1` chuyển thành bộ đếm `- [qty] +` (disable nút `+` khi tổng số đá toàn nhẫn đạt giới hạn `10`).

#### Sub div 4 — Tab 4: Decorative Attachments
- H3: `Decorative Attachments` + icon `?` tooltip giải thích mỗi decor giá `100.000đ` (không hiện pill giá vàng).
- Bố cục **1 cột dọc** (`100% width`, bỏ cuộn ngang): `h4` tên + mô tả ngắn.
- Click cả card để toggle chọn/bỏ chọn (multi-select); khi chọn đổi nền sang xanh nhạt (`#eff6ff`), giữ nguyên viền và không chèn dòng tích ở dưới.

#### Sub div 5 — Tab 5: Engraving
- H3: `Engraving` + icon `?` tooltip giải thích phí `+80.000đ` (không hiện pill giá).
- Khắc chữ & Ký hiệu chuẩn: bật/tắt, chọn vị trí (`INNER_BAND` / `OUTER_BAND`), nhập text / chọn symbol nhanh, thêm/xóa item (tối đa 2 vị trí), kèm cảnh báo bề mặt gồ ghề nếu cần.

#### Sub div 6 — Tab 6: Laser
- H3: `Laser` + icon `?` tooltip giải thích phí `+100.000đ/ảnh` (không hiện pill giá).
- Khắc ảnh Laser (`LaserEngravingImageCropper`): rộng `100%` trong drawer 6-col để dễ crop, chỉnh `contrast` / `sharpness` (`0..100`), chọn `INNER_BAND` / `OUTER_BAND` (tối đa 2 ảnh; chặn đặt `OUTER_BAND` khi nhẫn đang có đá ngoài).


## Tablet (768px - 1023px)
- **Div 0**: thu gọn padding nút hành động để vừa 1–2 hàng gọn gàng, không tràn mép màn hình.
- **Div 2 > Sub div 3 (Summary)**: cố định `white-space: nowrap` cho giá tổng (`Total estimated cost`) và giới hạn chiều rộng nhãn/giá trị (`min-width: 0`) để không bị cắt số tiền ở mép phải.
- **Div 3 (Trigger & Drawer)**: hoạt động tương tự Laptop (nút trigger -> drawer chọn 6 tab -> drawer nội dung từ `col 12` tới `col 7`), nhưng **bỏ hoàn toàn hiệu ứng hover**; nút trigger mặc định luôn có `width: 0.5 col` (`height: 50vh`) và icon hiển thị in đậm rõ (`opacity: 1`).

## Phone (< 768px)
- **Div 0**: giữ **1 hàng duy nhất** (`flex-wrap: nowrap`), ẩn `Advisory Estimate`, thu nút `Back`, `Save & Evaluate`, `Save & View in Saved Designs` thành nút icon gọn.
- **Hamburger Menu Bar**: dính ngay dưới `Div 0`; bấm vào sẽ mở **drawer tổng** hiển thị danh sách 6 tabs theo hàng dọc (kèm chấm đỏ báo lỗi nếu có).
- **Div 1 & Div 2**: xếp **hàng dọc** chiếm toàn bộ `100%` chiều ngang và cuộn dọc chung (`overflow-y: auto`), giữ khung Front View vuông căn giữa.
- **Mở Tab từ Hamburger**: bấm vào tab nào thì **thu drawer hamburger lại** và mở drawer nội dung tab tương ứng (trượt từ dưới lên, `max-height: 62vh`, nội dung bên trong xếp 1 cột dọc `100% width`, bấm `×` hoặc bấm ra ngoài để đóng).


# 3D Design

## Laptop