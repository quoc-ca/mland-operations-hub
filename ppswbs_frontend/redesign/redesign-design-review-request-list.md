Mô tả chỉ tập trung vào phần nội dung không tính navbar bên trái (`.side-nav`) và subnav ở trên.

Breakpoints: **Laptop (`>= 1024px`)** | **Tablet (`768px – 1023px`)** | **Phone (`<= 767px`)**

# Laptop (`>= 1024px`)

### Div 1
- `H1`: `Các yêu cầu` - `width: col 1 - col 12`

### Div 2
- `width: col 1 - col 12`

#### Sub div 1 (`width: 100%`, 12-col Grid)
- `input: text` - placeholder: `Mã tham chiếu`; `width: col 1 - col 5`
  - Tìm kiếm và lọc client-side ngay khi user nhập (trimmed, không phân biệt hoa/thường): ưu tiên kết quả khớp từ trái qua phải (`startsWith`) lên trước, sau đó hiện thêm kết quả chứa chuỗi (`includes`). Có nút `(×)` xóa nhanh.
- `selection-box`: Trạng thái - default: `Tất cả trạng thái` - `width: col 6 - col 10` - gồm đủ 5 trạng thái (`NEED_REVIEW`, `QUOTE_PENDING`, `ACCEPTED`, `REJECTED`, `CLARIFICATION_REQUIRED`).
- `reload-btn`: `Làm mới` - Google Icon `refresh` (`Material Symbols Outlined`, xoay khi đang tải) + chữ `Làm mới`, `width: col 11 - col 12` - reload lại API và giữ nguyên bộ lọc + từ khóa đang nhập.

#### Sub div 2 (`width: 100%`)
- Display table danh sách các request, luôn xếp từ **mới nhất đến cũ nhất** dựa vào `createdAt` (trong từng nhóm ưu tiên tìm kiếm).
- Table có 5 columns:
  1. `Mã tham chiếu` (chỉ mã `requestReference`, fallback `id` nếu thiếu; bọc `<Link>` hỗ trợ `Ctrl+Click` mở tab mới)
  2. `Thời gian gửi`
  3. `Người gửi` (`senderEmail` hoặc badge `Khách vãng lai`)
  4. `Trạng thái`
  5. `Mô tả` (cắt gọn tối đa 2 dòng ellipsis + `title` xem đầy đủ)
- Với từng row khi bấm vào bất kỳ vị trí nào sẽ nhảy tới trang chi tiết của request đó.
- Empty state phân biệt: chưa có dữ liệu từ API vs không khớp tìm kiếm (kèm nút `Xóa bộ lọc`).

---

# Tablet (`768px – 1023px`)
- Giữ thanh filter 1 hàng 12 cột như Laptop (nút `Làm mới` tự co gọn nếu chật).
- Giữ bảng 5 cột với `overflow-x: auto` nhẹ.

---

# Phone (`<= 767px`)
- **Sub div 1 (Filter):** Chia 2 hàng: Hàng 1 là ô tìm kiếm `Mã tham chiếu` (`100%`); Hàng 2 là `Dropdown Trạng thái` + nút `Làm mới`.
- **Sub div 2 (Danh sách):** Chuyển bảng 5 cột thành danh sách **Card dọc** (bấm cả card để vào chi tiết):
  - Dòng 1: `Mã tham chiếu` + `Badge Trạng thái`
  - Dòng 2: `Người gửi` + `Thời gian gửi`
  - Dòng 3: `Mô tả` (tối đa 2 dòng)
