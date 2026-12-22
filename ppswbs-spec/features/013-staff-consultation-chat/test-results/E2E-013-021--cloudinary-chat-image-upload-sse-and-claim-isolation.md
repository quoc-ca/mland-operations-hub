---
format_version: 2
id: E2E-013-021
feature: 013-staff-consultation-chat
test_level: e2e
test_case_type: B
source_ref: spec.md#2026-11-22-saved-design-entry-point,tasks.md#T013-075
target_url: http://localhost:5173/
actor_role: Member
browser_tool: browsermcp
health_urls:
  - http://localhost:5173
  - http://localhost:8080/actuator/health
test_data:
  fixture: consultation-chat-cloudinary-media-and-sse
  account_ref: MEMBER_001
  isolation_key: E2E-013-021-20261213
cleanup:
  required: true
  method: close-test-conversation
---

> **Phạm vi UI WIP:** Tạm bỏ qua kiểm tra thẩm mỹ bong bóng chat, hover recap `AttachedRingHoverRecap`, smart scroll và giao diện redesign chat desktop (`9f11bde9`: `MemberConsultationPage.jsx`, `ChatMediaBar.jsx` `compactIconOnly` — `DEFERRED (UI WIP)`); kiểm chứng đầy đủ luồng nghiệp vụ gửi ảnh Cloudinary (`2026-12-11`), giới hạn 3 ảnh / tổng `10 MB`, `EMAIL_NOT_VERIFIED`, SSE cập nhật realtime, khóa tiếp nhận `CHAT_NOT_CLAIMED_BY_YOU` và đóng/ẩn hội thoại.

# E2E-013-021: Chat Tư Vấn — Gửi Ảnh Cloudinary, Chặn Base64/503, SSE Stream & Cách Ly Quyền Đọc Ảnh

**Created**: 2026-12-13
**Updated**: 2026-12-13
**Owner**: Ngô Tiến Đạt

## 1. Scenario Charter

- **User goal**: Member gửi tin nhắn kèm ảnh tham khảo qua Cloudinary trong cuộc trò chuyện tư vấn thiết kế với nhân viên, nhận phản hồi thời gian thực của Staff đã tiếp nhận (`claim`) và kết thúc/ẩn cuộc trò chuyện khi xong việc.
- **Starting context**: Bắt đầu tại trang chủ `http://localhost:5173/`. Có sẵn tài khoản `MEMBER_001` (đã xác minh email), tài khoản Member chưa xác minh email, `STAFF_A` và `STAFF_B` cùng chi nhánh, `STAFF_C` khác chi nhánh.
- **Scope**: Xác thực email khi gửi tin và upload ảnh (`EMAIL_NOT_VERIFIED`), upload tối đa 3 ảnh / `<= 10 MB` lên Cloudinary, từ chối base64 và fail-closed `503`, cách ly đọc ảnh theo thành viên tham gia hội thoại, nhận tin realtime qua SSE `/stream`, và ranh giới claim giữa các Staff.
- **Out of scope**: Kiểm tra bố cục CSS, responsive mobile và popup xem trước vòng nhẫn (`DEFERRED (UI WIP)`).

## 2. Preconditions and Test Data

- [ ] Frontend (`http://localhost:5173`) và Backend (`http://localhost:8080/actuator/health`) sẵn sàng với migration `V227+` và Cloudinary bật.
- [ ] Fixture `consultation-chat-cloudinary-media-and-sse` với `isolation_key = E2E-013-021-20261213`.
- [ ] Tài khoản Member chưa xác minh email, `MEMBER_001`, `STAFF_A`, `STAFF_B` (cùng chi nhánh), `STAFF_C` (khác chi nhánh).

## 3. Exploratory Step Contract

### Step 1 — Kiểm tra rào `EMAIL_NOT_VERIFIED` và upload ảnh Cloudinary hợp lệ / quá giới hạn

- **User charter**: Đảm bảo Member chưa xác minh email không thể tạo chat hay tải ảnh lên, còn Member hợp lệ tải được tối đa 3 ảnh (`<= 10 MB`).
- **Explore & act**: Đăng nhập bằng tài khoản Member chưa xác minh email từ `target_url`, vào mục Tư vấn và thử tạo cuộc trò chuyện hoặc tải ảnh lên. Sau đó chuyển sang `MEMBER_001`, tạo cuộc trò chuyện (gắn ngữ cảnh thiết kế thuộc sở hữu nếu có), chọn tải 3 ảnh hợp lệ, thử thêm ảnh thứ 4 hoặc tổ hợp vượt quá `10 MB` để kiểm tra thông báo chặn, rồi gửi tin nhắn kèm 3 ảnh hợp lệ.
- **Expected**:
  - Member chưa xác minh email bị chặn kèm thông báo yêu cầu xác minh email (`403 EMAIL_NOT_VERIFIED`).
  - `MEMBER_001` bị chặn nếu gửi quá 3 ảnh, tổng dung lượng `> 10 MB`, hoặc gửi chuỗi base64 qua API; khi Cloudinary lỗi dịch vụ trả thông báo `503` fail-closed.
  - Tin nhắn kèm 3 ảnh hợp lệ hiển thị đúng nội dung và ảnh cho người tham gia.
- **Decision rule**:
  - `CONTINUE`: Upload ảnh, giới hạn 3 ảnh/`10 MB` và rào xác minh email hoạt động đúng.
  - `LOG_AND_CONTINUE`: Nút chọn ảnh gọn (`compactIconOnly`) cần tinh chỉnh thêm CSS (`DEFERRED (UI WIP)`).
  - `STOP`: Cho phép Member chưa xác minh email upload ảnh, cho phép gửi `data:image/...`, hoặc vượt 3 ảnh / `10 MB`.

### Step 2 — Cô lập đọc ảnh theo chi nhánh/chủ sở hữu, SSE realtime & khóa claim của Staff

- **User charter**: Staff đúng chi nhánh nhận tin nhắn qua SSE, tiếp nhận cuộc trò chuyện và trả lời khách trong khi Staff khác không thể chen ngang hoặc đọc lén ảnh.
- **Explore & act**: Đăng nhập `STAFF_A` mở hộp thư tư vấn nhận cuộc trò chuyện vừa tạo, bấm Tiếp nhận (`Claim`) và gửi tin trả lời (đồng thời quan sát màn hình `MEMBER_001` tự cập nhật qua SSE). Dùng `STAFF_B` mở cùng cuộc trò chuyện ở chế độ xem và thử gửi tin nhắn. Dùng `STAFF_C` (khác chi nhánh) hoặc Member khác thử truy cập trực tiếp cuộc trò chuyện hoặc URL ảnh của hội thoại.
- **Expected**:
  - Tin nhắn của `STAFF_A` xuất hiện realtime trên cửa sổ của `MEMBER_001`.
  - `STAFF_B` bị chặn gửi tin vào cuộc trò chuyện đang do `STAFF_A` giữ (`403 CHAT_NOT_CLAIMED_BY_YOU`).
  - `STAFF_C` và Member ngoài cuộc không đọc được nội dung hội thoại lẫn ảnh đính kèm (`403` / `404`).
- **Decision rule**:
  - `CONTINUE`: Realtime SSE, khóa claim và cô lập media hoạt động chặt chẽ.
  - `LOG_AND_CONTINUE`: Polling fallback chạy song song khi tab nền đổi trạng thái.
  - `STOP`: Rò rỉ ảnh sang người ngoài hoặc Staff khác chi nhánh/chưa claim gửi được tin.

### Step 3 — Đóng cuộc trò chuyện và Member ẩn hội thoại đã đóng

- **User charter**: Staff hoặc Member đóng cuộc trò chuyện, chặn nhắn thêm và Member ẩn hội thoại khỏi danh sách cá nhân.
- **Explore & act**: Dùng `STAFF_A` hoặc `MEMBER_001` đóng cuộc trò chuyện, thử gửi thêm 1 tin nhắn sau khi đóng, sau đó Member thực hiện ẩn/xóa khỏi danh sách hiển thị cá nhân.
- **Expected**:
  - Gửi tin sau khi `CLOSED` bị từ chối (`409 CHAT_CONVERSATION_CLOSED`).
  - Hội thoại biến mất khỏi danh sách của Member sau khi ẩn (soft-hide) nhưng lịch sử kiểm toán/vận hành không bị mất.
- **Decision rule**:
  - `CONTINUE`: Đóng và soft-hide hội thoại đúng đặc tả.
  - `LOG_AND_CONTINUE`: Hộp thoại xác nhận ẩn cần chỉnh lại câu chữ (`DEFERRED (UI WIP)`).
  - `STOP`: Vẫn gửi được tin khi cuộc trò chuyện đã đóng hoặc cho phép ẩn cuộc trò chuyện đang `OPEN`.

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
