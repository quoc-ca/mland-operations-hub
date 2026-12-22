# Laptop

### Div 1
width: col 1 - col 3
height: 100vh - navbar.height - 15px

#### Sub div 1
h3: Hỗ trợ với nhân viên - left align
btn: + tư vấn mới - right align

#### Sub div 2
Chứa danh sách các chat gồm các thông tin:
- h4: (Nếu là thiết kế nhẫn) Tư vấn thiết kế/ (Nếu là tư vấn chung) Tư vấn chung - <Thời gian mở (ngày tháng giờ)>
- chi nhánh tiếp nhận
- dot trạng thái: xanh - đang mở, xám - đã đóng

### Div 2
width: col 4 - col 12
height = div1.height

#### Sub div 1
width: 100%
min-height: 15% (tự co giãn nếu nội dung header xuống dòng)

h4: tên đoạn chat - lấy từ div 1
trạng thái
btn đóng tư vấn

#### Sub div 2
flex: 1 (chiếm phần còn lại giữa Sub div 1 và Sub div 3, tự co lại khi Sub div 3 mở rộng)
chứa nội dung chat, scroll độc lập

#### Sub div 3 (Composer)
height: auto (mặc định 1 dòng, **không** hiển thị scrollbar khi chưa có nội dung hoặc nội dung ngắn)
max-height: 35% chiều cao Div 2 (tính cả thanh preview ảnh đính kèm nếu có)

##### sub div 1
width: 1 col (căn đáy `align-items: flex-end` khi thanh chat mở rộng nhiều dòng)
icon ảnh - bấm vào sẽ mở popup để đính kèm ảnh cho user.
khi gửi ảnh sẽ đính kèm ảnh vào thanh chat trước để user xem đúng ảnh không và user bấm gửi thì mới gửi.

##### sub div 2
width: 11 col
bo góc `22px` (không dùng `999px` để tránh méo khi nhiều dòng)
thanh chat (`textarea`) tự động mở rộng chiều cao theo nội dung nhập cho đến khi toàn bộ Sub div 3 chạm ngưỡng `35%` chiều cao Div 2; từ mức đó trở đi mới bật scroll dọc bên trong `textarea`.
có icon → ở cuối có width: 1 col nằm trong chính thanh chat (căn đáy), giống với messenger.

---

# Phone (< 768px / <= 767px)

### Bố cục chung
- Khung layout chiếm toàn bộ chiều rộng (`100%`), `height: calc(100dvh - navbar.height - 15px)`, `position: relative`, `overflow: hidden`.
- **Trạng thái ban đầu**: Luôn hiển thị `Div 1` (danh sách đoạn chat) trước — kể cả khi mở trang qua link `?designReference=...`.

### Div 1 (Danh sách đoạn chat)
- Chiếm `100%` chiều rộng và `100%` chiều cao khung layout.
- Bấm vào một đoạn chat trong danh sách (hoặc tạo xong tư vấn mới từ nút `+ tư vấn mới`) sẽ mở `Div 2`.

### Div 2 (Màn hình chat chi tiết)
- Đặt chồng lên `Div 1` (`position: absolute; inset: 0; width: 100%; height: 100%; z-index: 2`).
- **Hiệu ứng chuyển cảnh (Transition)**:
  - Khi mở đoạn chat: trượt từ **phải qua trái** (`translateX(100%)` → `translateX(0)`, `~280ms`).
  - Khi bấm quay lại: trượt từ **trái qua phải** (`translateX(0)` → `translateX(100%)`, `~280ms`) để ẩn đi và lộ lại `Div 1`.
- **Sub div 1 (Header)**: Gọn thành **2 dòng** để tối đa không gian đọc tin nhắn:
  - **Line 1**: Nút quay lại (`←`), `h1` tiêu đề ngắn (`Tư vấn thiết kế` hoặc `Tư vấn chung`, không kèm ngày giờ), và nút `⋮` (ba chấm dọc) bên phải.
  - **Line 2**: Badge trạng thái (`Đang mở` / `Đã đóng`) và các nút thao tác (`Đóng cuộc trò chuyện` / `Mở lại` / `Xóa`).
  - **Popup khi bấm `⋮`**: Mở modal vừa khít màn hình phone hiển thị thông tin đoạn chat gồm: **chi nhánh tiếp nhận** và **thông tin thiết kế** (hiển thị từng khối theo hàng dọc để không bị co nhỏ; không hiển thị các thông tin thừa như ID mẫu thiết kế hay nhãn "Thiết kế nhẫn tùy chỉnh").
- **Sub div 2**: Giữ nguyên cơ chế `flex: 1` cho vùng tin nhắn.
- **Sub div 3 (Composer)**:
  - Mặc định khi chưa focus thanh chat: `sub div 1` (nút chèn ảnh) chiếm `3 col`, `sub div 2` (thanh chat + nút gửi dùng flex để nút gửi luôn tròn không bị bóp) chiếm `9 col`.
  - Khi user bấm vào thanh chat và được focus: `sub div 1` transition thu về `2 col` và đổi thành nút `>`, `sub div 2` mở rộng ra `10 col`.
  - Khi user bấm nút `>`: `sub div 1` transition mở lại `3 col` và đổi về nút chèn thêm ảnh, `sub div 2` thu về `9 col`.
  - Giữ nguyên cơ chế auto-grow tối đa `35%` chiều cao `Div 2` như bản Laptop.
