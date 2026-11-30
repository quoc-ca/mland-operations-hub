# Bàn giao: gửi vé cho người đi cùng (003.1) — 2026-11-30

Người yêu cầu: Hồ Hoàng Quốc (owner Feature 003). Nhánh làm việc: `quoc`.

## 0. Brief để dán vào phiên mới

```
Làm tiếp việc trong documents/ban-giao-gui-ve-2026-11-30.md. Nhánh quoc.
Đọc CLAUDE.md, file bàn giao, AGENT.md của spec/backend/frontend và tasks.md của 003.1 trước.
Dùng skill speckit; kiểm tra .specify/feature.json (đang trỏ 003.2, cần trỏ 003.1).
Hỏi tôi các câu còn mở ở mục 3 trước khi sửa spec hoặc code phụ thuộc.
```

## 1. Hiện trạng

| Mục | Trạng thái |
|---|---|
| Commit `e9f91ca8`: xóa thông báo "Đã gửi vé" còn sót khi gõ email mới, xin mã lại, đóng form; sửa câu "còn N lần" | Đã commit và push lên `origin/quoc` |
| Câu chữ khác nhau trước và sau lần gửi đầu (`GroupTicketList.jsx`, `messages.group.js`, `groupRecovery.test.jsx`) | Commit và push cùng file bàn giao này; 23 test của `groupRecovery` và `ticketChange` pass |
| Luật gửi vé mới (mục 2) | Chưa sửa spec, chưa code |
| Kiểm tra trên trình duyệt | Chưa làm |

Giao diện hiện có câu "Lần gửi này không tính lượt" và "Gửi lại cùng email không bị trừ". Cả hai **trái luật mới**, phải thay ở T-F2. Chưa merge vào `develop`.

## 2. Quyết định đã được owner chốt trong phiên (2026-11-30)

Các quyết định này thay một phần FR-041 (quyết định 2026-11-13). Spec phải ghi rõ phần bị thay.

1. **Gửi lần đầu cho người khác tính là một lần đổi** (trừ 1, còn 2). Lý do: vé ban đầu thuộc người mua.
2. **Chặn email trùng người đang giữ vé**, ngay khi con trỏ rời ô nhập.
3. **Nút "Gửi lại" riêng**, không phải gõ lại email. Chấp nhận sửa backend, API contract và spec.
4. **Nút "Thu hồi vé" riêng** (chốt theo đề xuất):
   - Chỉ hiện khi vé đang gửi cho người khác và chưa check-in.
   - Có hộp xác nhận: QR của người nhận (email che) sẽ hết hiệu lực.
   - Cấp QR mới, gửi mail báo người bị thu hồi, vé về "Người đặt (bạn)".
   - Quyền giống đổi người nhận; khách vãng lai cần OTP.
   - Thu hồi **không trừ lượt**; mỗi lần gửi cho người mới trừ 1. Tối đa 3 lần giao vé qua online.
   - Hết lượt vẫn thu hồi được và gửi lại được cho người hiện tại. Đã thu hồi khi hết lượt thì muốn gửi tiếp phải ra quầy.
   - Gửi lại cho đúng người vừa bị thu hồi tính là gửi mới, trừ 1.
   - Nhập email người mua vào ô gửi **luôn bị chặn**: chưa gửi thì báo vé đang là của bạn; đã gửi thì hướng sang nút Thu hồi.
5. Giữ nguyên: Staff/Manager đổi tại cửa hàng không trừ lượt; số lượt tính riêng từng vé; thao tác bị lỗi không trừ.

## 3. Đề xuất CHƯA được xác nhận — hỏi owner trước

| # | Câu hỏi | Đề xuất |
|---|---|---|
| Q1 | Lần gửi đầu có cấp QR mới, vô hiệu QR trong mail xác nhận của người mua không? (đã hỏi, chưa trả lời) | Có |
| Q2 | Người mua có còn thấy QR (mới) của vé đã gửi trên trang tra cứu không? Hiện vẫn thấy, nên hai người cùng cầm một mã dùng được | Chưa có đề xuất chốt. Coi là chuyển quyền thì ẩn QR; coi là chia sẻ thì giữ. Ảnh hưởng FR-049 và 003.3 |
| Q3 | Kiểm tra trùng khi rời ô nhập (FE chỉ có email đã che) | `POST …/recipient/checks` chỉ trả trùng/không trùng; cùng quyền tra cứu (khách gửi kèm thông tin liên hệ, chưa cần OTP); giới hạn tần suất chống dò email |
| Q4 | `PUT …/recipient` với email trùng | Trả 409 `RECIPIENT_UNCHANGED`; PUT không còn dùng để gửi lại |
| Q5 | Route gửi lại | `POST /api/v1/workshop-tickets/{ticketCode}/recipient/resends`, không nhận email |
| Q6 | Khách vãng lai gửi lại có cần OTP? | Có, như hiện nay |
| Q7 | Giới hạn tần suất gửi lại | 60 giây mỗi vé, tính từ notification intent gần nhất |
| Q8 | Route, method của thu hồi; mã lỗi | Chưa đề xuất; thiết kế ở T-S2 |

Mã lỗi đề xuất: 409 `TICKET_RECIPIENT_NOT_SET`, 409 `RECIPIENT_RESEND_TOO_SOON`, 409 `RECIPIENT_UNCHANGED`.

Câu hỏi phụ cần chốt khi viết spec: Staff/Manager thu hồi hoặc gửi lại tại cửa hàng theo quy tắc nào (suy ra: không trừ lượt, Staff phải ghi lý do).

## 4. Việc cần làm

Thứ tự đề xuất: **T-B0 → trả lời mục 3 → spec → backend → frontend → kiểm chứng.**

### Lỗi độc lập, làm trước được (owner chưa trả lời "sửa ngay hay gộp sau")

- [ ] **T-B0 — Mail gửi vé ghi ngày cũ sau khi đổi lịch.**
  - Tái hiện: mua vé → đổi lịch → gửi vé. Mail vẫn ghi lịch cũ.
  - Nguyên nhân (đọc code, chưa tái hiện bằng test): `TicketRecipientService.schedule(line)` (khoảng dòng 280) đọc bản chụp lịch lúc đặt chỗ của `BookingGroupLine`.
  - Đúng: dùng lịch hiện tại của vé từ Operations, như `BookingGroupProjectionService.currentTickets` và `WorkshopBookingFacadeImpl.currentSessionsOf` (FR-053). Operations không trả lời thì từ chối gửi (503), không gửi ngày sai.
  - Ảnh hưởng: gửi lần đầu, gửi lại, đổi người nhận, mail báo người nhận cũ.
  - Kiểm tra thêm: `GroupConfirmationService` khoảng dòng 403 (mail xác nhận gửi lại) có vẻ đọc cùng kiểu — chưa xác minh. Mail hiện cũng không ghi địa điểm; tiêu đề dùng tên gói chụp lúc đặt.
  - Test: đổi lịch rồi gửi vé, mail ghi ngày mới.

### Lỗi chưa rõ nguyên nhân

- [ ] **T-B1 — Khách vãng lai nói có mail xác nhận nhưng không thấy mail nhận vé.**
  - Theo code, mỗi lần gửi thành công xếp một mail (kèm QR) tới **email người nhận**, không tới người mua.
  - Cần hỏi: staging hay local, mã vé, và "không nhận" là phía người nhận hay người mua.
  - Kiểm tra hộp Spam; log `Recipient command for ticket <mã>` rồi `Booking email … SENT/FAILED`. Log local không có lần gửi thật gần đây.

### Spec (`ppswbs-spec/features/003-workshop-management/003.1-workshop-booking/`)

- [ ] **T-S1** `spec.md`: FR-041, FR-041a (OTP áp cho gửi lại, thu hồi), US8 (kịch bản 2 và thêm kịch bản chặn trùng, thu hồi), danh sách mã lỗi, SC-008 nếu có mã mới.
- [ ] **T-S2** `contracts/workshop-booking.openapi.yaml`: route gửi lại, kiểm tra trùng, thu hồi; mô tả lại PUT; mã lỗi mới. Kiểm tra YAML parse.
- [ ] **T-S3** `plan.md` (đoạn "Recipient flow", số path), `design/ui-flow.md`, `data-model.md` (TicketRecipient), `approval.md` (ghi quyết định mục 2).
- [ ] **T-S4** `tasks.md`: thêm task, số tiếp theo từ T182.

### Backend

- [ ] **T-BE1** Migration mới (hiện cao nhất `V210`; kiểm tra lại số với `develop`). Lý do: `ticket_recipients.recipient_email` đang `NOT NULL`; `ck_trc_kind` chỉ cho `FIRST_SEND`, `CHANGE`. Cần lưu trạng thái đã thu hồi mà giữ `change_count`. Không sửa V113/V127. Vé cũ giữ nguyên số đã đếm (chỉ có dữ liệu dev/test).
- [ ] **T-BE2** `TicketRecipientService`: lần đầu tính lượt (QR theo Q1); chặn email người đang giữ vé, gồm email người mua; hàm gửi lại, thu hồi, kiểm tra trùng; tách phần kiểm tra quyền dùng chung.
- [ ] **T-BE3** `TicketRecipientController`: endpoint mới, idempotency.
- [ ] **T-BE4** `SecurityConfiguration` và `IdentityGateFilter`: mở route mới cho khách vãng lai (thiếu là 401).
- [ ] **T-BE5** `BookingGroupProjectionService` và nơi khác đọc người nhận (`WorkshopBookingFacadeImpl`, `ticketRecipientEmail` cho Settlement): trạng thái đã thu hồi phải coi như không có người nhận.
- [ ] **T-BE6** Test: `TicketRecipientIT` (sửa kỳ vọng "còn 3 sau lần gửi đầu"), `BookingGroupProjectionServiceTest`, `TicketRecipientEmailFacadeTest`, contract IT.

### Frontend

- [ ] **T-F1** `api/workshops.js`: hàm gửi lại, thu hồi, kiểm tra trùng.
- [ ] **T-F2** `GroupTicketList.jsx` và `messages.group.js` (VI/EN):
  - Chưa gửi: ô email, nút "Gửi vé".
  - Đã gửi: "Đang gửi cho …", nút "Gửi lại", "Thu hồi vé", phần đổi người nhận.
  - Rời ô nhập: kiểm tra trùng; trùng thì khóa "Gửi vé" và "Gửi mã xác minh".
  - Hết lượt: chỉ khóa phần gửi cho người mới. Hiện đang khóa cả form (lỗi đã biết).
  - Tên nút ngoài thể hiện đúng chức năng khi vé đã gửi.
- [ ] **T-F3** Test: `groupRecovery.test.jsx`, `api/workshops.test.js`.

### Kiểm chứng còn nợ

- [ ] **T-V1** Kiểm tra trên trình duyệt (cần backend, vé đã xác nhận, OTP).
- [ ] **T-V2** Task cũ T181: kiểm tra QR vé trên trình duyệt và một mail client thật.

## 5. Câu hỏi owner đã hỏi và trạng thái

| Câu hỏi | Trạng thái |
|---|---|
| Gửi nhiều lần vẫn "còn 3 lần"? | Đã giải thích; luật mới ở mục 2 |
| Xin mã xong đã báo "Đã gửi vé"? | Đã sửa (`e9f91ca8`) |
| Không thấy mail nhận vé? | **Chưa xử lý** (T-B1) |
| Logic có giống hệ thống khác không? | Đã trả lời theo hiểu biết chung, **chưa tra nguồn**; cần cho báo cáo thì phải tra |
| Gửi lại cùng email gửi mấy vé, email nào? | Một mail cho đúng vé đó, tới người nhận hiện tại |
| "Đổi về email người mua" là sao? | Thay bằng nút Thu hồi (mục 2) |
| Mail vé ghi ngày cũ sau đổi lịch | Xác nhận là lỗi, **chưa sửa** (T-B0) |

## 6. Điểm nên cân nhắc, owner chưa quyết (không tự làm)

- Gõ sai email vẫn mất một lượt; chưa có bước người nhận chấp nhận. Thu hồi không hoàn lượt.
- Chưa thấy hạn chót đổi người nhận trước giờ diễn ra (chỉ yêu cầu vé đã xác nhận, chưa check-in).
- Thành viên đăng nhập hiện gửi lại không giới hạn tần suất (xem Q7).
- Chưa có UI gửi/thu hồi cho màn hình nhân viên; ngoài phạm vi hiện tại.

## 7. Quy ước

- Không tự commit, push, merge khi chưa được yêu cầu. Push vào `quoc` trước; PR vào `develop` là bước duyệt riêng.
- Commit tác giả `ho-quoc`, **không** thêm Co-Authored-By hoặc ghi công AI.
- Không commit `ERROR-LOG.md`, `RUN-PROJ-DEV.md`, `.env`, log.
