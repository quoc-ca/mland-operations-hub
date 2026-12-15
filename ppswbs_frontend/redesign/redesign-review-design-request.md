Màn chỉ tập trung vào phần nội dung không tính navbar bên trái (`.side-nav`) và subnav ở trên.

Màn hình dưới đây dành cho **Staff** (ưu tiên **Laptop** trước, mobile xử lý sau).

# Laptop (12-col CSS Grid)

### Div 1
- `width: col 1 - col 12`
- `H1`: `Thẩm duyệt Thiết kế ...`
- Metadata dưới `H1`: Mã tham chiếu (`requestReference`), Phiên bản (`requestVersion`), Loại khách (`Hội viên` / `Khách vãng lai`).
- Có một breakline ở dưới:
  - Nếu yêu cầu đang xử lý / active (`NEED_REVIEW`, `CLARIFICATION_REQUIRED`, `QUOTE_PENDING`): màu **xanh dương**.
  - Nếu yêu cầu đã đóng (`ACCEPTED`, `REJECTED`, `CANCELLED`): màu **xám**.

### Div 2
- `width: col 1 - col 12`
- `H2`: Trạng thái duyệt của Thiết kế, mỗi trạng thái có màu chữ khác nhau:
  - `ACCEPTED`: màu xanh lá
  - `REJECTED`: màu đỏ
  - `NEED_REVIEW`: màu cam
  - `CLARIFICATION_REQUIRED`: màu vàng/cam
  - `QUOTE_PENDING`: màu xanh dương/tím (chờ Manager duyệt)
- Ngay dưới `H2` là các `H3` ngữ cảnh (hiển thị khi có dữ liệu):
  - Banner kết quả / trạng thái chờ (kèm nút Manager Approve/Reject nếu role là `MANAGER` và đang `QUOTE_PENDING`).
  - Lý do Manager trả về (`managerRejectionNote`).
  - Phản hồi làm rõ từ khách hàng (`customerClarification`).
  - Mô tả ý tưởng tự do từ khách hàng (`cleanDescription`).

### Div 3
- `width: col 1 - col 12`
- `H3`: `Chi tiết thiết kế`
- Chia 2 cột với `align-items: start` (chiều cao tự nhiên theo nội dung).

#### Sub div 1
- `width: col 1 - col 6`
- Chứa 4 box xếp dọc lần lượt nội dung (giữ đủ chi tiết từ `Design3dDetailModal`):
  1. **Kích thước & Vật liệu** (Chất liệu, Dáng đai, Size nhẫn, Đường kính trong, Bản rộng đai, Độ dày đai)
  2. **Đá quý đính kèm** (Danh sách đá + số lượng hoặc Nhẫn trơn)
  3. **Nội dung Khắc Laser** (Chữ khắc + vị trí; ảnh khắc laser nếu có, click để mở popup zoom)
  4. **Giá ước tính** (Giá công thức Feature-012 + Độ khó tham khảo)

#### Sub div 2
- `width: col 7 - col 12`
- **Nếu là 2D (`designSnapshot`, `renderMode !== '3D'`):** chứa 3 box lần lượt nội dung:
  1. **Mặt chính diện** (Top / Front View từ `RingPreview`)
  2. **Mặt cạnh** (Side View từ `RingPreview`)
  3. **Kích thước nhẫn** (Size, chu vi mm, đường kính trong mm, bản rộng, độ dày)
- **Nếu là 3D (`renderMode === '3D'`):** gộp 2 góc thành khung `RingCanvas3D` xoay 360° + box **Kích thước nhẫn** ở dưới.
- **Nếu không có `designSnapshot` (chỉ có text/ảnh):** hiển thị trạng thái trống ("Chưa có bản vẽ kỹ thuật 2D/3D").

#### Sub div 3
- `width: col 1 - col 12`
- Chứa các card ảnh mẫu (gộp cả ảnh mẫu ban đầu `data.images` lẫn ảnh làm rõ `clarificationImages`, có badge phân biệt nguồn ảnh), hỗ trợ **scroll ngang** khi có nhiều ảnh.
- Mỗi card có thiết kế:
  - Ảnh: `width: 3 cols`; `height = width` (`aspect-ratio: 1 / 1`)
  - Tên ảnh bên dưới
- Bấm vào ảnh sẽ mở popup xem ảnh to hơn:
  - `width: col 3 - col 9`
  - Có khả năng **zoom in / zoom out / reset**, cuộn chuột để zoom, kéo/scroll khi phóng to, chuyển ảnh Trước/Sau, và nút Đóng.

---

### Div 4 (Drawer Thẩm duyệt & Báo giá)
- **Điều kiện hiển thị:** Chỉ hiển thị khi Staff có thể duyệt (`NEED_REVIEW` hoặc bị Manager trả về). Ẩn với các trạng thái đã đóng / đang chờ (`ACCEPTED`, `REJECTED`, `QUOTE_PENDING`, `CLARIFICATION_REQUIRED`).
- `width: 8 cols` — khi vào xem chi tiết thiết kế thì Div này ẩn bên phải màn hình.
- **Nút trigger bên phải màn hình** (floating cùng với scroll):
  - `width: 0.5 col` (nửa col 12), `height: 50vh`, `background`: xanh nước biển nhẹ, Google Icon mờ.
  - Khi chuột hover gần đến nút (vùng `col 9 - col 12`): nút mở rộng transition `width` lên `1 col` (full col 12).
  - Khi chuột vào hẳn trong `col 12`: icon hiển thị đậm rõ.
  - **Click vào nút:** `Div 4` transition trượt từ phải qua trái hiển thị ra màn hình (không tự đóng khi rời chuột).
  - **Đóng Drawer:** Bấm nút `(×)` trên Drawer hoặc click ra ngoài vùng Drawer (backdrop).

#### Sub div 1
- 3 nút hiển thị ngang lần lượt (Google Icons từ `Material Symbols Outlined` + nhãn ngắn):
  - `Accept` - màu xanh lá - icon `check_circle` - tooltip: *"Duyệt và gửi Báo giá"*
  - `Reject` - màu đỏ - icon `cancel` - tooltip: *"Từ chối thiết kế"*
  - `Need Clarify` - màu cam - icon `refresh` - tooltip: *"Yêu cầu làm rõ thông tin"*

#### Sub div 2 (giữ nguyên giá trị đã nhập khi chuyển qua lại giữa 3 tab)
- Nếu là `Accept`:
  - `input: number/numeric` - title: `Tổng tiền` - `width: 50%` (1 – 1.000.000.000 VNĐ)
  - `input: number/numeric` - title: `Thời hạn (24 - 72 Giờ)` - `width: 50%` (mặc định 72)
  - `input: text` - title: `Căn cứ tính giá (Tùy chọn)` - `width: 100%`
- Nếu là `Reject` / `Need Clarify`:
  - `input: text/textarea` - title: `Lý do` (bắt buộc)

#### Sub div 3
- `btn: Submit` - `width: 50%` - căn phải (`right align`), giữ bước xác nhận `<ConfirmDialog>` trước khi gửi API.

---

# Tablet (`768px – 1023px`)
- Giữ nguyên bố cục 12 cột, 2 cột `Sub div 1` / `Sub div 2`, gallery 4 card/hàng `Sub div 3`, và popup `58.33vw` (`min-width: min(440px, 90vw)`).
- **Nút trigger `Div 4`:** Bỏ hiệu ứng hover mở rộng (`0.5 -> 1 col`); giữ cố định `width: 0.5 col` (tối thiểu `40px`), `height: 50vh`, icon hiển thị đậm rõ luôn (`opacity: 1`).

---

# Phone (`<= 767px`)
- **Div 1 – Div 3:** Xếp dọc toàn bộ (`grid-column: 1 / -1`): `Div 1` -> `Div 2` -> `Sub div 1` (4 box thông số) -> `Sub div 2` (Mặt chính diện, Mặt cạnh, Kích thước nhẫn) -> `Sub div 3` (Carousel ảnh). Các cặp key-value trong box giữ 2 cột gọn hoặc 1 cột khi `< 400px`.
- **Sub div 3 (Carousel ảnh):**
  - Hiển thị 1 card ảnh vuông/lần (`aspect-ratio: 1 / 1`), có 2 nút tròn (`<` và `>`) nổi ở 2 bên ảnh để chuyển từng ảnh (vòng lặp khi tới đầu/cuối), kèm chỉ báo `1 / N` (ẩn 2 nút nếu chỉ có 1 ảnh).
  - Bấm vào ảnh vẫn mở Popup Zoom.
- **Popup xem ảnh:**
  - `width: 94vw; min-width: 0; max-height: 92vh;`
  - Thanh toolbar tự xuống 2 hàng gọn gàng (Hàng 1: Tên ảnh + Đóng; Hàng 2: nút Trước/Sau, `−`, `%`, `+`, `Reset`), giữ nguyên kéo/zoom 400% và khóa cuộn nền.
- **Nút trigger & Drawer `Div 4`:**
  - Nút trigger giữ ở cạnh phải, bỏ hover, icon đậm rõ (`opacity: 1`), thu ngắn chiều cao thành `height: 30vh` (`width: 40px`).
  - Drawer `Div 4` mở rộng `width: 92vw` (tối đa `100vw`); 3 nút `Accept` / `Reject` / `Need Clarify` xếp ngang gọn; 2 ô `Tổng tiền` & `Thời hạn` xếp dọc `100%`; nút `Submit` rộng `100%`.
