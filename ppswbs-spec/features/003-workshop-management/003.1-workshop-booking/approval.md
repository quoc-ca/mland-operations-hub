# Implementation Design Approval: 003.1 — Gói bán theo location (Phase 18)

> *Ghi chép lịch sử. OTA/003.4 đã bị loại 2026-11-25, các nội dung OTA dưới đây không còn hiệu lực: [quyết định loại OTA](../ota-removal-2026-11-25.md).*

**Date created**: 2026-11-17
**Date updated**: 2026-12-07
**Author**: Hồ Hoàng Quốc
**Last updated by**: Hồ Hoàng Quốc

## Approval status

**Status**: PARTIALLY APPROVED

Chỉ phần 003.1 "Package availability per location" (tác động của 003.2 Phase 18) được duyệt. Phần còn lại của 003.1
giữ trạng thái duyệt riêng (spec.md ghi "Approved 2026-11-15", không thay đổi bởi file này).

## Approved revision and scope

- Design revision: working tree trên commit `803e83bc` (nhánh `claude/pkg-location-003-1-tasks-050dab`), các thay đổi
  đã commit ở `6a53a31c`. Nội dung được duyệt nhận diện bằng SHA-256 (12 ký tự đầu) của từng file ngày 2026-11-17:
  - `spec.md` — `cf59b26ae737` (mục "Package availability per location — effect on 003.1": FR-053–FR-057, SC-009, "Owner answers" Q1–Q7)
  - `plan.md` — `eee3213843f6` (mục "Package availability per location (Phase 18)")
  - `data-model.md` — `c242ea36c2a0` (ghi chú `booking_group_line_sessions.location_reference`)
  - `tasks.md` — `8d0de5130c7a` (Phase 18, T154–T164)
  Sửa các file này sau ngày duyệt thì phần bị ảnh hưởng phải được đánh giá lại; mã băm đổi là dấu hiệu. Bản đầu (T154–T163) ở commit `6a53a31c`; T164 (thêm 2026-11-17 theo yêu cầu của Tech Lead, cập nhật hash spec.md và tasks.md) nằm trong commit ghi ở lịch sử git của file này.
- Re-recorded 2026-11-17 after implementation (hashes of the LF-normalised files; the approved text above is kept as history). `plan.md` and `data-model.md` are unchanged. `spec.md` — `ed3be1e88d87`: T163 added `PACKAGE_NOT_AVAILABLE_AT_LOCATION` to the code list of "Documentation sync 2026-11-16" (FR-055 approved by Hồ Hoàng Quốc in session 2026-11-17); the FR-053–FR-057 text is not changed by that edit. `tasks.md` — `3e6a1d2169a4`: T154–T164 ticked with evidence, no scope change.
- Approved scope: T154–T164 — `getTicketFolioContext` đọc buổi hiện tại qua Operations; quyền Staff cấp nhóm theo location hiện tại; giữ bản
  sao booking-time cho danh sách thanh toán lúc đặt; ánh xạ `PACKAGE_NOT_AVAILABLE_AT_LOCATION` ở giỏ; frontend chọn chi nhánh từ
  `GET /workshop-packages/{packageId}/locations`, xử lý 409 của `…/sessions`, hiện `locationName`; cập nhật mô tả 409 trong
  `contracts/workshop-booking.openapi.yaml`; `listBookingTimePayments` trả location tại lúc thanh toán (T164).
- Phụ thuộc, không thuộc phê duyệt này: 003.2 Phase 18 (lý do từ chối, `locationName`, `locations` chỉ ACTIVE, 409 của sessions,
  `replaceTicketSessions` sang location khác) phải có trước T155, T158–T162; phạm vi triển khai của 003.2 xem `003.2-workshop-operations/approval.md`.
- Approval date: 2026-11-17
- Tech Lead: Hồ Hoàng Quốc

## Decisions approved

| Decision | Approved value | Evidence/source | Affected artifact |
| --- | --- | --- | --- |
| Location của vé | Đọc từ buổi hiện tại ở Operations, không lưu bản sao thứ hai | Chỉ thị trong phiên 2026-11-17; spec FR-053; 003.2 FR-045 | spec, plan |
| Q1 | Chưa có vé ở Operations: dùng bản sao dòng giỏ | Chỉ thị "đồng ý" trong phiên 2026-11-17 | spec FR-053 |
| Q2 | Vé không còn ACTIVE: dùng bản sao dòng giỏ | như trên | spec FR-053 |
| Q3 | Operations không trả lời: fail closed, 503 `DEPENDENCY_UNAVAILABLE`, không rơi về bản sao | như trên | spec FR-053 |
| Q4 | Scope Staff cấp nhóm theo location hiện tại của buổi được gán | như trên | spec FR-054, T156 |
| Q5 | Danh sách thanh toán lúc đặt giữ chi nhánh lúc đặt | như trên | spec FR-054, T157 |
| Q6 | Báo giá không từ chối sớm; đặt chỗ là nơi quyết định | như trên | spec FR-055 |
| Q7 | Câu chữ 409, thông báo giỏ, danh sách chi nhánh rỗng theo bản nháp trong spec | như trên | spec FR-055, FR-056, T160, T162 |

## Excluded

- Màn hình ma trận Manager và tên location ở lựa chọn đổi vé 003.3 (003.2, 003.3).
- Cập nhật listing OTA (003.4).
- Mọi việc cần quyết định mới ngoài Q1–Q7.

## Owner decision 2026-11-17 — header notice (FR-058) and interface notes

Hồ Hoàng Quốc (owner of Feature 003) decided in the session of 2026-11-17: (1) FR-058, the pending-payment notice in the site header, with tasks T165–T166; (2) the section "Owner decisions 2026-11-17 — interface behaviour" of `spec.md`, which records the interface changes already made that day (no new business rule). Hashes of the LF-normalised files after the edit: `spec.md` — `26b822bf55c9`; `tasks.md` — `5d3d890f3cca`. `plan.md`, `data-model.md` and the contracts are unchanged (FR-058 uses the existing `GET /members/me/workshop-booking-groups`).

Revision after the owner's review of the first screen (same day): the notice moved from the header's tool row to a slim line under the header card (the tool row wrapped and broke the header), the link carries `resume=1`, and the header and hold-panel clocks tick at the same rate. Hashes above are those of the revised files.

## Owner decision 2026-11-19 — failed payment attempt after a VNPay cancel (FR-032, FR-048)

Hồ Hoàng Quốc (owner of Feature 003) approved in the session of 2026-11-19, in answer to the report listing the decisions: (1) an attempt becomes `FAILED` only from a signature- and amount-verified IPN with `vnp_ResponseCode` in {09, 10, 11, 12, 13, 24, 51, 65, 79} or `vnp_TransactionStatus=02` (list checked against VNPay's sandbox documentation 2026-11-18; 01, 07, 75, 99 and unknown codes keep `PENDING`); (2) one live attempt per group under the group row lock, pay-again after `FAILED` with a new `merchantReference`; (3) pending-hold release blocked only by a live attempt, FR-017j/FR-017k aligned (F2, F3); (4) a verified success on a `FAILED` attempt follows the group state: still `PENDING_PAYMENT` confirms, `CANCELLED`/expired goes to FR-040, `CONFIRMED` goes to FR-013a (F4); (5) no QueryDR in the pay-again path. Scope: `spec.md` FR-032, FR-048, FR-010f, FR-017j, FR-017k, US8 scenario 5; `plan.md`; `data-model.md`; the OpenAPI `pending-hold-release` text; the ingress OpenAPI note and the facade contract note; `tasks.md` Phase 19 (T167–T173; T167 done). The facade command `RecordDefinitePaymentFailureCommand(merchantReference, providerResponseCode, providerTransactionStatus, eventReference)` → `PaymentFailureOutcome` was approved by Hồ Hoàng Quốc in the same session ("dùng đề xuất này") and recorded in `../contracts/workshop-interfeature-facades.md`. No code is written or approved by this entry; the approval is a chat directive ("duyệt"), not a content hash.

## Owner decision 2026-11-30 — ticket transfer to a recipient (FR-041b–FR-041h, FR-049)

Hồ Hoàng Quốc (owner of Feature 003 and Tech Lead of this record) decided in the sessions of 2026-11-30. These decisions replace part of FR-041 (decision 2026-11-13), as marked in `spec.md`.

| # | Decision | Spec |
| --- | --- | --- |
| 1 | The first send to someone else counts as one online delivery (3 → 2) and issues a new QR; the QR of the buyer confirmation email stops working (Q1) | FR-041b |
| 2 | While a recipient is set the buyer sees no QR, only "Đã gửi vé cho a***@…" and the revoke action (transfer model, Q2); confirmation resend shows the same line instead of the QR | FR-049, FR-048, FR-063 |
| 3 | Email of the current holder is blocked when the field loses focus; `POST …/recipient/checks` returns `match` = `NONE`/`CURRENT_RECIPIENT`/`BUYER` (Q3, refined the same day so the client can tell buyer from recipient), lookup proof, lookup rate limiter and numbers | FR-041d |
| 4 | `PUT …/recipient` with the holder's email → 409 `RECIPIENT_UNCHANGED`; the buyer email while sent → 409 `RECIPIENT_IS_BUYER`; PUT no longer resends (Q4) | FR-041c |
| 5 | Resend: `POST …/recipient/resends`, no email, same QR, not counted, Guest needs OTP, one per ticket per 60 s from the latest recipient notification intent, for every actor including Staff/Manager (Q5–Q7) | FR-041e |
| 6 | Revoke: `POST …/recipient/revocations` with Idempotency-Key, body as PUT without email, 200 `TicketRecipient`; existing codes plus `TICKET_RECIPIENT_NOT_SET` (Q8); new QR, recipient cleared, revoked person emailed with the approved "old QR void" content, no email to the buyer; not counted; allowed with 0 left; sending again to the revoked person counts | FR-041f |
| 7 | Staff/Manager at the shop: send, change, resend, revoke with the buyer's OTP reference and a reason, FR-048 scope; never counted, allowed after the online limit | FR-041g |
| 8 | Unchanged: per-ticket count, failed actions not counted, no change after check-in | FR-041 |

Scope of the edited artifacts: `spec.md` (FR-041 marker, FR-041a extension, FR-041b–FR-041h, FR-048, FR-049, FR-063, US8 scenarios 2, 3, 5–9, "Documentation sync" code list and recipient-route note, Key Entity), `contracts/workshop-booking.openapi.yaml` (PUT text, three new paths, `RecipientCommandRequest`, `RecipientCheckRequest`, `RecipientCheckResult`, `qrReference` and `onlineRecipientChangesRemaining` descriptions), `plan.md` (Recipient flow, path count, V214), `data-model.md`, `design/ui-flow.md`, `tasks.md` (T182–T195).

**Not approved by this entry (proposed, for review before coding):** migration V214 details, the service method names in `plan.md`, the UI copy in `design/ui-flow.md`. No code is written or approved by this entry; the approval is a chat directive, not a content hash.

### Approval of the proposed parts after T194–T195 (2026-11-30)

Hồ Hoàng Quốc (owner of Feature 003, Tech Lead of this record) approved in the T194–T195 session of 2026-11-30 ("Duyệt, ghi hash"; "Duyệt giữ nguyên"), after the browser and real mail check (T194) and the contract check (T195): (1) the parts listed above as proposed — migration V214, the service method names in `plan.md`, the UI copy in `design/ui-flow.md`; (2) the revoked-person email copy ("… đã được người mua thu hồi …", same subject as the change notice). Same session, decided but not yet built: a send after a revoke is to be audited as `CHANGE` instead of `FIRST_SEND` (follow-up code change in `TicketRecipientService.change`; this record does not cover it). Scope and content of the approval = the files below at these hashes (SHA-256 of the LF-normalised file, first 12 hex):

| File | Hash |
| --- | --- |
| `spec.md` | `9501877ce5a3` |
| `contracts/workshop-booking.openapi.yaml` | `f81f46ba3a49` |
| `plan.md` | `28ea86d13dd1` |
| `data-model.md` | `d89b9a9912e0` |
| `design/ui-flow.md` | `2f9a96294cec` |
| `tasks.md` (with T194–T195 evidence) | `3af506204a0e` |

Open after this approval: BUG-E2E-0053 (Guest lookup page stale after a recipient command, MAJOR, frontend) and BUG-E2E-0054 (MINOR).

## Tech Lead Approval 2026-11-30 — Member Email Verification Gate (`FR-064`, `T202`–`T204`)

- **Decision state:** **APPROVED FOR IMPLEMENTATION of `T202`–`T204`**.
- **Approved by (Tech Lead):** **Phan Sơn**
- **Approval date:** `2026-11-30`
- **Approved paths & scope:** `ppswbs-spec/features/003-workshop-management/003.1-workshop-booking/spec.md` (`Session 2026-11-30`, `FR-064`), `plan.md` (updated `2026-11-30`), and `tasks.md` (`T202`–`T204`). Enforce `emailVerified == true` (`WorkshopBookingProblemException(HttpStatus.FORBIDDEN, "EMAIL_NOT_VERIFIED", ...)`) for authenticated `MEMBER` callers in `WorkshopBookingAuthorizationService` across booking cart-quote, group creation, and Member payment initiation without holding capacity/benefits; keep Guest contact-proof / Magic-Link bookings exempt; on FE keep booking pages viewable and block action initiation with `001` auto-recheck + verification-required notification. Does not assert code or tests are complete yet.

## Tech Lead Approval 2026-12-07 — booking window and deposit settings

- **Decision state:** **APPROVED FOR IMPLEMENTATION**.
- **Approved by (Tech Lead):** Hồ Hoàng Quốc (owner Feature 003), direct statement in session: "tôi duyệt với tư cách Tech Lead, ghi vào approval.md kèm hash".
- **Approval date:** 2026-12-07
- **Design revision:** working tree on commit `097dff72` (branch `quoc`), changes not committed.
- **Scope:** 003.1 FR-065–FR-069; tasks T216–T222.
- **Decisions covered:** ranges 0–120 minutes, 1–90 days, 5,000–10,000,000 VND; OD-1–OD-4 as recorded in 003.1 `plan.md`.
- **Not verified at approval:** the OpenAPI files were not parsed (no YAML parser found); `$speckit-analyze` not run; no `design/ui-flow.md` for the settings page (only the plan description); no code or tests.

SHA-256 of the LF-normalised file, first 12 hex (paths relative to `003-workshop-management/`). A later substantive edit needs the affected part reviewed again.

| File | Hash |
| --- | --- |
| `003.1-workshop-booking/spec.md` | `374a5e4af9c2` |
| `003.1-workshop-booking/plan.md` | `aabd83451bf2` |
| `003.1-workshop-booking/data-model.md` | `9e394b3ef3e8` |
| `003.1-workshop-booking/contracts/workshop-booking.openapi.yaml` | `e1e32e805712` |
| `003.1-workshop-booking/tasks.md` | `f3a29f72be97` |
| `contracts/workshop-interfeature-facades.md` | `1d3b4cb98c1b` |
