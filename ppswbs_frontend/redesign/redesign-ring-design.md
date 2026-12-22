# 2D design

## Laptop
- **Toàn trang `100vh`**: bỏ Navbar (`MainTopbar`) và Footer (`SiteFooter`) cho các trang thiết kế nhẫn (`/design/configure`, `/design/blank`, `/design/configure-3d`); khóa cuộn cả trang (`height: 100vh; overflow: hidden`).

### Div 0 (Top Action & Status Bar)
- `width`: col 1 - col 12.
- Bố cục thanh ngang:
  - **Bên trái**: nút `Back`, badge trạng thái `DRAFT`, và badge ngắn `Unsaved` (chỉ hiện khi `isDirty`). Bỏ badge `Giá tham khảo` (`Advisory Estimate`).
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
  - **Engraving** (text/symbol + ảnh khắc laser nếu có)
- Không hiển thị các dòng giá tham khảo/ước tính và **Tổng chi phí ước tính** trên màn thiết kế 2D; giá chỉ hiển thị sau khi bấm **Lưu & Thẩm định** (`Save & Evaluate`).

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
  - Các tooltip `?` bung xuống dưới (render qua Portal ra `document.body` để không bị `transform` của drawer làm lệch vị trí hoặc che khuất).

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
- **Khắc ảnh Laser (`LaserEngravingImageCropper`)**: rộng `100%` trong drawer 6-col để dễ crop, chỉnh `contrast` / `sharpness` (`0..100`), chọn `INNER_BAND` / `OUTER_BAND` (tối đa 2 ảnh; chặn đặt `OUTER_BAND` khi nhẫn đang có đá ngoài).

### Guideline & Onboarding (2D Design)
- **Trigger & Persistence**:
  - Tự động bật lần đầu khi user truy cập trang thiết kế 2D (lưu trạng thái đã xem/bỏ qua vào `localStorage`, ví dụ `ppswbs_2d_guideline_seen_v1`).
  - Có nút `Bỏ qua` / `×` (hoặc phím `Esc`) để đóng bất kỳ lúc nào; thêm nút icon `?` (`Hướng dẫn` / `Guide`) ở `Div 0` (cạnh badge trạng thái) để user mở lại tour bất cứ lúc nào.
  - Hỗ trợ song ngữ `vi` / `en` theo `useLanguage()`.
- **Tour Spotlight 4 bước (màn hình chính)**:
  - **Bước 1 — Giới thiệu**: Phủ nền tối toàn màn hình (`backdrop`), hiển thị thẻ chào mừng `Guideline sử dụng 2D Design` (mô tả ngắn quy trình thiết kế nhẫn 2D từ khung nhìn -> thông số -> tùy chỉnh trong drawer) cùng nút `Bắt đầu` / `Next` và `Bỏ qua`.
  - **Bước 2 — Top / Front View & Side View**: Khoanh sáng với viền **nét đứt** quanh khối `Top / Front View` (`Div 1`) và/hoặc `Side View` (`Div 2 > Sub div 1`), phần còn lại giữ nền tối; mô tả chức năng quan sát nhẫn từ trên xuống / mặt cắt và kéo thả vị trí từng viên đá quanh vòng nhẫn. Kèm mini-demo SVG mô phỏng thao tác kéo thả đá (không làm thay đổi `draft` / `isDirty`).
  - **Bước 3 — Sliders & Ring Size**: Khoanh sáng viền nét đứt quanh `Div 2 > Sub div 2` (tự động `scrollIntoView` nếu đang bị khuất trong vùng cuộn `Div 2`), mô tả chức năng chỉnh độ dày (`Thickness`), bản rộng (`Band Width`), chọn `Ring Size` (`6–29`) và xem quy đổi `Ø / C mm` + bảng Size Guide. Kèm mini-demo mô phỏng thanh trượt (không làm thay đổi `draft` / `isDirty`).
  - **Bước 4 — Drawer tùy chỉnh 6 Tab**:
    - Trên **Laptop / Tablet**: khoanh sáng viền nét đứt quanh nút trigger nổi cạnh phải (`Div 3`).
    - Trên **Phone (`< 768px`)**: khoanh sáng viền nét đứt quanh **Hamburger Menu Bar** ngay dưới `Div 0`.
    - Mô tả đây là nơi mở 6 tab tùy chỉnh chi tiết (`Materials`, `Band Shape`, `Gemstones`, `Decorative Attachments`, `Engraving`, `Laser`) và nút `Hoàn tất` (`Done`).
- **Hướng dẫn theo ngữ cảnh trong 6 Tab (Header `?` Tooltip + Demo)**:
  - Ở header H3 của cả 6 tab trong Drawer (`Materials`, `Band Shape`, `Gemstones`, `Decorative Attachments`, `Engraving`, `Laser`), gắn icon `?` (tích hợp gọn với tooltip phí nếu tab đã có `?`).
  - Khi bấm/mở `?`: hiển thị tooltip/popover bung xuống dưới mô tả ngắn gọn tab đó là gì, dùng để làm gì (và thông tin phí nếu có), kèm nút **`Xem demo` (`Watch demo`)** cho các tab có tương tác/hiệu ứng minh họa được (`Gemstones`, `Engraving`, `Laser`, `Band Shape`) để phát mini-animation SVG mô phỏng ngay trong popover — hoàn toàn sandboxed, **không** sửa state `draft` hay kích hoạt `isDirty`.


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
- **Toàn trang `100vh`**: bỏ Navbar (`MainTopbar`) và Footer (`SiteFooter`) cho `/design/configure-3d` (đã quy định ở đầu tài liệu); khóa cuộn cả trang (`height: 100vh; overflow: hidden`).

### Div tổng
- `width`: col 1 - col 12 (`display: grid; grid-template-columns: repeat(12, minmax(0, 1fr))`).
- `height`: `100vh; overflow: hidden`.

#### Sub Div 1 (3D Viewport & Floating Summary)
- `width`: col 1 - col 8 (`height: 100vh; position: relative; overflow: hidden`).
- **Nút Quay lại (`Back`) nổi góc trên-trái**: nền trắng, bo góc gọn, nằm nổi trên viewport 3D (trên Phone giữ ở `sub div 0`).
- **Canvas 3D (`RingCanvas3D`)**: chiếm `100%` chiều rộng và `100%` chiều cao `Sub Div 1` (`100vh`, bỏ bo góc), nền Three.js tối (`#111318`). Bỏ dòng chữ chú thích tương tác ở góc dưới-trái (đã chuyển vào Guidelines).
- **Nút `Hướng dẫn` (`Guidelines`)**: đặt nổi ở góc dưới-phải của viewport 3D.
- **Nét đứt chia Sector & Đánh số trên mô hình 3D**:
  - Khi `sectorCount > 1`, luôn vẽ các vòng nét đứt màu vàng đậm/dày (`#facc15`, dạng đoạn 3D nổi rõ) ôm sát mặt cắt vòng nhẫn tại từng góc ranh giới `theta_i = i * 2π / N`, **vuông góc với mặt phẳng nằm của nhẫn** (mặt phẳng XZ).
  - Đánh ký tự trực tiếp lên bề mặt ngoài mỗi sector (`S1`, `S2`, `S3`, ...) tại trung điểm góc của sector đó; làm nổi bật sector đang chọn (`selectedSectorIndices`).
  - Tự động ẩn toàn bộ nét đứt và nhãn `S1..SN` khi gọi `captureSnapshotDataUrl()` để ảnh snapshot lưu thiết kế không bị dính ký hiệu phụ trợ.
- **Kéo thả, Align & Vùng giới hạn `5 mm` trên 3D**:
  - **Hiệu năng kéo thả**: Cập nhật trực tiếp transform của mesh 3D theo `requestAnimationFrame` trong lúc kéo (không clone draft / không rebuild texture ở mỗi frame); chỉ commit state + undo snapshot khi `pointerup`.
  - **Align kiểu Canva**: Khi kéo đá hoặc khắc chữ/ảnh đến gần **đường cắt ngang giữa đai nhẫn** (`vOffset = 0`) hoặc **đường vuông góc chia đôi từng sector**, hiển thị đường gióng trên bề mặt 3D và hút nhẹ (magnetic snap) vào trục đó.
  - **Vượt qua đá khác & Vòng giới hạn `5 mm`**: Cho phép kéo đá A mượt xuyên qua vùng cấm `< 5.0 mm` của đá B để sang phía bên kia (hiện cảnh báo đỏ khi đang đè `< 5 mm`; nếu thả tay ngay chỗ vi phạm thì bật về vị trí hợp lệ cuối cùng). Trong lúc đang kéo, hiển thị vòng giới hạn bán kính `5.0 mm` quanh các đá/khắc lân cận trên bề mặt nhẫn 3D (không hiện badge số đo).
- **Banner `dragBlocked`**: hiển thị nổi ở góc trên-giữa trên nền canvas khi đang kéo vào vùng vi phạm khoảng cách tối thiểu `5 mm`.
- **Summary Drawer (trái)**: nút pill `Summary` cố định ở góc dưới-trái trên nền canvas; bấm vào sẽ trượt mở **drawer từ trái qua phải** (`width: 4 cols`), có backdrop mờ, nút `×` và phím `Esc` để đóng, hiển thị:
  - **Material**
  - **Structure** (`sectorCount` sectors · Size `X` · `C Y mm`)
  - **Estimated Weight** (`~g`, kèm chi tiết vượt định mức `3.0 g` nếu có)
  - **Specs** (số lượng đá, decor, khắc chữ/ảnh)

#### Sub Div 2 (Control Sidebar)
- `width`: col 9 - col 12 (`4 cols`, `height: 100vh; overflow-y: auto; overflow-x: hidden`).
- Bản thân `Sub Div 2` cuộn dọc độc lập bên trong (không cuộn cả trang); các `sub div` con được giãn cách rõ ràng (`gap` / nền trắng trên nền xám nhạt) và hiển thị đúng 1 ngôn ngữ đang chọn (`en` hoặc `vi`, chuẩn hóa tên option không lẫn Việt–Anh). Cuối `Sub Div 2` (trên Laptop/Tablet `>= 768px`) có khoảng trắng `250px` sau tab `Laser Images` để báo hiệu hết danh sách điều khiển.
- **Collapse 2 cấp + Transition mượt**:
  - Cấp 1: mỗi `sub div 1..6` đều có nút thu gọn/mở rộng trên header kèm transition mượt (mặc định mở `Material` và `Ring Size & Profiles`; mặc định thu gọn `Gemstones`, `Decoratives`, `Engraving`, `Laser Images`) và icon `?` tooltip giải thích tab là gì + cách sử dụng cơ bản.
  - Cấp 2: bên trong `Laser Images`, từng ảnh đã tải lên có nút thu gọn/mở rộng riêng trên header của ảnh (ảnh mới tải lên mặc định mở).
- Các tooltip `?` bung hợp lý để không bị mép trên/phải che khuất.

##### sub div 0 (Sticky Action & Status Bar)
- `position: sticky; top: 0; z-index: 20` ở đỉnh `Sub Div 2`.
- Nút `Save & Evaluate` kéo **full-width** (disable khi `!clientValidation.isValid` hoặc đang `saving`); bỏ badge `3D Studio · N phần`.
- Kèm badge `Unsaved` (khi `isDirty`), thông báo lỗi `commandError` / `firstValidationMsg`, và `guestSaveHint` (khi chưa đăng nhập, **cho phép bấm `×` để tắt**).

### Guideline & Live Demo (3D Design)
- **Trigger**: Tự động bật lần đầu (lưu `localStorage`, ví dụ `ppswbs_3d_guideline_seen_v1`) và mở lại qua nút `Hướng dẫn` (`Guidelines`) ở góc dưới-phải viewport 3D.
- **Luồng 8 bước**:
  - **Bước 1 — Giới thiệu**: Mở đầu `Hướng dẫn sử dụng Thiết kế 3D`.
  - **Bước 2 — 3D Viewport & Live Demo**: Khoanh sáng viewport 3D và chạy **live demo** camera 1 lần: xoay trái `15°` → xoay phải `30°` → xoay trái `15°` về vị trí ban đầu; tiếp tục xoay lên `15°` → xuống `30°` → lên `15°` về vị trí ban đầu. Có nút `Phát lại` (`Replay`) để xem lại; nếu user bỏ qua/đóng/chuyển bước giữa chừng thì dừng demo và reset camera về góc nhìn ban đầu.
  - **Bước 3–8 — 6 Tab Control Sidebar**: Đi tuần tự qua `Material`, `Ring Size & Profiles`, `Gemstones`, `Decoratives`, `Engraving`, `Laser Images` — tự động scroll sidebar tới từng tab, tự động mở (expand) tab đang giới thiệu và thu gọn lại khi sang bước kế (khôi phục trạng thái ban đầu khi đóng tour).

##### sub div 1 — Material
- H3: `Material`
- Trình bày **1 cột dọc** giống 2D (cho phép `overflow-x: auto` nếu cần): mỗi card gồm swatch màu kim loại tròn nhỏ, tên vật liệu theo đúng 1 ngôn ngữ đang chọn (`en` hoặc `vi`), mô tả ngắn, giá thành; giữ trạng thái `selected` và `disabled` (`DIFFICULTY_SCORE_PENDING`).

##### sub div 2 — Ring Size & Profiles
- H3: `Ring Size & Profiles`
- **Ring Size**: ô nhập `input[type="number"]` (`min: 6`, `max: 29`) kèm nút `-` / `+` ở hai bên và nút mở popup **Ring Size Guide** giống 2D (gõ tự do khi nhập, báo lỗi dưới ô nhập nếu trống/ngoài `6..29`, clamp khi `blur`), kèm chú thích `Ø ~X mm · C Y mm`.
- **Sector Count (`1..8`)** & **Sector Tabs** (khi `sectorCount > 1`): wrap gọn, không cuộn ngang.
- **Sliders**: `Thickness` (`1.0 - 3.0 mm`, step `0.1`) và `Band Width` (`1.5 - 6.0 mm`, step `0.1`) xếp dọc 1 cột (`100% width`).
- **Profile Shape (6)** & **Surface Texture (7)**: lưới 2 cột gọn trong `col 10–12`, không tràn ngang, không scroll ngang.

##### sub div 3 — Gemstones
- H3: `Gemstones` + icon `?` tooltip giải thích giá mỗi viên đá (bỏ mô tả đá và bỏ pill giá).
- Ban đầu chưa có đá hiển thị nút `+`. Khi bấm `+`, thêm 1 viên đá mới và hiển thị card cho từng viên (`G1`–`G10`):
  - Mã đá (`G1`, `G2`, ..., `G10`)
  - Dropdown chọn loại đá
  - Nút `(×)` xóa
- Click vào card để highlight viên đá tương ứng trên mô hình 3D; nút `+` vẫn hiện bên dưới khi tổng số đá `< 10`.

##### sub div 4 — Decoratives
- H3: `Decoratives` + icon `?` tooltip giải thích phí mỗi decor (bỏ pill giá vàng).
- Trình bày 1 cột dọc giống 2D: tên + mô tả ngắn; click cả card để toggle chọn/bỏ chọn, khi chọn đổi nền sang xanh nhạt (`#eff6ff`), giữ nguyên viền và bỏ badge `Active`.

##### sub div 5 — Engraving
- H3: `Engraving` + icon `?` tooltip giải thích phí `+80.000đ` (không ghi giá tiền ở ngoài tooltip).
- Tách riêng khỏi Laser Images: bật/tắt khắc chữ & ký hiệu, thêm/sửa/xóa tối đa 2 item (`TEXT` / `SYMBOL`), chọn `INNER_BAND` / `OUTER_BAND` (trên 3D cho phép chọn `OUTER_BAND` kể cả khi đã có đá ngoài miễn còn slot trống cách đá `>= 5.0 mm`; nếu kín hết chỗ thì báo lỗi hết khoảng trống), quick symbols, điều khiển vị trí 3D (`theta`, `vOffset`, auto-place), cảnh báo bề mặt gồ ghề nếu cần.

##### sub div 6 — Laser Images
- H3: `Laser Images` + icon `?` tooltip giải thích phí `+100.000đ/ảnh` (không ghi giá tiền ở ngoài tooltip).
- Tách riêng thành khối độc lập: dùng `LaserEngravingImageCropper` (upload ảnh, crop `160×160`, `contrast`/`sharpness`, `INNER_BAND`/`OUTER_BAND`, tối đa 2 ảnh) kèm thanh chỉnh vị trí/xoay/scale 3D bên dưới cho từng ảnh. Khác với 2D, trên 3D cho phép chọn `OUTER_BAND` kể cả khi đã có đá mặt ngoài, tự động tìm slot trống cách đá `>= 5.0 mm`; chỉ chặn và báo lỗi nếu vòng nhẫn kín đá không còn đủ khoảng trống.

## Tablet (768px - 1023px)
- Giữ bố cục **2 cột** cao `100vh`: `Sub Div 1` (Canvas 3D + Summary nổi) chiếm `col 1 - col 7`, `Sub Div 2` (Sidebar cuộn dọc) chiếm `col 8 - col 12`.

## Phone (< 768px)
- Bỏ khóa `100vh` toàn trang, chuyển sang **xếp dọc**:
  - `sub div 0` (thanh nút `Quay lại` + `Save & Evaluate`) cố định ở trên cùng (`position: sticky; top: 0; z-index: 30`).
  - `Sub Div 1` (Canvas 3D cao `~46vh`, kèm Summary gọn bên dưới hoặc nổi).
  - `Sub Div 2` (`sub div 1..6`) xếp dọc bên dưới và cuộn cùng trang.

