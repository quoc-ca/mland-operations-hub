# Nội dung cần hỗ trợ cho FE-08: Địa chỉ và VNPay

**Date created**: 2026-11-02
**Date updated**: 2026-12-12
**Author**: Thinh
**Last updated by**: Thinh

Chào Sơn, mình cần hỗ trợ hai phần để nối vào checkout FE-08:

## 1. Địa chỉ nhận hàng

- Member có thể thêm, sửa, xóa, chọn và đặt địa chỉ mặc định trong profile hoặc khi checkout.
- Mỗi địa chỉ gồm tên người nhận, số điện thoại, tỉnh/thành, quận/huyện, phường/xã và địa chỉ chi tiết. Các cấp hành chính chọn từ danh sách chuẩn; địa chỉ cấp 4 của GHTK có thể bổ sung khi cần.
- FE-08 lấy địa chỉ đã chọn để tính phí GHTK và lưu lại thông tin tại thời điểm đặt hàng. Sửa địa chỉ trong profile sau đó không làm đổi đơn cũ.
- Hiện tại chỉ cần tính phí GHTK thật; tạo vận đơn và trạng thái giao hàng vẫn giả lập.

Nhờ Sơn cho mình biết API sổ địa chỉ hiện có hoặc dự kiến cung cấp để FE-08 nối vào.

## 2. Thanh toán VNPay

- Một lần checkout gộp có thể gồm đơn từ nhiều chi nhánh nhưng chỉ thanh toán VNPay một lần, bằng VND.
- Nhờ Sơn hỗ trợ đăng ký thanh toán cho `GroupedCheckout`, tạo URL VNPay và chuyển kết quả đã xác minh về FE-08 để cập nhật trạng thái đơn.
- Cần kiểm tra chữ ký, số tiền và xử lý callback lặp hoặc đến sau khi đơn đã hết hạn/hủy. Trang quay về từ VNPay chỉ hiển thị kết quả, không tự xác nhận thanh toán thành công.
- Đơn 0 đồng không cần chuyển sang VNPay.

Nhờ Sơn gửi lại contract/API tạo thanh toán và cách nhận kết quả sau khi chốt để hai phần nối với nhau.

## 3. Danh mục địa chỉ sau sáp nhập (cập nhật 2026-12-12)

> Đã xong 2026-12-12: Sơn đưa `VN-2026-V2` vào V228 (mã tỉnh GSO, Hà Nội `01`, Đà Nẵng `48`); FE-08 thêm V232 đổi mã tỉnh của chi nhánh. Phần dưới giữ lại để tham khảo.

GHTK chỉ tạo vận đơn khi phường/xã là tên **sau sáp nhập 1/7/2025**. Danh mục hiện tại (V166, `VN-2026-V1`) còn 63 tỉnh và phường/xã cũ, nên đơn có phường cũ đã bị gộp/đổi tên sẽ bị GHTK từ chối lúc Staff bấm "Đã chuẩn bị xong". Phần FE-08 đã sẵn sàng cho danh mục mới; khi Sơn cập nhật, mình cần:

- Thêm danh mục mới bằng **một migration mới** với một `directory_version` mới và đặt nó `ACTIVE`, không sửa V166. FE-08 đọc phiên bản qua `AdministrativeDirectoryFacade.activeDirectoryVersion()`.
- Phường/xã giữ `type` `WARD` / `COMMUNE` / `SPECIAL_ZONE` như hiện tại. Không cần cấp quận/huyện.
- `name` là đúng tên hành chính mới (ví dụ "Phường Hoàn Kiếm", "Phường An Hải"), vì FE-08 gửi đúng chuỗi này sang GHTK.
- Mã tỉnh: `retail_branch_delivery_zones` đang dùng **HN** cho Hà Nội và **DN** cho Đà Nẵng. Nếu danh mục mới giữ hai mã này thì không phải làm gì; nếu đổi mã thì báo mình để mình thêm migration đổi mã tỉnh của chi nhánh.

Sau khi danh mục mới `ACTIVE`:

- Các phường nội thành đã chọn theo danh mục cũ tự hết hiệu lực. Đơn giao tạm đi GHTK, và trang Manager "Vùng giao nội thành" báo Manager chọn lại.
- Địa chỉ đã lưu trong sổ địa chỉ của Member mà còn phường cũ thì Member cần chọn lại. Phần này thuộc sổ địa chỉ, Sơn quyết định cách nhắc hoặc chuyển đổi.
- Các đơn đã đặt trước đó giữ địa chỉ snapshot cũ, nên GHTK vẫn có thể từ chối. Staff xử lý từng đơn: liên hệ khách chuyển sang nhận tại cửa hàng hoặc huỷ.

### Cập nhật 2026-12-12 — FE-08 sửa tên trong VN-2026-V2 (Sơn đồng ý)

Kiểm tra V228: 34 tỉnh, 3.321 phường/xã, mã không trùng, số đơn vị của Hà Nội, Hải Phòng, Đà Nẵng, TP.HCM khớp số công bố. FE-08 thêm `V233__administrative_communes_v2_name_fixes.sql` (cập nhật theo mã, không sửa V228):

- Bốn tên lưu dạng Unicode tách dấu (NFD), nhìn giống nhưng không khớp khi GHTK so tên: 00385 Xã Trung Giã, 09784 Xã Đan Phượng, 09931 Xã Hưng Đạo, 20333 Đặc khu Hoàng Sa.
- 06325 "xã Bắc Sơn" viết thường → "Xã Bắc Sơn".
- Sau V233: 0 tên không NFC trên dev và test. FE-08 cũng chuẩn hoá NFC mọi tên/địa chỉ trước khi gửi GHTK.

Còn lại cho Sơn:

- ~~Tổng loại đơn vị: 709 `WARD` / 2.599 `COMMUNE`, trong khi số công bố khoảng 687 phường / 2.621 xã.~~ Đã đóng 2026-12-12: Sơn lấy danh mục từ nguồn của Chính phủ; loại của từng đơn vị khớp tên chính thức (709 "Phường …" là `WARD`, 2.599 "Xã …" là `COMMUNE`, 13 đặc khu là `SPECIAL_ZONE`, tổng 3.321). Số 687/2.621 là số ước lượng FE-08 đối chiếu, không phải lỗi dữ liệu.
- V228 chạy `TRUNCATE member_addresses`. Migration đã áp nên không sửa được; khi triển khai lên máy chủ có dữ liệu thật, toàn bộ sổ địa chỉ Member sẽ mất — cần báo trước hoặc sao lưu.
