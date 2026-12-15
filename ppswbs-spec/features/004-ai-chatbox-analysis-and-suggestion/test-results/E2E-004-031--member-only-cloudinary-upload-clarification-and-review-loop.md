---
format_version: 2
id: E2E-004-031
feature: 004-ai-chatbox-analysis-and-suggestion
test_level: e2e
test_case_type: N
source_ref: spec.md#Session-2026-12-10,spec.md#access-and-state-rules-2026-11-26
target_url: http://localhost:5173/
actor_role: Member
browser_tool: browsermcp
health_urls:
  - http://localhost:5173
  - http://localhost:8080/actuator/health
test_data:
  fixture: custom-design-member-cloudinary-v22
  account_ref: MEMBER_001
  isolation_key: E2E-004-031-20261213
cleanup:
  required: true
  method: clean-test-dr-and-cloudinary
---

> **Phạm vi UI WIP:** Tạm bỏ qua kiểm tra thẩm mỹ CSS/layout màn tạo request, review và clarification (`DEFERRED (UI WIP)`); khi thực thi browser/API tập trung vào nghiệp vụ Member-only (`401`/`403 EMAIL_NOT_VERIFIED`), lưu trữ ảnh Cloudinary, clarification loop (`If-Match-Version`) & vòng lặp atomic Staff Quote + Manager Approve (`DR -> CO`).

# E2E-004-031: Vòng Đời Thiết Kế Tùy Chỉnh v2.2 — Member-Only, Cloudinary Persistence, Clarification & Vòng Lặp Thẩm Duyệt/Báo Giá

**Created**: 2026-12-13
**Updated**: 2026-12-13
**Owner**: Ngô Tiến Đạt

## 1. Scenario Charter

- **User goal**: Khách hàng (Member đã xác minh email) gửi yêu cầu thiết kế nhẫn tùy chỉnh kèm ảnh Cloudinary (và tùy chọn mẫu thiết kế 012), phản hồi yêu cầu làm rõ (`CLARIFICATION_REQUIRED`), sau đó Staff thẩm duyệt + đề xuất báo giá nguyên tử và Manager phê duyệt để sinh đơn hàng `CO-xxxx` ở trạng thái chờ thanh toán toàn bộ (`FULL_PAYMENT_PENDING`).
- **Starting context**: Người dùng truy cập trang chủ công khai (`http://localhost:5173/`). Có sẵn tài khoản Guest, Member chưa xác thực email, Member đã xác thực email, Staff chi nhánh và Manager.
- **Scope**: Bảo vệ Member-only & `EMAIL_NOT_VERIFIED`, ràng buộc đồng ý lưu ảnh 5 năm + 5 ảnh sắc nét + Cloudinary persistence, vòng lặp làm rõ có kiểm soát phiên bản (`If-Match-Version`) & thay/xóa ảnh cũ, và vòng lặp Staff `QUOTE_PENDING` -> Manager duyệt/từ chối.
- **Out of scope**: Kiểm tra căn chỉnh giao diện/responsive UI đang hoàn thiện (`DEFERRED (UI WIP)`); kiểm tra luồng thanh toán và giao nhận nội thành (tách sang `E2E-004-032`).

## 2. Preconditions and Test Data

- [ ] Frontend (`http://localhost:5173`) và Backend (`http://localhost:8080/actuator/health`) sẵn sàng với migration đến `V238`.
- [ ] Fixture `custom-design-member-cloudinary-v22` và khóa cô lập `E2E-004-031-20261213` sẵn sàng.
- [ ] Tài khoản `MEMBER_001` (đã xác minh email), tài khoản Member chưa xác minh email, `STAFF` và `MANAGER` sẵn sàng; mật khẩu lấy từ kho thông tin bảo mật được phê duyệt.
- [ ] Cloudinary hoạt động (có tình huống kiểm chứng fail-closed `503` khi mất kết nối storage).

## 3. Exploratory Step Contract

### Step 1 — Kiểm tra rào Guest và tài khoản Member chưa xác minh email

- **User charter**: Xác nhận khách vãng lai không thể gửi yêu cầu thiết kế tùy chỉnh và hội viên chưa xác thực email bị chặn gửi nhưng vẫn xem được danh sách yêu cầu của mình.
- **Explore & act**: Ở trạng thái chưa đăng nhập tại `target_url`, điều hướng tới khu vực yêu cầu thiết kế tùy chỉnh; tiếp theo đăng nhập bằng tài khoản Member chưa xác minh email và thử gửi một yêu cầu mới.
- **Expected**:
  - Người dùng chưa đăng nhập nhận yêu cầu đăng nhập khi khởi tạo yêu cầu và bị từ chối ở các thao tác bảo vệ.
  - Member chưa xác minh email xem được danh sách đơn của bản thân, nhưng khi gửi yêu cầu hoặc phản hồi làm rõ đều bị chặn kèm thông báo xác minh email (`EMAIL_NOT_VERIFIED`).
- **Decision rule**:
  - `CONTINUE`: Rào `401` (Guest) và `403 EMAIL_NOT_VERIFIED` hoạt động đúng, không rò dữ liệu.
  - `LOG_AND_CONTINUE`: Thông báo chưa rõ nghĩa trên UI (ghi chú phần UI đang WIP nếu thuộc CSS/layout).
  - `STOP`: Guest hoặc Member chưa xác minh email tạo được yêu cầu thiết kế mới thành công.

### Step 2 — Tạo yêu cầu kèm ảnh Cloudinary & kiểm tra file lỗi / thiếu cấu hình storage

- **User charter**: Member hợp lệ gửi yêu cầu kèm tối đa 5 ảnh sắc nét và tùy chọn mẫu thiết kế nhẫn từ tài khoản của mình.
- **Explore & act**: Đăng nhập `MEMBER_001`, mở mục tạo yêu cầu thiết kế tùy chỉnh từ thanh điều hướng, thử tải ảnh quá mờ hoặc không tích xác nhận điều khoản lưu trữ, thử chọn mẫu thiết kế không hợp lệ nếu có, rồi chọn đúng 2 ảnh hợp lệ cùng mô tả tiếng Việt UTF-8 + tick điều khoản xác nhận và gửi.
- **Expected**:
  - Ảnh mờ bị từ chối trước khi hoàn tất; thiếu xác nhận điều khoản bị chặn.
  - Khi gửi hợp lệ, yêu cầu mới xuất hiện ở trạng thái `"Đang xử lý"` / `NEED_REVIEW` và hiển thị lại đầy đủ các ảnh vừa tải (với `storage_provider = CLOUDINARY`, an toàn kể cả sau khi tải lại trang; trường hợp Cloudinary mất kết nối trả thông báo lỗi `503` fail-closed).
- **Decision rule**:
  - `CONTINUE`: Ảnh hiển thị ổn định từ Cloudinary, giữ nguyên cấu hình bảo mật theo chủ sở hữu.
  - `LOG_AND_CONTINUE`: Thông báo lỗi chất lượng ảnh chậm nhưng chặn đúng logic.
  - `STOP`: Cho phép bỏ qua điều khoản, lưu ảnh lỗi/mồ côi hoặc rơi về local fallback khi Cloudinary tắt.

### Step 3 — Vòng lặp nhân viên yêu cầu làm rõ (`CLARIFICATION_REQUIRED`) & thay thế ảnh có kiểm soát phiên bản

- **User charter**: Nhân viên yêu cầu khách hàng bổ sung thông tin/ảnh mới và khách hàng cập nhật đúng phiên bản hiện hành.
- **Explore & act**: Đăng nhập bằng tài khoản Manager để kiểm tra rào quyền ở trạng thái `NEED_REVIEW`, sau đó đăng nhập bằng tài khoản Staff mở yêu cầu ở Bước 2 và gửi yêu cầu làm rõ kèm giải thích. Quay lại phiên `MEMBER_001` để phản hồi bằng ảnh mới thay thế ảnh cũ (và thử gửi đè ở một tab cũ để kiểm chứng xung đột phiên bản).
- **Expected**:
  - Manager bị chặn quyết định trực tiếp khi chưa qua bước Staff.
  - Staff yêu cầu làm rõ thành công; Member nhìn thấy lý do làm rõ, gửi cập nhật thành công và ảnh bị thay thế không còn hiển thị trong yêu cầu nữa.
  - Tab mang phiên bản cũ nhận cảnh báo xung đột (`409`) và không ghi đè dữ liệu mới.
- **Decision rule**:
  - `CONTINUE`: Clarification loop giữ nguyên lịch sử phiên bản và dọn ảnh cũ sau khi lưu.
  - `LOG_AND_CONTINUE`: Khác biệt nhỏ về nhãn hiển thị UI (`DEFERRED (UI WIP)`).
  - `STOP`: Ghi đè dữ liệu khi phiên bản cũ xung đột hoặc mất thông tin phản hồi của khách.

### Step 4 — Staff Accept + Báo giá nguyên tử (`QUOTE_PENDING`) & Manager Phê duyệt/Từ chối

- **User charter**: Staff chốt chấp nhận thiết kế kèm số tiền báo giá và thời hạn, sau đó Manager từ chối một lần rồi phê duyệt ở lần trình lại để tạo đơn gia công.
- **Explore & act**: Với tài khoản Staff, mở lại yêu cầu đã làm rõ, chọn Chấp nhận kèm số tiền và thời hạn (24–72h). Chuyển sang Manager từ chối báo giá kèm lý do; Staff rà soát và gửi lại báo giá hợp lệ; Manager phê duyệt cuối cùng.
- **Expected**:
  - Trong thời gian `QUOTE_PENDING`, Member chỉ nhìn thấy trạng thái `"Đang xử lý"` (không lộ giá nháp hay lý do trả về nội bộ giữa Staff và Manager).
  - Sau khi Manager phê duyệt lần 2, Member nhìn thấy đơn hàng gia công mới (`CO-...`) ở trạng thái chờ thanh toán toàn bộ (`FULL_PAYMENT_PENDING`) với tổng tiền và hạn thanh toán chính xác.
- **Decision rule**:
  - `CONTINUE`: Luồng `DR -> CO` tạo đúng 1 đơn hàng khi Manager duyệt và giấu trạng thái nội bộ trước thời điểm duyệt.
  - `LOG_AND_CONTINUE`: Email thông báo chờ gửi chậm nhẹ trong hàng đợi `007`.
  - `STOP`: Lộ giá nháp/lý do nội bộ cho Member khi chưa duyệt, hoặc Staff tự duyệt được báo giá.

## 4. Evidence and Findings

- Capture a screenshot for every `LOG_AND_CONTINUE` or `STOP` outcome.
- A `LOG_AND_CONTINUE` record contains: problem description, reproduction steps, screenshot path, and (when confirmed defect) its `BUG-LOG.md` reference.
- Capture console or network output only when it materially helps classify or reproduce the finding (và lưu ý kiểm tra trạng thái `GAP-004-04` liên quan đến endpoint `PriceProposalController` cũ).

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
