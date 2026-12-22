# Rà soát validate luồng workshop (003.1 / 003.2 / 003.3) — 2026-12-22

Nguồn: 3 lượt rà chỉ-đọc (booking, operations, settlement) sau khi sửa nhóm lỗi 1–3. Loại: **C** = giới hạn cứng do spec/owner đặt (có thể đổi ý), **A** = quy tắc an toàn dữ liệu, **S** = quy tắc trạng thái/nghiệp vụ.
Chưa chạy: IT MySQL và migration V245 trên DB thật.

## 1. Quyết định owner 2026-12-22 (đã áp dụng)

| Quyết định | BE | FE | DB | Spec |
|---|---|---|---|---|
| Không trần sức chứa ca (chỉ ≥ 1) | `WorkshopSessionService` | `SessionAdminForms` (chỉ chặn kiểu Integer) | V245 `ck_session_capacity > 0` | 003.2 FR-005c, data-model, contract |
| Không trần dòng / ca mỗi dòng / vé mỗi dòng | `WorkshopCartQuoteRequest` | `cartStorage`, `bookingCapacity` | `ck_bgl_tickets >= 1` | 003.1 contract |
| Khoản phí: số nguyên VND > 0, không sàn 5.000 | `TicketFolioApiService`, `ChargeCommandDto` | `isWholeVnd` | V30 vẫn `>= 0` (lỏng hơn) | 003.3 FR-037, contract |
| Giá gói cho phép 0 | `PackageRequest` | hộp xác nhận | `>= 0` (V21) | 003.2 FR-072 |
| Tài khoản hoàn tiền: số `^[0-9]{1,32}$`, tên `^[A-Za-z ]{1,128}$` | `BankRefundService.applyAccount` | `refundAccountValidation.js` | — | chưa có trong spec/contract |

## 2. Giới hạn cứng nghiệp vụ (owner xem giữ hay bỏ)

| Giá trị | Ý nghĩa | Vị trí |
|---|---|---|
| 90 ngày | tạo ca (đơn + hàng loạt) | `WorkshopSessionService:62,128`, FE `sessionDateRules.js` |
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

## 3. Đã sửa trong đợt rà này
- `Idempotency-Key` trim trước khi kiểm ở mọi controller booking.
- Số vé tối thiểu ≥ 1 (FE), ô lý do giải phóng hold `maxLength=1000` (FE).
- `PATCH /workshop-locations` có `@Valid` + `@Size`.
- `UNLIMITED_PARTICIPANTS` không còn ghi 100 ra API.

## 4. Chỗ lệch còn lại (chưa sửa)

### 003.1
1. Tên giới hạn hiển thị cứng trong FE `messages.limits.js` (10/giờ, 60 s, 15 mã/giờ) trong khi BE cấu hình được.
2. Hai bộ kiểm email khác nhau (FE regex, BE `@Email`).
3. Magic link dự phòng 30 ngày, lease idempotency 30 giây, danh sách 11 nước: chỉ có trong code, spec không ghi.
4. DB không còn chốt trần 5 lần OTP sai (V245); không CHECK định dạng email/SĐT.
5. `locationId(1L)` trong `WorkshopBookingFacadeImpl.recordSettlementAudit`: đường booking OTA cũ, chưa gỡ.

### 003.2
1. Hold đơn lẻ 10 phút là hằng, không có trong spec.
2. FE tính ngày theo múi giờ trình duyệt, BE theo Asia/Ho_Chi_Minh.
3. name 180 / description 1000 chỉ có ở FE.
4. Location code 64, name 255, address 1000 và slot label 100: FE không chặn trước.
5. Override check-in không ép ghi chú với mã `requiresNote` (hoàn tác điểm danh và hủy ca thì ép) — cần đối chiếu FR-004.
6. FE map lỗi 409 bằng regex câu tiếng Anh (đã có `reason` cho vài trường hợp, đã ưu tiên dùng).
7. `searchSessions` dùng `findAll()` rồi lọc bộ nhớ, không phân trang.
8. DB không ràng buộc: slot chồng giờ, ngày ca ≤ 90, quota ≥ 0.
9. Nhánh PATCH từng phần của slot là mã chết (DTO `@NotNull` mọi trường).

### 003.3
1. `CHARGE_AMOUNT_INVALID` không tới được qua HTTP cho khoản phí tự do: DTO `@Positive` trả 400 `VALIDATION_ERROR` trước. Chỉ giá add-on ≤ 0 ném đúng mã.
2. Độ dài khoản phí: contract description ≤255 / reason ≤1000; code 200 / 255.
3. V30 `ck_settlement_charge_amount >= 0` lỏng hơn BE (> 0).
4. `buyerVerificationReference`: DTO hủy/remedy ≤256, DTO đổi vé không `@Size`, cột DB `buyer_proof` 128 → chuỗi 129–256 lỗi DB.
5. `ManagerReasonRequest` ≤1000 nhưng `settlement_business_audits.reason_reference` VARCHAR(500) → reason 501–1000 có thể lỗi 500.
6. `proofReference` hoàn tiền: DTO ≤256, cột `transfer_proof_reference` 255.
7. Idempotency-Key: `TicketFolioApiService.requireKey` đo chưa trim; `FolioCorrectionService:102` không kiểm 16–128.
8. `closeUnreachable` tính 30 ngày từ `createdAt`, nhắc ngày 3/7 tính từ `reopenedAt` — chưa rõ chủ ý.
9. Regex tài khoản ngân hàng chỉ ở service (422 `REFUND_ACCOUNT_INVALID`), DTO không `@Pattern`; chưa có trong spec/contract.
10. Không trần số tiền; FE gửi `Number(...)` có thể mất độ chính xác > 2^53.
11. FE không gửi `cashReceived` nên tiền thối luôn 0.
12. Mã dư chỉ test dùng: `VariableChargeService`, `VariableChargeCommandDto`, `ReasonCommandDto`, `MlandRemedyCommandDto`, `FolioCollectionApiService`, `CashCollectionRequest`.
13. Phần đóng két còn sót: bảng `settlement_cash_day_closes`, `settlement_cash_reversals` (vẫn được đọc ở `FolioBalanceService`, `BankRefundService`, `FolioCorrectionService`, `TicketFolioApiService`), `settlement_absorbed_undercharges`, cột `handover_reason`/`debt_reason`.
14. `correlationId` rỗng hoặc > 64: hủy vé và remedy thay bằng UUID, nơi khác chỉ trim.

## 5. Chưa đọc kỹ
`WorkshopBookingAuthorizationService`, `GroupConfirmationService` (chỉ phần Magic Link), `LatePaymentReviewService` (chỉ hằng số `RESULT_LIMIT` 24h, `ARRIVAL_LIMIT` 60 phút), `SharedMediaFacade`, `TicketChangeOptionsService` ngoài `PAIR_POOL_LIMIT`/`PAIR_LIMIT`, notifier settlement, `data-model.md`/`research.md`/`plan.md`/`tasks.md`.
