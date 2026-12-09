---
format_version: 2
id: E2E-003-001
feature: 003-workshop-management/003.1-workshop-booking
test_level: e2e
test_case_type: N
source_ref: spec.md#SC-005, spec.md#FR-045
task_ref: tasks.md#T117
target_url: http://localhost:5173/
actor_role: Guest
browser_tool: browsermcp
health_urls:
  - http://localhost:5173
  - http://localhost:8080/v3/api-docs
test_data:
  fixture: any published workshop with at least one bookable package on the local seed
  account_ref: NONE (anonymous Guest)
  isolation_key: E2E-003-001-20261209
cleanup:
  required: true
  method: clear the browser cart (remove the added line in the UI) and leave the booking screen without confirming; no quote, hold or booking group is created
---

# E2E-003-001: Khách tới chỗ đặt vé của một gói trong tối đa 3 bước, qua "Đặt ngay" và "Thêm vào giỏ"

**Created**: 2026-12-09
**Updated**: 2026-12-09
**Owner**: QA Agent (T117, feature 003.1)

## 1. Scenario Charter

- **User goal**: Một khách chưa đăng nhập muốn chọn một workshop, chọn một gói của workshop đó và tới được chỗ bắt đầu đặt vé, nhanh nhất có thể.
- **Starting context**: Khách mở trang chủ Mland, biết Mland có tổ chức workshop. Không biết đường dẫn nội bộ nào.
- **Definition of "primary interaction step"** (cách đo SC-005): một thao tác chủ động đưa khách tới màn hình/trạng thái mới trên đường tới chỗ đặt vé (bấm một thẻ, một nút, một liên kết). Không tính: cuộn trang, đóng banner cookie/thông báo, và các thao tác điền chi tiết ngay tại chỗ đặt vé (chọn ngày/ca, số người). Bước đếm bắt đầu **tại trang danh sách workshop**; việc từ trang chủ tới danh sách workshop được ghi nhận riêng, không cộng vào ba bước.
- **Booking entry point**:
  - Lối "Đặt ngay": màn hình đặt vé của đúng gói đó (nơi khách bắt đầu chọn ca/số người và đi tới báo giá), không qua trang giỏ.
  - Lối "Thêm vào giỏ": giỏ có dòng của đúng gói đó và có lối đi tiếp để đặt/báo giá.
- **Scope**: Đếm bước cho cả hai lối; kiểm tra gói đúng được mang theo; ca bất thường: bấm đúp "Thêm vào giỏ" và tải lại trang khi đang ở chỗ đặt vé (FR-045: giỏ chưa báo giá sống trong trình duyệt).
- **Out of scope**: Báo giá, giữ chỗ, thanh toán, vé; tài khoản Member; giao diện mobile.

## 2. Preconditions and Test Data

- [ ] Hai endpoint trong `health_urls` sẵn sàng.
- [ ] Có ít nhất một workshop đang mở bán với ít nhất một gói có thể đặt.
- [ ] Không cần tài khoản; phiên ẩn danh.
- [ ] Giỏ trình duyệt rỗng khi bắt đầu (nếu giỏ còn dòng cũ, xóa qua UI trước khi đếm bước).

## 3. Exploratory Step Contract

### Step 1 — Tìm trang danh sách workshop

- **User charter**: Từ trang chủ, tôi muốn xem các workshop Mland đang có.
- **Explore & act**: Quan sát trang chủ, dùng lối mà khách thấy được (menu, nút, liên kết) để mở danh sách workshop. Ghi lại số thao tác (không tính vào SC-005).
- **Expected**:
  - Trang hiển thị danh sách nhiều workshop dưới dạng thẻ/mục, mỗi mục có tên workshop.
  - Không yêu cầu đăng nhập để xem danh sách.
- **Decision rule**:
  - `CONTINUE`: danh sách workshop hiện ra cho khách ẩn danh.
  - `LOG_AND_CONTINUE`: tới được danh sách nhưng cần hơn 2 thao tác từ trang chủ, hoặc có lỗi hiển thị không chặn.
  - `STOP`: không tìm được danh sách, trang lỗi/trắng, hoặc bị buộc đăng nhập.

### Step 2 — Lối "Đặt ngay": từ danh sách tới chỗ đặt vé của một gói

- **User charter**: Tôi chọn một workshop, chọn một gói và muốn đặt ngay.
- **Explore & act**: Bắt đầu đếm từ trang danh sách. Chọn một workshop, quan sát trang của nó, tìm gói và lối "Đặt ngay" của gói đó, bấm. Ghi lại từng thao tác chính và tên gói đã chọn.
- **Expected**:
  - Trang workshop/gói có cả hai lựa chọn "Đặt ngay" và "Thêm vào giỏ" cho gói.
  - Sau khi bấm "Đặt ngay", khách thấy màn hình đặt vé ghi đúng tên workshop và tên gói đã chọn.
  - Không đi qua trang giỏ hàng.
  - Tổng số thao tác chính từ trang danh sách tới màn hình đặt vé ≤ 3.
- **Decision rule**:
  - `CONTINUE`: mọi bullet đạt.
  - `LOG_AND_CONTINUE`: tới được chỗ đặt vé trong ≤ 3 bước nhưng có lệch nhỏ (nhãn khác chữ, hiển thị lỗi nhẹ).
  - `STOP`: cần > 3 thao tác chính, thiếu nút "Đặt ngay", màn hình đặt vé mang sai gói, hoặc khách bị chuyển qua trang giỏ.

### Step 3 — Ca bất thường: tải lại trang tại chỗ đặt vé

- **User charter**: Tôi lỡ tải lại trang khi đang ở màn hình đặt vé.
- **Explore & act**: Tải lại trình duyệt ở màn hình đặt vé của Step 2, quan sát.
- **Expected**:
  - Trang không trắng, không hiện lỗi kỹ thuật thô (stack trace, mã JSON).
  - Khách vẫn thấy đúng gói đã chọn, hoặc thấy thông báo dễ hiểu kèm lối quay lại chọn gói.
- **Decision rule**:
  - `CONTINUE`: một trong hai trạng thái dễ hiểu ở bullet thứ hai, không lỗi thô.
  - `LOG_AND_CONTINUE`: mất lựa chọn mà không có thông báo, nhưng khách vẫn quay lại được.
  - `STOP`: trang trắng, lỗi thô, hoặc hiển thị gói khác gói đã chọn.

### Step 4 — Lối "Thêm vào giỏ": từ danh sách tới giỏ có gói đó

- **User charter**: Quay lại danh sách workshop, tôi muốn bỏ một gói vào giỏ rồi đặt sau.
- **Explore & act**: Quay về trang danh sách (thao tác quay về không tính). Bắt đầu đếm lại. Chọn một workshop, chọn gói, bấm "Thêm vào giỏ" **hai lần liên tiếp nhanh** (ca bất thường bấm đúp), rồi mở giỏ bằng lối khách thấy được. Đếm thao tác chính: chọn workshop, thêm vào giỏ, mở giỏ (cú bấm thứ hai của bấm đúp không tính là bước).
- **Expected**:
  - Sau khi thêm, có phản hồi thấy được (thông báo, số trên biểu tượng giỏ).
  - Giỏ có dòng của đúng workshop và gói đã chọn.
  - Bấm đúp không tạo hai dòng trùng ngoài ý muốn; nếu gộp thành tăng số lượng thì số lượng hiển thị rõ và chỉnh được.
  - Giỏ có lối đi tiếp để đặt/báo giá.
  - Tổng số thao tác chính từ trang danh sách tới giỏ có lối đặt ≤ 3.
- **Decision rule**:
  - `CONTINUE`: mọi bullet đạt.
  - `LOG_AND_CONTINUE`: bấm đúp tạo dòng trùng nhưng khách xóa được, hoặc phản hồi thêm vào giỏ không rõ.
  - `STOP`: cần > 3 thao tác chính, giỏ không có gói vừa thêm, mang sai gói, hoặc không có lối đặt từ giỏ.

### Step 5 — Dọn dữ liệu

- **User charter**: Tôi bỏ các lựa chọn vừa thử.
- **Explore & act**: Xóa các dòng trong giỏ bằng UI, không xác nhận đặt.
- **Expected**:
  - Giỏ trống; biểu tượng giỏ không còn số.
- **Decision rule**:
  - `CONTINUE`: giỏ trống.
  - `LOG_AND_CONTINUE`: không xóa được dòng qua UI (ghi lại; dữ liệu chỉ nằm trong trình duyệt).
  - `STOP`: None — giỏ chưa báo giá không tạo dữ liệu máy chủ.

## 4. Evidence and Findings

- Chụp ảnh tại: danh sách workshop, màn hình đặt vé (Đặt ngay), sau khi tải lại, giỏ có dòng (Thêm vào giỏ), giỏ trống.
- Mọi `LOG_AND_CONTINUE` / `STOP` kèm ảnh, mô tả và bước tái hiện; lỗi xác nhận ghi `ppswbs-testing/BUG-LOG.md`.

## 5. Execution History

<!-- EXECUTION:START -->
- Latest status: PASS_WITH_FINDINGS
- Executed at: 2026-12-09 11:10–11:20 (+07)
- Executed by: QA Agent (Claude, phiên T117)
- Browser tool: Claude desktop built-in browser (Chromium), viewport 1366×850 — browsermcp không có trong phiên này; thao tác cùng kiểu (snapshot, click, screenshot), không dùng route/selector biết trước.
- Environment: local stack — FE `npm run dev` :5173 (200), BE `spring-boot:run` :8080 (`/v3/api-docs` trả 401 = dịch vụ chạy, endpoint được bảo vệ), MySQL local, nhánh `quoc` @ ad6b26fc. Chạy ở origin `http://127.0.0.1:5173/` thay cho `localhost:5173` vì trình duyệt đang giữ phiên MANAGER của người dùng ở `localhost`; origin khác cho phiên Guest sạch (header hiện "Đăng nhập", giỏ 0) mà không đăng xuất tài khoản người dùng.
- Final step: Step 5
- Actual result:
  - Step 1 — CONTINUE: trang chủ → bấm "Workshop" trên menu (1 thao tác) → "CÁC GÓI WORKSHOP" với 5 gói, không cần đăng nhập.
  - Step 2 — LOG_AND_CONTINUE: từ danh sách, (1) bấm "Đặt chỗ" ở thẻ "Signature Workshop - Silver 925" → trang gói mở sẵn lịch khả dụng; (2) chọn ca Thứ 5 10/12/2026 09:30 Hoàn Kiếm → hiện "SỐ LƯỢNG VÉ" cùng hai nút "Thêm vào giỏ" và "Đặt ngay"; (3) bấm "Đặt ngay" → màn hình đặt vé ghi "Signature Workshop - Silver 925", đúng chi nhánh/ca, 1 vé, báo giá (900.000 → 810.000 ₫, trả khi đặt 200.000 ₫), ô email/điện thoại và "Xác nhận và giữ chỗ"; không qua trang giỏ (biểu tượng giỏ vẫn 0). **3 thao tác chính, tính cả chọn ca.** Finding nhãn tiếng Anh → BUG-E2E-0066 (MINOR).
  - Step 3 — CONTINUE: tải lại màn hình đặt vé → giữ nguyên gói, chi nhánh, ca, số vé và báo giá; không lỗi thô.
  - Step 4 — CONTINUE: quay lại "Workshop" (không tính); (1) "Đặt chỗ" ở "Signature Workshop - Brass"; (2) chọn ca Thứ 6 11/12/2026 09:30; (3) bấm đúp "Thêm vào giỏ" → biểu tượng giỏ hiện "1", không thông báo nổi; (4) bấm biểu tượng giỏ → "GIỎ WORKSHOPS" có đúng một dòng "Signature Workshop - Brass", Hoàn Kiếm, 11/12 09:30, số vé 2 có nút −/+ (bấm đúp gộp thành tăng số lượng, không tạo dòng trùng); tick dòng → "Chốt thông tin thanh toán" bật (không bấm). Đếm theo định nghĩa ở §1 (chọn ca là điền chi tiết, không tính): 3 thao tác (Đặt chỗ, Thêm vào giỏ, mở giỏ). Đếm chặt (tính cả chọn ca): 3 thao tác tới lúc dòng vào giỏ, 4 thao tác tới khi đứng trên trang giỏ.
  - Step 5 — CONTINUE: bấm "Xóa" → "Giỏ workshop của bạn đang trống.", header "Giỏ hàng (0 sản phẩm, 0 workshop)". Không tạo báo giá, giữ chỗ hay booking group.
- Findings:
  - BUG-E2E-0066 (MINOR): tiêu đề "VOUCHERS & DISCOUNTS AVAILABLE" (trang gói) và "CHECKOUT" (màn hình đặt vé) còn tiếng Anh ở ngôn ngữ Tiếng Việt.
  - Quan sát (không ghi lỗi, đạt Expected): bấm đúp "Thêm vào giỏ" thành 2 vé trong một dòng, chỉ phản hồi bằng số trên biểu tượng giỏ (đếm dòng, không đếm vé); khách có thể không nhận ra mình đã thêm 2 vé cho đến khi mở giỏ.
- Evidence screenshots (`screenshots/`):
  - E2E-003-001--step1-workshop-list.jpg
  - E2E-003-001--step2-a-package-page.jpg
  - E2E-003-001--step2-b-slot-chosen-both-buttons.jpg
  - E2E-003-001--step2-c-dat-ngay-booking-screen.jpg
  - E2E-003-001--step3-after-reload.jpg
  - E2E-003-001--step4-a-double-click-add-badge-1.jpg
  - E2E-003-001--step4-b-cart-with-package.jpg
  - E2E-003-001--step4-c-cart-line-ticked-continue.jpg
  - E2E-003-001--step5-cart-empty.jpg
- Bug references: BUG-E2E-0066
<!-- EXECUTION:END -->
