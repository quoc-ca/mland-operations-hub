---
id: E2E-012-029
feature: 012-workshop-ring-design-configuration
format_version: 2
test_level: e2e
test_case_type: B
author: Ngô Tiến Đạt
last_updated_by: Ngô Tiến Đạt
status: PASS
source_ref: spec.md#4.2
---

# E2E-012-029: Khắc chữ và hình 3D với tự động co giãn vừa đai, di chuyển/xoay/chỉnh cỡ, cô lập mặt trong-ngoài và khoảng cách đá 5mm

**Ngày tạo**: 2026-12-08
**Tác giả**: Ngô Tiến Đạt
**Ngôn ngữ & Viewport**: Tiếng Việt (`vi`) & Tiếng Anh (`en`); Desktop (`1280×800`) & Mobile (`390×844`)

## 1. Mục tiêu kiểm thử

Xác minh các quy tắc chuyên biệt cho khắc 3D:
1. Nhẫn có gắn đá ở mặt ngoài **vẫn được phép khắc ở mặt ngoài** nếu chữ/hình khắc giữ khoảng cách tối thiểu **5mm** tới mọi viên đá (khác với chế độ 2D).
2. Nhẫn hỗ trợ người dùng thay đổi vị trí quanh nhẫn, độ lệch dọc đai, góc xoay, tỷ lệ kích thước.
3. Khi tải hình khắc kích thước lớn hoặc nhập chuỗi ký tự dài, hình khắc **tự động co kích thước (auto-resize)** để vừa vặn bên trong vùng an toàn của một mặt đai (trong hoặc ngoài) và **tuyệt đối không bị tràn (overflow) sang mặt đối diện**.

## 2. Tiền điều kiện

- Người dùng đang ở trình cấu hình nhẫn 3D với ít nhất 1 viên đá gắn tại mặt ngoài (vị trí phía trên mặt nhẫn).

## 3. Các bước thực hiện & Kết quả mong đợi

1. **Khắc mặt ngoài khi có đá (quy tắc mới của 3D)**:
   - Bật tùy chọn khắc chữ/hình và chọn mặt khắc **Mặt ngoài (Outer Band)**.
   - Đặt vị trí khắc chồng sát hoặc trong bán kính 5mm quanh viên đá.
   - **Kỳ vọng**: Hệ thống hiển thị thông báo rõ ràng rằng vùng khắc mặt ngoài đang vi phạm khoảng cách tối thiểu 5mm với viên đá gắn kèm và chỉ rõ hướng dẫn dịch chuyển ra xa.
2. **Dịch chuyển, xoay & chỉnh cỡ ra vùng an toàn (>= 5mm)**:
   - Di chuyển vùng khắc ra phía đối diện hoặc sang bên cạnh sao cho cách viên đá từ 5mm trở lên, thử chỉnh góc xoay và thanh phóng to/thu nhỏ.
   - **Kỳ vọng**: Cảnh báo biến mất, chữ/hình khắc xoay và thay đổi kích thước mượt mà trên bề mặt cong 3D; cho phép thẩm định & lưu thiết kế thành công mà không bị lỗi "có đá mặt ngoài thì cấm khắc mặt ngoài".
3. **Kiểm tra tự động co giãn (Auto-Resize) & cô lập mặt đơn (không overflow)**:
   - Chọn độ rộng đai hẹp (ví dụ `2.5 mm`), thử tải lên một hình ảnh vuông hoặc hình chữ nhật kích thước lớn hoặc nhập dòng chữ dài, đồng thời kéo thanh phóng đại lên mức cao.
   - Chuyển sang mặt còn lại (chuyển từ Mặt ngoài sang Mặt trong hoặc ngược lại để quan sát toàn bộ nhẫn 3D).
   - **Kỳ vọng**: Hình/chữ khắc tự động thu nhỏ nằm gọn trong biên an toàn theo bề rộng đai hiện tại, hiển thị thông báo/chỉ báo kích thước đã tự điều chỉnh cho người dùng dễ hiểu; tuyệt đối không có chi tiết khắc bị đâm xuyên hay tràn sang mặt bên kia của chiếc nhẫn.

<!-- EXECUTION:START -->
- Trạng thái: PASS
- Thực thi bởi: Ngô Tiến Đạt
- Ngày thực thi: 2026-12-08
- Ghi chú: Chạy qua Chrome `browsermcp`: trên mẫu có 2 viên đá mặt ngoài và bề mặt `ball-peen`, chọn `OUTER_BAND` với `"UAT4 3D"` tự đặt cách đá >= 5mm và lưu thành công (không bị quy tắc 2D chặn), cảnh báo bề mặt gồ ghề hiển thị đúng, kéo scale = `2.0` hiển thị `Auto-resize: thu còn 152% để vừa đai 3.5mm` cô lập đúng 1 mặt đai.
<!-- EXECUTION:END -->
