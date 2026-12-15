---
format_version: 2
id: E2E-011-003
feature: 011-review-management
test_level: e2e
test_case_type: A
source_ref: tasks.md#T060,tasks.md#T061,tasks.md#T064
target_url: http://localhost:5173/
actor_role: Member
browser_tool: browsermcp
health_urls:
  - http://localhost:5173
  - http://localhost:8080/actuator/health
test_data:
  fixture: review-member-cloudinary-and-balance-due
  account_ref: MEMBER_001
  isolation_key: E2E-011-003-20261213
cleanup:
  required: true
  method: clean-test-review-and-cloudinary
---

> **Phạm vi UI WIP:** Tạm bỏ qua kiểm tra bố cục CSS form đánh giá và teaser trang chủ (`DEFERRED (UI WIP)`); kiểm chứng hành vi nghiệp vụ trên luồng chặn Guest lookup (`401`), cổng nợ folio `BALANCE_DUE` (`T060`), tải ảnh đánh giá lên Cloudinary (`T061`–`T064`), ẩn review làm mất quyền xem ảnh và `technical-projection`.

# E2E-011-003: Đánh Giá Member-Only (`T060` Balance Gate) & Ảnh Cloudinary (`T061`–`T064`)

**Created**: 2026-12-13
**Updated**: 2026-12-13
**Owner**: Ngô Tiến Đạt

## 1. Scenario Charter

- **User goal**: Khách hàng (Member) kiểm tra danh sách đơn/vé đủ điều kiện đánh giá (vé còn nợ folio bị chặn), tải ảnh đánh giá lên Cloudinary, gửi và chỉnh sửa review công khai, sau đó Staff kiểm duyệt ẩn đánh giá làm ảnh đính kèm không còn truy cập được bởi người ngoài.
- **Starting context**: Mở trang chủ `http://localhost:5173/`. Có sẵn Guest chưa đăng nhập, `MEMBER_001` (sở hữu 1 vé đã check-in nhưng chưa tất toán folio và 1 đơn hàng đã giao/tất toán), Staff và Manager.
- **Scope**: Cô lập quyền Guest (`401`), chặn đánh giá vé còn `BALANCE_DUE`, lưu/đọc ảnh Cloudinary gắn theo vòng đời hiển thị của review (`PUBLIC` vs `HIDDEN`), chỉnh sửa giữ nguyên `PUBLIC` và quyền xem technical projection.
- **Out of scope**: Kiểm tra thẩm mỹ responsive của thẻ review và danh sách đánh giá (`DEFERRED (UI WIP)`).

## 2. Preconditions and Test Data

- [ ] Frontend (`http://localhost:5173`) và Backend (`http://localhost:8080/actuator/health`) sẵn sàng với Cloudinary hoạt động.
- [ ] Fixture `review-member-cloudinary-and-balance-due` với `isolation_key = E2E-011-003-20261213`.
- [ ] `MEMBER_001` có 1 vé workshop còn công nợ (`BALANCE_DUE`) và 1 đơn hàng/vé đã hoàn tất thanh toán để đánh giá.
- [ ] Tài khoản `STAFF` và `MANAGER` sẵn sàng để kiểm duyệt.

## 3. Exploratory Step Contract

### Step 1 — Kiểm tra quyền Guest đọc công khai nhưng bị chặn tra cứu đánh giá cá nhân

- **User charter**: Xác nhận Guest chỉ xem được danh sách đánh giá công khai và không còn tính năng tra cứu đánh giá bằng email/SĐT.
- **Explore & act**: Ở trạng thái chưa đăng nhập tại `target_url`, tìm tới khu vực đánh giá công khai từ giao diện và thử truy cập khu vực gửi đánh giá cá nhân.
- **Expected**:
  - Đánh giá công khai hiển thị an toàn, không lộ thông tin cá nhân gốc của người đánh giá.
  - Khi chưa đăng nhập, mọi thao tác tạo đánh giá hoặc tra cứu điều kiện đều yêu cầu đăng nhập (hoặc trả từ chối `401 REVIEW_NOT_AUTHORIZED`).
- **Decision rule**:
  - `CONTINUE`: Công khai đọc được an toàn, Guest bị chặn khởi tạo/tra cứu.
  - `LOG_AND_CONTINUE`: Hiển thị thông báo gợi ý đăng nhập còn đơn giản (`DEFERRED (UI WIP)` nếu là layout).
  - `STOP`: Guest gửi được đánh giá hoặc truy cập được trang điều kiện đánh giá không cần đăng nhập.

### Step 2 — Kiểm tra cổng `BALANCE_DUE` và tạo đánh giá kèm ảnh Cloudinary

- **User charter**: Member thấy vé còn nợ folio bị đánh dấu chưa đủ điều kiện, còn đơn đã hoàn tất cho phép tải ảnh Cloudinary và đăng đánh giá.
- **Explore & act**: Đăng nhập `MEMBER_001`, mở mục đánh giá của tôi để xem các nguồn đánh giá. Quan sát trạng thái vé còn công nợ (`BALANCE_DUE`), sau đó chọn nguồn đã hoàn tất, chọn tải lên 1 ảnh hợp lệ, nhập số sao + nội dung tiếng Việt và gửi đánh giá.
- **Expected**:
  - Vé còn nợ folio hiển thị rõ lý do chưa hoàn tất thanh toán (`BALANCE_DUE`) và không thể gửi review cho vé đó.
  - Đánh giá mới được tạo ở trạng thái `PUBLIC`, ảnh đính kèm hiển thị bình thường qua cơ chế stream ứng dụng của Cloudinary (không nhận base64 trực tiếp).
- **Decision rule**:
  - `CONTINUE`: `BALANCE_DUE` chặn đúng và ảnh Cloudinary tải lên, hiển thị bình thường.
  - `LOG_AND_CONTINUE`: Tốc độ tải ảnh mất hơn 3 giây nhưng dưới ngưỡng timeout.
  - `STOP`: Cho phép gửi review khi vé còn `BALANCE_DUE` hoặc từ chối upload Cloudinary khi cấu hình hợp lệ.

### Step 3 — Chỉnh sửa đánh giá & Staff ẩn đánh giá cô lập quyền đọc ảnh

- **User charter**: Member sửa đánh giá vẫn giữ trạng thái `PUBLIC`, sau đó Staff ẩn đánh giá làm ảnh không còn công khai nữa.
- **Explore & act**: Dùng `MEMBER_001` chỉnh sửa nội dung đánh giá vừa đăng và kiểm tra danh sách công khai. Tiếp theo đăng nhập Staff mở hàng đợi kiểm duyệt, thực hiện ẩn (`HIDDEN`) đánh giá kèm lý do. Mở lại bằng phiên Guest/Member khác kiểm tra xem đánh giá và ảnh đính kèm có bị ẩn hoàn toàn không, đồng thời kiểm tra Manager xem được chi tiết kỹ thuật.
- **Expected**:
  - Sau khi sửa bởi Member, đánh giá vẫn `PUBLIC`.
  - Sau khi Staff chuyển `HIDDEN`, người ngoài không xem được cả nội dung lẫn URL ảnh đính kèm của đánh giá đó; chỉ Manager/Admin xem được `technical-projection`.
- **Decision rule**:
  - `CONTINUE`: Cơ chế ẩn nội dung và cô lập media hoạt động đồng nhất.
  - `LOG_AND_CONTINUE`: Điểm trung bình sao cập nhật chậm một nhịp do cache ngắn hạn.
  - `STOP`: Ảnh của review `HIDDEN` vẫn đọc được trực tiếp bởi Guest hoặc Member bị rớt quyền `SUSPENDED` vẫn gửi được review.

## 4. Evidence and Findings

- Capture a screenshot for every `LOG_AND_CONTINUE` or `STOP` outcome.
- A `LOG_AND_CONTINUE` record contains: problem description, reproduction steps, screenshot path, and (when confirmed defect) its `BUG-LOG.md` reference.
- Capture console or network output only when it materially helps classify or reproduce the finding.

## 5. Execution History

<!-- EXECUTION:START -->
- Latest status: NOT_RUN
- Executed at: NOT_RUN
- Executed by: NOT_RUN
- Browser tool: browsermcp
- Final step: NOT_RUN
- Actual result: NOT_RUN
- Findings: NONE
- Evidence screenshots: NONE
- Bug references: NONE
<!-- EXECUTION:END -->
