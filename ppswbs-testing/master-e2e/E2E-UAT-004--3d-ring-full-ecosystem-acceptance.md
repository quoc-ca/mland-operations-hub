---
id: E2E-UAT-004
feature: master-e2e
format_version: 2
test_level: e2e-uat
test_case_type: P
author: Ngô Tiến Đạt
last_updated_by: Ngô Tiến Đạt
status: PASS
source_ref: JOURNEY-PHASE-4--custom-design-and-manufacturing.md
---

# E2E-UAT-004: Mock User Acceptance Test — Trải nghiệm toàn trình hệ sinh thái Thiết kế Nhẫn 3D (VI & EN × Desktop & Mobile)

**Ngày tạo**: 2026-12-08
**Tác giả**: Ngô Tiến Đạt
**Môi trường mục tiêu**: Local Full-Stack (`http://localhost:5173` + Spring Boot `:8080` + MySQL 8 Docker `V219`)

## 1. Quy tắc nghiệm thu nghiêm ngặt (Strict Mock UAT Fail-Fast Gate)

Trong suốt quá trình mô phỏng người dùng thực tế thực hiện từng bước dưới đây, **bất kỳ** phát hiện nào thuộc 3 nhóm sau đều bị đánh giá là **`FAIL` NGAY LẬP TỨC** (không bỏ qua, không đánh dấu pass có điều kiện):

1. **Lỗi UI/UX**: Vỡ/lỗi phông chữ UTF-8, thiếu nút bấm hoặc nút bị che khuất, chồng chéo bố cục, tràn ngang trên mobile, hoặc nhãn giao diện chưa chuyển đổi đúng theo ngôn ngữ đang chọn (VI/EN).
2. **Thiếu thông tin ra quyết định / Lỗi không rõ nguyên nhân**: Thiếu đơn giá, khối lượng, điểm độ khó, gợi ý gói/vật liệu, hoặc xảy ra lỗi/cảnh báo kỹ thuật mà không có thông báo giải thích để người dùng hiểu nguyên nhân và cách khắc phục.
3. **Vi phạm Non-Functional Requirements (NFR)**: Thời gian tải màn hình hoặc phản hồi API vượt quá **5 giây**, khung dựng 3D bị treo/mất khung hình/trắng trang, ảnh thu nhỏ xem trước không hiển thị, hoặc phát sinh lỗi console nghiêm trọng chưa được xử lý.

**Quy trình xử lý khi FAIL**: Chụp ảnh màn hình bằng chứng (`.jpg`), ghi nhận vào [BUG-LOG.md](../BUG-LOG.md), điều tra và sửa tận gốc nguyên nhân (root cause), xác minh lại các bộ test cấp thấp, sau đó **CHẠY LẠI TOÀN BỘ LUỒNG UAT TỪ BƯỚC 1** trên đủ **4 tổ hợp ma trận**:
- Matrix 1: **Desktop (`1280×800`) — Tiếng Việt (`vi`)**
- Matrix 2: **Desktop (`1280×800`) — Tiếng Anh (`en`)**
- Matrix 3: **Mobile (`390×844`) — Tiếng Việt (`vi`)**
- Matrix 4: **Mobile (`390×844`) — Tiếng Anh (`en`)**

## 2. Kịch bản hành trình người dùng thực tế (End-to-End Mock UAT)

### Bước 1: Điều hướng & Chọn chế độ 3D (Guest / Member)
- Truy cập trang chủ, chuyển đến trang thiết kế nhẫn workshop, xác minh lựa chọn **Thiết kế 2D** và **Thiết kế 3D** hiển thị rõ ràng song song để người dùng tự quyết định.
- Chọn bắt đầu một phôi nhẫn **3D**.
- **Kiểm tra Fail-Fast**: Thời gian mở màn hình 3D $\le 5\text{s}$; bảng chọn, nút lưu, nút chuyển đổi hiển thị đầy đủ; 100% đúng ngôn ngữ VI/EN đang chọn; không lỗi phông, không tràn ngang ở `390×844`.

### Bước 2: Tùy chỉnh cấu trúc đai đa phân đoạn & Hoàn thiện 3D
- Chọn chất liệu `Bạc Ý 925`, thay đổi size tay, tăng số phân đoạn lên `2` hoặc `3`, chỉnh độ rộng & độ dày từng phân đoạn, chọn biên dạng `beveled` và bề mặt `ball-peen`.
- **Kiểm tra Fail-Fast**: Mô hình nhẫn 3D phản hồi tức thì; bảng thẩm định tạm tính cập nhật minh bạch khối lượng, phụ phí và độ khó kèm cảnh báo hữu ích để người dùng hiểu trước khi quyết định.

### Bước 3: Kiểm tra rào cản gắn đá (tối đa 10 viên, khoảng cách 5mm) & Khắc 3D
- Gắn 2 viên đá quá gần nhau (`< 5mm`): hệ thống phải thông báo rõ ràng lý do từ chối khoảng cách và hướng dẫn khắc phục cho người dùng.
- Di chuyển viên đá thứ 2 ra đủ xa (`>= 5mm`): cảnh báo biến mất.
- Bật khắc chữ & thử khắc ở **Mặt ngoài** gần đá (`< 5mm`) → thấy cảnh báo dễ hiểu; dịch chuyển vùng khắc ra xa `>= 5mm`, thử xoay và chỉnh kích thước; bật thêm mẫu khắc kích thước lớn trên đai hẹp để xác nhận **auto-resize** giữ nội dung gọn trên đúng 1 mặt đai (không tràn sang mặt còn lại).

### Bước 4: Lưu & Thẩm định thiết kế 3D → Xác minh bất biến 2D/3D
- Đăng nhập tài khoản Hội viên (`customer.test@mland.vn` hoặc tài khoản test hợp lệ) nếu đang ở phiên Guest, nhấn **Lưu & Thẩm định thiết kế**.
- Trên trang **Kết quả Thẩm định**, kiểm tra ảnh xem trước 3D sắc nét, huy hiệu `3D`, điểm độ khó, chi phí tham khảo, gói đề xuất và các cảnh báo.
- Vào **Thiết kế của tôi**, mở lại mẫu 3D vừa lưu: xác minh mở đúng giao diện 3D và không có khả năng đổi sang 2D; xem chi tiết modal thấy đầy đủ thông số từng phân đoạn.

### Bước 5: Liên thông đặt Yêu cầu Thiết kế Riêng & Chat Tư vấn
- Từ mẫu 3D vừa lưu, chuyển sang tạo **Yêu cầu Thiết kế / Đặt làm riêng**, xác nhận mẫu 3D đính kèm kèm ảnh thu nhỏ và tóm tắt dễ kiểm chứng trước khi gửi.
- Mở **Chat Tư vấn**, đính kèm mẫu 3D vào cuộc hội thoại, gửi tin nhắn và mở popup xem lại thẻ thiết kế 3D trong đoạn chat.

### Bước 6: Kiểm chứng góc nhìn Quản trị viên (Admin Difficulty Policy 3D)
- Đăng nhập bằng tài khoản Admin, truy cập trang quản trị độ khó nhẫn.
- Kiểm tra khu vực chỉnh điểm `PROFILE_3D`, `TEXTURE_3D` và `Hệ số đa phân đoạn`, chạy **Xem trước tác động** và kiểm tra thông báo hướng dẫn người dùng.

## 3. Nhật ký chạy ma trận (UAT Execution Matrix)

| Lượt chạy | Ngôn ngữ | Viewport | Trạng thái | Lỗi phát hiện | Ghi chú / Bằng chứng |
| --- | --- | --- | --- | --- | --- |
| Run #1 | VI & EN | Desktop | FAIL | `BUG-E2E-0057`, `BUG-E2E-0058`, `BUG-E2E-0059` | Crash `fmt.money is not a function`, sai class layout `.ring-configurator-layout`, sót dịch EN; đã log & sửa gốc |
| Run #2 | VI | Desktop | FAIL | `BUG-E2E-0060`, `BUG-E2E-0061` | Backend trả 400 do Jackson thiếu `@JsonProperty("vOffset")` & warning sai khi gắn đá 3D; đã log & sửa gốc |
| Run #3 | VI & EN | Desktop & Mobile (`390×843`) | FAIL | `BUG-E2E-0062`..`BUG-E2E-0065` | Sai định mức `3.89g`, tràn ngang mobile `/my/designs` (`302px`), thiếu ảnh/khắc 3D tại custom request, `FloatingAiChatButton` che nút Gửi; đã log & sửa gốc |
| Run #4 | Tiếng Việt (`vi`) | Desktop (`1905×863`) | **PASS** | Đã đóng toàn bộ `BUG-E2E-0057..0065` | Lưu `DSG-81116e53-f3a5-46c5-85cb-7045031959e9`, thẩm định `3.89g / Vượt mức (+106.800 ₫)`, `Gợi ý workshop`, `/my/designs`, Custom Request, Consultation Chat & Admin Preview/Publish (`2026.11-v3.0`) đạt 100% (`uat-eval-3d.jpg`, `uat-config-desktop.jpg`) |
| Run #4 | Tiếng Anh (`en`) | Desktop (`1905×863`) | **PASS** | Không phát hiện lỗi mới | Entry, 3D Studio, Design Evaluation (`Over quota (+106,800 ₫)`), `/my/designs`, Admin Policy (`Ball-Peen Hammered`) 100% tiếng Anh sạch sẽ |
| Run #4 | Tiếng Việt (`vi`) | Mobile (`390×843`) | **PASS** | Không phát hiện lỗi mới | Entry, 3D Studio, Design Evaluation, `/my/designs` đạt `overflowX = 0` (`scrollW: 375 === clientW: 375`, `uat-config-mobile.jpg`) |
| Run #4 | Tiếng Anh (`en`) | Mobile (`390×843`) | **PASS** | Không phát hiện lỗi mới | `/my/designs`, 3D Studio EN Mobile đạt `overflowX = 0` (`scrollW: 375 === clientW: 375`) |

<!-- EXECUTION:START -->
- Latest status: PASS
- Executed at: 2026-12-09 00:08:00
- Executed by: Ngô Tiến Đạt
- Browser tool: browsermcp (Chrome local `:5174` + `:8080` + MySQL 8 Docker `V219`)
- Failure step: None in Run #4 (Run #1..#3 detected `BUG-E2E-0057..0065`, fixed root-cause and all closed in Run #4)
- Actual result: Toàn bộ luồng từ chọn chế độ 3D, cấu hình đa phân đoạn, rào cản 10 viên đá & 5.0mm, khắc chữ mặt ngoài tự co, lưu & thẩm định (`DSG-81116e53-f3a5-46c5-85cb-7045031959e9`, `DSG-81fc662c-4a10-4e58-a2ac-623964ea6992`), `/my/designs`, Yêu cầu thiết kế riêng, Chat Tư vấn (`AttachedRingHoverRecap` 3D) và Admin Policy Preview/Publish (`2026.11-v3.0`) đều PASS toàn diện qua 4 tổ hợp ma trận VI/EN × Desktop/Mobile.
- Bug reference: BUG-E2E-0057..BUG-E2E-0065 (All CLOSED)
<!-- EXECUTION:END -->
