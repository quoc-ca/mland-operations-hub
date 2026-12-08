---
id: E2E-012-027
feature: 012-workshop-ring-design-configuration
format_version: 2
test_level: e2e
test_case_type: P
author: Ngô Tiến Đạt
last_updated_by: Ngô Tiến Đạt
status: PASS
source_ref: spec.md#3.1
---

# E2E-012-027: Chọn chế độ thiết kế 3D từ màn hình khởi tạo, điều chỉnh đa phân đoạn và kiểm tra khóa bất biến 2D/3D

**Ngày tạo**: 2026-12-08
**Tác giả**: Ngô Tiến Đạt
**Ngôn ngữ & Viewport**: Tiếng Việt (`vi`) & Tiếng Anh (`en`); Desktop (`1280×800`) & Mobile (`390×844`)

## 1. Mục tiêu kiểm thử

Xác minh người dùng có thể chọn chế độ thiết kế **3D** song song với chế độ **2D** tại màn hình vào trang thiết kế, tùy chỉnh cấu trúc nhẫn đa phân đoạn (1–3 phân đoạn) với các biên dạng mặt cắt, bề mặt hoàn thiện (bao gồm `ball-peen`), xem khối lượng và điểm độ khó thay đổi theo tích phân đa phân đoạn, đồng thời đảm bảo một mẫu thiết kế đã tạo ở chế độ 3D không thể bị chuyển ngược sang 2D (và ngược lại).

## 2. Tiền điều kiện

- Hệ thống đang hoạt động bình thường, người dùng đăng nhập bằng tài khoản Hội viên đã xác minh email.
- Trên thiết bị Desktop (`1280×800`) hoặc Mobile (`390×844`), mở trình duyệt ở ngôn ngữ tiếng Việt và tiếng Anh để kiểm tra hiển thị.

## 3. Các bước thực hiện & Kết quả mong đợi

1. **Mở trang Khởi tạo Thiết kế Nhẫn**:
   - Người dùng truy cập mục thiết kế nhẫn từ thanh điều hướng.
   - **Kỳ vọng**: Màn hình hiển thị đầy đủ các lựa chọn bắt đầu, trong đó có hai tùy chọn rõ ràng song song cho **Thiết kế từ phôi trống 2D** và **Thiết kế tương tác 3D**, không có lỗi phông chữ, nhãn dịch đầy đủ ở cả ngôn ngữ VI và EN.
2. **Chọn bắt đầu với chế độ 3D**:
   - Người dùng chọn **Thiết kế 3D** và xác nhận tạo phôi 3D (hoặc chọn một mẫu gợi ý để mở trong trình cấu hình 3D).
   - **Kỳ vọng**: Khung dựng hình 3D tương tác tải lên rõ nét trong thời gian dưới 5 giây, không đứng khung hình, các bảng điều khiển thông số (Chất liệu, Số phân đoạn, Đá đính, Chi tiết gắn kèm, Khắc chữ/hình) hiển thị đầy đủ và không bị che khuất.
3. **Cấu hình đa phân đoạn & hoàn thiện bề mặt**:
   - Người dùng tăng số phân đoạn đai nhẫn lên **2 hoặc 3 phân đoạn**, chọn mặt cắt **Cạnh vát (Beveled)** và kiểu hoàn thiện bề mặt **Đập búa bi (Ball-peen)** cho Phân đoạn 1; giữ Phân đoạn 2 ở **Tròn cổ điển (Domed)** và **Đánh bóng (Polished)**.
   - Chỉnh độ rộng đai và độ dày đai ở các phân đoạn khác nhau.
   - **Kỳ vọng**: Mô hình nhẫn 3D cập nhật hình khối và vân bề mặt tức thì theo từng phân đoạn; bảng thông số ước tính cập nhật khối lượng, đơn giá nguyên liệu và độ khó chế tác theo công thức đa phân đoạn; có cảnh báo rõ ràng về bề mặt gồ ghề khi phối hợp hoàn thiện đặc biệt.
4. **Kiểm tra chuyển đổi ngôn ngữ & responsive**:
   - Chuyển đổi ngôn ngữ từ Tiếng Việt sang Tiếng Anh (và ngược lại) và thu hẹp cửa sổ về kích thước Mobile (`390×844`).
   - **Kỳ vọng**: Toàn bộ tiêu đề, nhãn biên dạng, mô tả độ hoàn thiện, nút hành động chuyển ngôn ngữ đồng bộ (không sót chữ ngôn ngữ cũ), giao diện Mobile sắp xếp gọn gàng không tràn ngang.
5. **Lưu bản nháp 3D & xác minh khóa bất biến chế độ 2D/3D**:
   - Người dùng nhấn **Lưu & Thẩm định thiết kế**.
   - Quay lại danh sách mẫu thiết kế đã lưu, mở lại mẫu vừa lưu.
   - **Kỳ vọng**: Mẫu được lưu thành công với nhãn **3D**, khi mở lại vẫn vào đúng trình chỉnh sửa 3D và không hiển thị tùy chọn chuyển mẫu này thành bản 2D (khóa bất biến chế độ).

<!-- EXECUTION:START -->
- Trạng thái: PASS
- Thực thi bởi: Ngô Tiến Đạt
- Ngày thực thi: 2026-12-08
- Ghi chú: Chạy qua Chrome `browsermcp` tại `http://localhost:5174`: mở `/design/rings`, chọn card 3D (`entry-3d-start-btn`), chỉnh Size 14, chia 2 phần (Phần 1 `beveled` + `ball-peen`, Phần 2 `domed` + `polished`), lưu `DSG-81116e53-f3a5-46c5-85cb-7045031959e9` thành công (0 console errors), mở lại từ `/my/designs` trỏ đúng `configure-3d?mode=EDIT` và không cho đổi sang 2D (từ chối backend `RENDER_MODE_IMMUTABLE`).
<!-- EXECUTION:END -->
