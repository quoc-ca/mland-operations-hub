---
id: E2E-012-030
feature: 012-workshop-ring-design-configuration
format_version: 2
test_level: e2e
test_case_type: P
author: Ngô Tiến Đạt
last_updated_by: Ngô Tiến Đạt
status: PASS
source_ref: spec.md#4.2
---

# E2E-012-030: Luồng thiết kế 3D liên thông Đặt lịch Workshop, Tạo yêu cầu Thiết kế/Đơn hàng và Đính kèm trong Chat Tư vấn

**Ngày tạo**: 2026-12-08
**Tác giả**: Ngô Tiến Đạt
**Ngôn ngữ & Viewport**: Tiếng Việt (`vi`) & Tiếng Anh (`en`); Desktop (`1280×800`)

## 1. Mục tiêu kiểm thử

Xác minh mẫu thiết kế 3D sau khi lưu hoàn chỉnh hoạt động bình đẳng như mẫu 2D trên toàn hệ sinh thái: có ảnh xem trước rõ nét tại trang Thẩm định và Lịch sử thiết kế, có thể chọn để gửi Yêu cầu thiết kế / Đơn chế tác riêng, và có thể đính kèm trực tiếp vào phòng Chat Tư vấn với thẻ tóm tắt + popup xem chi tiết đa phân đoạn 3D.

## 2. Tiền điều kiện

- Tài khoản Hội viên đã đăng nhập và vừa hoàn tất lưu ít nhất 1 mẫu thiết kế 3D hợp lệ (nhiều phân đoạn, có đá và khắc chữ/hình) cùng ảnh đại diện chụp từ khung 3D.

## 3. Các bước thực hiện & Kết quả mong đợi

1. **Mở Trang Thẩm định & Lịch sử Thiết kế của tôi**:
   - Người dùng hoàn tất lưu mẫu 3D để đi tới màn hình Kết quả Thẩm định, sau đó truy cập mục **Thiết kế của tôi**.
   - **Kỳ vọng**: Cả hai màn hình đều hiển thị huy hiệu **3D**, ảnh thu nhỏ sắc nét của chiếc nhẫn 3D (không bị ảnh trắng/ảnh vỡ), thông số tổng khối lượng, số phân đoạn, điểm độ khó và gợi ý gói/chất liệu phù hợp.
   - Khi mở hộp thoại **Xem chi tiết thiết kế**, người dùng thấy thông tin từng phân đoạn (độ rộng, độ dày, biên dạng, bề mặt), số lượng đá và nội dung khắc.
2. **Sử dụng mẫu 3D cho Yêu cầu Thiết kế / Đơn chế tác riêng**:
   - Từ màn hình Thẩm định hoặc Lịch sử, người dùng chọn nút hành động đưa mẫu 3D sang quy trình **Đặt làm riêng / Gửi yêu cầu thẩm định thiết kế**.
   - **Kỳ vọng**: Mẫu thiết kế 3D được tự động gắn sẵn vào biểu mẫu yêu cầu, hiển thị ảnh thu nhỏ 3D và tóm tắt thông số giúp người dùng tự tin xác nhận gửi yêu cầu mà không phải nhập lại thông số.
3. **Đính kèm mẫu 3D trong phòng Chat Tư vấn**:
   - Người dùng mở giao diện **Chat Tư vấn** với cửa hàng, chọn chức năng **Đính kèm thiết kế**, chọn mẫu 3D vừa tạo và gửi tin nhắn.
   - Di chuột hoặc nhấn vào thẻ thiết kế đính kèm trong tin nhắn.
   - **Kỳ vọng**: Tin nhắn hiển thị thẻ thiết kế 3D kèm ảnh thu nhỏ và tóm tắt dạng `"Thiết kế 3D (N phần)..."`; popup xem nhanh hiển thị đầy đủ thông số kỹ thuật đa phân đoạn, độ khó và thông tin đính đá/khắc đúng chuẩn.

<!-- EXECUTION:START -->
- Trạng thái: PASS
- Thực thi bởi: Ngô Tiến Đạt
- Ngày thực thi: 2026-12-08
- Ghi chú: Chạy qua Chrome `browsermcp` với `DSG-81116e53-f3a5-46c5-85cb-7045031959e9`: trang Thẩm định hiển thị 3D, `3.89 g` (`Vượt mức +106.800 ₫`), `Gợi ý workshop`; `/my/designs` hiển thị thumbnail 3D, `Bạc Ý 925`, `Đã lưu`; trang Tạo yêu cầu custom (`/design-requests/new`) hiển thị ảnh 3D, `Thiết kế 3D (2 phần)` & `"UAT4 3D"`; `/member/consultations` hover `AttachedRingHoverRecap` hiển thị `3D (2 phần)` · `Ni 14` và gửi tin nhắn thành công (sau khi sửa `BUG-E2E-0062..0065`).
<!-- EXECUTION:END -->
