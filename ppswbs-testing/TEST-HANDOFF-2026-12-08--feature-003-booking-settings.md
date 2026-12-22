# Test Handoff — Feature-003 Cấu hình đặt vé (thời gian đặt và tiền cọc)

Date created: 2026-12-08  
Date updated: 2026-12-08  
Author: Hồ Hoàng Quốc  
Last updated by: Hồ Hoàng Quốc

Phạm vi: 003.1 T216–T222 và 003.2 T220–T224 (FR-065–FR-069; xem spec 003.1/003.2).
Đây là bàn giao của Dev, không thay cho kịch bản E2E v2 của QA.

## Dev đã kiểm tra trên trình duyệt (local, 2026-12-08)

| # | Actor | Thao tác | Kết quả quan sát |
|---|---|---|---|
| 1 | Manager | `/operations/booking-settings`: 20/90/200.000 → 60/30/150.000 | "Đã lưu cấu hình đặt vé."; GET trả version 1 |
| 2 | Guest | Mở chi tiết gói Signature Workshop - Silver 925 | "đặt cọc tối đa 150.000 ₫ mỗi vé" |
| 3 | Guest | Đặt buổi đã bắt đầu khoảng 10 phút (hạn 60) | Giữ chỗ thành công `GRP-0A95AC065E554583BE8F`, thanh toán khi đặt 150.000 ₫, còn lại 660.000 ₫ |
| 4 | Manager | Đặt trước xa nhất = 7 ngày | Lịch Guest chỉ còn 08/12–14/12 |

Chưa kiểm tra trên trình duyệt: thanh toán VNPay, đặt trễ quá hạn bị từ chối, giá trị ngoài
khoảng cho phép, hai Manager lưu đồng thời, member đã đăng nhập.

## Gợi ý kịch bản biên cho QA

- Hạn đặt trễ 0 phút: buổi vừa bắt đầu không còn đặt được.
- Đổi cấu hình khi Guest đang ở trang checkout: báo giá/đặt theo giá trị mới, vé đã đặt giữ nguyên.
- Cọc lớn hơn giá vé sau ưu đãi.
- Giá trị biên 0/120 phút, 1/90 ngày, 5.000/10.000.000 ₫ và ngoài biên.
- Hai tab Manager cùng lưu: tab sau nhận thông báo xung đột phiên bản.
- Thanh toán đến muộn sau khi quá hạn đặt trễ (003.1 FR-068).

## Lưu ý môi trường

- Dữ liệu seed không có buổi vừa bắt đầu: Dev đã tạm dời giờ một buổi trong DB local rồi trả lại.
- `CORS_ALLOWED_ORIGINS` của `.env` local chỉ gồm `localhost:5173`; mở bằng `127.0.0.1` thì POST bị 403.
- `APP_MAIL_ADAPTER=smtp`: dùng email `@example.invalid` khi đặt thử.
