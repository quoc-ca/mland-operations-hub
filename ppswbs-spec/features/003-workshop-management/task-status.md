# Feature 003 — thống kê đầu việc

> **2026-11-25:** 003.4 OTA đã bị loại ([record](ota-removal-2026-11-25.md)); các dòng và quyết định của 003.4 được gỡ khỏi bảng, tổng tính lại. Ghi chú cũ còn nhắc OTA là lịch sử.

> **Snapshot 2026-11-15 (sau khi làm các task converge)**, nhánh `quoc`. Số liệu đếm thẳng từ `tasks.md` của từng sub-feature
> (regex `^- \[[xX]\] T` là xong, `^- \[ \] T` là mở); `tasks.md` vẫn là nguồn sự thật, file này chỉ là bản tổng hợp.
> Task bị thay thế (superseded) được tính là đã đóng. Cập nhật lại file này khi tick hoặc mở lại task.
> "Convergence" là các task do `$speckit-converge` thêm vào cuối `tasks.md` (chạy 2026-11-14 và 2026-11-15;
> hiện có 54 task, cả 54 đã đóng). Lần chạy 2026-11-15 thêm 003.1 T115, 003.3 T126, T127;
> 003.2 không thêm task. Cả 3 task này đã làm xong cùng ngày.

> **Snapshot 2026-12-09 (cập nhật số liệu):** đếm lại trực tiếp từ `tasks.md` của từng sub-feature (cùng regex trên) vì
> sau 2026-11-15 nhiều phase mới được thêm (T128–T224, gồm các gói FR-056…FR-075 và quyết định gỡ 2026-12-09). Mục 1–3
> dưới đây đã cập nhật theo số thật hiện tại; mục 4–6 (quyết định/lịch sử trước 2026-11-15) giữ nguyên làm lịch sử.

## 1. Tổng quan

| Sub-feature | Tổng | Đã xong | Còn mở | Tỷ lệ xong |
| --- | ---: | ---: | ---: | ---: |
| 003.1 Workshop booking | 189 | 182 | 7 | 96,3% |
| 003.2 Workshop operations | 207 | 198 | 9 | 95,7% |
| 003.3 Settlement and changes | 199 | 191 | 8 | 96,0% |
| **Tổng** | **595** | **571** | **24** | **96,0%** |

Tỷ lệ tính theo số dòng task, không theo effort. Task bị thay thế (superseded) được tính là đã đóng.

### Còn mở theo loại (24)

| Loại | Số task | Ghi chú |
| --- | ---: | --- |
| Bị chặn bởi bên ngoài (VNPay, T005/T046/T035) | 4 | Không làm được trong repo |
| Hoãn theo quyết định chủ sở hữu (003.1 T174–T178, member replacement) | 5 | Thống nhất hoãn với Phan Sơn (2026-12-01); xem `003-1-member-replacement-deferred` |
| Cần chạy tay trên môi trường thật ("browser check against a live stack") | 15 | 003.2: T167, T168, T174, T180, T184, T189, T200, T206, T219; 003.3: T138, T210, T214, T216, T220, T224 |
| **Tổng** | **24** | |

## 2. Còn mở theo nhóm làm việc (24)

| Nhóm | Nội dung | Số task | Ghi chú |
| --- | --- | ---: | --- |
| X | Bị chặn bởi bên ngoài (VNPay) | 4 | Không làm được trong repo |
| Y | Hoãn theo quyết định chủ sở hữu (003.1 member replacement) | 5 | Hoãn, chưa huỷ; chờ lịch làm lại |
| Z | Cần kiểm tra bằng tay trên môi trường thật (browser/staging) | 15 | Không phải thiết kế thiếu; chờ chạy kiểm chứng thủ công |
| | **Tổng** | **24** | |

## 3. Toàn bộ 24 task còn mở

Loại: ngoài = phụ thuộc bên ngoài; hoãn = hoãn theo quyết định chủ sở hữu; thủ-công = chờ chạy kiểm tra tay trên môi trường thật.

### 003.1 Workshop booking (7)

| Task | Loại | Nhóm | Việc |
| --- | --- | --- | --- |
| T005 | ngoài | X | Cấu hình VNPay thật (merchant, secret, IPN, QueryDR/refund) |
| T046 | ngoài | X | Review evidence cấu hình T005 trước khi bật VNPay thật |
| T174 | hoãn | Y | Chốt với FE-001 (Phan Sơn) trạng thái "đang rời" trên `AccountFacade` |
| T175 | hoãn | Y | `WorkshopMemberReplacementReader` đọc trạng thái MEMBER đang rời |
| T176 | hoãn | Y | Chặn tạo booking group cho MEMBER đang rời (FR-062) |
| T177 | hoãn | Y | Test bảng mọi blocker/CLEAR của FR-060 |
| T178 | hoãn | Y | Đồng bộ contract/plan/data-model sau T174 |

### 003.2 Workshop operations (9)

| Task | Loại | Nhóm | Việc |
| --- | --- | --- | --- |
| T167 | thủ-công | Z | FE gate + so khớp Figma 1440/375px trước bàn giao |
| T168 | thủ-công | Z | Chạy thật trên backend thật + seed, kiểm ma trận gói × chi nhánh |
| T174 | thủ-công | Z | *Một phần đã làm 2026-11-18* (999 test + build pass); còn thiếu chạy backend thật, 375px, FR-055, SC-013 |
| T180 | thủ-công | Z | Kiểm tab/thứ tự/màu trên môi trường thật (Staff, Manager) |
| T184 | thủ-công | Z | Kiểm quét camera + roster trên môi trường thật |
| T189 | thủ-công | Z | Kiểm trên môi trường thật *(đã sửa ghi chú 2026-12-09: auto-finalize đã bật sẵn trên infra)* |
| T200 | thủ-công | Z | Kiểm trang phiên trên môi trường thật (mọi state) |
| T206 | thủ-công | Z | Kiểm bộ chọn khôi phục trên môi trường thật *(đã sửa ghi chú 2026-12-09: hàng chờ Manager đã bị gỡ)* |
| T219 | thủ-công | Z | Kiểm trên môi trường thật, có upload thật |

### 003.3 Settlement and changes (8)

| Task | Loại | Nhóm | Việc |
| --- | --- | --- | --- |
| T005 | ngoài | X | Cấu hình VNPay thật, phía settlement |
| T035 | ngoài | X | Review evidence cấu hình T005 |
| T138 | thủ-công | Z | Kiểm WCAG 2.2 AA + 3 trình duyệt cho mọi màn 003.3 |
| T210 | thủ-công | Z | Chạy `quickstart.md` "Change types" trên môi trường thật |
| T214 | thủ-công | Z | Kiểm hàng chờ đổi vé trên môi trường thật + full backend suite |
| T216 | thủ-công | Z | Kiểm sửa folio đã chốt sổ trên môi trường thật (Manager) |
| T220 | thủ-công | Z | Kiểm trên môi trường thật (Staff, Manager) |
| T224 | thủ-công | Z | Kiểm trên staging sau deploy (hủy ca, email, remedy, refund queue) |

## 4. Điểm cần chủ sở hữu quyết định

Chỉ ghi nhận, chưa chốt. Không điểm nào chặn task trong repo; mỗi điểm cần Hồ Hoàng Quốc (hoặc chủ feature liên quan) quyết
và ghi vào spec/plan/contract tương ứng.

### 003.1 Workshop booking

| # | Điểm cần quyết định |
| --- | --- |
| 1.1 | Kiểm thử bằng fake-provider VNPay có đủ để coi T093/T097 là xong, hay phải đánh dấu "provider-pending" phụ thuộc T005/T046 |
| 1.2 | Ai sở hữu lệnh kết luận theo vé (`NO_SHOW`, `COMPLETED`, `REFUND_*`): 003.1 hay 003.3 |
| 1.3 | Chủ của FR-050 (003.1 hay 003.3) |
| 1.4 | Xoá hay giữ file contract giỏ hàng rỗng `workshop-booking-cart.openapi.yaml` |
| 1.5 | Cách xử lý các task cũ T019–T042 (hiện đã có banner superseded): giữ làm lịch sử hay dọn khỏi `tasks.md` |

### 003.2 Workshop operations

| # | Điểm cần quyết định |
| --- | --- |
| 2.1 | Có thêm success criteria cho đổi vé theo vé, quota, idempotency hay không (analyze F16) |
| 2.2 | Giữ hay đổi nhãn `1.0.0-draft` của OpenAPI 003.2 (analyze F17) |
| 2.3 | Xác nhận FR-005b (ghi chú 2026-11-15: đổi slot hoãn sau V1) và trường `version` của `PATCH /workshop-sessions/{id}` (T112, chốt 2026-11-15) là baseline |

### 003.3 Settlement and changes

| # | Điểm cần quyết định |
| --- | --- |
| 3.1 | Giữ hay xoá các path đánh dấu `x-removed` trong `workshop-settlement.openapi.yaml` |
| 3.2 | T005/T035: chờ cấu hình VNPay thật hay chấp nhận dùng sandbox |
| 3.3 | SC-001…SC-011 có còn áp dụng nguyên văn khi settlement đã chuyển sang theo vé không |

## 5. Quyết định của chủ sở hữu (lịch sử)

### 2026-11-15 (Hồ Hoàng Quốc)

| Mục | Quyết định |
| --- | --- |

### 2026-11-14 (Hồ Hoàng Quốc)

| Task | Quyết định |
| --- | --- |
| 003.3 T112 | Duyệt: tạo offer remedy theo vé từ handoff của 003.2; thông báo qua kênh handoff hiện có |
| 003.3 T117 | Duyệt: bảng yêu cầu đổi vé `PENDING/APPROVED/REJECTED/EXPIRED`, Manager duyệt qua route `decisions` |
| 003.3 T118 | Duyệt: `POST /workshop-booking-groups/{groupCode}/ticket-changes`, tất cả hoặc không |

## 6. Đã đóng sau snapshot 2026-11-14

003.1 T106, T115; 003.2 T108, T112, T113; 003.3 T102, T122, T123, T124, T125, T126, T127.
