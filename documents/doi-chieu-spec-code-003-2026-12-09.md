# Đối chiếu spec ↔ code — Feature 003 (003.1–003.3) — 2026-12-09

> **Cập nhật 2026-12-09 (lượt 2):** đã khảo sát hết phần 003.3 còn thiếu (FR-058–063, tasks phase 3-13, plan/quickstart) và đã SỬA 4 lệch nghiêm trọng bên dưới (mục 1.1, 2.1, 2.2, 3.4-mới). Test liên quan đã chạy pass, full suite feature 003 (1713 test) pass. Đã commit + push lên nhánh `quoc` (c19ddfdd).
>
> **Cập nhật 2026-12-09 (lượt 3 — quét nốt phần còn lại của 003.3):** đã đối chiếu dòng-theo-dòng FR-052–055, FR-064–065, toàn bộ thư mục `design/`, và toàn bộ task Phase 10-20 còn lại (T128-T172, T194-T229) với code thật. Không phát hiện lỗi hành vi/dữ liệu mới. Chỉ có 1 lệch tài liệu (mục 3.5 — FR-052 chưa ghi "Removed 2026-12-09") **đã sửa**. Còn vài ghi chú tasks.md lỗi thời (T160, T213, T217-T219) — chỉ là vấn đề tài liệu, không phải bug code, **chưa sửa**, để người phụ trách quyết định.
>
> **Cập nhật 2026-12-09 (lượt 4 — khép các điểm nhỏ còn sót):** đã đối chiếu xong checklist refund-account (design/ui-flow.md dòng 111-115), "Who may change which way" (FR-044b), và T164/T129/T143. Tất cả khớp, không phát hiện lệch mới ngoài 1 điểm câu chữ tự mâu thuẫn ở T143 (mục 3.8, chưa sửa). **003.3 coi như đã đối chiếu xong hoàn toàn, không còn phần nào "chưa đọc".** Xem mục 3.5–3.8.

Phạm vi: 003.1-workshop-booking, 003.2-workshop-operations, 003.3-workshop-settlement-and-changes.
Không gồm: 003.4 (OTA) — đã loại khỏi dự án 2026-11-25. Không gồm T174–T178 (đổi người nhận vé) — đã thống nhất hoãn với Phan Sơn.

Phương pháp: 3 subagent khảo sát song song, đối chiếu spec.md/plan.md/tasks.md/data-model.md/contracts/*.openapi.yaml với code backend (`ppswbs_backend`) và frontend (`ppswbs_frontend`). Chỉ đọc, không sửa code/spec.

---

## 1. Feature 003.1 — workshop-booking

### 1.1 [NGHIÊM TRỌNG — ĐÃ SỬA] Enum DB `group_payment_attempts.attempt_status` thiếu giá trị `INITIATED`
- **Spec/contract:** `ppswbs-spec/.../003.1-workshop-booking/data-model.md:172`, `contracts/workshop-booking.openapi.yaml:699` — enum yêu cầu `INITIATED, PENDING, SUCCESS, FAILED, EXPIRED`.
- **Code:** Entity `PaymentAttemptStatus.java:3-9` có đủ 5 giá trị, nhưng migration thật `db/migration/V113__workshop_booking_groups_and_tickets.sql:126` chỉ tạo `ENUM('PENDING','SUCCESS','FAILED','EXPIRED')` — **thiếu `INITIATED`**. Không có migration sau nào bổ sung.
- **Lệch:** Nhiều service (`GroupConfirmationService.java:188`, `GroupPaymentFailureService.java:41`, `BookingGroupRecoveryService.java:161`, `BookingGroupProjectionService.java:120`, `GroupPaymentQueryDrRecoveryScheduler.java:57`) coi `INITIATED` là trạng thái hợp lệ có thể xảy ra ở tầng Java, nhưng cột DB không chấp nhận giá trị này — nếu một luồng nào set `INITIATED` cho group attempt, MySQL strict mode sẽ từ chối insert/update.
- **Mức độ:** Nghiêm trọng (bug ẩn chưa phát lộ, vì hiện `GroupPaymentService.java:131` chỉ set `PENDING` khi tạo — nhưng là rủi ro schema/data thật).
- **Đề xuất:** Sửa code/schema — thêm migration mới (không sửa V113 đã áp dụng) để ALTER enum bổ sung `INITIATED`, khớp data-model/contract đã duyệt.
- **Đã sửa:** [`V224__group_payment_attempt_status_initiated.sql`](../ppswbs_backend/src/main/resources/db/migration/V224__group_payment_attempt_status_initiated.sql) — `ALTER TABLE group_payment_attempts MODIFY COLUMN attempt_status ENUM('INITIATED','PENDING','SUCCESS','FAILED','EXPIRED')`. Xác minh: migration chạy thành công (schema lên v224), `AuditReviewIT` và các test IT liên quan vẫn pass.

### 1.2 [Nhỏ] `BookingGroupResponse` thiếu field `hasLivePaymentAttempt`
- **Contract:** `workshop-booking.openapi.yaml:608` — schema `BookingGroup` (response 201 `POST /workshop-booking-groups`) khai `hasLivePaymentAttempt` là required.
- **Code:** `dto/BookingGroupResponse.java:12-20` không có field này (có ở `BookingGroupView` nhưng không ở response tạo group).
- **Mức độ:** Nhỏ — giá trị luôn `false` ngay sau khi tạo group, không gây sai hành vi, chỉ lệch hình thức so với contract.
- **Đề xuất:** Sửa code — bổ sung field để khớp contract.

### 1.3 [Nhỏ] `BookingGroupView.TicketView` có 4 field không khai trong contract
- **Contract:** `TicketView` (dòng 653-677 `workshop-booking.openapi.yaml`) không có `currentTotalVnd`, `currentAddOnVnd`, `currentPaidVnd`, `currentBalanceDueVnd`.
- **Code:** `dto/BookingGroupView.java:46-50` có cả 4 field — additive, không gây lỗi runtime.
- **Mức độ:** Nhỏ (tài liệu chưa khớp code).
- **Đề xuất:** Sửa spec/contract — bổ sung 4 field vào openapi cho khớp thực tế.

### 1.4 FR-040/040a — đã khớp quyết định 2026-12-09, có nit cần dọn
- Commit `bf22982d` (2026-12-09) đã sửa `LatePaymentReviewService.java` đúng quyết định hôm nay: 5 điều kiện pass → tự tái xác nhận (`AUTO_RECONFIRMED`); fail → mở thẳng hoàn 100% qua `LatePaymentRefundPort` (dòng 132, 142-154), không còn hàng chờ Manager.
- **Nit (không phải bug hành vi):** `ManagerAlertService.java:15-19` và `LatePaymentReviewService.java:412` còn comment nhắc "FR-040a"/"Manager work queue" đã bị xóa khỏi spec. Entity `LatePaymentReview.java:53` còn enum DB `MANAGER_CONFIRMED` không còn đường nào set.
- **Mức độ:** Nhỏ (dọn dẹp code, không ảnh hưởng hành vi).
- **Đề xuất:** Sửa code (comment, có thể dọn enum không dùng ở lượt sau).

### 1.5 [Cần xác minh] FR-041f (revoke) — không gọi trực tiếp kiểm tra "đã check-in"
- `resend()` gọi `checkedIn(ticket)` trực tiếp; `revoke()` không gọi tương tự, mà ủy quyền chặn qua `reissueTicketQr` của 003.2, map lỗi 409 `TICKET_ALREADY_CHECKED_IN`.
- **Mức độ:** Cần xác minh — hành vi cuối có vẻ đúng nhưng nên có test tích hợp xác nhận đường đi qua 2 feature.
- **Đề xuất:** Thêm test tích hợp; không rõ cần sửa spec hay code tới khi có bằng chứng test.

### 1.6 [Mâu thuẫn trong spec, không phải lỗi code] US8 Scenario 3 (FR-041e/f)
- `spec.md:1796-1800` gộp 2 điều kiện khác nhau ("đã check-in" HOẶC "hết 3 lượt") vào cùng kết luận "Resend and revoke stay available", trong khi FR-041e/FR-041f nói rõ check-in thì chặn cả resend và revoke.
- Code đi theo FR-041e/FR-041f (đúng, không lệch).
- **Đề xuất:** Sửa spec — viết lại câu Scenario 3 cho rõ, không cần sửa code.

### 1.7 [Cần xác minh] FR-032 — câu thông báo hiển thị khác câu spec trích
- Logic polling đúng: `GroupHoldPanel.jsx:21-22` (`HOLD_ENDED_POLL_MS=5000`, tối đa 6 lần, đọc ngay + mỗi 5s).
- Câu hiển thị thật (`groupDisplay.js:65-67`): "Đã hết thời hạn thanh toán. Hệ thống đang chờ cổng thanh toán xác nhận kết quả..." — dài và khác câu ngắn "Đang xác nhận kết quả thanh toán…" mà `spec.md:153` trích. Chuỗi ngắn chỉ còn sót trong comment `WorkshopPaymentReturnPage.jsx:83`.
- **Mức độ:** Cần xác minh — không rõ spec lạc hậu so với UI copy đã chốt sau, hay UI đã trôi khỏi spec.
- **Đề xuất:** Người phụ trách xác nhận câu đúng, cập nhật phía còn lệch (spec hoặc code).

### 1.8 Đã kiểm và khớp hoàn toàn
13 route/path trong `workshop-booking.openapi.yaml` khớp 6 controller; DTO CartQuote/BookingGroup create/GroupPaymentAttempt/Recipient*/BuyerVerification*/GroupActionOutcome/Problem khớp field-by-field; enum GroupStatus/BookingStatus/PaymentStatus/PaymentMode/CollectionKind khớp 100%; FR-030, FR-031, FR-033–039 (quote TTL, mã lỗi 409/503, hold 12 phút, buffer 2 phút, QueryDR phút 10/11, mã lỗi definite-failure VNPay, largest-remainder allocation, min(finalPrice,200000) deposit, ngưỡng VNPay 5000, retry confirmation/release) khớp code; tasks.md Phase 8-11 (T089-T107) đều có code/test thật tương ứng, T046 BLOCKED đúng vì thiếu cấu hình VNPay production; migration V114, V115, V127, V214, V218 khớp data-model.md.

---

## 2. Feature 003.2 — workshop-operations

### 2.1 [NGHIÊM TRỌNG — ĐÃ SỬA] FR-034 — cửa sổ 7 ngày late-arrival bị áp sai phạm vi
- **Spec:** `spec.md:242-244` — giới hạn +7 ngày chỉ áp cho đúng session bị trễ (late-arrival); session đi kèm đổi cùng lúc được phép ngoài cửa sổ; đổi lịch thường (CUSTOMER_ADVANCE) không giới hạn ngày.
- **Code:** `TicketReplacementRules.java:75-83` (`checkLateArrivalWindow`) chỉ loại trừ `MLAND`, nên áp luôn cho cả `CUSTOMER_ADVANCE` và session đi kèm của late-arrival. Hàm `isLateArrival(...)` (dòng 65-68) viết đúng logic phân biệt nhưng **không được gọi ở đâu** (đã grep toàn package). Gọi tại `TicketSessionReplacementService.java:160-167` áp đồng loạt cho mọi move trong line.
- **Hậu quả:** (a) khách đổi lịch bình thường chọn session xa hơn 7 ngày bị từ chối sai `409 LATE_ARRIVAL_WINDOW_EXPIRED`; (b) session đi kèm trong late-arrival cũng bị chặn sai.
- **Mức độ:** Nghiêm trọng (ảnh hưởng hành vi, khách hàng bị từ chối giao dịch hợp lệ).
- **Đề xuất:** Sửa code — dùng `isLateArrival()` để chỉ áp quy tắc 7 ngày cho đúng move loại `CUSTOMER_LATE_ARRIVAL` tương ứng session `IN_PROGRESS`.
- **Đã sửa:** `TicketReplacementRules.checkLateArrivalWindow` nay kiểm `isLateArrival(type, source, now)` trước khi áp cửa sổ 7 ngày, thay vì `type != MLAND`. Xác minh: `PerTicketChangeIT`, `TicketChangeOptionsServiceTest`, `TicketSessionReplacementReplayTest`, `TicketChangeServiceTest`, `TicketChangeOptionsApiServiceTest`, `GroupTicketChangeServiceTest` đều pass sau sửa.

### 2.2 [NGHIÊM TRỌNG — ĐÃ SỬA] FR-038/FR-047/FR-051 — audit `WORKSHOP_PACKAGE_AVAILABILITY_CHANGED` bị whitelist xoá sạch metadata
- **Ghi:** `WorkshopPackageAvailabilityService.java:162-166` dùng key `packageId`, `locationId`, `from`, `to`.
- **Đọc (whitelist):** `AuditMetadataWhitelist.java:24-27` không có các key này (chỉ có `fromState/toState/bookingCode/...`).
- **Hậu quả:** Mọi hàng audit đổi availability trên tab Operations của trang audit review hiện metadata rỗng, trái với `data-model.md:508` và FR-038/FR-051 (Manager phải thấy Package/location/trạng thái trước-sau). `AuditReviewIT.java:115-116,135` tự chế dữ liệu test bằng key `toState/bookingCode` chứ không phải key production thật nên IT pass nhưng không phát hiện lỗi.
- **Mức độ:** Nghiêm trọng (mất thông tin audit, Manager không kiểm tra được thay đổi availability).
- **Đề xuất:** Sửa code — đổi key ghi thành `packageId/locationId/fromState/toState` (khớp convention sẵn có) hoặc bổ sung `packageId/locationId/from/to` vào `ALLOWED_KEYS`; viết lại test IT dùng đúng JSON mà service thật ghi ra.
- **Đã sửa:** Bổ sung `packageId`, `locationId`, `from`, `to` vào `AuditMetadataWhitelist.ALLOWED_KEYS` (giữ nguyên key service đang ghi, không đổi hành vi service khác). Sửa `AuditReviewIT.managerReadsFilteredRowsWithWhitelistedMetadata` để dùng đúng JSON key production thật (`packageId/locationId/from/to`) thay vì key giả `toState/bookingCode`. Xác minh: `AuditReviewIT` pass 5/5.

### 2.3 [Nhỏ] task-status.md lỗi thời: ghi 003.2 = 104/104 (100%)
- `ppswbs-spec/.../003-workshop-management/task-status.md:17` là snapshot 2026-11-15, chưa cập nhật sau khi Phase 18-20 và các phase FR-056…FR-075 (2026-11-27, 2026-12-07) được thêm vào tasks.md.
- `tasks.md` hiện tới T224, còn ít nhất 9 task `[ ]`: T167, T168, T174 (dòng 567,568,591) và T180, T184, T189, T200, T206, T219 (dòng 636,645,655,683,702,715) — đều là "Browser check against a live stack".
- **Đề xuất:** Cập nhật task-status.md hoặc ghi rõ đây là snapshot cũ.

### 2.4 [Nhỏ] T133/plan.md: câu chữ dependency Modulith không khớp code
- tasks.md/plan.md (T133) nói thêm `notificationmanagement :: facade` vào `allowedDependencies`. Code `package-info.java` thực tế chỉ có `accountmanagement`, `loyaltypromotion`, `productmanagement` — thông báo hủy đi qua `common.notification.NotificationIntentPort`, không khai dependency trực tiếp đó.
- **Mức độ:** Nhẹ, có thể là thiết kế tốt hơn (giữ boundary sạch).
- **Đề xuất:** Sửa spec/plan — cập nhật câu chữ cho khớp cơ chế thật.

### 2.5 [Nhỏ] Check-in-override: response schema lệch giữa contract và code
- **Contract:** `workshop-operations.openapi.yaml:596-604` khai 200 response là `Ticket`.
- **Code:** `WorkshopCheckInController.java:87-96` trả `CheckInResult` (có thêm field `checkInResult`), không phải `Ticket`.
- **Đề xuất:** Sửa contract cho khớp `CheckInResult` thật, trừ khi có lý do nghiệp vụ khác.

### 2.6 [Nhỏ] FR-062 — thứ tự kiểm tra correction window trước idempotent-repeat
- **Spec:** "A repeat that sets the value the ticket already has stays 200" — không ngoại lệ.
- **Code:** `AttendanceCorrectionService.correctFinalizedAttendance` (~dòng 229-251) gọi `ensureCorrectionWindowOpen(...)` TRƯỚC khi so sánh giá trị hiện tại — một repeat idempotent sau khi window đóng bị từ chối sai thay vì trả 200.
- **Đề xuất:** Sửa code — đổi thứ tự, kiểm tra idempotent-repeat trước khi check window.

### 2.7 [Nhỏ] FR-063 — heading session page có thể lộ định danh nội bộ
- `OperationsSessionPage.jsx:361` — fallback `session.slotId || session.id` khi thiếu `workshopDate`.
- **Đề xuất:** Sửa code — fallback về locationName/placeholder trung lập.

### 2.8 [Cần xác minh] FR-066/FR-069 — Staff picker có lối nhập tay account ID ("Khác") không có trong spec
- `OperationsSessionPage.jsx:629-661`, `messages.session.js:127-128,138,322-323,333` — Manager có thể nhập tay account ID, bỏ qua danh sách đã lọc theo location; server vẫn chặn bằng `STAFF_NOT_ELIGIBLE` nên không phải lỗ hổng, nhưng spec không mô tả cơ chế này.
- **Đề xuất:** Cần Hồ Hoàng Quốc xác nhận đây là fallback chủ ý (bổ sung vào spec) hay cần bỏ khỏi code.

### 2.9 [Nhỏ/cần xác minh] Param `denied` trên Settlement audit tab không dùng ở FE
- Contract `workshop-operations.openapi.yaml:194` có query `denied`; FE (`auditReviewModel.js:9`, `AuditFilterBar.jsx:15-22`, `auditReviewApi.js:15-17`) không dùng. FR-049 spec không nhắc field này nên có thể không bắt buộc.
- **Đề xuất:** Xác nhận có cần FE dùng param này hay nên bỏ khỏi contract.

### 2.10 Ghi chú: FR-066a (badge Folio vé đang chờ) không thuộc 003.2
- FR-066a thuộc **003.3** (`spec.md:1097-1138`), code tương ứng cũng nằm ở module `workshopsettlement`/`workshop-settlement`. Không có lệch để báo ở 003.2 — đã đối chiếu badge này trong phần 003.3 dưới đây.

### 2.11 Đã kiểm và khớp tốt
Authorization rebase, Staff session-assignment access (403 message, STAFF_NOT_ELIGIBLE 4 lý do, no-op 200, last-assignment-confirmation, StaffAutoAssignmentService), FR-030/031/032/033/035, FR-037/039/042/046/048/050/052, FR-005c/005d, FR-056/057/059/064/065/067/068/070/071/072/073/074/075; migration V107, V126, V131, V140, V149, V159-161, V177-180, V203, V207, V208, V217 đều tồn tại đúng tên.

---

## 3. Feature 003.3 — workshop-settlement-and-changes

### 3.1 Thay đổi quyết định 2026-12-09 — ĐÃ KHỚP code, không phải lệch
- **T231 (BANK_REFUND_COMPLETED email):** khớp. `BankRefundService.confirmRefunded` (dòng 361-384) dedupe đúng (364-366), gọi `notifier.notifyBankRefundCompleted` sau khi set `REFUNDED`. `SettlementCustomerNotifier.java:80-127` dựng email đúng nội dung spec (số tiền, vé/đơn, lý do, mã ngân hàng + số tài khoản che, mã giao dịch, giờ xác nhận VN, không có link, không hiện số tài khoản đầy đủ).
- **T232 (MLAND_REMEDY_OFFER filter 24h/tối đa 10/không mã ca):** khớp. `TicketMlandRemedyService.java`: `ANSWER_LEAD_HOURS=24` (dòng 64), `EMAIL_LISTED_SESSIONS=10` (dòng 373), `startsInTime()` lọc 24h (328-331), `describeOptions()` (375-395) chỉ hiện giờ/ngày/địa điểm, thêm "và N ca khác" khi vượt 10. Deadline hiển thị "(giờ Việt Nam)" (`SettlementCustomerNotifier.java:207`).
- **T233 (OTP email wording):** khớp. `BuyerVerificationService.java:398-407` nêu rõ hành động (chọn ca thay thế, hoàn tiền, đổi lịch, hủy vé, đổi người nhận vé), không còn "quản lý người nhận vé".
- **T234 (RefundQueuePage confirm dialog):** khớp. `RefundQueuePage.jsx:70,195,235-237` — `ConfirmDialog` hiện amount + accountNumberMasked, cancel không gọi lệnh gì.
- **T243 (cash rounding < 5.000 khi thu đúng toàn bộ số dư còn lại):** khớp đúng, kể cả ràng buộc "chỉ khi amount = toàn bộ unassigned". `FolioCollectionService.java:99-109`: amount lẻ chỉ được phép khi `amountVnd == unassigned` và `< 5.000`, ngược lại từ chối `CASH_AMOUNT_NOT_ROUND`; `cashReceivedVnd` phải ≥ `amountVnd + rounding` (từ chối `CASH_RECEIVED_BELOW_APPLIED_AMOUNT`). Migration `V223__folio_cash_rounding.sql` tồn tại, cột `rounding_vnd` có trong data-model.md:322. Contract `workshop-settlement-ticket.openapi.yaml:1227` có field `roundingKept`, DTO `TicketFolioDtos.java:54-65` khớp tên.
- **T166 (xóa ảnh biên lai hoàn tiền sau 5 năm):** khớp, có thật trong code. `RefundReceiptImageCleanupScheduler.java` xử lý 2 luồng (UPLOADED chưa gắn >24h xóa; ATTACHED quá hạn → markAttachedDeletePending → xóa qua `storage.deleteIfExists`). `RefundReceiptImageService.java:38-40,207-208`: `ATTACHED_RETENTION_YEARS=5`, tính theo giờ VN từ thời điểm `REFUNDED`/`CLOSED_UNREACHABLE`.
- **Loại bỏ BANK_TRANSFER (T239-T241):** khớp sạch. `FolioCollectionMethod.java` chỉ còn `VNPAY`, `CASH`; migration `V222__drop_folio_bank_transfer_collections.sql` tồn tại; không còn `BANK_TRANSFER`/`confirmTransfer`/`transferReference` ở FE `workshop-settlement/`.
- **FR-066/FR-066a (badge + danh sách folio đang chờ):** khớp đầy đủ. Backend `TicketFolioStatusController.java:39-55` có `/waiting-count` và `/waiting` đúng path/tham số (`work`, `locationId`, `page`). DTO `WaitingFolioDtos.java` khớp schema `WaitingFolioPage` (`workshop-settlement-ticket.openapi.yaml:1180-1201`). FE `WaitingFolioList.jsx` đúng 5 cột, filter work/location (chỉ hiện khi server trả locations — Manager), phân trang, trạng thái rỗng/lỗi.
- **Dọn bỏ debt/reconciliation/cash-close/absorbed-undercharge (T226-T230):** sạch — không còn route liên quan trong `controller/`.

### 3.2 [Nhỏ] task-status.md lỗi thời cho 003.3
- `task-status.md` chỉ phản ánh tới khoảng T127 (2026-11-15: "80 task, 78 đã đóng, 2 mở"), chưa cập nhật theo phase T130-T246 (gồm toàn bộ gói 2026-12-09).
- **Đề xuất:** Cập nhật task-status.md (không phải code).

### 3.3 FR-058–FR-063 (đổi ca giữa địa điểm) và Phase 14 — đã kiểm hết, khớp tốt
Lượt khảo sát thứ 2 đọc hết spec.md dòng 673-2555, plan.md, quickstart.md, quickstart-verification-evidence.md, ticket-change-voucher-scope-request.md, tasks.md Phase 3-14 (T107-T193), checklists/. Mọi task đã tick đều có code thật tương ứng:
- `TicketChangeDtos.java:64-65,76` (`ChangeOptionDto`/`SessionSeatsDto` có `locationReference`+`locationName`, khớp FR-058/T183).
- `TicketChangeService.java:674` ghi audit `TICKET_LOCATION_CHANGED` với reason (khớp FR-059/T184).
- `TicketPreviousLocationAddOnController.java` route Manager-only `GET .../folio/previous-location-add-ons` đúng FR-060/T187.
- `TicketChangeWindow.java` công thức `endDate.plusDays(WINDOW_DAYS+1).atStartOfDay(ZONE)` đúng "hết ngày thứ 7 theo lịch, giờ VN" của FR-062/SC-023, khớp T185.
- `ticket-change-voucher-scope-request.md` đã "implemented", ERROR-LOG BE-DESIGN-0007 resolved — không còn blocker.
- quickstart.md mục "Changes across locations" (dòng 154-166) khớp hành vi code đã verify.

### 3.4 [NGHIÊM TRỌNG — ĐÃ SỬA] `data-model.md` của 003.3 chưa đồng bộ với spec.md/contract/code sau đợt gỡ bỏ 2026-12-09
- **Spec:** `spec.md` dòng 958, 971 (FR-056, FR-057) và dòng 302, 327, 336 (FR-036/036a/036b) đều ghi **"(Removed 2026-12-09; the text below is history.)"**.
- **Code khớp việc gỡ bỏ:** không còn `CashDayCloseService`, `ReconciliationCollectionService`, `AbsorbedUndercharge*` trong `workshopsettlement/service|controller`; `FolioCollectionMethod.java` chỉ còn `VNPAY, CASH` với comment "Direct transfer was removed 2026-12-09"; `contracts/workshop-settlement-ticket.openapi.yaml` dòng 19-23, 1212, 1223 đã cập nhật đúng.
- **Lệch:** `data-model.md` (trước khi sửa) vẫn mô tả đầy đủ "Cash day close", "Absorbed undercharge record", "Transfer/VNPay reconciliation list", "Cash reversal entry", "Cash close cut-off and next-day cash" như tính năng đang sống, không có chú thích "Removed 2026-12-09" nào — trái với spec.md/contract/code thực tế. Không có task nào trong tasks.md (T138 chỉ nói xóa khỏi `design/ui-flow.md`) giao việc cập nhật data-model.md cho đợt gỡ này.
- **Mức độ:** Nghiêm trọng (tài liệu nguồn chuẩn về schema sai lệch với spec baseline và code thật, dễ gây hiểu nhầm cho người đọc sau).
- **Đã sửa:** Thêm chú thích "(removed 2026-12-09, spec FR-0xx now history)" vào 5 mục trên trong `data-model.md`, theo đúng mẫu đã dùng cho OTA ("### OTA Shop Add-on Bill *(removed 2026-11-25)*"), giữ nguyên nội dung làm lịch sử.

---

### 3.5 [NGHIÊM TRỌNG — ĐÃ SỬA] FR-052 trong spec.md chưa ghi "Removed 2026-12-09"
- **Spec:** `spec.md:916-925` mô tả FR-052 (`POST /api/v1/workshop-cash-closes/{cashCloseId}/difference-confirmations`) như route Manager-only **đang có hiệu lực**, không có ghi chú "Removed" — khác với các FR láng giềng FR-036/FR-056/FR-057 đã được ghi "(Removed 2026-12-09; the text below is history.)" đúng mẫu.
- **Contract:** `contracts/workshop-settlement-ticket.openapi.yaml:19-20` đã ghi rõ "Removed 2026-12-09 (T230): the cash close (/workshop-cash-closes*) ... are no longer served."
- **Code:** grep toàn bộ `ppswbs_backend/src/main/java` không còn `CashClose`, `cash-close`, `cash-day`, `difference-confirmation` — route đã bị xóa sạch.
- **Mức độ:** Nghiêm trọng (spec.md mô tả một API không còn tồn tại như yêu cầu MUST đang hiệu lực, dễ gây hiểu nhầm).
- **Đã sửa:** Thêm chú thích "(Removed 2026-12-09; the text below is history — ... see contracts/workshop-settlement-ticket.openapi.yaml, task T230.)" vào FR-052 trong `spec.md`, đúng mẫu các FR láng giềng.

### 3.6 [Nhỏ, chưa sửa] tasks.md có vài dòng mô tả tính năng đã gỡ nhưng không ghi "superseded"
- **T160:** mô tả Done 2026-11-16 đúng lúc đó, nhưng class test `CashCloseCloserAuthorityTest` không còn tồn tại trong repo (đã bị xóa cùng lúc tính năng cash-close bị gỡ bởi T226-T230).
- **T213, T217-T219:** mô tả vẫn còn nguyên nội dung cũ (cash-close/expected-cash) dù tính năng đã bị gỡ; không có ghi chú "(Superseded...)" như cách T098/T099 đã làm cho các dòng tương tự khác trong cùng file.
- **Đề xuất:** Thêm ghi chú lịch sử tương tự cho các dòng này trong tasks.md, cho nhất quán với phần khác của file. Đây là việc tài liệu, không phải bug code — **chưa sửa**, để người phụ trách quyết định cách ghi.

### 3.7 Phần đã kiểm và khớp tốt (lượt 3)
- **FR-053** (void line/collection khi folio OPEN): khớp — `TicketFolioController.java:117-136`, `TicketFolioApiService.java:360-445`.
- **FR-054** (Manager-granted extra change): khớp — `TicketChangeController.java:89-97`, `TicketChangeService.java:216-257`.
- **FR-055** (Staff-on-behalf change): khớp — `TicketChangeController.java:41-55`, `TicketChangeService.java:531-555`.
- **FR-064** (email đổi lịch + scheduler 60s): khớp — `SettlementCustomerNotifier.java:272-394`, `TicketChangeRequestExpiryScheduler.java:26`.
- **FR-065** (form sửa folio FINALIZED trên `/settlement?ticket=…`): khớp — `FolioCorrectionService.java:117-126`, `SettlementWorkspacePage.jsx:442`, `routes.jsx:17`.
- **design/open-folio-lifecycle-proposal** (D7-D10, flow sửa folio): khớp `FolioCorrectionService.java`.
- **design/ui-flow.md** (case-type filter, case status filter): khớp `SettlementCasesPage.jsx:34-36,42`.
- **design/t040-direct-mland-addon-blocker**, **design/frontend-evidence**: đã tự đánh dấu "Superseded"/lịch sử trong file, không cần đối chiếu.
- **Tasks T128-T172 và T194-T229** (trừ các task chưa Done T138/T210/T214/T216/T220/T224): khớp hầu hết có file:dòng cụ thể; các task liên quan tính năng đã gỡ 2026-12-09 (T131-T136, T144-T145, T172, T213 phần cash-close, T217-T219) xác nhận đã gỡ sạch đúng kế hoạch, không còn sót code. Không phát hiện code "lạ" thiếu task tương ứng, không phát hiện bug hành vi mới.
### 3.8 Checklist refund-account, FR-044b, T164/T129/T143 — đã kiểm hết, khớp
- **Account entry confirmation / Return to account entry / Optional receipt image** (design/ui-flow.md:111-113): khớp. `AccountReviewStep` (`ui.jsx:178-198`), `BankRefundService.java:578-581` (422 `ACCOUNT_CONFIRMATION_REQUIRED`), `RefundRequestController.java:217-231` (403 Staff chưa assign), `RefundQueuePage.jsx:122-125,193,232-234` (Return to account entry, Manager-only, reason required), giới hạn ảnh JPEG/PNG/WebP ≤ 5.000.000 byte (`RefundQueuePage.jsx:16-18`).
- **Ảnh biên lai: "Manager (transferring actor)"** (design/ui-flow.md:113): khớp — `RefundReceiptImageController.java:54,71` dùng `requireManager()`. "Transferring actor" trong design là tên gọi của chính Manager ghi nhận chuyển khoản trong V1, không phải vai trò riêng cần phân quyền thêm — không lệch.
- **Voucher not restored notice** (design/ui-flow.md:114, FR-042/043, T163): khớp đủ ở cả 3 nơi spec liệt kê — `VoucherNotRestoredNotice` dùng tại `TicketActionsPage.jsx:249`, `MlandRemedyPage.jsx:86`, `CustomerFolioPage.jsx:30`.
- **PENDING_ACCOUNT sau transfer thất bại** (design/ui-flow.md:115, T146/T151): khớp — dùng chung cơ chế `BankRefundService.returnToPendingAccount` (dòng 395), đã xác nhận khớp task T146 ở lượt kiểm Phase 10-13.
- **"Who may change which way" / FR-044b** (design/ui-flow.md:160-165): khớp đầy đủ — `GroupTicketList.jsx:342` hard-code `CHANGE_TYPE='ADVANCE'` cho khách (không có field chọn loại), `TicketActionsPage.jsx:60,147,167-171` vẫn có `<select>` 2 option `ADVANCE`/`LATE_ARRIVAL` cho Staff/Manager; không tìm thấy FE khách hàng nào gửi `LATE_ARRIVAL` — đúng rule 403 `LATE_ARRIVAL_STAFF_ONLY`.
- **T164**: khớp — chỉ mở rộng QA list của T138, đối chiếu với nội dung ui-flow.md:117-119 đúng như mô tả.
- **T129**: tuân thủ — migration đã lên tới V224, không có version trùng/renumber migration đã áp dụng.
- **T143 — [Nhỏ, chưa sửa]:** dòng task trong `tasks.md:325` tự mâu thuẫn: ghi "Done 2026-11-16: owner... reviewed and approved User Stories 11, 12, 13" nhưng cùng dòng còn sót note cũ "*(Note 2026-11-16, R24: tick after the owner reviews US 11-13; not ticked here.)*" — hai câu lệch nhau tại chỗ (note R24 viết trước khi duyệt, chưa xóa sau khi task Done). Nội dung User Story 11/12/13 (spec.md:1853,1877,1908) đã đúng như T143 mô tả, không ảnh hưởng code/spec thật. **Đề xuất:** xóa/cập nhật note R24 trong tasks.md cho khớp trạng thái Done — việc tài liệu, chưa sửa.

**Kết luận: 003.3 đã đối chiếu xong hoàn toàn, không còn phần nào "chưa đọc".**

## Tổng hợp mức độ nghiêm trọng — đã xử lý

| # | Feature | Vấn đề | Mức độ | Trạng thái |
| - | - | - | - | - |
| 1.1 | 003.1 | Enum DB `attempt_status` thiếu `INITIATED` | Nghiêm trọng | **Đã sửa** — migration V224 |
| 2.1 | 003.2 | FR-034 cửa sổ 7 ngày áp sai phạm vi (chặn nhầm CUSTOMER_ADVANCE) | Nghiêm trọng | **Đã sửa** — `TicketReplacementRules.checkLateArrivalWindow` |
| 2.2 | 003.2 | Audit availability-changed bị whitelist xóa metadata | Nghiêm trọng | **Đã sửa** — `AuditMetadataWhitelist` + test IT |
| 3.4 | 003.3 | `data-model.md` chưa đồng bộ với đợt gỡ bỏ 2026-12-09 | Nghiêm trọng | **Đã sửa** — chú thích "removed 2026-12-09" |
| 3.5 | 003.3 | `spec.md` FR-052 chưa ghi "Removed 2026-12-09" (route cash-close không còn tồn tại) | Nghiêm trọng | **Đã sửa** — chú thích "removed 2026-12-09" |

Đã chạy toàn bộ test feature 003 (`workshopbooking`/`workshopoperations`/`workshopsettlement`): **BUILD SUCCESS, 1713 test, 0 fail, 0 error**. Đã commit (`c19ddfdd`) và push lên nhánh `quoc`. Sửa FR-052 ở lượt 3 (mục 3.5) phát sinh sau commit đó — **chưa commit lần này**.

Lượt 3 (quét FR-052–055/064–065, `design/`, tasks Phase 10-20 còn lại) không phát hiện thêm bug hành vi/dữ liệu nào ngoài mục 3.5. Phạm vi 003.3 coi như đã quét gần hết; còn vài chi tiết nhỏ chưa đối chiếu sâu (mục 3.7, cuối) không ảnh hưởng mức độ tin cậy chung.

Các mục còn lại (hình thức contract lệch nhỏ, comment/câu chữ spec-tasks lỗi thời, task-status.md lỗi thời, các điểm "cần xác minh thêm") **chưa sửa** — cần người phụ trách xác nhận hướng trước khi đổi spec hoặc code, xem chi tiết từng mục ở trên.
