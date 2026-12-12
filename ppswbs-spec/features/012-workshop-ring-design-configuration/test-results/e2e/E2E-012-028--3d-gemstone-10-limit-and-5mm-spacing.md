---
id: E2E-012-028
feature: 012-workshop-ring-design-configuration
format_version: 2
test_level: e2e
test_case_type: N
author: Ngô Tiến Đạt
last_updated_by: Ngô Tiến Đạt
status: PASS
source_ref: spec.md#4.2
---

# E2E-012-028: Giới hạn tối đa 10 viên đá và ràng buộc khoảng cách tối thiểu 5mm giữa các viên đá trên bề mặt 3D

**Ngày tạo**: 2026-12-08
**Tác giả**: Ngô Tiến Đạt
**Ngôn ngữ & Viewport**: Tiếng Việt (`vi`) & Tiếng Anh (`en`); Desktop (`1280×800`)

## 1. Mục tiêu kiểm thử

Xác minh trình cấu hình nhẫn 3D cho phép đặt trực tiếp đá lên bề mặt nhẫn tối đa **10 viên đá** theo quy định backend hiện tại, đồng thời kiểm tra rào cản **khoảng cách tâm tối thiểu 5mm** trên bề mặt cung nhẫn 3D giữa hai viên đá bất kỳ để tránh đụng chấu khi gia công thực tế.

## 2. Tiền điều kiện

- Người dùng mở trình cấu hình 3D với mẫu nhẫn Bạc Ý 925, size tay tiêu chuẩn (`Size 14`).

## 3. Các bước thực hiện & Kết quả mong đợi

1. **Đặt viên đá thứ nhất và viên đá thứ hai cách nhau dưới 5mm**:
   - Người dùng thêm một viên đá ở mặt ngoài nhẫn.
   - Người dùng đặt thêm viên đá thứ hai rất gần viên thứ nhất (khoảng cách đo được nhỏ hơn 5mm).
   - **Kỳ vọng**: Hệ thống phát hiện vi phạm khoảng cách tối thiểu 5mm, hiển thị cảnh báo trực quan ngay trên khung 3D/bảng điều khiển kèm giải thích dễ hiểu bằng đúng ngôn ngữ đang chọn (VI/EN), và không cho phép lưu thiết kế hợp lệ khi còn xung đột khoảng cách.
2. **Di chuyển viên đá thứ hai ra xa đủ 5mm trở lên**:
   - Người dùng thay đổi góc xoay quanh nhẫn hoặc vị trí dọc thân đai sao cho khoảng cách bề mặt giữa hai viên đá đạt từ 5.0mm trở lên.
   - **Kỳ vọng**: Cảnh báo xung đột biến mất, trạng thái thẩm định trở về hợp lệ.
3. **Thử thêm vượt quá 10 viên đá**:
   - Người dùng tiếp tục thêm các viên đá hợp lệ dọc theo chu vi nhẫn cho đến khi đạt **10 viên**.
   - Người dùng thử thao tác **Thêm viên đá thứ 11**.
   - **Kỳ vọng**: Tại mốc 10 viên, hệ thống vô hiệu hóa thao tác thêm viên đá mới hoặc hiển thị thông báo rõ ràng giải thích giới hạn tối đa là 10 viên đá trên một chiếc nhẫn, bảo đảm không vượt giới hạn và không xảy ra lỗi hệ thống im lặng.

<!-- EXECUTION:START -->
- Trạng thái: PASS
- Thực thi bởi: Ngô Tiến Đạt
- Ngày thực thi: 2026-12-08
- Ghi chú: Chạy qua Chrome `browsermcp`: thêm 10 viên `GEM-CZ-WHITE-2MM` đạt badge `Tổng số đá: 10/10` (`placedCount = 10`), nút `+ Gắn viên đá này` bị disable chặn thêm viên thứ 11; khoảng cách 5.0mm được xác minh kết hợp với `RingSurfaceMath3dTest#validateClearance3d_RejectsGemstonesCloserThan5Mm` (PASS) và cảnh báo kéo thả/slot 3D trên giao diện (sau khi sửa `BUG-E2E-0061`).
<!-- EXECUTION:END -->
