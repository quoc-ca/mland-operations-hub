---
format_version: 2
id: E2E-004-032
feature: 004-ai-chatbox-analysis-and-suggestion
test_level: e2e
test_case_type: B
source_ref: spec.md#62-fulfillment--inner-city-shop-delivery-lifecycle-updated-2026-12-13--v236v237v238
target_url: http://localhost:5173/
actor_role: Member
browser_tool: browsermcp
health_urls:
  - http://localhost:5173
  - http://localhost:8080/actuator/health
test_data:
  fixture: custom-order-v236-v238-delivery-and-refund
  account_ref: MEMBER_001
  isolation_key: E2E-004-032-20261213
cleanup:
  required: true
  method: clean-test-co-or-reset-db
---

> **Phạm vi UI WIP:** Tạm bỏ qua kiểm tra layout CSS màn Checkout và `/staff/custom-orders` (`DEFERRED (UI WIP)`); tập trung kiểm chứng hành vi nghiệp vụ `V236`/`V237`/`V238` (bỏ `GHTK`/`CARRIER`, bảo toàn `custom_order_idempotency_records`), chọn `PICKUP` 0đ vs giao nội thành `SHOP_DELIVERY` 30.000đ, đồng bộ rule chi nhánh/lịch hẹn/reschedule với FE-008 và hoàn tiền thủ công bởi Manager.

# E2E-004-032: Đơn Gia Công v2.3 (`V236`–`V238`) — PICKUP vs Giao Nội Thành, Đồng Bộ Rule FE-008 & Hoàn Tiền Thủ Công

**Created**: 2026-12-13
**Updated**: 2026-12-13
**Owner**: Ngô Tiến Đạt

## 1. Scenario Charter

- **User goal**: Member thanh toán 100% đơn gia công bằng VNPay (chọn nhận tại chi nhánh `PICKUP` hoặc giao nội thành `SHOP_DELIVERY`), sau đó Staff chi nhánh thực hiện quy trình đóng gói, lên lịch giao nội thành, đổi sang nhận tại quầy hoặc xử lý lỗi đồng kiểm / thất bại giao hàng 3 lần để Manager xác nhận hoàn tiền thủ công.
- **Starting context**: Đã có đơn gia công ở trạng thái chờ thanh toán (`FULL_PAYMENT_PENDING`) thuộc `MEMBER_001`, cùng tài khoản `STAFF` chi nhánh 1, `STAFF` chi nhánh 2 (ngoài phạm vi) và `MANAGER` chi nhánh 1.
- **Scope**: Disclaimer nội thành khi tạo yêu cầu, từ chối GHTK và địa chỉ ngoại thành, thanh toán 100% VNPay, kiểm tra chéo chi nhánh khi điều phối, quy tắc ca trong ngày/lý do dời lịch đồng bộ FE-008 và 3 nhánh hoàn tiền/trả về `PICKUP`.
- **Out of scope**: Chỉnh sửa CSS/responsive màn hình checkout và danh sách vận đơn (`DEFERRED (UI WIP)`).

## 2. Preconditions and Test Data

- [ ] Frontend (`http://localhost:5173`) và Backend (`http://localhost:8080/actuator/health`) sẵn sàng sau migration `V238` (`c35fa1d9` bảo toàn `custom_order_idempotency_records`).
- [ ] Fixture `custom-order-v236-v238-delivery-and-refund` với đơn mẫu tại chi nhánh `1` và `isolation_key = E2E-004-032-20261213`.
- [ ] Tài khoản `MEMBER_001` (có sẵn 1 địa chỉ nội thành và 1 địa chỉ ngoài vùng), `STAFF` chi nhánh 1, `STAFF` chi nhánh 2, `MANAGER` chi nhánh 1.
- [ ] Không còn cổng `/carrier*` hay đơn GHTK custom tồn đọng trong hệ thống.

## 3. Exploratory Step Contract

### Step 1 — Kiểm tra lựa chọn giao nhận (`PICKUP` vs `SHOP_DELIVERY`) & thanh toán 100% VNPay

- **User charter**: Member mở đơn gia công đang chờ thanh toán, thử địa chỉ ngoài vùng giao nội thành rồi chọn địa chỉ nội thành hợp lệ hoặc chi nhánh nhận hàng, sau đó thanh toán toàn bộ 100%.
- **Explore & act**: Đăng nhập `MEMBER_001` từ trang chủ `target_url`, đi tới đơn gia công chờ thanh toán. Trong màn chọn giao nhận, kiểm tra thông báo chỉ giao nội thành và không có tùy chọn GHTK; chọn địa chỉ ngoài vùng giao để xem phản hồi chặn, sau đó chọn địa chỉ nội thành hợp lệ (phí `30.000đ`) và hoàn tất thanh toán VNPay 100%.
- **Expected**:
  - Không tồn tại lựa chọn giao GHTK; địa chỉ ngoài vùng bị từ chối với lý do rõ ràng.
  - Địa chỉ nội thành hợp lệ cộng đúng `30.000đ`, thanh toán 100% đưa đơn sang `PAID` (hoặc `PICKUP` phí `0đ`).
- **Decision rule**:
  - `CONTINUE`: Phương thức giao nhận, tính phí và thanh toán 100% hoạt động chính xác.
  - `LOG_AND_CONTINUE`: Thông báo chưa đồng bộ hoàn toàn bản dịch EN/VI (`DEFERRED (UI WIP)` nếu là layout).
  - `STOP`: Cho phép chọn GHTK, cho phép đặt giao ngoại thành hoặc cho thanh toán đặt cọc.

### Step 2 — Kiểm tra cô lập chi nhánh Staff & quy tắc lịch hẹn cùng ngày / lý do dời lịch

- **User charter**: Đảm bảo nhân viên chi nhánh khác bị chặn thao tác và nhân viên đúng chi nhánh tuân thủ đúng quy tắc ca giao và lý do dời lịch.
- **Explore & act**: Đưa đơn sang trạng thái sẵn sàng giao hàng tại chi nhánh `1`. Dùng tài khoản Staff chi nhánh `2` thử mở/chuyển trạng thái vận đơn. Sau đó dùng Staff chi nhánh `1` thực hiện đóng gói, nhận giao (kiểm tra bắt buộc SĐT người giao), thử chọn ca trong ngày hôm nay đã qua giờ rồi chọn ca hợp lệ. Tiếp tục thử `RESCHEDULE_SHOP` với lý do chuẩn và thử dời lịch phía khách quá 2 lần.
- **Expected**:
  - Staff chi nhánh `2` bị chặn thao tác chéo chi nhánh (`403 ACCESS_DENIED`).
  - Chọn ca trong ngày đã quá giờ bị chặn (`APPOINTMENT_SLOT_PASSED`); `RESCHEDULE_SHOP` chỉ chấp nhận lý do chuẩn (`SHIPPER_UNAVAILABLE` / `SHOP_MISSED_APPOINTMENT`); lần dời lịch khách thứ 3 trả xung đột giới hạn (`CUSTOM_ORDER_RESCHEDULE_LIMIT` `409`).
- **Decision rule**:
  - `CONTINUE`: Các quy tắc chi nhánh, ca giao và số lần dời lịch đồng bộ hoàn toàn với FE-008.
  - `LOG_AND_CONTINUE`: Nhãn hiển thị nút trên UI cần làm rõ thêm.
  - `STOP`: Staff chi nhánh khác chỉnh được vận đơn hoặc cho phép dời lịch vượt 2 lần / chọn ca đã trôi qua.

### Step 3 — Kiểm tra 3 nhánh kết thúc (`SWITCHED_TO_PICKUP`, `INSPECTION_FAILED`, Fail 3 lần) & hoàn tiền Manager

- **User charter**: Xác nhận hệ thống tạo yêu cầu hoàn tiền đúng số tiền cho từng nhánh kết thúc và Manager xác nhận hoàn tiền thành công.
- **Explore & act**: Kiểm tra lần lượt: (a) Member đổi sang nhận tại cửa hàng trước lần giao đầu tiên -> hoàn `30.000đ`; (b) Khi đang giao, ghi nhận đồng kiểm thất bại (`INSPECTION_FAILED`) -> hủy đơn và tạo hoàn tiền 100%; (c) Đơn thất bại giao 3 lần -> quay về nhận tại cửa hàng vô thời hạn và không tạo hoàn tiền. Đăng nhập Manager chi nhánh `1` mở mục hoàn tiền và nhập mã giao dịch xác nhận cho các yêu cầu `PENDING`.
- **Expected**:
  - Đúng số tiền hoàn (`30.000đ` cho `SWITCHED_TO_PICKUP`, `quotedAmount + 30.000đ` cho `INSPECTION_FAILED`, không hoàn khi fail 3 lần).
  - Manager đúng chi nhánh xác nhận hoàn tiền thành công với mã giao dịch VNPay; trạng thái đơn và hoàn tiền cập nhật nhất quán.
- **Decision rule**:
  - `CONTINUE`: Cả 3 nhánh kết thúc và xác nhận hoàn tiền hoạt động chính xác.
  - `LOG_AND_CONTINUE`: Ghi nhận độ trễ email xác nhận hoàn tiền nếu outbox gửi chậm.
  - `STOP`: Sai số tiền hoàn, cho hủy đơn `READY_FOR_PICKUP` đã thanh toán hoặc Manager sai chi nhánh duyệt được.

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
