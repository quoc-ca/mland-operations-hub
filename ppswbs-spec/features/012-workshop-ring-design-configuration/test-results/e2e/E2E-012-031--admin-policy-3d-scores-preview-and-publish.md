---
id: E2E-012-031
feature: 012-workshop-ring-design-configuration
format_version: 2
test_level: e2e
test_case_type: P
author: Ngô Tiến Đạt
last_updated_by: Ngô Tiến Đạt
status: PASS
source_ref: spec.md#4.2
---

# E2E-012-031: Admin quản trị điểm độ khó 3D (`PROFILE_3D`, `TEXTURE_3D`, hệ số đa phân đoạn), Xem trước & Phát hành chính sách

**Ngày tạo**: 2026-12-08
**Tác giả**: Ngô Tiến Đạt
**Ngôn ngữ & Viewport**: Tiếng Việt (`vi`) & Tiếng Anh (`en`); Desktop (`1280×800`)

## 1. Mục tiêu kiểm thử

Xác minh Quản trị viên có thể xem và chỉnh sửa trực tiếp các trọng số mới phục vụ nhẫn 3D — bao gồm **Biên dạng 3D**, **Hoàn thiện bề mặt 3D** (có `ball-peen`), và **Hệ số thưởng đa phân đoạn** — chạy **Xem trước tác động** trước khi mở khóa nút **Phát hành**, và xác minh trình cấu hình 3D áp dụng phiên bản chính sách mới ngay khi phát hành mà không làm biến đổi các phiên bản thiết kế đã lưu trước đó.

## 2. Tiền điều kiện

- Tài khoản Quản trị viên (Admin) đã đăng nhập thành công.
- Đã có sẵn ít nhất một thiết kế 3D lưu ở phiên bản chính sách cũ để đối chiếu tính bất biến.

## 3. Các bước thực hiện & Kết quả mong đợi

1. **Mở trang Cấu hình Bảng điểm Độ khó Nhẫn**:
   - Quản trị viên truy cập mục quản trị chính sách độ khó nhẫn.
   - **Kỳ vọng**: Giao diện hiển thị phiên bản chính sách hiệu lực (`2026.12-v2.0` hoặc mới hơn), gồm đầy đủ nhóm điểm cho Biên dạng 3D (6 loại), Hoàn thiện bề mặt 3D (7 loại gồm Búa bi / Ball-peen), và ô cấu hình Hệ số cộng đa phân đoạn (`multiSectorBonus`).
2. **Thay đổi trọng số 3D & kiểm tra bắt buộc Xem trước trước khi Phát hành**:
   - Tăng điểm cho một tùy chọn 3D (ví dụ tăng điểm hệ số đa phân đoạn hoặc kiểu bề mặt 3D).
   - **Kỳ vọng**: Ngay sau khi sửa giá trị, nút **Phát hành chính sách mới** bị khóa lại và yêu cầu nhấn **Xem trước tác động** để thẩm định trước; mọi thông báo trạng thái rõ ràng ở cả VI và EN.
3. **Xem trước tác động & Phát hành chính sách mới**:
   - Nhấn **Xem trước tác động**, kiểm tra bảng so sánh mẫu cũ/mới, sau đó nhập lý do thay đổi và nhấn **Phát hành**.
   - **Kỳ vọng**: Phát hành thành công với mã phiên bản mới tăng dần; bảng lịch sử phát hành ghi nhận đúng người thực hiện và thời gian.
4. **Kiểm tra tác động tức thì lên mẫu 3D mới & tính bất biến của mẫu cũ**:
   - Mở lại trình cấu hình 3D cho một mẫu nhẫn mới với cấu hình đa phân đoạn vừa chỉnh trọng số.
   - Mở xem lại lịch sử của mẫu 3D đã lưu trước khi phát hành.
   - **Kỳ vọng**: Mẫu mới phản ánh đúng điểm độ khó theo chính sách mới; mẫu 3D đã lưu trước đó vẫn giữ nguyên điểm độ khó và nhãn phiên bản chính sách cũ.

<!-- EXECUTION:START -->
- Trạng thái: PASS
- Thực thi bởi: Ngô Tiến Đạt
- Ngày thực thi: 2026-12-08
- Ghi chú: Chạy qua Chrome `browsermcp` với tài khoản `admin.test@mland.vn` tại `/admin/ring-difficulty`: xác minh hiển thị nhóm `PROFILE_3D` (6), `TEXTURE_3D` (7, có `ball-peen`) và `multiSectorBonus` (`0.2500`) ở cả VI và EN; sửa thành `0.3000` khóa nút Công bố, bấm Xem trước (`STD-3D-MULTI-SECTOR`) mở khóa nút và công bố phiên bản `2026.11-v3.0`. Kiểm lại `DSG-81116e53...` giữ nguyên `2026.12-v2.0` (`6.7`), còn mẫu mới `DSG-81fc662c...` tính theo `2026.11-v3.0` (`2.6`).
<!-- EXECUTION:END -->
