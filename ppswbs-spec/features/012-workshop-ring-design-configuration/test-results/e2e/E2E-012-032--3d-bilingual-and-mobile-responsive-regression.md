---
id: E2E-012-032
feature: 012-workshop-ring-design-configuration
format_version: 2
test_level: e2e
test_case_type: P
author: Ngô Tiến Đạt
last_updated_by: Ngô Tiến Đạt
status: PASS
source_ref: spec.md#3.1
---

# E2E-012-032: Kiểm tra hồi quy song ngữ (VI/EN) & đa kích thước (Desktop/Mobile) trên toàn bộ trình cấu hình 3D

**Ngày tạo**: 2026-12-08
**Tác giả**: Ngô Tiến Đạt
**Ngôn ngữ & Viewport**: Tiếng Việt (`vi`) & Tiếng Anh (`en`); Desktop (`1280×800`) & Mobile (`390×844`)

## 1. Mục tiêu kiểm thử

Đảm bảo toàn bộ giao diện trình cấu hình nhẫn 3D, màn hình chọn 2D/3D, hộp thoại chi tiết 3D, cảnh báo khoảng cách 5mm/auto-resize và trang quản trị độ khó hoạt động sạch sẽ trên cả hai ngôn ngữ **Tiếng Việt / Tiếng Anh** và trên cả hai khung hình **Desktop (1280×800) / Mobile (390×844)**: không lỗi phông UTF-8, không sót nhãn chưa dịch, không mất nút hành động, không tràn ngang hay chồng chữ, thời gian tải trang & phản hồi API đạt chuẩn dưới 5 giây.

## 2. Tiền điều kiện

- Hệ thống đầy đủ Backend + Frontend đang chạy ổn định.

## 3. Các bước thực hiện & Kết quả mong đợi

1. **Ma trận 1 & 2 — Desktop (`1280×800`) ở ngôn ngữ Tiếng Việt (`vi`) và Tiếng Anh (`en`)**:
   - Duyệt lần lượt: Chọn chế độ 2D/3D → Trình cấu hình 3D (điều chỉnh phân đoạn, đá 5mm, khắc chữ/hình) → Lưu & Thẩm định → Chi tiết 3D trong Lịch sử → Quản trị độ khó 3D.
   - Chuyển ngôn ngữ sang Tiếng Anh và lặp lại toàn bộ màn hình trên.
   - **Kỳ vọng**: Tất cả nhãn điều khiển, tên chất liệu/dáng/bề mặt/đá, cảnh báo 5mm, thông số độ khó và nút CTA dịch 100% đúng ngôn ngữ hiện chọn; không lỗi phông; không xuất hiện thông báo lỗi kỹ thuật khó hiểu; tổng thời gian tải và thao tác mỗi bước dưới 5 giây.
2. **Ma trận 3 & 4 — Mobile (`390×844`) ở ngôn ngữ Tiếng Việt (`vi`) và Tiếng Anh (`en`)**:
   - Thu hẹp khung nhìn trình duyệt về `390×844` ở Tiếng Việt, sau đó chuyển sang Tiếng Anh.
   - **Kỳ vọng**: Toàn bộ trang không có thanh cuộn ngang ngoài ý muốn; mô hình 3D vẫn quan sát và xoay được dễ dàng; các nút **Lưu & Thẩm định**, thanh chuyển đổi tab và hộp thoại xác nhận hiển thị trọn vẹn, bấm được bằng một chạm mà không bị che khuất hoặc chồng đè lên nhau.

<!-- EXECUTION:START -->
- Trạng thái: PASS
- Thực thi bởi: Ngô Tiến Đạt
- Ngày thực thi: 2026-12-08
- Ghi chú: Chạy lại đầy đủ trên Chrome `browsermcp` ở 4 tổ hợp (Desktop `1905px` VI/EN & Mobile `390×843` VI/EN): Entry, 3D Studio, Design Evaluation, `/my/designs`, Custom Request, Consultation Chat và Admin Policy đều đạt 0 tràn ngang (`overflowX = 0`), dịch song ngữ đầy đủ, thời gian phản hồi dưới 5s và không còn lỗi Feature-012 trên console (sau khi đóng `BUG-E2E-0057..0065`).
<!-- EXECUTION:END -->
