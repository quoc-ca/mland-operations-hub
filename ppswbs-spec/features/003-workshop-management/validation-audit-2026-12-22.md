# Rà soát validate luồng workshop (003.1 / 003.2 / 003.3) — 2026-12-22

Nguồn: 3 lượt rà chỉ-đọc (booking, operations, settlement) sau khi sửa nhóm lỗi 1–3. Loại: **C** = giới hạn cứng do spec/owner đặt (có thể đổi ý), **A** = quy tắc an toàn dữ liệu, **S** = quy tắc trạng thái/nghiệp vụ.
Cập nhật cuối 2026-12-22: các mục ở phần 3 đã sửa và commit (nhánh quoc). IT MySQL và chuỗi migration V245–V247 đã chạy qua trên schema trống và DB test local; **chưa** chạy trên dữ liệu staging/production. Danh mục từng validate đầy đủ: `validate-catalogue-2026-12-22.md`.

## 1. Quyết định owner 2026-12-22 (đã áp dụng)

| Quyết định | BE | FE | DB | Spec |
|---|---|---|---|---|
| Không trần sức chứa ca (chỉ ≥ 1) | `WorkshopSessionService` | `SessionAdminForms` (chỉ chặn tràn int 2.147.483.647) | V245 `ck_session_capacity > 0` | 003.2 FR-005c, data-model, contract |
| Không trần dòng / ca mỗi dòng / vé mỗi dòng | `WorkshopCartQuoteRequest` | `cartStorage`, `bookingCapacity` | `ck_bgl_tickets >= 1` | 003.1 contract |
| Khoản phí: số nguyên VND > 0, không sàn 5.000 | `TicketFolioApiService`, `ChargeCommandDto` | `isWholeVnd` | V30 vẫn `>= 0` (lỏng hơn) | 003.3 FR-037, contract |
| Giá gói cho phép 0 | `PackageRequest` | hộp xác nhận | `>= 0` (V21) | 003.2 FR-072 |
| Tài khoản hoàn tiền: số `^[0-9]{1,32}# Rà soát validate luồng workshop (003.1 / 003.2 / 003.3) — 2026-12-22

Nguồn: 3 lượt rà chỉ-đọc (booking, operations, settlement) sau khi sửa nhóm lỗi 1–3. Loại: **C** = giới hạn cứng do spec/owner đặt (có thể đổi ý), **A** = quy tắc an toàn dữ liệu, **S** = quy tắc trạng thái/nghiệp vụ.
Cập nhật cuối 2026-12-22: các mục ở phần 3 đã sửa và commit (nhánh quoc). IT MySQL và chuỗi migration V245–V247 đã chạy qua trên schema trống và DB test local; **chưa** chạy trên dữ liệu staging/production.

## 1. Quyết định owner 2026-12-22 (đã áp dụng)

| Quyết định | BE | FE | DB | Spec |
|---|---|---|---|---|
| Không trần sức chứa ca (chỉ ≥ 1) | `WorkshopSessionService` | `SessionAdminForms` (chỉ chặn kiểu Integer) | V245 `ck_session_capacity > 0` | 003.2 FR-005c, data-model, contract |
| Không trần dòng / ca mỗi dòng / vé mỗi dòng | `WorkshopCartQuoteRequest` | `cartStorage`, `bookingCapacity` | `ck_bgl_tickets >= 1` | 003.1 contract |
| Khoản phí: số nguyên VND > 0, không sàn 5.000 | `TicketFolioApiService`, `ChargeCommandDto` | `isWholeVnd` | V30 vẫn `>= 0` (lỏng hơn) | 003.3 FR-037, contract |
| Giá gói cho phép 0 | `PackageRequest` | hộp xác nhận | `>= 0` (V21) | 003.2 FR-072 |
, tên `^[A-Za-z ]{1,128}# Rà soát validate luồng workshop (003.1 / 003.2 / 003.3) — 2026-12-22

Nguồn: 3 lượt rà chỉ-đọc (booking, operations, settlement) sau khi sửa nhóm lỗi 1–3. Loại: **C** = giới hạn cứng do spec/owner đặt (có thể đổi ý), **A** = quy tắc an toàn dữ liệu, **S** = quy tắc trạng thái/nghiệp vụ.
Cập nhật cuối 2026-12-22: các mục ở phần 3 đã sửa và commit (nhánh quoc). IT MySQL và chuỗi migration V245–V247 đã chạy qua trên schema trống và DB test local; **chưa** chạy trên dữ liệu staging/production.

## 1. Quyết định owner 2026-12-22 (đã áp dụng)

| Quyết định | BE | FE | DB | Spec |
|---|---|---|---|---|
| Không trần sức chứa ca (chỉ ≥ 1) | `WorkshopSessionService` | `SessionAdminForms` (chỉ chặn kiểu Integer) | V245 `ck_session_capacity > 0` | 003.2 FR-005c, data-model, contract |
| Không trần dòng / ca mỗi dòng / vé mỗi dòng | `WorkshopCartQuoteRequest` | `cartStorage`, `bookingCapacity` | `ck_bgl_tickets >= 1` | 003.1 contract |
| Khoản phí: số nguyên VND > 0, không sàn 5.000 | `TicketFolioApiService`, `ChargeCommandDto` | `isWholeVnd` | V30 vẫn `>= 0` (lỏng hơn) | 003.3 FR-037, contract |
| Giá gói cho phép 0 | `PackageRequest` | hộp xác nhận | `>= 0` (V21) | 003.2 FR-072 |
 | `BankRefundService.applyAccount` | `refundAccountValidation.js` | — | chưa có trong spec/contract |

## 2. Giới hạn cứng nghiệp vụ (owner xem giữ hay bỏ)

| Giá trị | Ý nghĩa | Vị trí |
|---|---|---|
| 365 ngày (đã nâng từ 90 ngày, quyết định owner 2026-12-22) | tạo ca (đơn + hàng loạt) | `WorkshopSessionService:62,128`, FE `sessionDateRules.js` |
| 60 phút | giờ mở check-in mặc định | `WorkshopSessionService:86` |
| 25% (≥1) | quota đổi ca mặc định | `WorkshopSession:96` |
| 10 phút | hold đơn lẻ (**không có trong spec**) | `CapacityHoldService:167` |
| 12 phút / hạn thanh toán −2 phút | hold nhóm | `GroupCapacityService:62`, `BookingGroupCreationService` |
| 30 phút | báo giá giỏ | `WorkshopCartQuoteService:39` |
| 5.000 VND | tối thiểu mỗi lần thu VNPay | `FolioCollectionService:49`, V117, `TicketBenefitAllocator` |
| Bội 1.000 | tiền mặt thu tròn nghìn | `FolioCollectionService:51` |
| 7 ngày (lịch VN) | thay thế ca bỏ lỡ / đổi vé muộn | `TicketReplacementRules:23`, `TicketChangeWindow` |
| 24 giờ | hủy / đổi vé / hạn remedy (đúng 24h vẫn mở) | settlement |
| 24 giờ | sửa điểm danh sau chốt | `AttendanceCorrectionWindowPolicy` |
| 3 lần / 15 phút | gửi lại vé | `TicketResendService` |
| 3 lần/vé, 60 giây | chuyển vé online / gửi lại người nhận | `TicketRecipientService` |
| OTP 10 phút, 5 sai, 60 giây, 15/giờ | xác minh người mua | `BuyerVerificationService` |
| 30 lần / 900 giây | rate limit tra cứu | `GroupRecoveryRateLimiter` |
| 10/3600 s, 10/900 s | gửi lại email xác nhận | `application.properties` |
| 30 nhóm, 24h | danh sách Member / nhóm hết hạn | `BookingGroupRecoveryService:46-47` |
| 7 / 30 ngày, nhắc ngày 3 và 7 | link tài khoản hoàn tiền / đóng "không liên lạc được" | `BankRefundService` |
| 5.000.000 byte | ảnh gói và biên lai (JPEG/PNG/WebP) | FR-073, `ReceiptImageContentInspector` |
| 24h / 5 năm | ảnh biên lai chưa gắn / đã gắn | `RefundReceiptImageService` |
| 1 lượt | đổi vé miễn phí mỗi vé | `TicketChangeService:164` |
| 200 | vé mỗi lô hủy / đổi / preview | DTO settlement |
| 1–2 | session đích/nguồn mỗi lần đổi | `TicketChangeDtos` |
| 50 / 100 / 7 ngày | audit: limit mặc định / tối đa / cửa sổ | `AuditReviewService` |
| 16–128 | độ dài Idempotency-Key | contract, nhiều nơi |
| 0–120 phút, 1–90 ngày, 5.000–10.000.000 | tham số đặt chỗ (trễ / xa nhất / cọc) | `BookingSettingsDto`, V217 |
| 11 nước | định dạng SĐT | `ContactPhones`, FE `contactValidation.js` |
| 100 (đã đổi) | `UNLIMITED_PARTICIPANTS` → `Integer.MAX_VALUE` | `WorkshopPackageService:39` |

## 3. Đã sửa (đã commit)

**003.1**
- `Idempotency-Key` trim trước khi kiểm; số vé tối thiểu ≥ 1 và ô lý do giải phóng hold `maxLength=1000` ở FE.
- Gỡ toàn bộ đường booking OTA cũ: entity, repository, hai nhánh trong `WorkshopBookingFacadeImpl` (kể cả `locationId(1L)`) và các test dựng dữ liệu cũ. Bảng DB giữ nguyên.
- Spec ghi lại 3 quy tắc chỉ có trong code: danh sách 11 nước, lease idempotency 30 giây, magic link dự phòng 30 ngày.
- Email: `@ContactEmail` dùng đúng mẫu của FE cho 8 DTO liên hệ (booking và settlement).

**003.2**
- `PATCH /workshop-locations` có `@Valid` + `@Size` (code 64, name 255, address 1000); gói: name ≤ 180, description ≤ 1000 (BE, contract).
- FE đọc và gửi ngày/giờ ca theo Asia/Ho_Chi_Minh (`sessionDateRules.js`); số người tối thiểu ≥ 1.
- `UNLIMITED_PARTICIPANTS` không còn ghi 100 ra API (owner chọn giữ `Integer.MAX_VALUE`).
- Override check-in: code khớp spec, đã thêm ghi chú về mã lạ bị từ chối.
- `searchSessions` lọc trong DB (`WorkshopSessionRepository.search`), không còn `findAll()`. Không phân trang để giữ hợp đồng.
- V245: CHECK sức chứa > 0, giờ bắt đầu < kết thúc ca, mở check-in ≤ giờ bắt đầu, giờ slot, một phân công staff đang hiệu lực mỗi ca, trạng thái yêu cầu đổi vé; bỏ trần 5 lần OTP sai. Dữ liệu vi phạm được sửa trước khi thêm ràng buộc.
- Test mới: `WorkshopSessionServiceUpdateGuardTest`, `freePricePackage.test.jsx`.

**003.3**
- `CHARGE_AMOUNT_INVALID` tới được client (DTO không còn `@Positive`); V246 siết `ck_settlement_charge_amount` thành > 0; độ dài mô tả/lý do khớp contract (200/255).
- `buyerVerificationReference` ≤ 128 ở mọi DTO; V246 nới `reason_reference` 1000 và `transfer_proof_reference` 256 cho khớp DTO.
- Idempotency-Key: đo sau trim và kiểm 16–128 ở `TicketFolioApiService`, `FolioCorrectionService`.
- `closeUnreachable` tính 30 ngày từ `reopenedAt` nếu có (đồng bộ với nhắc ngày 3/7).
- Gỡ mã dư: `VariableChargeService`, các `*CommandDto` không dùng, `FolioCollectionApiService`, `CashCollectionRequest`; gỡ việc đọc `settlement_cash_reversals` (entity, repo, trường `cashReversed`, dấu hiệu trên FE). Bảng DB giữ nguyên.
- `correlationId`: một quy tắc chung `CorrelationReferences.normalize` (1–128 sau trim, ngược lại `CORR-<uuid>`).

**Hạ tầng**
- `SchedulerLockService` + V247 `scheduler_locks`, `@SchedulerLocked` + `SchedulerLockAspect`: mọi `@Scheduled` của booking, operations, settlement chạy một instance tại một thời điểm.

## 4. Chỗ lệch còn lại (chưa sửa)

### 003.1
1. Tên giới hạn hiển thị cứng trong FE `messages.limits.js` (10/giờ, 60 s, 15 mã/giờ) trong khi BE cấu hình được.
2. DB không CHECK định dạng email/SĐT; trần OTP sai nằm ở cấu hình, không ở DB.

### 003.2
1. Hold đơn lẻ 10 phút là hằng trong `CapacityHoldService`, spec không ghi (chưa quyết ghi hay bỏ).
2. Slot label 100 ký tự: FE không chặn trước.
3. FE map lỗi 409 bằng regex câu tiếng Anh (đã ưu tiên `reason` khi có).
4. DB không ràng buộc: slot chồng giờ, ngày ca ≤ 90 (không biểu diễn được bằng CHECK).
5. Nhánh PATCH từng phần của slot là mã chết (DTO `@NotNull` mọi trường).

### 003.3
1. Regex tài khoản ngân hàng chỉ ở service (422 `REFUND_ACCOUNT_INVALID`); chưa có trong spec/contract.
2. Không trần số tiền ngoài `@Max(999…9)`; FE gửi `Number(...)` có thể mất độ chính xác > 2^53 (FE đã giới hạn 18 chữ số).
3. FE không gửi `cashReceived` nên tiền thối luôn 0.
4. Bảng đóng két còn lại trong DB (`settlement_cash_day_closes`, `settlement_absorbed_undercharges`…): không còn code đọc, bảng giữ nguyên theo quy tắc migration.
5. Dữ liệu staging/production chưa kiểm cho V245/V246 và `settlement_cash_reversals`.

### Test
- Test loyalty dựa trên booking đơn cũ đã xoá; thay bằng test theo vé nhóm (xem mục dưới nếu đã làm).

## 5. Chưa đọc kỹ
`WorkshopBookingAuthorizationService`, `GroupConfirmationService` (chỉ phần Magic Link), `LatePaymentReviewService` (chỉ hằng số `RESULT_LIMIT` 24h, `ARRIVAL_LIMIT` 60 phút), `SharedMediaFacade`, `TicketChangeOptionsService` ngoài `PAIR_POOL_LIMIT`/`PAIR_LIMIT`, notifier settlement, `data-model.md`/`research.md`/`plan.md`/`tasks.md`.
