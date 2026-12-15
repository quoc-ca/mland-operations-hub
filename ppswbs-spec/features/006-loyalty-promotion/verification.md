# Verification — FE-06 Loyalty & Promotion

**Date created**: 2026-10-26
**Date updated**: 2026-12-12 (mục 65: T144, D-016; trước đó: 2026-11-15 (mục 63: T109 — đổi nhãn " · Trong Kho Voucher" thành " · Trong Voucher của tôi" ở picker workshop của FE-03, Hồ Hoàng Quốc cho phép FE-06 sửa; trước đó cùng ngày: mục 62: bằng chứng T108 cho Session 2026-11-14 — T104–T107 và trần giảm FIXED; trước đó: 2026-11-12 (mục 60: rà soát cuối và chạy toàn bộ 006 trên màn thật — Manager, Member, Staff thu tiền; trước đó cùng ngày: mục 59: sau khi gộp develop; trước đó cùng ngày: mục 58: đổi số migration sang V119–V121; trước đó cùng ngày: mục 57: tích điểm, hủy và trả điểm theo vé workshop, T103; trước đó cùng ngày: mục 56: rà soát liên feature 002/006 ↔ 003/008; trước đó cùng ngày: mục 55: rà soát toàn bộ 006 và speckit-converge, sửa T100 (V120), T101, T102; trước đó cùng ngày: mục 54: checkout nhiều chi nhánh trả tại quầy của FE-08, T099; trước đó cùng ngày: mục 53: giỏ workshop nhiều vé cho 003.1, T098; trước đó: 2026-11-10 (mục 52: rà soát spec ↔ code và sửa M1–M3, L1–L6 (T090–T097), test tự động và trên màn thật; mục 51: contract chi nhánh cho FE-08; mục 50: voucher sản phẩm theo chi nhánh T083–T087, ưu đãi trên trang sản phẩm công khai T089, đóng T082, sửa OpenAPI `TargetWarning`; trước đó: 2026-11-05 (mục 49: kiểm thử cuối trên màn thật, tên gói/chi nhánh workshop; mục 48: T081 mã lý do vi/en; trước đó: 2026-11-04 (mục 46: rà soát hoàn thành — 80/80 task, backend 258/258, frontend 31/31, owner thử voucher thật; trước đó: 2026-11-03 (mục 40 sửa theo thực tế, mục 41: cảnh báo phạm vi cho Manager, khôi phục lệnh tạo, mã voucher trong spec; trước đó: 2026-11-01 (mục 30: chuẩn bị T075/T076, đối chiếu 41 FR; mục 29: phục hồi, tranh chấp nguồn, báo cáo lượt dùng; mục 28: workshop nguồn thật FE-03 và CORS; mục 27: frontend React FE-06; trước đó: 2026-10-29 (mục 21: ép lock timeout/deadlock T063, lưu giữ/khôi phục T074; mục 20: build thật)))))))
**Author**: Đặng Thị Khương
**Last updated by**: Đặng Thị Khương

**Feature**: `006-loyalty-promotion`  
**Trạng thái**: Đã triển khai đủ 80/80 task (mục 45, 46); code backend/frontend 006 đã vào develop. Test tự động chạy lại 2026-11-04 đều đạt. Còn mở (không phải task 006): một số hành trình liên feature trên trình duyệt chưa có bằng chứng (mục 46). Mục 1–7 là kết quả lúc lập tài liệu; mục 8–18 chạy trên **build tạm** (BE-DESIGN-0011); giữ làm lịch sử.  
**Mục đích**: ghi kết quả T001–T003 (nguồn, review, analyze, readiness) theo [tasks.md](tasks.md). File này không phải phê duyệt và không cấp quyền code/deploy.

## 1. Nguồn đã đối chiếu (T001)

| Hạng mục | Kết quả |
| --- | --- |
| Spec | 41 FR, 66 acceptance scenarios, 8 SC. Duyệt lại 2026-10-26 theo chỉ thị của Đặng Thị Khương trong phiên làm việc. |
| Contract | OpenAPI 15 operations; interfaces.md; data-model.md thiết kế 10 bảng. |
| Tasks | 78 task (T001–T078), 26 task [P], không tham chiếu thiếu, không vòng phụ thuộc. |
| Constitution | v3.0.0 — không vi phạm (route `/api/v1/...`, React + Vite tách riêng, JPA/Flyway, auth theo FE-01). |
| Nhánh | `khuong`; không đổi nhánh, không commit/push. |
| Migration hiện có | `V5__account_management.sql` (001) và `V6__product_management.sql` (002, chưa commit). Số version của 006 phải được cấp tại T016 theo quy ước nhóm (xem mục 4). |

### 1.1 Đối chiếu lại nguồn (T001, 2026-10-27)

| Hạng mục | Kết quả |
| --- | --- |
| Nhánh, commit | `khuong` tại `73ac306` (merge `origin/develop` `4eaacaa`), cộng thay đổi chưa commit của 006. `origin/develop` hiện tại `37d68cf`, chưa ghép. |
| Stack | Spring Boot 3.4.1, Java 21, Spring Modulith 1.3.1, Flyway, MySQL 8.4 cục bộ (theo `ppswbs_backend/pom.xml`; không đổi version). |
| Migration trên `khuong` | V4 (004), V5, V6 (001), V7, V8 (003.2), V9 (002), V10, V11, V12 (006; V12 mới, chưa commit, cần báo nhóm). |
| Đếm lại | 41 FR, 66 acceptance scenario, 15 operation trong OpenAPI. |
| SHA-256 (16 ký tự đầu, lấy trước các sửa đổi tài liệu của lượt này) | spec.md `927de4e7acb197e1` (sau khi sửa `Date updated`: `65b4883bd833f614`); plan.md `95dfed8224f3ed50`; data-model.md `8457c7c3e6f47e84`; contracts/interfaces.md `11a66c3ca58da6e8`; contracts/loyalty-promotion.openapi.json `a04c8693d973d95a`; tasks.md `04dcc57930378947`; integration-gates.md `496c2ad10fe16978`; `.specify/memory/constitution.md` `dddab3ef5f7c7b10`. |
| Ngoài phạm vi | Code và cấu hình của 001, 002, 003, 004, 008; research tổng; frontend (chưa có, T077). |

## 2. Thay đổi sau lần duyệt 2026-10-24

1. Clarification 2026-10-26: giảm tự động luôn kết hợp điểm; phạm vi sản phẩm cho phép chưa công khai/ẩn/ngừng bán, từ chối đã xóa mềm.
2. Quyết định cọc workshop B (đồng bộ với owner 003): FE-06 tính `postPromotionAmount`; 003.1 tính `deposit = ceil(post/2)` và `remaining = post - deposit`; FE-06 chỉ snapshot `postPromotionAmount`, không tính/lưu cọc và còn lại (chốt 2026-10-26, V8 bỏ hai cột). Tên trường `frozenPostPromotionAmount`/`frozenRemainingAmount` là của 003, lấy từ tin nhắn của owner 003, **chưa xác nhận trong tài liệu 003** (không còn ảnh hưởng thiết kế dữ liệu của 006); bản `003.1-workshop-booking/spec.md` trong working tree này vẫn ghi "V1 MUST NOT apply a deposit-rounding rule" (thuộc owner 003, không chặn 006 nhưng cần đối chiếu khi merge).
3. Data model giảm từ 14 xuống 10 bảng (xem [plan.md](plan.md), đoạn "Cập nhật 2026-10-26").

## 3. Kết quả speckit-analyze (T003)

Lần 1 (2026-10-26, sau thay đổi): 0 CRITICAL, 3 HIGH, 4 MEDIUM, 2 LOW. F1, F4, F5, F7, F6, F8, F10 đã xử lý; F9 đã thỏa sẵn; F2 thuộc owner 003; F3 xử lý bằng việc duyệt lại.  
Lần 2 (2026-10-26, sau gộp bảng): 0 CRITICAL, 0 HIGH. G1 (cụm "component receipts" lỗi thời trong plan) đã sửa; G2 (plan chưa mô tả 10 bảng) đã sửa.  
Độ phủ: 41/41 FR có task; 15/15 operations có task. Kiểm tra tĩnh: `git diff --check` chỉ báo hai dấu cách cuối dòng cố ý ở dòng Status (cú pháp xuống dòng Markdown); không có liên kết nội bộ hỏng. Không có `.specify/extensions.yml` nên không có hook.

Lần 3 (2026-10-27, rà soát spec với implementation, T003): đọc lại toàn bộ spec. Không có CRITICAL hay HIGH mới. Ghi nhận:
- Metadata spec: nội dung đã có quyết định ngày 2026-10-27 (US8.7, FR-040, A-006) nhưng `Date updated` còn 2026-10-26; đã sửa thành 2026-10-27.
- Đã biết, không đổi: PATCH chương trình không cho đổi `targets` theo spec (OpenAPI cho phép); voucher đã lưu là cột `saved_at` trên `promotion_member_program` thay cho entity `SavedVoucher` của T067 (thiết kế 10 bảng).
- Giới hạn còn mở: FR-011 với chương trình workshop chưa lọc được phần công khai vì chưa có provider target WORKSHOP (G-02); FR-018, FR-021, FR-028, FR-033–FR-038 mới kiểm chứng phía loyalty, chưa có nguồn thật (G-03–G-05); FR-039, SC-008 chưa có UI (T077).
- Thứ tự quy trình: T001–T003 được ghi bổ sung sau khi đã triển khai T004 trở đi; bản ghi này không thay cho gate trước code.

Readiness cho phần còn lại: T054, T057, T059, T060, T062, T064, T065 và phần nguồn thật của T063 **KHÔNG ĐẠT** (R07: G-03–G-05 chưa có owner adapter); T030, T034, T040, T047, T055, T061, T070, T078 **KHÔNG ĐẠT** (R15: T077 chặn); T071–T076 phụ thuộc các task trên.

## 4. Readiness (theo [readiness-checklist](../../agent-design-kit/readiness-checklist.md))

Phạm vi đánh giá: nhóm task chưa phụ thuộc hệ thống ngoài — T001–T006, T008–T014, T019–T020 (module, kiểu giá trị, entity, công thức tính). Các task còn lại bị chặn bởi dependency bên ngoài và được đánh giá riêng khi dependency đạt.

| Tiêu chí | Kết quả | Nguồn / lý do |
| --- | --- | --- |
| R01 | ĐẠT | Công việc tài liệu tách khỏi triển khai; phạm vi nêu ở trên. |
| R02 | ĐẠT | Đã đọc đủ README, implementation-design-template, readiness-checklist, blocker-report-template của kit. |
| R03 | ĐẠT | Nguồn: spec/plan/data-model/interfaces của 006, constitution v3.0.0. |
| R04 | ĐẠT CÓ ĐIỀU KIỆN | Bằng chứng duyệt là chỉ thị trong phiên 2026-10-26 của người phụ trách; không có bản ghi duyệt ngoài phiên. |
| R05, R06 | ĐẠT | Traceability FR → task trong [tasks.md](tasks.md); acceptance có số liệu cụ thể. |
| R07 | ĐẠT CÓ ĐIỀU KIỆN | Thứ tự dependency rõ; G01–G05 chưa có provider thật (xem [integration-gates.md](integration-gates.md)). |
| R08–R14 | ĐẠT cho phạm vi đánh giá | Luồng, contract, quyền, schema, concurrency, tích hợp đã thiết kế ở spec/data-model/interfaces; chưa chạy. |
| R12 | ĐẠT CÓ ĐIỀU KIỆN cho T015–T016 | Số migration đã chốt `V7__loyalty_promotion.sql` (Đặng Thị Khương xác nhận 2026-10-26; V7 chưa bị chiếm trên `khuong` và `origin/develop`); chưa có xác nhận của owner feature khác; file chưa được tạo. |
| R15 | KHÔNG ÁP DỤNG | Nhóm task phạm vi này không có UI. |
| R16 | KHÔNG ĐẠT cho T007, T017 trở đi | Cấu hình security dùng chung còn blocker (mục 5). |
| R17 | ĐẠT | Analyze lần 2: 0 CRITICAL/HIGH. |
| R18 | ĐẠT CÓ ĐIỀU KIỆN | Ranh giới cọc với 003 đã xác nhận (mục 8.3); MFA/assurance không áp dụng ở V1 (theo 001, chốt 2026-10-27). Không chặn nhóm task phạm vi. |
| R19, R20 | ĐẠT | Kế hoạch kiểm chứng ở [quickstart.md](quickstart.md); tên bảng/cột/khóa được coi là contract. |

## 5. Blocker và giới hạn còn mở

Nguồn: [ERROR-LOG.md](../../../ppswbs_backend/ERROR-LOG.md) (đọc ngày 2026-10-26).

- **BE-DESIGN-0005 (trước là 0001) mục 1–2 (BLOCKED):** security chain dùng chung của 001 là `permitAll` và còn mật khẩu mặc định trong file cấu hình. Ảnh hưởng 006 ở T007 và T017 trở đi (cần security route-scoped).
- **BE-DESIGN-0005 (trước là 0001) mục 3 (đã chốt cho 006):** 006 dùng `V7__loyalty_promotion.sql`, một file cho 10 bảng kèm seed registry và policy. Cần báo lại nếu feature khác giành số 7 trước khi tạo file ở T016.
- **BE-DESIGN-0006 (trước là 0002):** `AccountFacade` của 001 chưa đủ; ảnh hưởng T007 của 006 tương tự 002.
- **Dependency ngoài:** G01 (FE-01 identity), G02 (T091 của feature 002), G03 (FE-08), G04/G05 (FE-03), T077 (frontend của 002).

## 6. Phản biện giả định (theo AGENT §1)

- Giả định "gộp bảng không mất nghiệp vụ": đã đối chiếu từng FR chống trùng (FR-030, FR-036), giữ cam kết cũ (FR-010, FR-027) và báo cáo hủy (FR-008) với cột/unique mới; **chưa chứng minh trên MySQL**. Hai điểm phải test: lưu voucher đồng thời với giữ lượt cùng bảng `promotion_member_program`; gửi lặp kết quả hủy dựa trên outcome key.
- Giả định "không cần bảng effect riêng": đánh đổi mất lịch sử từng hành động chi tiết; lịch sử còn được giữ qua ledger (điểm), cột thời điểm voucher và audit.
- Giả định "003 sẽ nhận `ceil`": chưa có bằng chứng trong tài liệu 003 trên nhánh này.

## 7. Kết luận

**CÔNG VIỆC TÀI LIỆU ĐÃ SOẠN/REVIEW.** Nhóm task độc lập (T001–T006, T008–T014, T019–T020) đạt điều kiện nhận việc nếu người phụ trách giao rõ phạm vi này cho giai đoạn code theo [AGENT backend](../../../ppswbs_backend/AGENT.md). Các task còn lại BỊ CHẶN theo mục 5 cho tới khi dependency và blocker tương ứng được giải quyết và gate kiểm tra lại. Kết luận này không thay phê duyệt, không chứng minh code hay test. Runtime, migration, Modulith, MySQL, concurrency và UI: **NOT RUN**.

## 8. Bằng chứng triển khai (2026-10-26)

Môi trường: MySQL 8.4 cục bộ (`localhost:3306`), JDK 21, `mvnw`; lệnh `.\mvnw.cmd -q test "-Dtest=Loyalty*,ModulithArchitectureTests"`. Kết quả đọc từ `target/surefire-reports`.

| Kiểm tra | Kết quả |
| --- | --- |
| Test đơn vị (T019, T020, T006, T008, entity) | 21 + 12 + 3 + 22 = 58 đạt, 0 lỗi |
| `LoyaltyMySqlMigrationIT` (T015) trên database trống `ppswbs_loyalty_scratch` (V5, V6, V7 từ đầu) | 18/18 đạt |
| `LoyaltyMySqlMigrationIT` trên `ppswbs_test` đã có dữ liệu (upgrade) | 18/18 đạt; Flyway "applied 1 migration, now at v7" |
| Bảo toàn dữ liệu 001/002 khi áp V7 | Trước và sau: `accounts`=1, `account_profiles`=0, `catalogue_products`=499, `catalogue_variants`=950, `catalogue_categories`=603; flyway 5:1, 6:1 giữ nguyên, thêm 7:1 |
| `ModulithArchitectureTests` | 1/1 đạt, `loyaltypromotion` nhận diện là module riêng |
| Lần chạy đầu của T015 trước khi có V7 | Thất bại đúng kỳ vọng (bảng chưa tồn tại) |

Giới hạn: bằng chứng cưỡng chế ràng buộc của cơ sở dữ liệu (unique, check, khóa ngoại RESTRICT, binary code key, singleton registry) và ánh xạ 10 entity; chưa kiểm tra bất biến ở mức cơ sở dữ liệu của các cột "chỉ ghi một lần" (do entity `updatable=false` bảo vệ), chưa có test đồng thời/khóa (T063), chưa có repository hay service. `ppswbs_loyalty_scratch` là database tạm do lượt kiểm tra này tạo, có thể xóa.

### 8.1 Điều chỉnh sau khi chốt ranh giới cọc (2026-10-26)

Đặng Thị Khương chốt: cọc và số còn lại thuộc FE-03/003.1; FE-06 chỉ tính, trả và lưu `postPromotionAmount`. Đã bỏ phương thức `recordWorkshopPayable`, thêm `V8__loyalty_drop_workshop_payable.sql` bỏ hai cột `deposit_amount`, `remaining_amount` và đặt check mới (workshop có `post_promotion_amount` >= 1, retail không có), đồng bộ spec, data-model, interfaces, quickstart, plan, tasks.

| Kiểm tra | Kết quả |
| --- | --- |
| 77 test của 006 (21 công thức, 12 giá trị, 3 xử lý lỗi, 22 entity, 19 migration) + Modulith | Đạt trên `ppswbs_loyalty_scratch` (V7 lên V8) |
| `LoyaltyMySqlMigrationIT` trên `ppswbs_test` | 19/19 đạt; Flyway "applied 1 migration, now at v8"; flyway 5:1, 6:1, 7:1, 8:1; `accounts`=1, `catalogue_products`=499, `catalogue_variants`=950, `catalogue_categories`=603 giữ nguyên |

### 8.2 Đổi số migration trước khi ghép `develop` (2026-10-27)

`origin/develop` (`07fa8cf`) đã dùng `V6__account_schema_alignment.sql` (001), `V7__workshop_operations.sql` và `V8__workshop_operations_idempotency_ledger.sql` (003.2). Hai migration của 006 chưa commit nên được đổi số, nội dung SQL giữ nguyên: `V7__loyalty_promotion.sql` → **`V10__loyalty_promotion.sql`**, `V8__loyalty_drop_workshop_payable.sql` → **`V11__loyalty_drop_workshop_payable.sql`** (002 đổi `V6` → `V9`). Các bằng chứng ở mục 8 và 8.1 ghi theo số cũ là kết quả lịch sử, không chạy lại với số mới. `LoyaltyMySqlMigrationIT` đổi kỳ vọng thứ tự thành `5, 9, 10, 11`. Mã lỗi backend đổi: `BE-DESIGN-0001` → `BE-DESIGN-0005`, `BE-DESIGN-0002` → `BE-DESIGN-0006` (develop đã có 0001–0004). Cần báo nhóm số V9–V11 và tạo lại database test sau khi ghép.

### 8.3 Xác nhận ranh giới cọc với 003 (2026-10-27)

Câu "FE-006 phải gửi/snapshot ba giá trị này" trong yêu cầu của owner 003 là nhầm chủ ngữ. Đặng Thị Khương xác nhận lại với owner 003: FE-06 chỉ gửi và lưu `postPromotionAmount`; `deposit = ceil(post/2)` và `remaining` do 003.1 tính, 003 tự giữ (`frozenPostPromotionAmount`, `frozenRemainingAmount`). Khớp với spec, data-model, interfaces và V11 hiện tại, không cần sửa thêm. Xác nhận này được người phụ trách 006 chuyển lại, không phải bản ghi của owner 003; tên trường `frozen*` vẫn nằm ngoài thiết kế dữ liệu của 006.

## 9. Bằng chứng T007, T017, T018, T021–T023 trên build tạm (2026-10-27)

**Build tạm, không phải build thật của develop.** `origin/develop` không biên dịch sạch (BE-DESIGN-0011). Kiểm chứng chạy bằng một `pom.xml` riêng đặt ngoài repo (scratchpad của phiên, không commit): trỏ tới đúng `src/main` và `src/test` của `ppswbs_backend`, loại khỏi biên dịch `designreview/**`, `workshopbooking/**`, `configuration/FirebaseAuthenticationFilter.java`, `configuration/DefaultFirebaseTokenVerifier.java`, test `designreview/**` và `support/TestFirebaseTokenVerifier.java`, và loại migration `V4__ai_chatbox_and_design_review.sql` (của 004, tham chiếu bảng `members` không tồn tại nên không chạy được trên database trống). Không sửa hay xóa file nào của feature khác. Phải chạy lại trên build thật khi develop đã sửa.

Lệnh: `.\mvnw.cmd -q clean test "-Dtest=edu.fpt.sep490_g22.ppswbs_backend.features.loyaltypromotion.**,ModulithArchitectureTests"` với `LOYALTY_TEST_JDBC_URL` trỏ tới database trống mới `ppswbs_loyalty_build3` trên MySQL 8.4 cục bộ. Flyway: "Successfully applied 7 migrations ..., now at version v11" (V5–V11). Thoát mã 0.

| Test | Kết quả |
| --- | --- |
| `LoyaltyAuthorizationTests` (T007) | 8/8 |
| `LoyaltySecurityIT` (T007) | 9 đạt, 1 bỏ qua (`@Disabled`, BE-DESIGN-0012: preflight CORS dùng chung trả 403 cả với origin đã cấu hình) |
| `service/LoyaltyLifecycleTest` (T021) | 14/14 |
| `LoyaltyCancellationIT` (T021, MySQL thật, khóa và rollback thật) | 6/6 |
| `LoyaltyMySqlMigrationIT` (V10, V11 trên database trống) | 19/19 |
| `LoyaltyCalculationTest`, `LoyaltyValuesTest`, `LoyaltyEntityRulesTests`, `LoyaltyExceptionHandlerTests` | 21/21, 12/12, 22/22, 3/3 |
| `ModulithArchitectureTests` | 2/2 |
| Tổng | 117 chạy, 116 đạt, 1 bỏ qua, 0 lỗi |

Ghi chú quy trình: T022, T023 được viết trước test T021 trong lượt này (không đúng thứ tự viết test trước), nên không có lần ghi nhận test thất bại ban đầu cho hai service này. `LoyaltyCancellationIT` lần chạy đầu thất bại 3/6 do lỗi của chính fixture (ví mở bằng `saveAndFlush` có id gán sẵn trả về bản managed khác), đã sửa fixture, không sửa code sản phẩm.

Không áp dụng: MFA/privileged assurance (V1 không MFA theo 001, chốt 2026-10-27). Chưa có: controller, quote/reserve/settle/earn, repository query cho báo cáo, test đồng thời (T063).

## 10. Bằng chứng US1 T024–T029 trên build tạm (2026-10-27)

Cùng build tạm và cách loại trừ như mục 9 (BE-DESIGN-0011). Database trống mới `ppswbs_loyalty_build4`, Flyway V5–V11. Lệnh: `.\mvnw.cmd -q clean test "-Dtest=edu.fpt.sep490_g22.ppswbs_backend.features.loyaltypromotion.**,ModulithArchitectureTests"`.

| Test | Kết quả |
| --- | --- |
| `PromotionCreateContractIT` (T024: tạo, đọc, danh sách qua chain bảo mật thật, identity gate thật của 001 chỉ thay bước kiểm chữ ký Firebase, provider sản phẩm thật của 002) | 11/11 |
| Lần chạy đầu trước khi có cài đặt | 11/11 thất bại đúng kỳ vọng |
| Các test 006 khác (mục 9) | không đổi, đều đạt; `LoyaltySecurityIT` vẫn 1 bỏ qua (BE-DESIGN-0012) |
| Tổng 006 | 128 chạy, 127 đạt, 1 bỏ qua, 0 lỗi |
| `LoyaltyProductTargetAdapterIT` của 002 (provider PRODUCT, G-02), chạy với `PM_TEST_JDBC_URL` trỏ tới database mới | 6/6 |

Đã kiểm chứng: Manager ACTIVE tạo voucher sản phẩm và giảm tự động; mã trùng sau trim/không phân biệt hoa thường trả 409 CODE_EXISTS; giảm tự động luôn cho điểm (false hoặc có code/hạn mức thì 400); voucher workshop trả 503 DEPENDENCY_UNAVAILABLE vì chưa có provider workshop của FE-03; target không tồn tại, đã xóa mềm hoặc biến thể của sản phẩm khác trả 400, sản phẩm chưa công khai vẫn hợp lệ; Member, Staff, Admin trả 403, không bearer trả 401; cùng Idempotency-Key cùng nội dung trả lại đúng chương trình, khác nội dung 409; phân trang ổn định theo cursor, giới hạn 1–100.

Ghi chú: `AccountExceptionHandler` của 001 khai báo cho cả package ứng dụng nên chặn lỗi của feature khác thành 500; `LoyaltyExceptionHandler` được đặt `@Order(HIGHEST_PRECEDENCE)` giống cách 002 đã làm. T030 (màn hình React) chưa làm: chờ T077 (frontend chung của 002).

## 11. Bằng chứng US8 T031–T033 trên build tạm (2026-10-27)

Cùng build tạm như mục 9 (BE-DESIGN-0011). Database trống mới `ppswbs_loyalty_build5`, Flyway V5–V11. Lệnh như mục 10.

| Test | Kết quả |
| --- | --- |
| `LoyaltyPolicyContractIT` (T031) | 6/6; lần chạy đầu trước khi có cài đặt 6/6 thất bại đúng kỳ vọng |
| Tổng 006 | 134 chạy, 133 đạt, 1 bỏ qua (BE-DESIGN-0012), 0 lỗi |

Đã kiểm chứng: chính sách hiện hành là 10000/100/10/10%, làm tròn FLOOR; Manager cập nhật tạo revision mới, trỏ registry sang revision đó, revision cũ giữ nguyên và giao dịch đã chấp nhận vẫn trỏ chính sách cũ; giá trị không dương, tối thiểu không nguyên, phần trăm 0 hoặc trên 100 hoặc quá 6 số lẻ, trường lạ (kể cả `roundingMode`), thiếu trường, số gửi dạng JSON number đều 400 và chính sách hiện hành không đổi; biên 1/1/1/100% được nhận; `expectedVersion` cũ trả 409 STALE_VERSION; cùng key cùng nội dung trả lại, khác nội dung 409; không bearer 401; Admin, Staff, Member 403 cả khi đọc lẫn khi sửa.

`version` của chính sách là số revision; `expectedVersion` gửi lên so với số này. Test tự đưa chính sách về 10000/100/10/10 sau mỗi test (bằng một revision mới) để không ảnh hưởng test khác trên cùng database. T034 (màn hình React) chưa làm: chờ T077.

## 12. Bằng chứng US6 T035–T039 trên build tạm (2026-10-27)

Cùng build tạm như mục 9 (BE-DESIGN-0011). Database trống mới `ppswbs_loyalty_build6`, Flyway V5–V11. Lệnh như mục 10.

| Test | Kết quả |
| --- | --- |
| `LoyaltyEarnIT` (T035, MySQL thật) | 9/9; lần chạy đầu biên dịch thất bại đúng kỳ vọng (chưa có `LoyaltyEarnService`) |
| `LoyaltyAccountContractIT` (T036, qua chain bảo mật và identity gate thật) | 6/6 |
| Tổng 006 | 149 chạy, 148 đạt, 1 bỏ qua (BE-DESIGN-0012), 0 lỗi |

Đã kiểm chứng: đơn bán lẻ trả đủ được 73 điểm trên 730.000đ đã trả (không tính phí giao), một lần; kết quả 0 điểm ghi GRANTED nhưng không có dòng sổ cái; workshop không tích khi mới đặt cọc, chỉ tích 88 điểm khi hoàn thành và trả đủ; còn điểm đang HELD thì không cộng; tỷ lệ tích là chính sách lúc chấp nhận (20.000đ/điểm cho 44 điểm) dù chính sách hiện hành khác; no-show hoặc hết hạn chỉ đóng phần tích, không hoàn quyền lợi đã dùng; outcome sai loại trả xung đột; gọi ngoài giao dịch của owner bị từ chối; nguồn không tồn tại không tạo ví. My Loyalty: số dư 200, giữ 50, khả dụng 150 kèm chính sách hiện hành; Member chưa có ví đọc 0 và không tạo ví; lịch sử chỉ của chính mình, mới nhất trước, phân trang bằng cursor; tham số `memberId` gửi lên bị bỏ qua; Manager, Admin, Staff 403, không bearer 401; `limit` ngoài 1–100 hoặc cursor hỏng trả 400.

Chưa có: dịch vụ settle (T052, US4), nên test tích điểm dựng trạng thái CONSUMED trực tiếp trên entity. T040 (màn hình React) chờ T077.

## 13. Bằng chứng US2 T041–T046 trên build tạm (2026-10-27)

Cùng build tạm như mục 9 (BE-DESIGN-0011). Database trống mới `ppswbs_loyalty_build7`, Flyway V5–V11. Lệnh như mục 10.

| Test | Kết quả |
| --- | --- |
| `PromotionManagementContractIT` (T041) | 11/11 |
| `PromotionUsageIT` (T042, dùng dịch vụ restore thật) | 4/4; lần chạy đầu biên dịch thất bại đúng kỳ vọng (chưa có `PromotionUsageDtos`, `PromotionUsageQueryService`) |
| Tổng 006 | 164 chạy, 163 đạt, 1 bỏ qua (BE-DESIGN-0012), 0 lỗi |

Đã kiểm chứng: sửa tạo revision mới, giữ nguyên trường không gửi, revision 1 bất biến; đổi `code`, `scope`, `kind`, `targets`, `status` hoặc gửi chỉ `expectedVersion` đều 400; giá trị sai trả 400 và chương trình không đổi; giảm tự động không nhận `allowPoints=false` hay hạn mức; `expectedVersion` cũ trả 409 STALE_VERSION; đã dùng 6 + giữ 2 thì hạ tổng hạn mức xuống 7 trả 409 QUOTA_LIMIT_CONFLICT, xuống 8 được, phần giữ không bị xóa; hạn mức mỗi Member không hạ dưới mức một Member đã dùng cộng giữ; tạm dừng rồi mở lại giữ nguyên id, mã, revision, thời gian, bộ đếm; tạm dừng hai lần hoặc mở lại khi đang bật trả 409; cùng key gửi lại không tạo thêm lần chuyển trạng thái, khác nội dung 409; Member, Staff, Admin 403; không tồn tại 404. Báo cáo: phần giữ không tính là đã dùng; hủy hợp lệ loại khỏi tổng đúng một lần (gửi lặp không trừ thêm), lịch sử dùng/hoàn vẫn còn; một booking 100.000đ bị hủy cho 0 lượt và 0đ; tạm dừng không loại giao dịch đã chốt; giảm tự động chỉ đếm giao dịch đã chốt.

Hai điểm cần lưu ý về contract:
- OpenAPI `ProgramUpdate` cho phép gửi `targets` ("Targets must match original scope"), nhưng spec FR-006 và US2.2 cấm đổi phạm vi sau khi tạo. Code theo spec: `targets` trong PATCH luôn bị từ chối. Nên sửa mô tả OpenAPI cho khớp.
- `version` của chương trình là cột `@Version` của dòng `promotion_program`. Vì bộ đếm quota nằm trên cùng dòng (thiết kế 10 bảng), mỗi lần giữ hoặc chốt lượt cũng tăng `version`, nên khi đang có giao dịch, Manager có thể nhận 409 STALE_VERSION và phải tải lại. Nếu cần tránh, phải thêm cột phiên bản cấu hình riêng bằng một migration mới.

T047 (màn hình React) chờ T077.

## 14. Phiên bản cấu hình riêng cho chương trình — V12 (2026-10-27)

Quyết định của Đặng Thị Khương (owner 006): thêm cột phiên bản cấu hình để Manager sửa chương trình không bị 409 khi đang có giao dịch. `V12__loyalty_program_config_version.sql` thêm `promotion_program.config_version` (BIGINT, mặc định 0, check >= 0). Cột này chỉ tăng khi sửa, tạm dừng, mở lại và là `version`/`expectedVersion` của API; cột `version` cũ vẫn là khóa lạc quan của dòng (tăng cả khi bộ đếm đổi) và không còn lộ ra API. Số 12 chưa bị dùng trên `origin/develop` (`37d68cf`) và các nhánh `dat`, `quoc`, `son`, `thinh`, `main`, `khuong` tại thời điểm kiểm tra; cần báo nhóm trước khi ghép.

Test viết trước: 4 test mới (`salesBetweenLoadAndSaveDoNotMakeAnEditStale`, `aNewProgrammeStartsAtConfigurationVersionZero`, `programmesCarryAConfigurationVersionSeparateFromTheCounters`, thứ tự migration có 12) thất bại đúng kỳ vọng trước khi sửa code. Sau khi sửa, trên database trống mới `ppswbs_loyalty_build9` (Flyway V5–V12, build tạm như mục 9): 167 chạy, 166 đạt, 1 bỏ qua (BE-DESIGN-0012), 0 lỗi.

## 15. Bằng chứng US4 T048–T053 trên build tạm (2026-10-27)

Cùng build tạm như mục 9 (BE-DESIGN-0011). Database trống mới `ppswbs_loyalty_build10`, Flyway V5–V12.

| Test | Kết quả |
| --- | --- |
| `LoyaltyRetailQuoteTest` (T048, quy tắc thuần) | 14/14; lần đầu biên dịch thất bại đúng kỳ vọng (chưa có `RetailQuote`) |
| `LoyaltyRetailSourceIntegrationIT` (T049, qua `LoyaltyFacade` trên MySQL thật) | 9/9 |
| Tổng 006 | 190 chạy, 189 đạt, 1 bỏ qua (BE-DESIGN-0012), 0 lỗi |

Đã kiểm chứng: phần đủ điều kiện chỉ gồm dòng trong phạm vi (600.000 trong 800.000), voucher 10% trần 50.000; ngưỡng 700.000 không đạt dù cả giỏ 800.000; giảm cố định một lần, không vượt phần đủ điều kiện; phạm vi theo size thu hẹp dòng; nhiều giảm tự động chọn khoản lớn nhất, bằng nhau chọn chương trình tạo trước; voucher thay giảm tự động, không cộng dồn; 200 điểm = 20.000đ, cơ sở tích 730.000; dùng điểm khi không có chương trình; giảm tự động luôn cho điểm; voucher cấm điểm thì preview nêu lý do, accept trả POINTS_USE_NOT_ALLOWED; 9.900đ không dùng được mức tối thiểu 10 điểm. Qua facade: preview không ghi gì; accept giữ 200 điểm và 1 lượt; accept lặp cùng nguồn chỉ giữ một lần; settle rồi grant trong cùng giao dịch owner cho 500 − 200 + 73 = 373 điểm, sổ cái HOLD, CONSUME, EARN, gửi lặp không cộng thêm; giao dịch owner lỗi sau accept thì không còn gì bị giữ; điều khoản đổi trả QUOTE_CHANGED, không tự tính lại; voucher đang tạm dừng hoặc nguồn guest trả PROMOTION_INELIGIBLE; đơn 0đ chốt không cần cổng và tích 0 điểm; hai đơn tranh lượt cuối hoặc tranh cùng 200 điểm thì chỉ một đơn được, đơn kia nhận lỗi có kiểu; gọi ngoài giao dịch owner bị từ chối.

Sửa trong quá trình chạy (do test phát hiện):
- Đọc tham chiếu trước khi khóa bằng truy vấn trả id/giá trị (`findIdByCodeKey`, `findReferences`) thay vì nạp entity, vì entity đã nạp không được làm mới khi khóa sau đó, dẫn tới OptimisticLock khi tranh lượt cuối.
- Bộ theo dõi thứ tự khóa cho phép xin lại khóa đã giữ trong cùng giao dịch (settle rồi earn), vẫn chặn khóa mới ngược thứ tự; settle bán lẻ khóa (mở) ví trước benefit để earn sau đó không phải khóa ví ngược thứ tự.

Giới hạn: test đóng vai owner FE-08; đây không phải bằng chứng tích hợp G-03 (FE-08 thật chưa có trên nhánh này). Dòng hàng do owner gửi được coi là mua được; owner phải tự loại sản phẩm ẩn, ngừng bán, đã xóa. Workshop (US5) chưa có: preview hoặc accept workshop trả DEPENDENCY_UNAVAILABLE. T054 (adapter FE-08) và T055 (component React) chưa làm.

## 16. Bằng chứng US5 T056, T058 trên build tạm (2026-10-27)

Cùng build tạm như mục 9 (BE-DESIGN-0011). Database trống mới `ppswbs_loyalty_build11`, Flyway V5–V12.

| Test | Kết quả |
| --- | --- |
| `LoyaltyWorkshopQuoteTest` (T056, quy tắc thuần) | 11/11; lần đầu biên dịch thất bại đúng kỳ vọng (chưa có `WorkshopBenefitEvaluator`) |
| `LoyaltyWorkshopFacadeIT` (facade trên MySQL thật, test đóng vai owner booking) | 3/3 |
| Tổng 006 | 204 chạy, 203 đạt, 1 bỏ qua (BE-DESIGN-0012), 0 lỗi |

Đã kiểm chứng: voucher trước rồi điểm, phí 1.000.000 giảm 100.000 và 200 điểm còn 880.000 (`postPromotionAmount`, 003.1 tự tính cọc); trần điểm 900 tính trên phí sau voucher, không trên cọc; trần giảm áp một lần cho cả booking, không nhân số người; phí sau giảm lẻ 984.999 giữ nguyên; gói, chi nhánh, ngày, phiên phải khớp cùng lúc; ngưỡng tính trên phí gói; voucher không dùng được nêu lý do; không có giảm tự động cho workshop; phí sau giảm bằng 0 trả WORKSHOP_NET_AMOUNT_INVALID; voucher cấm điểm thì từ chối điểm. Qua facade: accept giữ và snapshot 880.000; cọc chốt điểm và lượt nhưng không tích; hoàn thành và trả đủ tích đúng 88 điểm một lần; voucher sai ngày bị từ chối.

T057 (tích hợp với FE-03 thật) chưa làm: module booking của 003.1 có trên `origin/develop` nhưng chưa ghép về nhánh này, và task phụ thuộc T055 (component React). `LoyaltyWorkshopFacadeIT` không thay T057 và không đóng G-04, G-05.

## 17. Bằng chứng US3 T066–T069 trên build tạm (2026-10-27)

Cùng build tạm như mục 9 (BE-DESIGN-0011). Database trống mới `ppswbs_loyalty_build12`, Flyway V5–V12.

| Test | Kết quả |
| --- | --- |
| `SavedVoucherContractIT` (T066, qua chain thật, provider sản phẩm thật của 002 với sản phẩm đã công khai thật) | 7/7; lần chạy đầu 7/7 thất bại đúng kỳ vọng |
| Tổng 006 | 211 chạy, 210 đạt, 1 bỏ qua (BE-DESIGN-0012), 0 lỗi |

Đã kiểm chứng: Guest xem thẻ không cần bearer; thẻ chỉ liệt kê sản phẩm đang công khai (sản phẩm nháp bị lược khỏi thẻ); chương trình không còn sản phẩm công khai, chưa bắt đầu, đã kết thúc hoặc tạm dừng không hiện ở danh sách và chi tiết trả 404; lọc theo phạm vi sản phẩm/workshop; Member lưu voucher idempotent (lưu lại giữ nguyên thời điểm lưu đầu), không giữ lượt nào; Kho Voucher hiện trạng thái hiện tại ACTIVE, PAUSED, SCHEDULED, EXPIRED, NO_PUBLIC_TARGET ("Hiện không có sản phẩm áp dụng"); kho riêng của từng Member, phân trang bằng cursor; Guest lưu nhận 401 (được hướng dẫn đăng nhập), Manager, Staff, Admin 403; giảm tự động hoặc chương trình không tồn tại không lưu được (404); thiếu Idempotency-Key trả 400.

Ghi chú: T067 nêu entity `SavedVoucher` riêng; theo thiết kế 10 bảng, voucher đã lưu là cột `saved_at` trên `promotion_member_program`, nên dùng `MemberProgram` và `MemberProgramRepository` (không có bảng mới). Thẻ workshop hiển thị phạm vi như cấu hình vì chưa có provider workshop để lọc phần công khai. T070 (màn hình React) chờ T077.

## 18. Test đồng thời phía loyalty (một phần T063) và sửa accept trùng nguồn, trên build tạm (2026-10-27)

Cùng build tạm như mục 9 (BE-DESIGN-0011). Test mới `LoyaltyMySqlConcurrencyIT`: transaction thật trên MySQL 8.4, hai luồng bắt đầu cùng lúc qua barrier, test đóng vai owner nguồn.

| Kịch bản | Kết quả kỳ vọng |
| --- | --- |
| Retail và workshop cùng dùng 200 điểm của một ví | Đúng một bên giữ được; bên kia nhận lỗi có kiểu; giữ 200, số dư 200 |
| Manager hạ tổng hạn mức xuống 1 trong lúc Member thứ hai accept (đã giữ 1/2) | Chỉ một bên thắng; `held + consumed <= totalLimit`; bên sửa thua nhận `QUOTA_LIMIT_CONFLICT` |
| Tạm dừng trong lúc accept | Tạm dừng luôn thành công; phần giữ đã chấp nhận vẫn `HELD` (FR-010) |
| Đổi chính sách điểm (10.000 → 5.000đ/điểm) trong lúc accept | Accept thành công thì điểm tích theo đúng chính sách đã ghi trong snapshot; nếu không thì `QUOTE_CHANGED`, không ghi gì (FR-027) |
| Hai lần cộng điểm đồng thời cho Member chưa có ví | Không tạo ví trùng; lỗi (nếu có) chỉ là `RETRYABLE_CONTENTION`, thử lại thì đủ 80 + 80 điểm |
| Accept trùng cùng `sourceRef` (có điểm) | Cả hai trả cùng `acceptedBenefitId`, giữ 200 một lần |
| Accept trùng cùng `sourceRef` (không điểm, không voucher) | Ít nhất một thành công; lỗi chỉ là `RETRYABLE_CONTENTION`, không lỗi DB thô |
| Cùng outcome đã thanh toán gửi hai lần đồng thời | Sổ điểm đúng HOLD, CONSUME, EARN; số dư 500 − 200 + 78 |
| Đã thanh toán và hết hạn đến cùng lúc | Đúng một kết quả có hiệu lực: hoặc chốt (số dư 300, voucher đã dùng) hoặc giải phóng (số dư 500, voucher trả lại), không bao giờ cả hai |

**Lần chạy đầu (trước khi sửa code)**, database trống mới `ppswbs_loyalty_build14`: 9 chạy, 7 đạt, 2 thất bại. Cả hai cùng một lỗi thật: hai accept đồng thời cùng nguồn đều qua bước kiểm tra "đã có" trước khi giữ khóa; bên sau đụng khóa duy nhất `uk_loyalty_benefit_source` và nhận `DataIntegrityViolationException` thô, trái với interfaces.md (mọi lỗi của facade là `LoyaltyException` có kiểu) và FR-017/FR-032 (accept lặp không tạo hiệu ứng mới).

**Sửa (code 006):**
- `LoyaltyReservationService.reserve`: sau khi đã giữ khóa registry, chương trình, ví và bộ đếm Member, khóa và đọc lại dòng accepted benefit của nguồn (`LoyaltyLockCoordinator.lockBenefit`, đúng bước cuối trong thứ tự khóa); nếu accept đồng thời đã commit thì trả lại snapshot đó (cùng digest) hoặc `IDEMPOTENCY_CONFLICT` (khác digest).
- `DefaultLoyaltyFacade.reserveAcceptedTransaction`: nếu vẫn đụng `uk_loyalty_benefit_source` (hai accept không có khóa chung nào để xếp hàng), trả `RETRYABLE_CONTENTION`; owner thử lại sẽ nhận snapshot đã có. Ràng buộc khác vẫn ném nguyên lỗi.

**Sau khi sửa:** `LoyaltyMySqlConcurrencyIT` 9/9 trên `ppswbs_loyalty_build15`. Toàn bộ 006 trên database trống mới `ppswbs_loyalty_build17` (Flyway V5–V12, 8 migration): **220 chạy, 219 đạt, 1 bỏ qua (BE-DESIGN-0012), 0 lỗi**, thoát mã 0. Một lần chạy giữa (`build16`) thất bại 1 test `LoyaltyMySqlMigrationIT.seedHasOneRegistryRowPointingToTheDefaultPolicy` do chính test mới để registry trỏ sang policy khác sau khi dọn; đã sửa phần dọn của test (trỏ registry về đúng policy ban đầu), không sửa code sản phẩm.

**Chưa phủ (nên T063 chưa tick):** phân xử phía nguồn giữa thanh toán và hết hạn/hủy/hoàn thành, proof và version của FE-03/FE-08 (G-03–G-05); deadlock và lock timeout được ép có chủ đích rồi thử lại. Kết quả đồng thời phụ thuộc thời điểm, mỗi kịch bản chấp nhận mọi thứ tự hợp lệ và kiểm tra bất biến.

Đổi mã blocker: `BE-DESIGN-0007` → `BE-DESIGN-0011`, `BE-DESIGN-0008` → `BE-DESIGN-0012` (develop đã dùng 0007–0010 cho FE-08 và FE-10); mọi tham chiếu trong file này đã đổi theo. Kiểm tra lại develop: `origin/develop` vẫn ở `37d68cf`, hai blocker chưa được sửa (ERROR-LOG, diễn biến 2026-10-27).

## 19. Chạy lại sau khi ghép `origin/develop` mới và test contract API (một phần T071, T073), trên build tạm (2026-10-28)

**Build tạm** như mục 9, cập nhật cho HEAD `f24d3d4` (nhánh `khuong` sau khi ghép `origin/develop` `37d68cf`, có thêm module `readyringsales`, `fulfilment`, `reporting`, `features/workshopbooking`). Ngoài các loại trừ của mục 9, build tạm loại thêm ba migration của feature khác đang **trùng số** trên develop: `V6__retail_cart.sql`, `V7__retail_mock_checkout.sql` (FE-08) và `V9__workshop_booking.sql` (003.1); trùng với `V6__account_schema_alignment.sql`, `V7__workshop_operations.sql`, `V9__product_management.sql` nên Flyway không khởi động được với nguyên trạng develop. Không sửa file của feature khác; cần owner đổi số. Mỗi lần chạy dùng database trống mới rồi xóa sau khi chạy.

| Lần chạy | Database | Kết quả |
| --- | --- | --- |
| Toàn bộ 006 + `ModulithArchitectureTests`, trước khi thêm test mới | `ppswbs_loyalty_build18` | 220 chạy, 219 đạt, 1 bỏ qua (BE-DESIGN-0012), 0 lỗi; Flyway V5, V6, V7, V8, V9, V10, V11, V12 |
| Toàn bộ 006 + Modulith, sau khi thêm `LoyaltyApiContractIT` | `ppswbs_loyalty_build20` | **228 chạy, 227 đạt, 1 bỏ qua, 0 lỗi** |

`LoyaltyApiContractIT` (T071, 8 test, qua chain thật của 001, chỉ giả lập bước xác minh Firebase token):
- Đúng 15 operation của OpenAPI được ánh xạ bởi controller loyaltypromotion, không thừa route nào (không có reserve/settle/earn/release/restore công khai); contract có 34 schema.
- Ma trận quyền trên cả 15 operation với không bearer, MEMBER, STAFF, MANAGER, ADMIN: route công khai không cần bearer; chương trình và chính sách chỉ MANAGER; ví và voucher đã lưu chỉ MEMBER; STAFF/ADMIN bị 403; không bearer bị 401. Mọi response của loyalty có `no-store`.
- Mọi mutation thiếu `Idempotency-Key` hoặc key không phải UUID → 400 `INVALID_INPUT`; body JSON có field lạ, số thay cho chuỗi thập phân, mảng hoặc JSON hỏng → 400.
- Phân trang: `limit` 0/101/`x` và cursor sai → 400, `limit` 1 và 100 → 200; cursor đi tiếp không trùng phần tử.
- JSON của cả 15 operation và envelope lỗi (400, 403, 404, 404, 409) khớp schema: đủ field bắt buộc, không thừa field, pattern chuỗi thập phân, enum, timestamp UTC.

**Lệch contract tìm thấy và đã sửa (tài liệu 006, không sửa code):** OpenAPI khai báo `Error.fieldErrors` là map `{field: message}`, trong khi `interfaces.md` ghi "theo common convention" và `common.ErrorResponse` dùng chung trả mảng `[{field, message}]` (giống contract 002). Đã sửa `contracts/loyalty-promotion.openapi.json` thành mảng.

Lần chạy đầu của test mới cũng lộ ra hai điểm của chính test (đã sửa test, không sửa code sản phẩm): bộ kiểm tra schema bỏ qua `required` trong nhánh `anyOf`; danh sách dùng chung database còn có chương trình do suite khác seed thẳng vào repository (ví dụ chương trình workshop không có target), nên test chỉ kiểm tra phần tử do chính nó tạo qua API. Lần chạy đầy đủ đầu tiên (`build19`) có 2 lỗi do test mới đổi chính sách điểm toàn cục; phần dọn giờ trỏ registry về policy ban đầu như `LoyaltyMySqlConcurrencyIT`.

**Chưa tick T071, T073:** T071 còn phụ thuộc các màn hình frontend và nguồn thật (T070, T065, T047, T034, T040); T073 cần build thật của develop (BE-DESIGN-0011 và migration trùng số) và các suite nguồn thật.

## 20. Build thật sau khi develop sửa lỗi biên dịch và số migration (một phần T073), 2026-10-29

`khuong` ghép tới `origin/develop` `2774c1e` (fast-forward). Develop biên dịch sạch (`c0dda7d` của 004) và không còn migration trùng số (`e143b52`: FE-08 `V6`/`V7` → `V13`/`V14`, 002 `V9` → `V15`), nên **không còn build tạm**: dùng đúng `pom.xml`, `src` và migration của repo. `BE-DESIGN-0011` đã gỡ (diễn biến 2026-10-29 trong ERROR-LOG).

Sửa `LoyaltyMySqlMigrationIT.migrationsAreAppliedInOrderWithTenTables`: thứ tự yêu cầu là `5, 10, 11, 12` (006 chỉ cần 001 trước nó; bảng catalogue của 002 nay đến từ `V15` chạy sau và không được 006 tham chiếu). Bản cũ `5, 9, 10, 11, 12` vẫn đạt chỉ vì `V9__workshop_booking` cũng mang số 9.

Lệnh (database trống `ppswbs_loyalty_build22`, `ppswbs_pm_sales_2910`, rồi lần hai `*_23`, `*_2911`; đều xóa sau khi chạy):

```powershell
.\mvnw.cmd -o test "-Dtest=edu.fpt.sep490_g22.ppswbs_backend.features.productmanagement.**.*,edu.fpt.sep490_g22.ppswbs_backend.features.loyaltypromotion.**.*,ModulithArchitectureTests"
.\mvnw.cmd -o test '-Dtest=**/features/productmanagement/*/**/*,**/features/loyaltypromotion/*/**/*'
```

Lệnh thứ hai chạy các lớp trong package con (`controller.LoyaltyExceptionHandlerTests`, `service.LoyaltyLifecycleTest` và các lớp tương ứng của 002) mà mẫu của lệnh đầu bỏ sót.

| Phạm vi | Kết quả |
| --- | --- |
| Flyway | 18 migration V4–V21 trên database trống |
| 006 | 226 chạy, 225 đạt, 1 bỏ qua (`LoyaltySecurityIT` preflight CORS, BE-DESIGN-0012), 0 lỗi |
| 002 | 308 đạt |
| `ModulithArchitectureTests` | 5 đạt |

**Chưa tick T073:** task còn phụ thuộc T071, T072 (chờ frontend) và các suite nguồn thật của FE-03/FE-08; BE-DESIGN-0012 (CORS của 001) chưa gỡ.

## 21. Ép lock timeout/deadlock (T063) và lưu giữ/khôi phục (T074), 2026-10-29

Build thật develop `f435cac` (= `khuong`), MySQL 8.4.13, database trống `ppswbs_loyalty_build24`, `ppswbs_loyalty_build25` (đã xóa).

| Test | Kết quả |
| --- | --- |
| `LoyaltyMySqlConcurrencyIT` (thêm 2 kịch bản) | 11/11; riêng 2 kịch bản mới chạy thêm 3 lần đều đạt, mỗi lần MySQL đều báo `Lock wait timeout` và `Deadlock found` |
| `LoyaltyRetentionIT` (mới) | 3/3 |

T063 — hai kịch bản trước đây ghi là còn thiếu:
- **Lock timeout:** transaction khác giữ khóa ví; lần giữ điểm (chờ khóa 1 giây, cài riêng cho phiên test rồi trả về mặc định) nhận `RETRYABLE_CONTENTION`, không có benefit, không giữ điểm; nhả khóa rồi gửi lại thì thành công và chỉ có một dòng HOLD.
- **Deadlock:** transaction khác khóa ví rồi khóa chương trình (ngược thứ tự của loyalty) trong khi loyalty giữ voucher + điểm. MySQL hủy đúng một bên; nếu bên bị hủy là loyalty thì lỗi là `RETRYABLE_CONTENTION`, không giữ voucher hay điểm dở dang, gửi lại thì thành công; kết quả cuối luôn là một lượt voucher và 100 điểm được giữ.

T074 — xem `quickstart.md` mục 6: không có đường xóa dữ liệu hay job tự dọn/tự hết hạn trong loyalty (ArchUnit), khóa ngoại RESTRICT, mã không tái sử dụng, khóa chống trùng, dữ liệu audit tối thiểu; phân trang 1.000 dòng lịch sử 509 ms qua `idx_loyalty_ledger_member`.

**Chưa tick T063, T074:** T063 còn phần phân xử phía nguồn FE-03/FE-08; T074 theo tasks.md phụ thuộc T073 (chờ T071/T072). Chưa có dashboard/cảnh báo vận hành và người phụ trách vận hành chưa được chỉ định.

## 22. Workshop nhiều phiên, session UUID và hướng dẫn tích hợp 003.1 (T059/T060, Cách 2), 2026-10-29

Quyết định: owner 003.1 (Hồ Hoàng Quốc) chọn Cách 2, `workshopbooking` gọi thẳng `LoyaltyFacade`; Khương chốt "mọi phiên phải khớp" và "session dùng UUID" (spec Clarifications 2026-10-29).

Thay đổi:
- `WorkshopFact(packageId, participantCount, grossPackageAmount, sessions)` + `WorkshopSessionFact(sessionRef, branchId, workshopDate)` (mới), `WorkshopFact.singleSession(...)` cho gói một phiên. sessionRef phải là UUID chữ thường dạng chuẩn.
- `WorkshopBenefitEvaluator`: package phải trong target, mọi phiên phải khớp branch/date/session. `LoyaltyQuoteService`: termsDigest gắn package, từng phiên (`ref@branch@date`) và số người.
- Target `sessionIds` khi Manager tạo voucher: UUID (OpenAPI `WorkshopTargets.sessionIds` đổi từ `PositiveId` sang string uuid); cột `target_key` VARCHAR(64) đủ, không thêm migration.
- [Hướng dẫn tích hợp](contracts/workshop-booking-integration.md) cho 003.1 (bảng lời gọi, quoteRef/termsDigest, transaction accept, outcome, lỗi, provider WORKSHOP ở `workshopoperations`).

Build `khuong` `fcbbe49` + thay đổi chưa commit, MySQL 8.4, database trống `ppswbs_loyalty_build29` (đã xóa).

| Test | Kết quả |
| --- | --- |
| Toàn bộ `features/loyaltypromotion/**` | đạt, 1 bỏ qua có sẵn (`LoyaltySecurityIT` preflight CORS, BE-DESIGN-0012) |
| `LoyaltyWorkshopQuoteTest` | 13/13 (thêm: mọi phiên phải khớp; validate session fact) |
| `LoyaltyWorkshopFacadeIT` | 6/6 (thêm: luồng mẫu 2 phiên, voucher chỉ phủ một phiên bị từ chối, accept với phiên khác quote → `QUOTE_CHANGED` và không giữ gì) |
| `LoyaltyMySqlConcurrencyIT` | 11/11 |
| `ModulithArchitectureTests` | 5/5 |

Ngoài phạm vi 006: `WorkshopBookingModuleTest` (003.1) lỗi nạp context do không có datasource trong cấu hình test (`Unable to determine Dialect without JDBC metadata`), không liên quan tới thay đổi này.

**Chưa tick T059, T060, T064:** còn luồng accept/outcome thật của owner 003.1 và provider target WORKSHOP của 003.2.

## 23. Member hủy đơn sản phẩm trước thanh toán (`RETAIL_CANCELLED_BEFORE_PAYMENT`, T064 phía retail), 2026-10-30

Yêu cầu của FE-08 (Bùi Trọng Thịnh): khi Member hủy đơn nhẫn trước khi thanh toán, FE-08 trả hàng về kho và cần 006 trả voucher/điểm đang giữ; dùng `UNPAID_EXPIRY_CONFIRMED` sẽ ghi sai ý nghĩa lịch sử. Owner 006 chốt (spec Clarifications 2026-10-30, FR-033).

Thay đổi: thêm `OutcomeKind.RETAIL_CANCELLED_BEFORE_PAYMENT` (chỉ cho `SourceKind.RETAIL`), được `releaseHeldBenefits` và `finishIneligibleEarn` chấp nhận. Không đổi bảng, không migration (loại kết quả không lưu cột riêng, audit ghi tên loại). Thành phần đã CONSUMED không bị nhả (`BENEFIT_STATE_CONFLICT`).

Do develop đã có provider WORKSHOP thật của 003.2, `PromotionCreateContractIT` đổi test "chưa có provider → 503" thành "target gói/phiên không tồn tại → 400 INVALID_INPUT theo từng trường".

Build develop `b49adca` + thay đổi chưa commit, MySQL 8.4, database trống `ppswbs_loyalty_build31` (đã xóa).

| Test | Kết quả |
| --- | --- |
| `LoyaltyRetailSourceIntegrationIT` | 10/10 (thêm: hủy trước thanh toán trả voucher và điểm, gửi lặp không đổi gì, thanh toán đến sau → `BENEFIT_STATE_CONFLICT`, đơn đã thanh toán không hủy được theo đường này, loại kết quả chỉ cho retail) |
| `PromotionCreateContractIT` | 11/11 |
| Toàn bộ `features/loyaltypromotion/**` và `ModulithArchitectureTests` | đạt, 1 bỏ qua có sẵn (CORS, BE-DESIGN-0012) |

## 24. Accept checkout thật của FE-08 với loyalty (T054 phần accept), 2026-10-30

Develop `94bb3bd` có `RetailCheckoutQuotePreviewService` (gọi `previewBenefits`, lưu quote có `termsDigest`) và `RetailCheckoutAcceptanceService` (khóa catalogue 002 → giữ ảnh → guard FE-08 + tạo hold → `reserveAcceptedTransaction` trong cùng transaction, đối chiếu số tiền với quote) của Bùi Trọng Thịnh. `LoyaltyRetailCheckoutIT` (mới) gọi đúng các service này như Member: giỏ hàng → xem trước → accept; test chỉ dựng dữ liệu catalogue/loyalty, không thay phần nào của FE-08.

| Test | Kết quả |
| --- | --- |
| Voucher 10% + 100 điểm trên 2 × 150.000: xem trước 300.000 − 30.000 − 10.000 = 260.000, không giữ gì; accept giữ voucher, 100 điểm và 2 nhẫn cùng lúc; gửi lại cùng key trả cùng checkout, không giữ thêm | đạt |
| Voucher bị dừng sau khi xem trước: accept bị từ chối, rollback cả checkout, hold của FE-08, điểm và lượt voucher | đạt |
| Chỉ dùng điểm, nhận tại cửa hàng: phí ship 0, điểm được giữ | đạt |
| Toàn bộ `features/loyaltypromotion/**` + `ModulithArchitectureTests` (MySQL 8.4, database trống `ppswbs_loyalty_build32`, `33`, đã xóa) | 245, 1 bỏ qua có sẵn (CORS, BE-DESIGN-0012) |

Review gửi FE-08 (không sửa code của FE-08):
1. **Xem trước bỏ qua `reasons`:** khi voucher không dùng được, quote vẫn được lưu và response không có lý do; khách xác nhận rồi accept mới báo lỗi chung "Benefit terms changed". Nên trả `reasons` và chặn xác nhận quote có lý do.
2. **Phí ship trong digest:** xem trước truyền `shippingAmount = 0`, accept truyền `quote.getShippingTotal()`. Hiện chỉ có nhận tại cửa hàng nên cả hai là 0; khi bật giao hàng (GHTK), hai giá trị khác nhau sẽ luôn ra `QUOTE_CHANGED`. Xem trước phải truyền đúng phí ship sẽ dùng khi accept.
3. **Đơn 0đ và giao hàng đang bị chặn** ("not configured"), nên đường `RETAIL_ZERO_ACCEPTED` chưa chạy được.

Chưa tick T054: FE-08 chưa nối kết quả đơn (`settleAcceptedBenefits` + `grantEarnedPoints`, `releaseHeldBenefits` + `finishIneligibleEarn`, kể cả `RETAIL_CANCELLED_BEFORE_PAYMENT`).

## 25. Kết quả đơn thật của FE-08 với loyalty (T054), 2026-10-31

Develop `b367505` (`82d7a7d`, Bùi Trọng Thịnh): đơn 0đ gọi `settleAcceptedBenefits` + `grantEarnedPoints` (`RETAIL_ZERO_ACCEPTED`) ngay khi accept; `RetailCheckoutCancellationService` gọi `releaseHeldBenefits` + `finishIneligibleEarn` (`RETAIL_CANCELLED_BEFORE_PAYMENT`); `SimulatedRetailPaymentOutcomeService` (profile `retail-payment-sim`, chỉ bằng chứng cổng thanh toán là mô phỏng) gọi settle + grant (`RETAIL_FULLY_PAID`). `LoyaltyRetailCheckoutIT` thêm 3 test gọi đúng các service này:

| Test | Kết quả |
| --- | --- |
| Thanh toán đã xác minh: voucher và điểm `CONSUMED`, cộng điểm (`GRANTED`) đúng một lần, thanh toán lặp cùng bằng chứng không cộng thêm, đơn đã trả không hủy được | đạt |
| Hủy trước thanh toán (gọi hai lần): voucher và điểm `RELEASED`, earn `INELIGIBLE`, ví trở về 500 điểm, lượt voucher trả lại, nhẫn trả về kho | đạt |
| Đơn 0đ (voucher cố định 150.000 cho nhẫn 150.000): accept ra `PAID`, voucher `CONSUMED`, earn `GRANTED` với 0 điểm, nhẫn được trừ kho ngay | đạt |
| Toàn bộ `features/loyaltypromotion/**` + `ModulithArchitectureTests` (MySQL 8.4, database trống `ppswbs_loyalty_build34`, `35`, đã xóa) | 248, 1 bỏ qua có sẵn (CORS, BE-DESIGN-0012) |

Chưa tick T054: FE-08 chưa có luồng hết hạn đã xác nhận chưa thanh toán (`UNPAID_EXPIRY_CONFIRMED` → `releaseHeldBenefits` + `finishIneligibleEarn`); xem trước vẫn bỏ qua `reasons` và truyền phí ship 0 (mục 24).

## 26. Hết hạn đã xác nhận của FE-08 và tick T054, 2026-10-31

Develop `bb5f56e` (`e061e90`, Bùi Trọng Thịnh): `RetailUnstartedExpiryService` (cùng job nền `RetailUnstartedExpiryJob`) hết hạn checkout đã accept mà chưa bắt đầu thanh toán khi đã quá hạn giữ: dưới khóa đơn, đường lịch sử của 002 → guard → expire hold → khôi phục giỏ → `releaseHeldBenefits` + `finishIneligibleEarn` với `UNPAID_EXPIRY_CONFIRMED`; trước hạn hoặc đã bắt đầu thanh toán thì không làm gì. Xem trước giờ trả `reasons` và không cấp quote khi ưu đãi không dùng được (sửa điểm review 1 ở mục 24).

`LoyaltyRetailCheckoutIT` thêm test hết hạn (job nền tắt trong test, hạn giữ được dời về quá khứ trên bảng hold của FE-08 như test của FE-08): trước hạn `expire` không làm gì; sau hạn trả voucher và điểm (`RELEASED`), earn `INELIGIBLE`, ví về 500 điểm, lượt voucher và nhẫn trả lại; chạy lần hai không đổi gì; đơn đã hết hạn không hủy được nữa.

| Test | Kết quả |
| --- | --- |
| `LoyaltyRetailCheckoutIT` (accept, voucher bị dừng thì rollback, chỉ điểm, thanh toán, hủy, đơn 0đ, hết hạn) | 7/7 |
| Toàn bộ `features/loyaltypromotion/**` + `ModulithArchitectureTests` (MySQL 8.4, database trống `ppswbs_loyalty_build38`, `39`, đã xóa) | 249, 1 bỏ qua có sẵn (CORS, BE-DESIGN-0012) |

**Tick T054**: đủ các mục của task — quoteRef/ack của nguồn, kiểm tra giá/số lượng trước loyalty, accept và reserve cùng transaction, thanh toán đủ/đơn 0đ settle rồi grant cùng transaction, hết hạn đã xác nhận → release + finishIneligibleEarn, hạn gốc và phân xử theo trạng thái nguồn (quá hạn khi đang thanh toán thì FE-08 đối soát, không tự nhả). Còn lại cho G-03: cổng thanh toán thật (hiện `SimulatedRetailPaymentOutcomeService`) và phí ship trong digest khi bật GHTK.

## 27. Frontend React của FE-06 (T077, T030, T034, T040, T047, T070; T055 chuẩn bị), 2026-11-01

**Nền chung (T077).** Dùng đúng nền của 002 T088/T089 ([002 blocker-report](../002-product-management/blocker-report.md) mục "Nền frontend và màn hình 002"), không tạo bản khởi tạo thứ hai: `src/shared/api/http.js` (bearer Firebase, `Idempotency-Key` theo hành động, Thử lại cùng key, lỗi `ErrorResponse` có `fieldErrors`/`correlationId`, 409 tải bản mới nhất), `src/shared/i18n` (vi/en), `src/shared/auth` (thêm `RequireSession`). Riêng 006: `expectedVersion` gửi dạng **chuỗi** đúng OpenAPI 006 (002 gửi số).

| Task | Màn hình (`ppswbs_frontend/src/features/loyaltypromotion/`) | Route |
| --- | --- | --- |
| T030 | `management/ProgramListPage.jsx` (lọc phạm vi/trạng thái trên URL, phân trang cursor), `ProgramCreatePage.jsx` (trường theo kind/scope: giảm tự động chỉ sản phẩm và luôn cho dùng điểm, chỉ voucher có mã và giới hạn; lỗi theo trường giữ dữ liệu), `ProgramDetailPage.jsx` | `/promotion-management/programs`, `/new`, `/:programId` |
| T047 | `ProgramDetailPage.jsx`: sửa (PATCH chỉ trường đổi + `expectedVersion`; kind/scope/mã/đối tượng không sửa), tạm dừng / mở lại có xác nhận, 409 tải bản mới giữ nội dung đang sửa, xem `getPromotionUsage` | như trên |
| T034 | `management/PointPolicyPage.jsx`: chính sách hiện hành + version, sửa đủ 4 giá trị, chỉ báo "đã lưu" từ response xác nhận, ghi rõ chỉ áp dụng cho giao dịch sau | `/promotion-management/point-policy` |
| T040 | `member/MyLoyaltyPage.jsx`: có thể dùng / số dư / đang giữ, quy đổi, lịch sử phân trang cursor; lỗi tải không hiện số cũ, lịch sử rỗng có chữ riêng; không có màn xóa/hết hạn điểm | `/me/loyalty` |
| T070 | `public/PromotionListPage.jsx`, `PromotionDetailPage.jsx`, `SaveVoucherButton.jsx` (Guest phải đăng nhập trước khi lưu, Member lưu bằng PUT có key), `member/SavedVouchersPage.jsx` (trạng thái ACTIVE/PAUSED/SCHEDULED/EXPIRED/NO_PUBLIC_TARGET, rỗng). Component chọn ưu đãi nhận danh sách voucher đã lưu và vẫn cho nhập mã trực tiếp | `/promotions`, `/promotions/:id`, `/me/saved-vouchers` |
| T055 (chưa tick) | `checkout/BenefitSelector.jsx`: không dùng / tự động / voucher (nhập mã hoặc chọn từ Kho), số điểm + tối đa dùng được, breakdown hàng / giảm ưu đãi / giảm điểm / phí giao / cần trả, lý do, đổi lựa chọn không gửi gì, Tính lại → xem → tích xác nhận → Xác nhận. Không có route, không gọi API: màn hình checkout FE-08 truyền quote và gửi accept | — |

**Lệnh và kết quả** (`ppswbs_frontend`): `npm test` → 5 file, **57 test pass** (15 test mới của 006 trong `features/loyaltypromotion/test/loyalty.test.jsx`, HTTP giả lập: lọc + cursor, form theo kind, lỗi trường giữ dữ liệu, PATCH chỉ trường đổi, 409 giữ nội dung, tạm dừng có Hủy, chính sách chỉ báo lưu sau xác nhận, My Loyalty lỗi/rỗng/phân trang, Guest không gửi request, lưu voucher có key, 404 ưu đãi, component checkout). `npm run build` đạt. Trình duyệt (Vite dev + backend local `ppswbs_dev`): `/promotions` gọi `GET /api/v1/promotions` thật → 200, hiện "Hiện chưa có ưu đãi nào."; khu Manager và trang Member báo chưa cấu hình Firebase; khổ 375px không cuộn ngang.

**Chưa chạy / còn mở.**
- T078 (tích hợp UI/API thật): NOT RUN — backend chưa khởi tạo Firebase Admin (không có `FirebaseApp.initializeApp`), chưa có màn đăng nhập và cách tạo Admin/Manager của 001; preflight CORS của route không phải workshop bị `workshopOperationsCorsFilter` trả 403 (BE-DESIGN-0012).
- T055: component xong nhưng chưa được màn checkout FE-08 nhúng; `BenefitPreviewView` của FE-08 chưa trả số điểm tối đa (`maxPoints`) nên component chỉ hiện được khi owner bổ sung. T061: chờ FE-03 (quote workshop).
- Đối tượng áp dụng nhập bằng mã (ID, cách nhau dấu phẩy) vì chưa có hợp đồng chọn sản phẩm/gói; lý do của quote là chuỗi tiếng Anh từ backend nên hiển thị nguyên văn.
- Frontend chưa biết vai trò (chưa có bootstrap 001): khu Manager hiện cho mọi người đã đăng nhập, backend trả 403 nếu không phải Manager.

## 28. Workshop nguồn thật của FE-03 và CORS sau develop 8d69792, 2026-11-01

**Nguồn.** Develop `8d69792` (Hồ Hoàng Quốc, `de1be3c`, `69bc88c`, `109190a`) nối loyalty vào workshop theo Cách 2 và [hướng dẫn tích hợp](contracts/workshop-booking-integration.md):

| Bước | Code của FE-03 | Gọi `LoyaltyFacade` |
| --- | --- | --- |
| Quote | `WorkshopBookingQuoteService.preview` | `previewBenefits`, lưu quote kèm `termsDigest`, trả `reasons` |
| Accept | `MemberQuoteBookingAcceptanceService.accept` (một transaction) | kiểm tra lại quote → `previewBenefits` (có `reasons` thì `PROMOTION_INELIGIBLE`) → giữ chỗ mọi phiên → `reserveAcceptedTransaction` → lưu booking/invoice, cọc `ceil(post/2)`, còn lại `post − cọc` |
| Cọc đã xác minh | `WorkshopBookingLoyaltyOutcomeService.settleVerifiedDeposit` | `settleAcceptedBenefits(WORKSHOP_DEPOSIT_ACCEPTED)` |
| Hết hạn chưa trả đã xác nhận | `BookingDepositReconciliationService` → `finishConfirmedUnpaidExpiry` | `releaseHeldBenefits` + `finishIneligibleEarn(UNPAID_EXPIRY_CONFIRMED)` |
| Hủy hợp lệ | `workshopsettlement.WorkshopCancellationLoyaltyService` | restore + kết thúc earn (`VALID_WORKSHOP_CANCELLATION`) |
| No-show / hoàn thành + trả đủ | `workshopsettlement.WorkshopLoyaltyOutcomeProcessor` | `finishIneligibleEarn(WORKSHOP_NO_SHOW_FINAL)` / `grantEarnedPoints(WORKSHOP_COMPLETED_AND_FULLY_PAID)` |

**Bằng chứng** (MySQL 8.4, database trống `ppswbs_loyalty_build20`–`26`):
- `LoyaltyWorkshopBookingAcceptanceIT` (mới, 006) **5/5** — đi qua `WorkshopBookingQuoteService` và `MemberQuoteBookingAcceptanceService` thật; chỉ thay ranh giới của feature khác (Workshop Operations 003.2: gói/phiên/giữ chỗ; kiểm tra Member của 001). Voucher 100.000 + 900 điểm (chính sách tối đa 10%) trên 1.000.000 → post 810.000, cọc 405.000, còn lại 405.000; voucher/điểm `HELD`, ví giữ 900, lượt giữ 1, quote `ACCEPTED`. Cọc xác minh gửi hai lần → voucher/điểm `CONSUMED` một lần, số dư 2.000 → 1.100, earn chưa `GRANTED`, cọc + còn lại = post (điểm không bị trừ lại ở phần còn lại). Net lẻ 500.001 → cọc 250.001, còn lại 250.000. Giữ chỗ bị từ chối → không giữ điểm/lượt, quote vẫn `OPEN`. Quote có lý do (5 điểm dưới tối thiểu) → accept bị từ chối, không có booking, không giữ điểm.
- `LoyaltyWorkshopSourceIntegrationIT` (Hồ Hoàng Quốc viết, chạy lại) **4/4** — cọc rồi hoàn thành + trả đủ cộng điểm đúng một lần (xử lý hai lần), hết hạn chưa trả trả điểm và đóng earn, hủy hợp lệ hoàn điểm còn no-show không hoàn, loyalty commit rồi giữ chỗ lỗi thì rollback cả hai, booking Guest không có hiệu lực loyalty.
- `LoyaltyWorkshopFacadeIT` **6/6**.
- Toàn bộ test 006 (`-Dtest=edu.fpt.sep490_g22.ppswbs_backend.features.loyaltypromotion.**.*`, database `ppswbs_loyalty_build26`): **237 chạy, 237 đạt, 0 bỏ qua**.

**CORS (BE-DESIGN-0012 của 006).** `WorkshopOperationsCorsConfiguration` trên develop chỉ đăng ký filter cho `/api/v1/workshop-*` (`addUrlPatterns`). Đã bỏ `@Disabled` ở `LoyaltySecurityIT.theConfiguredFrontendOriginIsAllowedWithoutAWildcard` và thêm `theConfiguredFrontendOriginIsAllowedOnThePublicChainToo`: **11/11**, không còn test bỏ qua (preflight origin `http://localhost:5173` → 200 kèm `Access-Control-Allow-Origin`; origin lạ → 403).

**Tick:** T057, T059, T060. **Chưa tick:** T062 (outcome trễ/gửi lặp và hủy sai dưới source guard của FE-03 chưa có test nguồn thật riêng), T063 (tranh chấp phía nguồn FE-03/FE-08), T064–T065 (phụ thuộc T062/T063), T072 (còn phần UI/API với phiên 001 thật), T061 (quote workshop của FE-03 chưa trả số điểm tối đa dùng được).

## 29. Phục hồi, tranh chấp phía nguồn, báo cáo lượt dùng và component workshop (T061–T065, T071), 2026-11-01

**Nguồn thật.** `support/RealWorkshopBookings` (test, 006) đóng vai Member đi qua code thật của FE-03: quote (`WorkshopBookingQuoteService`), accept (`MemberQuoteBookingAcceptanceService`), trả cọc (`WorkshopBookingFacade.applyVerifiedDepositPaymentEvidence`: kiểm tra lần thanh toán và số tiền, xác nhận booking, chốt giữ chỗ rồi settle loyalty), hết hạn (`BookingDepositReconciliationService.reconcileDue`). Chỉ thay ranh giới của feature khác: Workshop Operations 003.2 (gói, phiên, giữ chỗ, vé), kiểm tra Member 001, và dòng "lần thanh toán" của cổng thanh toán.

**Lỗi tìm thấy và đã sửa (006).** `AcceptedBenefit` kiểm tra version trước khi nhận ra outcome gửi lặp. FE-03 gửi hủy hợp lệ theo cặp (restore ở v, kết thúc earn ở v+1); khi lần hủy được gửi lại (cùng key, version v) loyalty báo `BENEFIT_STATE_CONFLICT` "A newer source outcome was already applied" thay vì coi là gửi lặp. Sửa: settle/release/restore/grant/finish nhận ra key đã ghi cho đúng chuyển trạng thái đó và trả "không đổi" trước khi so version; outcome khác key, version cũ hơn vẫn bị từ chối. Unit test `LoyaltyEntityRulesTests.aRedeliveredOutcomeIsANoOpEvenAfterANewerOutcomeOfTheSource`.

| Task | Test (MySQL 8.4, database trống) | Kết quả |
| --- | --- | --- |
| T062 | `LoyaltyRecoverySourceIntegrationIT` (mới) | **6/6**: hủy hợp lệ sau cọc (gửi hai lần) → điểm và voucher `RESTORED` một lần, số dư về 2.000, earn `INELIGIBLE`, hoàn thành sau đó không cộng điểm; case không phải `CUSTOMER_CANCELLATION` → không hoàn; no-show cuối → không hoàn, không cộng; còn nợ phần còn lại hoặc cửa sổ điểm danh chưa đóng → không cộng; cọc đến sau khi hết hạn → FE-03 từ chối (`REJECTED`), loyalty vẫn `RELEASED`, không trừ điểm; chương trình tạm dừng vẫn giữ lượt đã dùng |
| T063 (phía nguồn) | `LoyaltyWorkshopSourceConcurrencyIT` (mới), `LoyaltyRetailCheckoutIT.theSameVerifiedPaymentDeliveredTwiceAtOnceConsumesAndEarnsOnce` (mới) | **3/3** (mỗi kịch bản 3 vòng) và **8/8**: cùng một cọc xác minh gửi hai lần cùng lúc → trừ một lần, booking `CONFIRMED`; hủy hợp lệ tranh với hoàn thành → hoặc hoàn hoặc cộng điểm, không bao giờ cả hai; cọc tranh với hết hạn giữ chỗ (đã có lần thanh toán) → cọc bị từ chối, loyalty vẫn `HELD` chờ đối soát, không tự release; thanh toán bán lẻ gửi hai lần cùng lúc dưới khóa của FE-08 → trừ voucher và cộng điểm đúng một lần, bán hàng một lần. Phía loyalty đã có từ trước (`LoyaltyMySqlConcurrencyIT` 11/11, mục 18/21) |
| T064 | review code nguồn + T062/T063 | FE-03 gọi release/restore/finish qua facade dưới khóa nguồn (`findLockedByBookingCode`, `findByBookingReferenceForUpdate`), phân xử theo proof/version; thanh toán chưa rõ thì đối soát (`BookingDepositReconciliation`), không tự release; bộ xử lý cuối gọi `findBenefitResult` trước khi quyết định. Phía bán lẻ giữ nguyên (mục 23–26) |
| T065 | `LoyaltyRecoverySourceIntegrationIT` | Báo cáo lượt dùng sau hủy hợp lệ: đã dùng 0, đang giữ 0, tiền giảm 0, đọc lại vẫn 0 (không âm); lịch sử điểm của Member vẫn có HOLD/CONSUME/RESTORE và số điểm khả dụng tải lại là 2.000; chương trình tạm dừng giữ nguyên lượt đã dùng và tiền giảm |
| T071 | `LoyaltyApiContractIT` (8 test, mục 19) | Đủ 15 operation; các phụ thuộc T070/T065/T047/T034/T040 đã xong; đạt trong lần chạy toàn bộ dưới đây |
| T061 (chưa tick) | `BenefitSelector context="workshop"` + 2 test frontend | Hiện giá gốc / giảm ưu đãi / giảm điểm / sau ưu đãi / cọc / còn lại theo đúng `WorkshopBookingQuoteResponse` của FE-03, không có giảm tự động, quote có lý do không xác nhận được. Chưa tick: FE-03 chưa nhúng vào màn hình booking và quote chưa trả số điểm tối đa dùng được |

**Chạy lại toàn bộ** (sau khi sửa `AcceptedBenefit`): `.\mvnw.cmd -o test "-Dtest=edu.fpt.sep490_g22.ppswbs_backend.features.loyaltypromotion.**.*,ModulithArchitectureTests"` trên database trống `ppswbs_loyalty_build32` → **253 chạy, 253 đạt, 0 bỏ qua** (006: 248, Modulith: 5). Frontend: `npm test` 5 file, **59 test pass**; `npm run build` đạt.

**Còn mở:** T072 (UI/API với phiên 001 thật — backend chưa khởi tạo Firebase Admin), T073–T076 (phụ thuộc T072), T078 (tích hợp UI thật), T055/T061 (owner nhúng component, bổ sung số điểm tối đa).

## 30. Chuẩn bị T075/T076: đối chiếu yêu cầu, bằng chứng và tài liệu, 2026-11-01

**Trạng thái: đã chốt ở mục 31.** (Đoạn dưới giữ nguyên lúc chuẩn bị.) T075 phụ thuộc T074 → T073 → T072; T072 còn chờ phiên đăng nhập 001 (backend chưa gọi `FirebaseApp.initializeApp`). Bảng dưới là hiện trạng thật tại `khuong` sau khi ghép develop `365dcf3`; khi T072 xong chỉ cần chạy lại và cập nhật cột kết quả.

**Lần chạy làm căn cứ:** `.\mvnw.cmd -o test "-Dtest=edu.fpt.sep490_g22.ppswbs_backend.features.loyaltypromotion.**.*,ModulithArchitectureTests"`, MySQL 8.4, database trống `ppswbs_loyalty_build32` → **253/253 đạt, 0 bỏ qua** (mục 29). Frontend `npm test` 59/59, `npm run build` đạt (mục 27, 29).

Ký hiệu kết quả: **ĐẠT** = có test chạy thật trên MySQL/nguồn thật; **ĐẠT (giả lập)** = chỉ test với HTTP/component giả lập; **NOT RUN** = chưa chạy được, kèm lý do.

| FR | Nội dung (rút gọn) | Task | Bằng chứng (lớp test) | Kết quả |
| --- | --- | --- | --- | --- |
| FR-001 | Kiểm tra quyền từng thao tác (Manager/Member/Guest) | T007, T025, T027, T033, T072 | `LoyaltyAuthorizationTests`, `LoyaltySecurityIT`, `LoyaltyApiContractIT` (ma trận quyền) | ĐẠT phía backend; phiên 001 thật NOT RUN (T072) |
| FR-002 | Phạm vi: voucher sản phẩm/workshop, giảm tự động sản phẩm, điểm | T004, T024 | `PromotionCreateContractIT` (giảm tự động chỉ sản phẩm), `LoyaltyEntityRulesTests` | ĐẠT |
| FR-003 | Tạo voucher sản phẩm | T024–T029 | `PromotionCreateContractIT` | ĐẠT |
| FR-004 | Tạo voucher workshop (gói/chi nhánh/ngày/phiên) | T024–T029 | `PromotionCreateContractIT` (provider workshop), `LoyaltyWorkshopFacadeIT` | ĐẠT |
| FR-005 | Tạo giảm tự động sản phẩm | T024–T029 | `PromotionCreateContractIT` | ĐẠT |
| FR-006 | Mã trim, không phân biệt hoa/thường, duy nhất, không tái dùng | T006–T009 | `LoyaltyValuesTest`, `PromotionCreateContractIT` (`CODE_EXISTS`), `LoyaltyMySqlMigrationIT` | ĐẠT |
| FR-007 | Kiểm tra trường, thời gian, số tiền/tỷ lệ | T010, T024 | `LoyaltyValuesTest`, `PromotionCreateContractIT` | ĐẠT |
| FR-008 | Danh sách/chi tiết/lọc, lượt dùng, tổng tiền giảm | T041–T047 | `PromotionManagementContractIT`, `PromotionUsageIT`, `LoyaltyRecoverySourceIntegrationIT` (báo cáo sau hủy) | ĐẠT; UI ĐẠT (giả lập) |
| FR-009 | Sửa, tạm dừng, mở lại | T041–T047 | `PromotionManagementContractIT`, `LoyaltyMySqlConcurrencyIT` | ĐẠT; UI ĐẠT (giả lập) |
| FR-010 | Giao dịch đã chấp nhận giữ điều kiện đã ghi | T017, T018, T065 | `LoyaltyEarnIT`, `LoyaltyRetailCheckoutIT`, `LoyaltyWorkshopBookingAcceptanceIT` | ĐẠT |
| FR-011 | Thẻ ưu đãi công khai | T066–T070 | `SavedVoucherContractIT`, `LoyaltyApiContractIT` | ĐẠT; UI ĐẠT (giả lập) |
| FR-012 | Kho voucher, chọn mã đã lưu hoặc nhập trực tiếp | T066–T070, T055 | `SavedVoucherContractIT`; component `BenefitSelector` | ĐẠT backend; chọn trong checkout chờ owner nhúng (T055/T061) |
| FR-013 | Lý do mã không dùng được | T066–T070, T050 | `LoyaltyRetailQuoteTest`, `LoyaltyWorkshopQuoteTest`, `LoyaltyRetailSourceIntegrationIT` | ĐẠT (lý do là chuỗi tiếng Anh từ backend) |
| FR-014 | Cơ sở tính giảm chỉ dòng thuộc phạm vi | T019–T020, T048–T053 | `LoyaltyCalculationTest`, `LoyaltyRetailQuoteTest` | ĐẠT |
| FR-015 | Tối đa một ưu đãi/đơn | T048–T053 | `LoyaltyRetailQuoteTest`, `LoyaltyCalculationTest` | ĐẠT |
| FR-016 | Checkout hiện điểm khả dụng, điểm tối đa, breakdown | T050, T055 | `LoyaltyRetailQuoteTest` (maxPoints trong `BenefitPreview`); component | **Thiếu ở owner:** `BenefitPreviewView` (FE-08) và `WorkshopBookingQuoteResponse` (FE-03) chưa trả `maxPoints` |
| FR-017 | Kiểm tra lại khi xác nhận, accept nguyên tử | T051–T054 | `LoyaltyRetailCheckoutIT`, `LoyaltyRetailSourceIntegrationIT` (FE-08 thật) | ĐẠT |
| FR-018 | Chốt khi FE-08 xác nhận trả đủ hoặc đơn 0đ | T054 | `LoyaltyRetailCheckoutIT` (thanh toán, đơn 0đ, gửi trùng) | ĐẠT |
| FR-019 | Kiểm tra gói/chi nhánh/ngày/phiên, một voucher/booking | T056–T059 | `LoyaltyWorkshopQuoteTest`, `LoyaltyWorkshopFacadeIT`, `LoyaltyWorkshopBookingAcceptanceIT` (FE-03 thật) | ĐẠT |
| FR-020 | Voucher rồi điểm → `post_promotion_amount`; cọc do FE-03 | T056–T060 | `LoyaltyWorkshopBookingAcceptanceIT` (cọc ceil(post/2), net lẻ) | ĐẠT |
| FR-021 | Giữ khi accept, chốt khi cọc xác minh | T059, T060 | `LoyaltyWorkshopBookingAcceptanceIT`, `LoyaltyWorkshopSourceIntegrationIT` | ĐẠT |
| FR-022 | *(sửa 2026-11-12)* Phí sau giảm 0đ được chấp nhận (voucher hoặc điểm với trần 100%); chỉ âm mới từ chối | T058 | `LoyaltyWorkshopQuoteTest` (`aZeroFeeAfterBenefitsIsAccepted`, `pointsCanTakeTheFeeToZeroWhenThePolicyCapAllowsIt`) — 14/14 qua ngày 2026-11-12 | ĐẠT (unit); luồng booking 0đ thật chờ FE-03 |
| FR-023 | Một số dư chung, điểm không hết hạn | T011, T012 | `LoyaltyEntityRulesTests`, `LoyaltyRetentionIT` | ĐẠT |
| FR-024 | Cấu hình khởi đầu 10.000đ/100đ/10 điểm/10% | T031–T033 | `LoyaltyMySqlMigrationIT`, `LoyaltyPolicyContractIT`; quan sát lại ở `LoyaltyWorkshopBookingAcceptanceIT` (trần 10%) | ĐẠT |
| FR-025 | Điểm dùng nguyên, không vượt khả dụng/trần | T020, T051 | `LoyaltyCalculationTest`, `LoyaltyRetailQuoteTest` | ĐẠT |
| FR-026 | Manager xem/cập nhật thông số | T031–T034 | `LoyaltyPolicyContractIT`; UI `PointPolicyPage` | ĐẠT; UI ĐẠT (giả lập) |
| FR-027 | Đổi cấu hình chỉ áp dụng giao dịch sau | T031–T033 | `LoyaltyPolicyContractIT`, `LoyaltyEarnIT` | ĐẠT |
| FR-028 | Chỉ cấp điểm cho giao dịch Member đủ điều kiện | T035–T040, T054, T060 | `LoyaltyEarnIT`, `LoyaltyRecoverySourceIntegrationIT` (còn nợ/no-show không cộng), `LoyaltyWorkshopSourceIntegrationIT` (Guest) | ĐẠT |
| FR-029 | Cơ sở tích sau ưu đãi, làm tròn xuống | T035–T038 | `LoyaltyCalculationTest`, `LoyaltyEarnIT` | ĐẠT |
| FR-030 | Một kết quả cấp điểm/giao dịch | T035–T038 | `LoyaltyEarnIT`, `LoyaltyRetailCheckoutIT` (gửi trùng cùng lúc), `LoyaltyWorkshopSourceIntegrationIT` | ĐẠT |
| FR-031 | My Loyalty: số dư/giữ/khả dụng/lịch sử | T039, T040 | `LoyaltyAccountContractIT`; UI `MyLoyaltyPage` | ĐẠT; UI ĐẠT (giả lập) |
| FR-032 | Không dùng lại điểm/lượt đang giữ khi đồng thời | T017–T018, T021–T023 | `LoyaltyMySqlConcurrencyIT` (11), `LoyaltyWorkshopSourceConcurrencyIT` | ĐẠT |
| FR-033 | Hết hạn / hủy trước thanh toán → giải phóng | T051–T053, T064 | `LoyaltyRetailCheckoutIT` (hủy, hết hạn), `LoyaltyRecoverySourceIntegrationIT` (hết hạn workshop) | ĐẠT |
| FR-034 | Hủy workshop dựa trên FE-03 xác nhận | T062, T064 | `LoyaltyRecoverySourceIntegrationIT` | ĐẠT |
| FR-035 | Hủy hợp lệ trả lượt Member và tổng chương trình | T062, T065 | `LoyaltyRecoverySourceIntegrationIT`, `LoyaltyCancellationIT` | ĐẠT |
| FR-036 | Phân biệt từng quyền lợi, thử lại an toàn | T062, T064 | `LoyaltyEntityRulesTests` (gửi lặp sau outcome mới hơn), `LoyaltyRecoverySourceIntegrationIT` | ĐẠT (sửa lỗi gửi lặp 2026-11-01) |
| FR-037 | Không đến / hủy sai / đã hoàn thành không tự hoàn | T062 | `LoyaltyRecoverySourceIntegrationIT`, `LoyaltyWorkshopSourceIntegrationIT` | ĐẠT |
| FR-038 | Thanh toán/hết hạn/hủy gần nhau theo xác nhận nguồn | T063, T064 | `LoyaltyWorkshopSourceConcurrencyIT`, `LoyaltyRetailCheckoutIT`, `LoyaltyMySqlConcurrencyIT` | ĐẠT |
| FR-039 | Hành trình hoàn thành từ web tách riêng | T077, T030–T070, T078 | 59 test frontend; trình duyệt với backend local (trang công khai) | ĐẠT (giả lập); tích hợp thật NOT RUN (T078: chưa có phiên 001) |
| FR-040 | Dùng chung xác thực FE-01/001 | T007, T072 | `LoyaltySecurityIT` 11/11 (CORS đã gỡ) | ĐẠT phía chain; phiên Firebase thật NOT RUN (001 chưa khởi tạo Firebase Admin) |
| FR-041 | Lưu lịch sử/nhật ký tối thiểu 5 năm | T014–T018, T074 | `LoyaltyRetentionIT`, `LoyaltyMySqlMigrationIT` | ĐẠT; đối chiếu vận hành chờ T074 |

**Tổng hợp:** 36/41 FR ĐẠT với nguồn thật; FR-012, FR-016 thiếu phần ở owner (nhúng component, `maxPoints`); FR-001, FR-039, FR-040 thiếu kiểm chứng với phiên 001 thật.

**Chuẩn bị T076 — chênh lệch tài liệu so với code (sửa khi đóng T076):**
1. `plan.md` dòng cấu trúc thư mục ghi `ppswbs_frontend/ (chưa khởi tạo; vị trí dự kiến)` và `contracts/interfaces.md` mục 5 ghi `ppswbs_frontend/`, "chưa khởi tạo": frontend đã có (002 T088/T089; 006 `src/features/loyaltypromotion/`), router/state/i18n đã chốt theo [đề xuất nền frontend](../002-product-management/frontend-foundation-proposal.md).
2. `contracts/interfaces.md` mục facade chưa ghi rõ quy tắc gửi lặp: outcome cùng key đã áp dụng cho đúng chuyển trạng thái là "không đổi" kể cả khi nguồn đã áp dụng outcome version mới hơn (sửa `AcceptedBenefit` 2026-11-01); outcome khác key, version cũ hơn vẫn bị từ chối.
3. `contracts/interfaces.md` mục 5 nên ghi component checkout nhận `maxPoints` từ quote của owner và các owner (FE-08 `BenefitPreviewView`, FE-03 `WorkshopBookingQuoteResponse`) cần trả trường này để đạt FR-016.
4. Khớp: OpenAPI 15 operation = 15 route thật (`LoyaltyApiContractIT`); 8 method `LoyaltyFacade` (`previewBenefits`, `reserveAcceptedTransaction`, `settleAcceptedBenefits`, `releaseHeldBenefits`, `restoreCancelledWorkshopBenefits`, `grantEarnedPoints`, `finishIneligibleEarn`, `findBenefitResult`) đều có trong `interfaces.md`; các `OutcomeKind` dùng thật (`RETAIL_*`, `WORKSHOP_*`, `UNPAID_EXPIRY_CONFIRMED`, `VALID_WORKSHOP_CANCELLATION`) đều có trong tài liệu. Migration loyalty V10–V12 vẫn đúng số trên develop.
5. `speckit-analyze` chưa chạy lại cho artifact hiện hành; chạy khi đóng T076.

**Handoff còn mở (owner):** 001 (Phan Sơn) — khởi tạo Firebase Admin, màn đăng nhập, tạo Admin/Manager đầu tiên → mở T072, T078 rồi T073–T076. FE-08 (Bùi Trọng Thịnh) — nhúng `BenefitSelector`, thêm `maxPoints` → T055. FE-03 (Hồ Hoàng Quốc) — nhúng `BenefitSelector context="workshop"`, thêm `maxPoints` → T061.

## 31. Đóng T072, T078, T073–T076 với xác minh token giả lập, 2026-11-01

**Căn cứ quyết định:** Phan Sơn (001) xác nhận 2026-11-01 không làm đăng nhập trong sprint này và đề nghị giả lập. Phạm vi giả lập: chỉ bước kiểm chữ ký Firebase (`TokenVerificationService` là `@MockitoBean` trong test) và phiên phía frontend (`fakeSession`). Gate identity, tra tài khoản, trạng thái/vai trò hiện tại và ma trận quyền là code thật của 001/006. Ứng dụng không có chế độ đăng nhập giả, không tắt kiểm tra token, không permitAll.

**T072 — `LoyaltySessionIT` 4/4** (MySQL 8.4, HTTP qua MockMvc với security chain thật): token bị thu hồi → 401; token hết hạn → 401; cookie (`token`, `Authorization`) không thay bearer → 401; Manager bị SUSPENDED với token còn hạn → bị từ chối ngay request sau; Manager hạ xuống Member → 403 ở route quản lý, 200 ở route Member; Member/Admin/Staff không vào route quản lý FE-06, Admin không có quyền Member FE-06. Cùng với `LoyaltySecurityIT` 11/11 và `LoyaltyApiContractIT` (ma trận 15 operation × mọi vai trò). Phiên Firebase thật: NOT RUN: 001 chưa khởi tạo Firebase Admin và chưa có màn đăng nhập (Phan Sơn xác nhận 2026-11-01 không làm trong sprint này).

**T078 — frontend:** `npm test` **73/73**, `npm run build` đạt. Test mới: 401 sau một lần làm mới token kết thúc phiên Manager/Member và ẩn số liệu; tên chương trình/mã/tên ưu đãi chứa `<img onerror>`, `<script>`, `<b>` hiện dạng chữ, không tạo phần tử. Các màn T030, T034, T040, T047, T070 và component T055/T061 đã có test loading/empty/validation/success/failure/recovery/409/503 (mục 27, 29). Tích hợp thật với phiên: NOT RUN: 001 chưa khởi tạo Firebase Admin và chưa có màn đăng nhập (Phan Sơn xác nhận 2026-11-01 không làm trong sprint này); trang công khai đã chạy với backend local (mục 28).

**T073 — chạy lại toàn bộ:** `.mvnw.cmd -o test "-Dtest=edu.fpt.sep490_g22.ppswbs_backend.features.loyaltypromotion.**.*,ModulithArchitectureTests"`, MySQL 8.4, database trống `ppswbs_loyalty_build41` → **257/257 đạt, 0 bỏ qua**. `ModulithArchitectureTests` 5/5 (nguồn → loyaltypromotion → accountmanagement facade, không vòng). Không đổi version trong `pom.xml`, không SQL ứng dụng ngoài migration, không dùng schema sinh tự động thay migration.

**T074 — retention/vận hành:** `LoyaltyRetentionIT` 3/3 trong lần chạy trên (không có đường xóa, không job dọn trong loyalty, không hết hạn điểm; phân trang lịch sử qua `idx_loyalty_ledger_member`); đối chiếu `quickstart.md` mục 6 không đổi. Chưa có dashboard/cảnh báo và người phụ trách vận hành; SLA production không tự chốt.

**T075 — bảng FR (mục 30) sau đóng:** FR-001, FR-040 → ĐẠT phía backend với phiên/role hiện tại kiểm mỗi request (`LoyaltySessionIT`), phiên Firebase thật NOT RUN. FR-039 → ĐẠT (giả lập), tích hợp phiên thật NOT RUN. FR-041 → ĐẠT. FR-012, FR-016 vẫn chờ owner (nhúng `BenefitSelector`, trả `maxPoints`). **Tổng:** 36/41 ĐẠT nguồn thật; 3 FR ĐẠT với phần identity giả lập; 2 FR chờ owner. Không coi test double là tích hợp thật.

**T076 — đối chiếu tài liệu:** đã sửa `plan.md` (frontend đã khởi tạo), `contracts/interfaces.md` mục 5 (frontend, `maxPoints`) và mục khóa/thứ tự (quy tắc gửi lặp outcome). OpenAPI 15 operation khớp 15 route (`LoyaltyApiContractIT`); 8 method `LoyaltyFacade` khớp `interfaces.md`. **Giới hạn:** lệnh `speckit-analyze` không có trong phiên làm việc nên phân tích được làm thủ công theo artifact hiện hành (spec/plan/tasks/interfaces/OpenAPI); không đổi spec/plan sang Approved, không sửa research tổng.

**Còn mở (owner):** 001 Phan Sơn — đăng nhập thật (chạy lại T072/T078 với phiên thật); FE-08 Bùi Trọng Thịnh — nhúng `BenefitSelector`, `maxPoints` (T055); FE-03 Hồ Hoàng Quốc — nhúng `BenefitSelector context="workshop"`, `maxPoints` (T061); 004 Đạt — đổi số migration V12 trùng.

## 32. T061 đóng sau develop `55f7da2`; 001 có đăng nhập, 2026-11-02

**Nguồn:** develop `55f7da2` (gồm `9b7b38e` của Hồ Hoàng Quốc, `e7459ba`/`e510952` của Phan Sơn), đã gộp vào `khuong` không xung đột.

**T061 — rà phần nhúng của FE-03** (`ppswbs_frontend/src/workshops/WorkshopBookingPage.jsx`): Member không còn dán UUID báo giá; trang giữ `benefitSelection { choice, voucherCode, requestedPoints }`, "Tính lại" gọi `POST /api/v1/workshop-booking-quotes` với bearer của phiên, đưa nguyên `WorkshopBookingQuoteResponse` (có `maxPoints`) vào `BenefitSelector context="workshop"`; mọi thay đổi lựa chọn, ca, số người làm báo giá mất hiệu lực và bỏ xác nhận; chỉ đặt được khi báo giá khớp và đã xác nhận, accept bằng `quoteRef`. Khớp hợp đồng component (mục 29) và FR-016/FR-019–FR-021. Không truyền Kho Voucher (`savedVouchers`) — tùy chọn, Member vẫn nhập mã trực tiếp.

**Chạy lại:** frontend toàn ứng dụng `npm test` **171/171** (14 file, gồm `workshops-flow.test.js` của FE-03 có mục T061), `npm run build` đạt. Backend 006 + 002 + `ModulithArchitectureTests` + `WorkshopSellingLocationAdapterTest` trên MySQL 8.4, database trống `ppswbs_loyalty_build42`/`ppswbs_pm_sales42` → ****BLOCKED** — 251 test chạy, 97 đạt (unit, `ModulithArchitectureTests` 5/5, `WorkshopSellingLocationAdapterTest`), 154 lỗi vì Flyway dừng ở migration `V78__align_retail_cart_line_cart_reference_type.sql` của develop (`76f104b`, 003/FE-08): đổi `retail_carts.id` khi khóa ngoại `fk_retail_cart_lines_cart` (V13) còn tồn tại → MySQL 1833. Không có thay đổi 006 nào trong lần gộp; lần chạy đầy đủ gần nhất 257/257 (mục 31). Chạy lại khi owner sửa V78. 002 cùng lỗi: 290 chạy, 177 lỗi do V78**.

**001 đã có đăng nhập** (`FirebaseConfiguration` gọi `FirebaseApp.initializeApp`; trang `/login`, `/register`, `/forgot-password`). 006/002 đổi mọi nút đăng nhập sang `/login?returnTo=…` (`shared/auth/SignInLink`; trước đó trỏ `/#/login` không tồn tại với router đường dẫn thường). Phiên thật của T072/T078 vẫn **NOT RUN**: local chưa có cấu hình Firebase (`VITE_FIREBASE_*`, service account) và chưa có cách tạo Admin/Manager/Staff đầu tiên (đăng ký chỉ tạo Member); trang `/login` của 001 chưa đọc `returnTo`. Đã đề nghị Phan Sơn.

**Còn mở:** T055 — FE-08 (Bùi Trọng Thịnh) chưa nhúng `BenefitSelector` retail và `BenefitPreviewView` chưa có `maxPoints` (develop `28280da` chỉ chỉnh bản mẫu checkout).

## 33. Cấu trúc frontend theo FRONTEND-ARCHITECTURE, 2026-11-02

- Chuyển `src/features/productmanagement` → `src/features/product-management` và `src/features/loyaltypromotion` → `src/features/loyalty-promotion` (`git mv`, giữ lịch sử), chia lớp `ui/`, `application/`, `domain/`, `infrastructure/`, `routes/`, `tests/`; mỗi feature có cổng công khai `index.js` (router chỉ import qua đó). Hành vi không đổi: frontend toàn ứng dụng 171/171, `npm run build` đạt.
- Hướng phụ thuộc đã kiểm: `domain` không import React/HTTP; `ui` không import `infrastructure` (ảnh công khai qua `application/useCatalogueApi.publicImageUrl`); `application` không import `ui` (nhãn đối tượng ưu đãi chuyển vào `domain/promotionRules`); không `fetch()`/Firebase trong `ui`; 002 và 006 không import code riêng của nhau. Trang đặt workshop của FE-03 còn import đường cũ `features/loyaltypromotion/checkout/BenefitSelector` — giữ một file chuyển tiếp tại đó (re-export từ cổng công khai) cho tới khi owner FE-03 đổi import.
- **Còn lệch chuẩn (ghi nhận):** lớp `infrastructure` chưa chuyển đổi DTO sang view model — màn hình vẫn đọc đúng shape response của backend; `shared/api` chưa đổi tên `shared/http` vì dùng chung với 001/003/FE-08. FRONTEND-ARCHITECTURE còn ở trạng thái chờ Product Owner duyệt.
- Đường dẫn `features/productmanagement/...`/`features/loyaltypromotion/...` trong tasks và bằng chứng cũ là lịch sử, ứng với vị trí mới cùng tên file trong lớp tương ứng.

## 34. Chạy lại backend sau V78; V80 còn lỗi, 2026-11-02

Lần chạy 2026-11-02 sau khi owner 003 sửa V78 (develop `a64aa29`, commit `5556f45`):
- V78 đã qua. **V80** `V80__align_retail_grouped_checkout_reference_types.sql` (`76f104b`, 003/FE-08) cùng lỗi MySQL 1833: đổi `retail_grouped_checkouts.id` khi khóa ngoại `fk_retail_checkout_holds_checkout` còn tồn tại (thiếu `DROP FOREIGN KEY`). Quét tĩnh V1–V88 tìm thao tác đổi cột còn khóa ngoại: chỉ còn V80. Đã báo owner.
- Để biết phần còn lại, chạy với V78 của develop và V80 **vá tạm trên máy** (thêm `ALTER TABLE retail_checkout_holds DROP FOREIGN KEY fk_retail_checkout_holds_checkout;` đầu file); sau đó đã trả cả hai file về đúng bản của nhánh, không commit bản vá. Database trống `ppswbs_loyalty_build45`/`ppswbs_pm_sales45`, MySQL 8.4:
  - 006 + `ModulithArchitectureTests` + `WorkshopSellingLocationAdapterTest`: **258/258 đạt**.
  - 002: 297 chạy, 296 đạt; 1 lỗi `CatalogueSellingLocationIT$WithoutABranchSource` ("Too many connections" — `max_connections` về mặc định sau khi MySQL khởi động lại; kịch bản này cũng đã lỗi thời vì 003.2 đã có nguồn chi nhánh). Đã thay bằng `WithTheWorkshopOperationsSource` đọc qua `WorkshopSellingLocationAdapter` thật (chỉ chi nhánh đang hoạt động, sắp theo tên): `CatalogueSellingLocationIT` **3/3** khi chạy riêng.
- Kết luận chỉ có giá trị khi V80 được sửa đúng như bản vá; chạy lại trên develop sau khi owner sửa.

## 35. Giao diện theo Figma "002-006" (đợt 1), 2026-11-03

- Nguồn: Figma page "002-006" (node 129:276, 100 frame), đọc qua Chrome đã đăng nhập (Figma MCP hết lượt cho View seat).
- 002: bộ biến `.pm-theme` (màu nền #F4F5F7, thanh bên #121316, nhấn #EEDC35, chữ #1A1A1A, viền #E5E7EB…) dùng cho khung quản trị (`.pm-shell`) và trang công khai (`.pm-public`); thanh lọc công khai dạng lưới, thẻ sản phẩm, chi tiết sản phẩm, khối thêm giỏ.
- 006: bộ biến `.lp-theme` cùng giá trị; khung quản lý ưu đãi có logo + topbar đường dẫn như 006-09; trang công khai/Member (`.lp-public`); `BenefitSelector` có biến riêng `--bs-*` vì FE-03/FE-08 nhúng vào trang của họ.
- Chỉ sửa `ui/` (JSX lớp/khung, CSS, chữ vi/en mới cho topbar); không đổi API, validation, phân quyền.
- Kiểm tra: `npm test` 171/171, `npm run build` đạt. Trình duyệt thật (backend local develop f2a17fd, chưa đăng nhập): /catalogue-management/products (khớp 002-01b), /products có dữ liệu thật (gần 002-07), /promotion-management/programs (khớp 006-09b), /promotions (rỗng).
- Chưa đối chiếu được: màn cần đăng nhập Staff/Manager (002-02…06 có dữ liệu, 006-10…13) — chờ tài khoản 001; màn Member (006-16/17) — cần đăng ký Member; bộ chọn ưu đãi trong trang FE-03/FE-08.

## 36. Giao diện theo Figma "002-006" (đợt 2: màn Manager), 2026-11-03

- Nguồn: ảnh xuất từ Figma page "002-006" (100 frame, `test-data/figma/`, không commit). So trên frontend thật (Vite local) với backend local (develop f2a17fd) và tài khoản Firebase thật của dự án: staff@gmail.com (STAFF), manager@gmail.com (MANAGER); vai trò đặt bằng cùng lệnh UPDATE như script set-admin-role của 001.
- 002: 02 (dữ liệu thật) khớp sau khi sửa ô chọn; 04d sửa đệm thẻ có bảng, viền đỏ khối Xóa, trạng thái size/công khai dạng chữ, nút Sửa/Ngừng bán có viền, bỏ nền dòng giá hiện hành; 03 sửa cao ô mô tả và khoảng cách tiêu đề nhóm; 05, 06 khớp. Figma ghi nhãn trên tiêu đề 05/06 là "QUẢN LÝ SẢN PHẨM" khác 02–04 ("STAFF / MANAGER"): giữ chung "STAFF / MANAGER", chờ nhóm chốt.
- Quyền: Staff vào được 002, trang quản lý ưu đãi 006 trả 403 "Tài khoản của bạn không có quyền thực hiện thao tác này" — đúng ma trận.
- 006 (Manager): 10 sửa nhãn phạm vi viết thường, mã voucher và nhãn phạm vi xuống dòng; 11 ô mã nền trắng, "Sinh mã khác"/"Tìm" là nút có viền; 12 tiêu đề thẻ dạng hàng với nhãn bên phải, điều khoản 2 cột (thời gian chiếm cả hàng), lượt dùng 4 cột; 13 hai cột, nút Sửa bên phải. Đo bằng computed style vì Chrome không chụp được ảnh khi cửa sổ bị ẩn.
- `npm test` 171/171, `npm run build` đạt.
- Chưa so: màn Member (006-14b/15/16/17, 002-08 có đăng nhập), các frame trạng thái phụ (lỗi, xác nhận, 409), BenefitSelector trong trang FE-03.

## 37. Giao diện theo Figma "002-006" (đợt 3: màn Member), 2026-11-03

- Tài khoản member@gmail.com (MEMBER, tự đăng ký). Đo bằng computed style vì cửa sổ Chrome bị thu nhỏ (không chụp ảnh được).
- 006-16 Điểm của tôi: ba số điểm không khung, số 30px đen; danh sách quy tắc không thụt lề; bảng lịch sử có hàng tiêu đề nền xám.
- 006-14/15/17 thẻ ưu đãi và Kho Voucher: 2 thẻ mỗi hàng, hàng nhãn (phạm vi, trạng thái), mã voucher thành thanh nền xám, dòng mức giảm đậm 17px, điều khoản 2 cột; chi tiết ưu đãi có nhãn phạm vi và loại nằm bên trái.
- `npm test` 171/171, `npm run build` đạt.
- Chưa so: trạng thái phụ (lỗi tải, rỗng), 002-08 với khối thêm giỏ khi đã đăng nhập (chi nhánh thật của 003.2), BenefitSelector trong trang FE-03 (cần gói workshop thật).

## 38. Bỏ header/footer chung, nút Đăng xuất ở thanh bên, 2026-11-03

- Theo yêu cầu của owner 002/006 (làm y hệt Figma page "002-006", không có header/footer chung): `src/app/router.jsx` đưa `productManagementRoutes` và `loyaltyPromotionRoutes` ra ngoài `AppLayout` (chỉ dời 2 dòng của 002/006, route của feature khác giữ nguyên). Khung quản trị và trang công khai/Member phủ toàn màn hình.
- Vì header chung chứa nút Đăng xuất và đổi ngôn ngữ, đã thêm nút "Đăng xuất" (bản dịch chung `session.signOut`) ở cuối thanh bên của khung 002 và 006, chỉ hiện khi đã đăng nhập. Trang công khai/Member không có nút này; đổi ngôn ngữ chưa có trên các màn 002/006.
- Sau đăng nhập, trang `/login` của 001 luôn chuyển về `/` (chưa có màn) và chưa đọc `returnTo`: đã đề nghị owner 001.
- FE-03 vẫn import `features/loyaltypromotion/checkout/BenefitSelector`; file chuyển tiếp ở đường cũ được giữ.
- `npm test` 171/171, `npm run build` đạt.

## 39. Chạy lại toàn bộ trước khi gộp, 2026-11-03

- Trước khi gộp lên develop (nhánh `khuong` = develop `efa3c78` + phần 002/006): MySQL 8.4, database trống.
  - 006 + `ModulithArchitectureTests` + `WorkshopSellingLocationAdapterTest`: **258/258 đạt** (V78/V80 đã sửa trên develop).
  - 002: 297 chạy, 294 đạt, 3 lỗi "Too many connections" ở `CatalogueSellingLocationIT` (MySQL `max_connections` mặc định khi chạy dài); chạy riêng lớp đó **3/3 đạt**.
  - Frontend `npm test` 171/171, `npm run build` đạt.

## 40. Nhãn khu vực và thanh lọc công khai, 2026-11-03

- Nhãn 006 theo đúng code hiện tại (sửa lại 2026-11-03; bản trước ghi nhầm "QUẢN LÝ TÍCH ĐIỂM", nhãn này không có trong code): nhóm trên thanh bên quản lý ưu đãi "MANAGER"; tiêu đề Danh sách chương trình và Tạo chương trình "MANAGER"; Chi tiết chương trình và Chính sách điểm "QUẢN LÝ ƯU ĐÃI" / "PROMOTION MANAGEMENT" (`manage.eyebrow`); Ưu đãi đang có và chi tiết ưu đãi "ƯU ĐÃI" / "OFFERS"; Điểm của tôi và Kho Voucher "MEMBER". Khớp các frame Figma 006-10, 11d, 12, 13, 14b, 15c, 16. Nhãn của 002 xem validation-report của 002.
- (Thanh lọc trang sản phẩm công khai thuộc 002, xem validation-report của 002.)
- `npm test` 172/172, `npm run build` đạt. Danh sách chênh lệch Figma ↔ code đã gửi owner để cập nhật Figma.

## 41. Rà soát spec–code–Figma: cảnh báo phạm vi, khôi phục lệnh tạo, mã voucher, 2026-11-03

- T079 (clarification 2026-10-26, Edge Cases): `getPromotionProgram` của chương trình sản phẩm có `targetCheck` (CHECKED/UNAVAILABLE) và `targetWarnings[{dimension, targetKey, state}]` với state DELETED (đã xóa mềm/không còn), NOT_PUBLIC (chưa công khai/đang ẩn/danh mục ngừng), NOT_ON_SALE (công khai nhưng không size nào đang bán). `PromotionTargetWarningService` đọc fact qua `PromotionTargetPort` (adapter 002) ngoài transaction loyalty và chỉ ở GET chi tiết: nguồn sản phẩm lỗi thì chi tiết vẫn trả với UNAVAILABLE; phản hồi lệnh ghi không có hai trường này. Chương trình không bị tạm dừng hay đổi phạm vi. Contract: `Program` thêm hai trường tùy chọn, schema mới `TargetWarning` (35 schema). Frontend `ProgramDetailPage` hiện khối cảnh báo (tên sản phẩm nếu đọc được, nếu không "Sản phẩm #id") hoặc thông báo chưa kiểm tra được kèm Thử lại.
- T080 (US1.8, FR-007): `ProgramCreatePage` giữ key + body lệnh tạo chưa biết kết quả trong sessionStorage (`lp.pendingCreate`); sau tải lại hiện "Gửi lại đúng yêu cầu đó" (cùng Idempotency-Key, backend replay, không tạo chương trình thứ hai) hoặc "Bỏ qua". 006 không có endpoint receipt nên dùng replay; giảm tự động không có mã nên trước đây có thể bị tạo trùng.
- Spec: thêm Clarification "Session 2026-11-03" ghi quyết định mã voucher do hệ thống sinh ("ML" + 8 ký tự, "Sinh mã khác", tự sinh lại khi trùng), sửa US1.1, US1.4 (kiểm ở mức API) và FR-006.
- Mục 39–40: sửa ngày (ghi nhầm 2026-11-04) và nhãn theo đúng code; bỏ phần thuộc 002.
- Kiểm tra: frontend 006 30/30 (thêm 4 test), toàn bộ frontend 181/184 (3 test của OTA và 002 lỗi lúc máy đang chạy Maven song song; chạy lại riêng hai file đó 40/40 đạt), `npm run build` đạt. Backend MySQL 8.4, database trống: `PromotionTargetWarningIT` 1/1 (adapter 002 thật: sản phẩm công khai không cảnh báo, nháp NOT_PUBLIC, đã xóa DELETED), `PromotionManagementContractIT` 13/13, `PromotionCreateContractIT` 11/11, `LoyaltyApiContractIT` 8/8, `SavedVoucherContractIT` 7/7, `PromotionUsageIT` 4/4, `LoyaltySecurityIT` 11/11 (55/55). Hai contract IT so chi tiết với phản hồi tạo được sửa để bỏ qua hai trường chỉ có ở chi tiết; test đếm schema 34 → 35. Chưa chạy lại toàn bộ 006 và chưa kiểm trên trình duyệt với phiên Manager thật.

## 42. Rà soát task và hành trình 006 với phiên thật, 2026-11-03

**Rà soát:**
- `tasks.md`: chỉ còn **T055** chưa tick. Trên code mới nhất (develop `efa3c78`), trang checkout FE-08 chưa nhúng `BenefitSelector`, và `BenefitPreviewView` (`readyringsales/dto/CheckoutDtos.java`) chưa có `maxPoints`. FE-03 đã có cả hai (T061 đã đóng).
- Spec, plan, data-model, quickstart, contract không còn chỗ chưa chốt. Code 006 không có TODO/FIXME.

**Hành trình trên Chrome, đăng nhập Firebase thật (frontend Vite local, backend local nhánh `khuong`, MySQL 8.4):**

Với manager@gmail.com:
1. Tạo voucher: mã do hệ thống sinh `MLP34YJ4PK`, giảm 10% tối đa 50.000 ₫, 100 lượt, 1 lượt/Member, phạm vi sản phẩm #6 chọn qua `ProductTargetPicker`. Tạo xong chuyển sang chi tiết #4: điều khoản đúng, lượt dùng 0/100, không có cảnh báo phạm vi (sản phẩm đang công khai). **ĐẠT**
2. Tạm dừng (có hộp xác nhận): `GET /api/v1/promotions` không còn voucher. Mở lại: voucher xuất hiện lại. **ĐẠT**
3. Chính sách điểm: nhập 150% → "Phần trăm từ lớn hơn 0 đến 100…", không lưu. Đổi điểm tối thiểu 10 → 20 lưu được (phiên bản 3), trả về 10 (phiên bản 4). **ĐẠT**

Với member@gmail.com:
4. `/promotions` hiện voucher; "Lưu vào Kho Voucher" → "Đã lưu."; `/me/saved-vouchers` hiện voucher kèm "Đã lưu lúc …". **ĐẠT**
5. `/me/loyalty`: số dư 0/0/0, quy tắc theo chính sách phiên bản 4 (tối thiểu 10 điểm, tối đa 10%), lịch sử trống có thông báo riêng. **ĐẠT**
6. Member mở `/promotion-management/programs` → 403 "Tài khoản của bạn không có quyền thực hiện thao tác này." kèm mã tra cứu. **ĐẠT**

**Lỗi tìm thấy:**
- Đã sửa: trang Chính sách điểm hiện mã `FLOOR`. Nay hiện "Làm tròn xuống (bỏ phần lẻ)" / "Round down (drop fractions)" (`policy.rounding.FLOOR`). Frontend 006 30/30, kiểm lại trên trình duyệt.
- Đã sửa (owner đồng ý): trên thẻ ưu đãi công khai, trang chi tiết ưu đãi và Kho Voucher, đối tượng hiện ID thô ("Mã sản phẩm: 6"). Nay `usePublicTargetLabels` đọc API sản phẩm công khai của 002 (`GET /api/v1/products/{id}`, `GET /api/v1/products`, không gửi bearer) để hiện tên sản phẩm, hoặc "tên · size N". Sản phẩm ẩn/xóa không có trong catalogue công khai nên vẫn hiện ID. Nhãn đổi thành "Sản phẩm" / "Size" (en "Products" / "Sizes"). Trang quản trị giữ cách cũ (API quản trị, "tên (#id)"). Thêm 1 test (tên lấy từ catalogue công khai, không có Authorization, ID không tìm thấy giữ nguyên). Frontend 006 31/31, build đạt, kiểm trên Chrome với member@gmail.com: "Sản phẩm: Nhẫn kiểm thử hành trình 1103" ở cả 3 trang.

**Kết luận:** phần quản trị và Member của T072/T078 nay đã chạy với phiên thật. Còn mở: T055 (FE-08).

**Chạy lại toàn bộ backend 006 (2026-11-03, sau T079/T080 và các sửa frontend mục 42):** MySQL 8.4, database trống. `features.loyaltypromotion.**` + `ModulithArchitectureTests` + `WorkshopSellingLocationAdapterTest`: **276/276 đạt**, 0 lỗi, 0 bỏ qua.

## 43. T055 sau develop `38c8427` (FE-08 thêm trang giỏ và checkout), 2026-11-03

- FE-08 (Bùi Trọng Thịnh, commit `5b20812`) thêm `/member/cart`, `/member/checkout`, `/member/orders` và `RetailBenefitPanel` riêng. Panel này **không nhúng** `BenefitSelector`, nhưng vẫn dùng dữ liệu FE-06: Kho voucher, `loyalty-accounts/current`, `ready-ring-benefit-previews`.
- `BenefitPreviewView` vẫn chưa có `maxPoints`. Panel tự tính `maxPoints = min(availablePoints, floor(merchandiseSubtotal × maxRedeemPercent / 100 / redeemPointValue))`, lệch với `LoyaltyCalculator.pointsLimit` ở 3 chỗ:
  1. Tính trên tiền hàng gốc thay vì `netBeforePoints` (sau ưu đãi chương trình).
  2. Không chặn khi số điểm tối đa nhỏ hơn `minRedeemPoints`.
  3. Không đưa về 0 khi chương trình có `allowPoints = false`.
  Hệ quả: khách có thể chọn số điểm mà backend từ chối (`POINTS_LIMIT_CHANGED` / `POINTS_USE_NOT_ALLOWED`).
- **Quyết định của owner 006 (Đặng Thị Khương, 2026-11-03):** chấp nhận FE-08 dùng giao diện riêng thay cho nhúng `BenefitSelector`. **T055 chỉ tick sau khi FE-08 sửa `maxPoints`**, theo một trong hai cách:
  - `BenefitPreviewView` trả `maxPoints`/`pointsRedeemable` từ `LoyaltyCalculator.pointsLimit` (đề xuất);
  - frontend tính đúng cả 3 điểm trên.
  Khi FE-08 sửa xong: chạy lại hành trình checkout bán lẻ có voucher và điểm, rồi tick T055.
- Đã gửi Thịnh nội dung cần sửa.

## 44. T055: FE-08 đã sửa `maxPoints` (nhánh `thinh` `5185994`), 2026-11-03

- **Backend FE-08:** `BenefitPreviewView` thêm `maxPoints`, lấy từ `result.maxPoints()` của báo giá FE-06. `RetailCheckoutQuotePreviewService` từ chối kết quả thiếu hoặc âm `maxPoints`, và trả `maxPoints` cả khi `eligible = false`.
  - Phía 006, `RetailQuote.Result.maxPoints` = `LoyaltyCalculator.pointsLimit(policy, netBeforePoints, available, combinable).maxPoints()`, tức là tính trên tiền **sau ưu đãi chương trình** và bằng 0 khi chương trình không cho dùng điểm. Hai lệch (1) và (3) của mục 43 đã hết.
- **Frontend FE-08:** `RetailBenefitPanel` bỏ phần tự tính, dùng `quote.maxPoints`. Chỉ nhận giá trị khi báo giá trùng lựa chọn voucher hiện tại; chưa tính lại thì nút gạt điểm bị khóa, kèm dòng "Tính lại ưu đãi để xem điểm tối đa". Mức tối đa 0 thì không bật được. Đổi voucher thì đưa điểm về 0.
- **Lệch (2), dưới mức tối thiểu:** nếu `maxPoints` nhỏ hơn `minRedeemPoints` (ví dụ 9 so với 10), nút gạt vẫn bật được. Khi đó báo giá trả `eligible = false` với lý do "Points must be between 10 and 9.", panel hiện lý do và khóa "Tạo đơn", nên không thể tạo đơn sai. Đây chỉ là chỗ cải thiện trải nghiệm: muốn khóa sẵn nút gạt thì `BenefitPreviewView` cần trả thêm `minRedeemPoints` hoặc `pointsRedeemable`. Không chặn T055.
- **Kiểm chứng trên worktree tạm `origin/thinh` (MySQL 8.4, database trống):**
  - Backend: `RetailCheckoutQuotePreviewServiceTest` 5, `RetailCheckoutQuoteTest` 2, `RetailCheckoutQuoteValidatorTest` 4, `LoyaltyRetailQuoteTest` 14, `LoyaltyRetailCheckoutIT` 8, `LoyaltyRetailSourceIntegrationIT` 10, `ModulithArchitectureTests` 5 → **48/48 đạt**.
  - Frontend: `readyringsales` (gồm `RetailBenefitPanel.test.jsx` 4) + 006 + 002 → **68/68 đạt**.
- **Chưa chạy:**
  - Hành trình checkout bán lẻ trên trình duyệt: database local chưa có chi nhánh đang hoạt động (003.2), nên không thêm được vào giỏ.
  - Commit `5185994` mới nằm trên `origin/thinh`, chưa có trên `develop`.

## 45. Đóng T055 trên develop `4fdae05`, 2026-11-03

- `5185994` (dùng `maxPoints` từ báo giá FE-06) và `3c5608a` (thêm `minRedeemPoints`) của FE-08 đã vào develop qua `4fdae05`. Develop không đổi file nào của 002/006 so với `38c8427`.
- Cả 3 lệch của mục 43 đã hết:
  1. `maxPoints` tính trên tiền sau ưu đãi chương trình (`LoyaltyCalculator.pointsLimit`).
  2. `BenefitPreviewView.minRedeemPoints`: khi `maxPoints` nhỏ hơn mức tối thiểu, `RetailBenefitPanel` khóa nút gạt và hiện "Cần tối thiểu N điểm để sử dụng".
  3. Chương trình không cho dùng điểm thì `maxPoints` = 0, nút gạt bị khóa.
- Kiểm chứng trên worktree tạm của `origin/develop` (MySQL 8.4, database trống):
  - Backend: `RetailCheckoutQuotePreviewServiceTest` 5, `RetailCheckoutQuoteTest` 2, `RetailCheckoutQuoteValidatorTest` 4, `LoyaltyRetailQuoteTest` 14, `LoyaltyRetailCheckoutIT` 8, `LoyaltyRetailSourceIntegrationIT` 10, `ModulithArchitectureTests` 5 → **48/48 đạt**.
  - Frontend: `readyringsales` + 006 + 002 → **88/88 đạt**.
- **T055 tick** theo quyết định của owner 006: FE-08 dùng giao diện riêng, dữ liệu và giới hạn điểm lấy từ FE-06.
- Còn lại, không phải task 006: hành trình checkout bán lẻ trên trình duyệt cần chi nhánh đang hoạt động (003.2) để thêm được vào giỏ.
- 006 nay **80/80 task đã tick**.

## 46. Rà soát hoàn thành 006, 2026-11-04

**Tài liệu:**
- `tasks.md`: **80/80** task đã tick (T001–T003 ghi `[X]`, T004–T080 ghi `[x]`); bảng tổng T001–T080 = 80.
- Spec, plan, data-model, quickstart, contract: không còn NEEDS CLARIFICATION/TBD/TODO.
- Report-3 (`04-ii-use-case-specifications/06-loyalty-and-promotion-management`) khớp spec ở các quyết định chính: mã voucher do hệ thống sinh ("ML" + 8 ký tự, BR-46-02); mã, loại và phạm vi không đổi sau tạo (FR-006, contract `updatePromotionProgram` "không đổi code/kind/scope", BR-45-03, BR-46-04); hạn mức không giảm dưới đã dùng + đang giữ (FR-009, BR-46-04).
- Code `features/loyaltypromotion` (backend) và `features/loyalty-promotion` (frontend): không có TODO/FIXME. Không có thay đổi code 006 sau `aa322f1`.

**Kiểm tra tự động (nhánh `khuong`, 2026-11-04):**
- Backend: `.\mvnw.cmd -o test "-Dtest=edu.fpt.sep490_g22.ppswbs_backend.features.loyaltypromotion.**.*,ModulithArchitectureTests"`, MySQL 8.4, database trống `ppswbs_loyalty_1104` → **258/258 đạt**, 0 lỗi, 0 bỏ qua (mục 42 đếm 276 vì chạy kèm `WorkshopSellingLocationAdapterTest` và test khác ngoài gói 006).
- Frontend: `npx vitest run src/features/loyalty-promotion` → **31/31 đạt**.

**Kiểm thử thực tế:** owner 006 (Đặng Thị Khương) đã thử phần quản lý voucher trên trình duyệt với backend local và phiên Manager thật ngày 2026-11-04 và xác nhận không có lỗi. Màn "Sửa chương trình" khóa loại, phạm vi, mã và đối tượng áp dụng đúng theo FR-006/contract.

**Còn mở, không phải task 006** (cần bằng chứng trên trình duyệt trước khi nghiệm thu hành trình liên feature):
1. Đặt nhẫn có voucher + điểm: giỏ → checkout → đơn (FE-08). Database local đã có chi nhánh hoạt động; phải dùng tài khoản Member (tài khoản Staff/Manager bị `RetailAuthorization` từ chối; lỗi đó hiện trả 500 thay vì 403 do `AccountExceptionHandler` của 001 bắt trước `RetailExceptionHandler` của 008 — đã ghi ở validation-report 002).
2. Đặt workshop có voucher + điểm (FE-03, `BenefitSelector`).
3. Tích điểm sau khi đơn/booking được xác nhận thanh toán (VNPay đang tắt ở local; cần cách xác nhận thanh toán của 008/003).
4. Hủy hợp lệ đơn/booking và kiểm tra trả lại lượt voucher và điểm (`restoreCancelledWorkshopBenefits`, hoàn bán lẻ).

## 47. Đối chiếu Figma lần 2 và sửa frontend, 2026-11-04

- Nguồn Figma: ảnh xuất frame 006 trong `test-data/figma/` (2026-11-02; frame đã được dời sang page "04 · Manager"/"02 · Member", nội dung giữ nguyên). Figma MCP hết lượt cho ghế View nên không đọc trực tiếp.
- So màn thật (Chrome, backend local) với 006-10, 11, 12, 13, 14, 15. Đã sửa phía frontend (chỉ `ui/`, không đổi API):
  - Thời gian hiện ngày trước giờ như Figma ("3 thg 11, 2026, 16:00"): `useDateTime` trong `ui/display.jsx`, dùng cho mọi màn 006 (bộ định dạng dùng chung của app giữ nguyên cho feature khác).
  - Dòng mức giảm ở chi tiết ưu đãi và chi tiết chương trình: bỏ `<strong>` lồng trong đoạn đã đậm (ra 900, vỡ dấu tiếng Việt), nay 600, 17px.
  - Chi tiết chương trình (12): nhãn phạm vi chuyển sang phải cạnh trạng thái; hàng đối tượng áp dụng chiếm cả hàng để "Tổng số lượt" và "Số lượt mỗi Member" cùng hàng; giãn dòng "Phiên bản…".
  - Thanh lọc: danh sách chương trình (10) hai ô cạnh nhau bên trái; ưu đãi công khai (14) bỏ thẻ trắng, "Kho Voucher" ngay cạnh ô chọn. Nhãn phạm vi trên chi tiết công khai 12px.
- Kiểm tra: frontend 006 + 002 `npx vitest run` 89/89 (sửa 1 test theo định dạng thời gian mới). Trên Chrome đo computed style: trang `/promotions` và `/promotions/4` đúng như trên. Màn Manager (10, 12) chưa xem lại trên trình duyệt sau khi sửa: phiên Chrome lúc kiểm tra không còn là Manager (trang chi tiết chương trình trả 403).
- Figma cũ hơn code (cần cập nhật Figma, không sửa code): 13 ghi "FLOOR" (code: "Làm tròn xuống (bỏ phần lẻ)"); 14/15 ghi "Mã sản phẩm 42" (code: "Sản phẩm" + tên, mục 42); chưa có frame cảnh báo phạm vi ở chi tiết chương trình; đường dẫn trên cùng của chi tiết/tạo chương trình khác chữ.
- Chưa so: màn Member 16/17 (cần phiên Member), BenefitSelector 18 (trong trang FE-03), trạng thái phụ.

## 48. T081: mã lý do cho xem trước ưu đãi (speckit-converge F1), 2026-11-05

- **Thay đổi backend:** thêm `facade/BenefitReasonCode` (18 mã, mỗi mã giữ câu tiếng Anh cũ làm mẫu) và `facade/BenefitReason{code, params}`. `RetailQuote`, `WorkshopBenefitEvaluator` và `LoyaltyQuoteService.unavailableReason` trả lý do dạng mã; `RetailQuote.Result.reasons()` và `BenefitPreview.reasons` vẫn là chuỗi tiếng Anh như trước. `BenefitPreview` thêm trường cuối `reasonDetails` (cùng thứ tự với `reasons`) và giữ constructor cũ 18 tham số, nên code và test double của FE-03/FE-08 không phải sửa. Ở chế độ strict (accept), thông báo lỗi giữ nguyên chữ.
- **Thay đổi frontend:** `BenefitSelector` dịch `quote.reasonDetails` theo `reason.<CODE>` trong `ui/messages.js` (vi/en, số được nhóm chữ số). Nếu không có `reasonDetails` hoặc gặp mã chưa biết thì hiện chuỗi `reasons` như cũ.
- **Contract:** `contracts/interfaces.md` ghi `reasonDetails` ở dòng `previewBenefits`.
- **Kiểm tra:**
  - Backend: `.\mvnw.cmd -o test -Dtest=LoyaltyRetailQuoteTest,LoyaltyWorkshopQuoteTest,LoyaltyCalculationTest,RetailCheckoutQuotePreviewServiceTest,MemberQuoteBookingAcceptanceServiceTest,WorkshopBookingQuoteExpiryTest`. Kết quả **60/60 đạt**: 006 có 15 + 13 + 21, gồm test mới `reasonsCarryAStableCodeAndParametersBesideTheEnglishText`; FE-08 5; FE-03 5 + 1.
  - Frontend: `npx vitest run src/features/loyalty-promotion` cho **32/32 đạt**, gồm test mới hiện lý do theo vi/en và lùi về chuỗi khi gặp mã lạ.
- **Chưa chạy:** bộ IT MySQL của 006. Không có thay đổi schema hay luồng ghi; các IT chỉ kiểm `reasons()` rỗng hoặc không rỗng, ý nghĩa đó không đổi. Chưa kiểm trên trình duyệt.
- **Bàn giao cho owner:** người dùng chỉ thấy lý do tiếng Việt khi quote của owner chuyển tiếp `reasonDetails`. FE-03 cần thêm trường này vào `WorkshopBookingQuoteResponse`. FE-08 hiện dùng `RetailBenefitPanel` riêng nên cần tự dịch theo mã. Phần này thuộc file của owner, 006 không sửa.

## 49. Kiểm thử cuối trên màn thật trước khi gộp, 2026-11-05

Môi trường: nhánh `khuong` (`c17573a` cùng T081 chưa commit), backend và frontend chạy local, `ppswbs_dev`, Firebase thật. Backend chạy với `--spring.flyway.validate-on-migrate=false` vì `V80` của FE-08/003 lệch checksum; xem validation-report 002 cùng ngày.

- **Manager, đều đạt:**
  - Voucher sản phẩm #8 (`MLY9PDKM2K`):
    - Lỗi phần trăm 101, lỗi thời gian kết thúc trước bắt đầu, lỗi chưa chọn đối tượng đều hiện đúng; dữ liệu đã nhập được giữ.
    - Tích "cả sản phẩm" thì các ô size bị khóa.
    - Form sửa không có ô mã và phạm vi.
    - Bấm Hủy ở hộp tạm dừng thì không đổi gì; tạm dừng rồi mở lại vẫn giữ 0/100.
  - Giảm tự động #9: phạm vi tự khóa ở Sản phẩm, không có ô mã/lượt, luôn cho dùng điểm.
  - Voucher workshop #10 (`MLNYM4XMTN`): cho gói 2, chi nhánh 1.
  - Chính sách điểm:
    - 101% bị chặn.
    - Hai tab cùng sửa: tab sau nhận 409, giá trị đang nhập được giữ, "Tải bản mới nhất" hiện phiên bản 6.
    - Đã đưa về 10% (phiên bản 7).
  - Manager mở `/me/loyalty` thì bị 403.
- **Member, đều đạt:**
  - F1–F3: thẻ công khai hiện đủ; lưu #8 và #10 vào Kho, cả hai hiện "Dùng được".
  - F5: My Loyalty hiện 0/0/0 theo chính sách phiên bản 7.
  - F6: Member vào trang quản lý ưu đãi thì bị 403.
- **Đặt workshop gói 2 (`BenefitSelector` trong màn của FE-03):**
  - Mã sai thì có lý do. Mã ` mlnym4xmtn ` (chữ thường, có khoảng trắng) vẫn nhận: giảm 100.000 ₫, sau ưu đãi 700.000 ₫, cọc 350.000 ₫, còn lại 350.000 ₫.
  - Nhập 20 điểm khi ví 0 điểm thì bị chặn; ô xác nhận và nút Xác nhận đều khóa.
  - Đặt thật BK-7E8F261D56834356835E: `AcceptedBenefit` ở trạng thái `HELD`, `held_count` của #10 = 1.
  - Đặt lần hai với cùng mã thì bị từ chối vì hết lượt mỗi Member.
  - Hết hạn giữ chỗ lúc 11:30:12 UTC: `RELEASED`/`INELIGIBLE` lúc 11:30:14; bộ đếm về 0, voucher vẫn còn trong Kho (US7.1).
- **Lỗi tìm thấy và đã sửa:**
  - **Hiện tượng:** thẻ voucher workshop ở `/promotions`, Kho Voucher và chi tiết hiện mã thô "Mã gói workshop 2 / Mã chi nhánh 1".
  - **Sửa:**
    - `useTargetLabels` đọc tên gói qua `GET /api/v1/workshop-packages/{id}` và tên chi nhánh qua `GET /api/v1/product-selling-locations`. Cả hai đọc không cần đăng nhập; mã chi nhánh của voucher chính là `workshop_locations.id`.
    - `Terms` hiện "Gói workshop: <tên>" và "Chi nhánh: <tên>"; nếu không đọc được tên thì hiện "Gói #id" / "Chi nhánh #id".
    - Form tạo vẫn ghi "Mã gói workshop".
    - Trang chi tiết Manager cũng đọc tên cho chương trình workshop.
  - **Test:** thêm 1 test frontend. Frontend 006 33/33, toàn bộ 282/282, build đạt.
  - **Trên màn thật (Member):** `/promotions` và Kho Voucher hiện "Workshop nhẫn bạc thử hành trình 1104" và "Mland Hà Nội – Hoàn Kiếm".
- **Ghi nhận cho owner khác (chưa sửa, ngoài phạm vi 006):**
  - FE-03:
    - `GET /api/v1/workshop-packages` và `GET /api/v1/workshop-packages/2/sessions` trả 500, nên trang `/workshops` lỗi.
    - Quote của FE-03 chưa chuyển tiếp `reasonDetails` (T081), nên lý do vẫn hiện tiếng Anh, ví dụ "Points must be between 10 and 0.".
    - Màn đặt chỗ chưa truyền voucher đã lưu vào `BenefitSelector`.
    - Màn đặt chỗ hiện chi nhánh "MLAND Quận 1 / Thủ Đức", tên này không có trong `workshop_locations`.
  - FE-08/003: `V80` lỗi trên database trống và lệch checksum.
- **Chưa chạy:**
  - F4: Manager tạm dừng rồi Member xem lại trong Kho (cần đổi phiên).
  - Phiên Staff.
  - Checkout bán lẻ, thanh toán đặt cọc và tích điểm.

## 50. Voucher sản phẩm theo chi nhánh, ưu đãi trên trang sản phẩm công khai, rà soát 002 ↔ 006, 2026-11-10

- **Phạm vi:** Session 2026-11-09 (T083–T087, phương án B), Session 2026-11-10 (T089, FR-042, US3.7), đóng T082. Không thêm migration (`dimension`/`targetKey` đã nhận BRANCH).
- **Chạy ngày 2026-11-10 (nhánh `khuong`, chưa commit):**
  - Backend unit: `PromotionBranchTargetParsingTest` 3/3, `LoyaltyEntityRulesTests` 23/23, `LoyaltyProductTargetAdapterBranchTest` 3/3, `LoyaltyRetailQuoteTest` 19/19 (gồm 4 test chi nhánh US4.11: giỏ A+B, chỉ B, `locationId` null, voucher không giới hạn, giảm tự động).
  - Frontend: 002 + 006 + landing 155/155; toàn bộ frontend 525/525; `npm run build` đạt.
- **Rà soát 002 ↔ 006, đã sửa:**
  - OpenAPI `TargetWarning`: `dimension` thêm `BRANCH`, `state` thêm `BRANCH_INACTIVE` cho khớp `PromotionTargetWarningService` và màn chi tiết chương trình (số schema giữ 35).
  - 002 `contracts/interfaces.md` mục PromotionTargetPort: adapter nhận cả BRANCH qua `SellingLocationPort`.
  - 002 spec (Phụ thuộc US10): điều kiện chi nhánh cho voucher sản phẩm đã triển khai ở 006, không còn là đề xuất.
  - T082: FE-03 dùng `WorkshopBenefitPanel.jsx` riêng (commit `46e72c0`), không file nào import `features/loyaltypromotion/checkout/BenefitSelector.jsx` → đã xóa file tạm. Mục 38 ("FE-03 vẫn import …") là trạng thái cũ.
- **Chưa chạy:** IT MySQL (`LoyaltyApiContractIT`, `PromotionTargetWarningIT` với chi nhánh thật), trình duyệt với phiên Manager tạo voucher giới hạn chi nhánh.
- **Chờ owner khác:**
  - FE-08 (T088, D-009): `RetailCheckoutQuotePreviewService` và `RetailCheckoutAcceptanceService` vẫn tạo `SourceLine` không có `locationId`, nên voucher giới hạn chi nhánh hiện luôn bị từ chối với `BRANCH_NOT_COVERED`; voucher không giới hạn chi nhánh và giảm tự động không bị ảnh hưởng. Cùng nhóm với T124 của 002. Kiểm lại trên develop `235eadd` (FE-08 chuyển giỏ/checkout sang chi nhánh, 2026-11-10): vẫn dùng constructor `SourceLine` cũ, dù dòng báo giá đã có chi nhánh (`branch.getLocationId()`) — FE-08 chỉ cần truyền giá trị này. Ghép thử nhánh làm việc lên develop: không xung đột; test 006 + `ModulithArchitectureTests` đạt.

## 51. Contract chi nhánh cho FE-08 (T088, D-009), 2026-11-10

- **Phạm vi:** owner FE-08 (Bùi Trọng Thịnh) đề nghị mở contract ưu đãi theo chi nhánh sau khi chuyển checkout sang tồn kho theo chi nhánh (develop `235eadd`). Code `SourceLine.locationId` (nullable, giữ constructor 4 tham số) và `BenefitPreview.eligibleLineIndexes` (giữ constructor cũ) đã có từ T085; phiên này thêm IT qua facade và tài liệu cách dùng (contracts/interfaces.md "Cách FE-08 dùng voucher theo chi nhánh"), ghi đồng ý vào spec D-009. Không sửa code `readyringsales`.
- **Chạy ngày 2026-11-10 (nhánh `khuong`, chưa commit):** `.\mvnw.cmd -o test "-Dtest=LoyaltyBranchVoucherFacadeIT,LoyaltyRetailQuoteTest,LoyaltyMySqlConcurrencyIT,ModulithArchitectureTests"`, MySQL 8.4, database test `ppswbs_loyalty_1104` → **41/41 đạt** (`LoyaltyBranchVoucherFacadeIT` 6, `LoyaltyMySqlConcurrencyIT` 11, `LoyaltyRetailQuoteTest` 19, `ModulithArchitectureTests` 5).
  - `LoyaltyBranchVoucherFacadeIT` (mới): preview chỉ giảm dòng thêm ở chi nhánh của voucher và trả đúng chỉ số; không dòng nào ở chi nhánh hoặc `locationId` null (constructor cũ) → `BRANCH_NOT_COVERED`; voucher không giới hạn bỏ qua `locationId` và digest giống hệt có/không `locationId`; accept giữ voucher khi dòng như preview; dòng đổi chi nhánh sau preview → `QUOTE_CHANGED`, không giữ gì; accept không dòng nào ở chi nhánh → bị từ chối, không giữ gì.
- **Môi trường, ngoài phạm vi 006 (chưa sửa):**
  - Hai migration cùng version 109: `V109__catalogue_variant_branch_stock.sql` (002, `fa43546`) và `V109__workshop_ring_design_configuration.sql` (FE-012, `ac08bc7`) → mọi `@SpringBootTest` với Flyway lỗi "Found more than one migration with version 109". Lần chạy này dùng bản sao migration ngoài repo, đổi bản workshop thành `V109_1`, qua `SPRING_FLYWAY_LOCATIONS`, cùng `SPRING_FLYWAY_OUT_OF_ORDER=true` vì database test thiếu V79.1.
  - Database trống: `V80__align_retail_grouped_checkout_reference_types.sql` (FE-08) lỗi `Can't DROP 'fk_retail_checkout_holds_checkout'`, nên không chạy được trên database mới.
- **Chờ FE-08:** truyền `locationId` của dòng giỏ vào `SourceLine` ở `RetailCheckoutQuotePreviewService`/`RetailCheckoutAcceptanceService` và phân bổ `programDiscount` theo `eligibleLineIndexes`.

## 52. Rà soát spec ↔ code, sửa và kiểm thử (T090–T097), 2026-11-10

- **Phạm vi:** rà soát toàn bộ 006 (spec, plan, tasks, contracts, OpenAPI, data-model ↔ backend `features/loyaltypromotion`, frontend `src/features/loyalty-promotion`). Không lỗi mức Cao. Đặng Thị Khương duyệt các đề xuất: M1 lỗi validation tự mất; M2 size đích không còn công khai; M3 audit yêu cầu ghi bị từ chối (phương án B); L1 chỉ lưu voucher công khai; L2 trạng thái hết lượt (phương án A); L3 thứ tự giảm tự động bằng nhau trên trang sản phẩm; L4 accept đọc giảm tự động bằng khóa chia sẻ; L5 câu chi nhánh của FR-002; L6 một lý do khi điểm tối đa dưới mức tối thiểu. Ranh giới frontend đạt (006 không import feature khác; `domain/` không React/HTTP; `ui/` không `fetch`). speckit-converge: không còn khoảng trống ngoài Phase 15, không thêm phase Convergence.
- **Test tự động (nhánh `khuong`, chưa commit):**
  - Frontend `npx vitest run src/features/loyalty-promotion src/features/product-management`: **150/150**, chạy lặp 3 lần không có test chập chờn; `npm run build` đạt.
  - Backend unit loyaltypromotion `*Test`/`*Tests` + `ModulithArchitectureTests`: **121/121**.
  - IT MySQL 8.4.13 trên bản sao `ppswbs_dev` → `ppswbs_it_006` (SHOW CREATE TABLE + INSERT … SELECT, FOREIGN_KEY_CHECKS=0; migration chép ra ngoài repo, bản 012 đổi thành `V110__…`, `SPRING_FLYWAY_LOCATIONS`, `SPRING_FLYWAY_OUT_OF_ORDER=true`): toàn bộ `loyaltypromotion.**.*IT` **177/177** sau khi sửa hai helper test của 006 chưa theo kịp (lần đầu 168/177): `LoyaltyRetailCheckoutIT` dùng chi nhánh cứng 1 trong khi 002 US10/FE-08 bắt dòng giỏ phải ở chi nhánh bán size → dùng `CatalogueFlowFixture.testBranch()`; `LoyaltyMySqlMigrationIT` giả định chính sách hiện hành là bản seed (dev đã ở revision 7) → đọc bản seed theo `revision_no = 1`. Chạy lại sau sửa quy ước người gửi của audit: `PromotionManagementContractIT`, `SavedVoucherContractIT`, `LoyaltyApiContractIT`, `LoyaltyExceptionHandlerTests` **35/35**. Đã xóa `ppswbs_it_006` sau mỗi lần chạy.
  - Khi sao chép: bảng FE-08 `retail_checkout_quotes` trên dev có dòng vi phạm `chk_retail_quote_expiry`; bản sao để constraint đó NOT ENFORCED. Không thuộc 006, chưa sửa.
- **Màn thật** (backend `--spring.flyway.enabled=false --server.port=8081 --app.cors.allowed-origins=http://localhost:5174` trên `ppswbs_dev`, frontend 5174; cổng 8080/5173 đang do phiên khác dùng; `flyway_schema_history` của dev đã có V10–V12 của 006 và V109 của 002; đăng nhập Firebase thật do owner làm):
  - Công khai: `GET /api/v1/promotions` 200 (7 chương trình), chi tiết không có → 404, `scope=OTHER` → 400, API riêng tư không bearer → 401. `/promotions`, `/products`, chi tiết `/products/1` và trang chủ: giảm tự động trừ vào giá (2.020.000 → 1.920.000, trần 100.000), voucher chỉ là nhãn; hai giảm tự động 20% bằng nhau hiện chương trình tạo trước ("fdsds", L3).
  - Manager: bấm Tạo khi trống → lỗi; gõ tên → lỗi tên mất ngay (M1). Tạo `[TEST-006] Voucher chi nhánh` (id 128, chi nhánh Hoàn Kiếm, sản phẩm #1, 10% tối đa 50.000, 2 lượt) → 201. Sửa → 200; hai tab cùng sửa → tab sau 409 `STALE_VERSION`, giữ nội dung, "Tải bản mới nhất" rồi lưu → 200. Tạm dừng → public 404; mở lại → cùng mã. Chính sách điểm: 150% bị chặn trên form, không gửi request; sửa đúng → lỗi mất; không lưu (tránh đổi chính sách thật). Audit dev: `request.refused` `STALE_VERSION` cho PATCH 128, không chứa tên đã gõ, `command_id` NULL.
  - Staff: `/promotion-management/*` đưa về trang chủ; gọi thẳng API (danh sách, chi tiết, PATCH, pause, tạo, đổi chính sách với đúng giá trị hiện có, lưu voucher, ví điểm) → 403 `ACCESS_DENIED`; 5 yêu cầu ghi có audit `request.refused` (`account:6`), GET không audit. Dữ liệu chương trình/chính sách không đổi. 006 không cấp quyền Staff nên không gán chi nhánh (Staff #6 đã có sẵn 1 chi nhánh, Staff #2 chưa có).
  - Member: lưu voucher 128 → 200 "Đã lưu.", lưu lặp → 200; lưu voucher không công khai #1/#2/#3/#9 → 404 (L1); #8 đã lưu từ 05/11 → 200, `saved_at` giữ nguyên, kho hiện "Không còn sản phẩm/gói áp dụng"; PATCH chương trình → 403, audit `member:8`. Kho Voucher, My Loyalty (0 điểm, quy tắc) hiển thị đúng. Xem trước checkout FE-08 (owner cho bỏ dòng hết hàng SP000014-S12 khỏi giỏ Member vì FE-08 trả 409 cho cả giỏ): voucher không giới hạn ` mljv4zw36a ` → giảm 200.000 (chỉ dòng #1 2.020.000, 10% chặn trần); AUTO → 100.000; voucher chi nhánh 128 → `BRANCH_NOT_COVERED` (FE-08 chưa truyền `locationId`); mã sai → "not found"; mã workshop → "for workshop bookings"; 10 điểm khi ví 0 → một lý do `POINTS_BELOW_MINIMUM` (L6). Không đặt đơn.
  - Lỗi giao diện phát hiện khi test và đã sửa kèm test (T097): chọn chế độ chi nhánh làm mất lỗi "Chọn ít nhất một sản phẩm…"; thông báo thành công cũ đứng cạnh lỗi 409 mới; người gửi trong audit từ chối khác quy ước của lệnh thành công (`account:5` so với `5`).
- **Dữ liệu `ppswbs_dev` sau test:** checksum không đổi ở `loyalty_registry`, `loyalty_policy`, `loyalty_wallet`, `loyalty_accepted_benefit`, `loyalty_point_ledger`, `account_location_assignments`. Thêm mới: chương trình 128 `[TEST-006]` (đã PAUSED, 006 không có xóa chương trình), các revision/target của nó, dòng lưu voucher 128 của Member #8, audit #239–#258 (append-only). Dòng cũ giữ nguyên (12 chương trình, 13 revision, 6 dòng Member–chương trình). Ngoài 006: đã bỏ dòng SP000014-S12 hết hàng khỏi giỏ Member #8 theo đồng ý của owner (không thêm lại được vì hết hàng); xem trước FE-08 tạo vài báo giá tạm có hạn trong `retail_checkout_quotes`.
- **Chờ feature khác:** FE-08 (D-009) truyền `locationId` của dòng giỏ vào `SourceLine` ở `RetailCheckoutQuotePreviewService.java:83`/`RetailCheckoutAcceptanceService.java:136` và phân bổ theo `eligibleLineIndexes`; khi chuyển, preview dựng dòng theo thứ tự giỏ còn accept theo thứ tự chi nhánh → dòng, nên voucher có BRANCH sẽ ra `QUOTE_CHANGED` nếu hai thứ tự khác nhau. Migration trùng V109 (002/012) và V80 lỗi trên DB trống (FE-08) như mục 51.

## 53. Giỏ workshop nhiều vé cho 003.1 (T098, D-010), 2026-11-12

- **Vấn đề (003.1 báo):** `LoyaltyFacade.previewBenefits` chỉ nhận `WorkshopFact` một gói; giỏ Member nhiều gói không gọi được Loyalty, cờ `inVoucherScope` của allocator 003.1 (T090 của 003.1) không có nguồn. Giỏ Guest không có voucher/điểm là đúng (US5.8).
- **Thay đổi (nhánh `khuong`, chưa commit):** `WorkshopTicketFact` mới, `WorkshopFact.cart(...)`; evaluator xét phạm vi theo vé (gói của vé + mọi phiên của vé), phí tối thiểu/giảm trên tổng vé trong phạm vi, trần một lần cho nhóm, điểm trên cả giỏ sau voucher; `eligibleLineIndexes` = vé trong phạm vi; digest giỏ gắn từng vé. Dạng một gói không đổi hành vi, không đổi digest, `eligibleLineIndexes` vẫn rỗng.
- **Test tự động:**
  - `LoyaltyWorkshopCartQuoteTest`: **10/10** (vé ngoài phạm vi, trần một lần, phí tối thiểu trên phần trong phạm vi, mọi phiên của vé, điểm trên cả giỏ, voucher 100% và vé 0đ, dạng một gói không có chỉ số, trường tổng hợp, đầu vào sai).
  - Unit loyaltypromotion `*Test`/`*Tests` + `Workshop*Test` + `ModulithArchitectureTests`: **258/258** (40 lớp), gồm `LoyaltyWorkshopQuoteTest` 14/14 không đổi.
  - IT `LoyaltyWorkshopFacadeIT` (thêm `aCartDiscountsOnlyInScopeTicketsAndBindsTheTickets`: preview 1.500.000 → giảm 100.000 trên 2 vé trong phạm vi, chỉ số [0, 2], post 1.390.000; đổi giá vé ngoài phạm vi khi accept → `QUOTE_CHANGED`, không giữ điểm; accept đúng giữ 100 điểm): **7/7** trên `ppswbs_dev` (MySQL local, `JDBC_URL`). Lần chạy đầu context không lên vì Flyway `Migration checksum mismatch for migration version 79.1` (V79_1 được đổi thành no-op ở commit `4a65f3a`, không thuộc 006); owner sửa `flyway_schema_history` dòng 79.1 từ `494451259` (bản cũ) sang `-356246711` (bản no-op, khớp "Resolved locally" của Flyway), không đổi bảng/dữ liệu khác, rồi chạy lại đạt.
- **Dữ liệu `ppswbs_dev` sau IT:** thêm chương trình voucher workshop test (mã `WK…`), ví điểm của member ID ngẫu nhiên và accepted benefit `group-…`/`booking-…` do IT tạo; không chạy trên bản sao như mục 52.
- **Chờ feature khác:** 003.1 dựng `WorkshopFact.cart(...)` khi preview/accept giỏ Member, lưu thứ tự vé cùng quote và dùng `eligibleLineIndexes` làm `inVoucherScope` cho allocator.

## 54. Checkout nhiều chi nhánh trả tại quầy của FE-08 (T099, D-011), 2026-11-12

- **Yêu cầu (FE-08 gửi):** 7 điểm. Điểm 5 (giữ 72 giờ) và 6 (sàn 5.000đ) không cần đổi 006: `originalDeadline` không có giới hạn trên; sàn VNPay thuộc FE-03/FE-08 (chốt 2026-11-12). Điểm 1–4, 7 làm trong T099. Luật voucher: owner chọn "chi nhánh có giảm" thay "chi nhánh đầu tiên được thanh toán" (tránh khách mất lượt mà không được giảm). Spec FR-08-041→049 của FE-08 chưa có trên nhánh remote nào khi làm; chỉ đối chiếu với tin nhắn.
- **Thay đổi (nhánh `khuong`, chưa commit):** xem T099. Migration mới `V119__loyalty_accepted_benefit_parts.sql`: bảng `loyalty_accepted_benefit_part`; `loyalty_point_ledger.part_seq` (mặc định 0) và unique `(accepted_benefit_id, entry_kind, part_seq)` thay `(accepted_benefit_id, entry_kind)`. Số V119 là số kế tiếp trên `develop`/`dat`/`quoc` lúc làm; nhóm cần tránh dùng trùng.
- **Test tự động:**
  - `LoyaltyBranchSettlementTest`: **8/8**.
  - Unit loyaltypromotion `*Test`/`*Tests` + `ModulithArchitectureTests`: **140/140**.
  - IT `LoyaltyBranchSettlementFacadeIT` (5 test: chia phần + deadline 72 giờ; đơn không có phần giảm thu trước rồi đơn có voucher hủy → trả voucher; đơn có voucher thu → voucher dùng, đơn khác hết hạn chỉ trả điểm; replay/xung đột/ledger theo phần; outcome cả checkout vẫn chạy và chặn outcome theo phần): **5/5** trên `ppswbs_dev` (owner đồng ý áp V119 lên DB này).
  - IT loyalty khác chạy lại cùng lần (Cancellation, Earn, RetailCheckout, BranchVoucherFacade, WorkshopFacade, RecoverySourceIntegration, RetailSourceIntegration, MySqlConcurrency, AccountContract, MySqlMigration): tổng cùng IT mới **96/96**. `LoyaltyMySqlMigrationIT` lần đầu lỗi 1 test vì đếm đúng 10 bảng; đã cập nhật thành 11 bảng (thêm `loyalty_accepted_benefit_part`) và thêm test unique `(accepted_benefit_id, entry_kind, part_seq)`, chạy lại 21/21.
- **Dữ liệu `ppswbs_dev` sau IT:** Flyway đã áp V119 (bảng mới, cột `part_seq`, đổi unique key ledger); thêm voucher test mã `BS…`, ví điểm member ngẫu nhiên, accepted benefit `cash-it-…` và các phần của chúng.
- **Chờ feature khác:** FE-08 truyền `parts` khi accept checkout tiền mặt nhiều chi nhánh, gửi outcome `RETAIL_BRANCH_*` kèm `partRef`, dùng `BenefitPartRef` để tính tiền phải thu từng đơn chi nhánh.

## 55. Rà soát toàn bộ 006 và speckit-converge, 2026-11-12

- **Phạm vi:** spec (US1–US8, FR-001–FR-043, SC-001–SC-008, D-009–D-011), plan, tasks (T001–T099, tất cả đã tick trước lần này), contracts (interfaces.md, OpenAPI) ↔ backend `features/loyaltypromotion`, frontend `src/features/loyalty-promotion`. Không có `.specify/extensions.yml` nên không có hook. Constitution: đã đối chiếu Constitution Check của plan; không thấy vi phạm MUST.
- **Đối chiếu contract:** 12 path trong OpenAPI khớp đúng các mapping của 6 controller (9 GET, 1 PATCH, 3 POST, 2 PUT).
- **Test tự động (nhánh `khuong`):**
  - Backend `features.loyaltypromotion.**` + `ModulithArchitectureTests` (unit + IT MySQL 8.4 trên `ppswbs_dev`): **299/299**.
  - Frontend `npx vitest run src/features/loyalty-promotion src/features/product-management`: **155/155**; `npm run build` đạt (cảnh báo chunk > 500 kB có từ trước).
- **Màn thật** (backend `spring-boot:run` cổng 8080, frontend Vite cổng 5173, tài khoản `manager` đã đăng nhập sẵn trong trình duyệt):
  - `/promotions`: danh sách công khai tải được, lọc phạm vi, thẻ hiện mức/trần giảm, tối thiểu, thời gian, dùng cùng điểm, sản phẩm/size, "Tất cả chi nhánh", tổng lượt, lượt mỗi Member. Gói không công khai hiện "Gói #id" (fallback đúng thiết kế).
  - `/promotion-management/programs?scope=WORKSHOP`: lọc đúng; chi tiết #320 hiện điều kiện, phiên bản, Sửa/Tạm dừng, tình hình sử dụng (0/10, đang giữ 0, tổng tiền giảm 0 ₫).
  - `/promotion-management/point-policy`: chính sách hiện hành 10.000 ₫/điểm, 100 ₫/điểm, tối thiểu 10, trần 10%; nhập trần 150% → lỗi "Phần trăm từ lớn hơn 0 đến 100…", chính sách giữ nguyên; Hủy không lưu.
  - `/promotion-management/programs/new` gửi rỗng → lỗi theo trường (bắt buộc, phần trăm, số nguyên dương, chọn sản phẩm/size); không tạo chương trình.
  - Manager mở `/me/loyalty` → về trang chủ kèm "Bạn không có quyền truy cập chức năng này." (FR-001).
  - `/products`: giá sau giảm tự động, giá gốc gạch ngang và nhãn "Giảm 20%" hiện đúng (FR-042).
  - **Chưa kiểm trên màn thật lần này:** luồng Member (Kho Voucher, lưu voucher, My Loyalty) vì trình duyệt chỉ có phiên Manager; lần kiểm gần nhất ở mục 52 (2026-11-10).
- **Phát hiện (converge, Phase 18):**
  - T100 HIGH contradicts FR-022/US5.7: V11 `chk_loyalty_benefit_workshop` đòi `post_promotion_amount >= 1`; booking workshop 0đ sẽ bị DB từ chối lúc accept dù evaluator và spec cho phép. Chưa có IT 0đ qua facade (chỉ `LoyaltyWorkshopQuoteTest.aZeroFeeAfterBenefitsIsAccepted`, test thuần).
  - T101 LOW partial: công thức cọc cũ `ceil(post/2)` còn ở FR-020, A-002, data-model, javadoc.
  - T102 LOW unrequested: `BenefitSelector` còn export nhưng không owner nào nhúng.
- **Ghi chú vận hành (không phải gap của code):** IT chạy trên `ppswbs_dev` (theo `JDBC_URL` của môi trường) nên danh sách ưu đãi công khai và chính sách điểm (revision 20) trên dev chứa dữ liệu do IT tạo (voucher `SV…`, `WR…`, `IT…`, `BS…`, sản phẩm "Nhẫn <uuid>"). Nên chạy IT trên bản sao trước khi demo/chụp màn hình cho report.
- **Sửa T100 (cùng ngày):** thêm `V120__loyalty_workshop_zero_fee.sql` (bỏ và tạo lại `chk_loyalty_benefit_workshop` với `post_promotion_amount >= 0` cho WORKSHOP; RETAIL vẫn phải NULL). Thêm IT `LoyaltyWorkshopFacadeIT.aZeroFeeWorkshopBookingIsAcceptedStoredAndSettled` (gói 100.000đ, voucher cố định 100.000đ → preview 0đ, accept giữ voucher, `WORKSHOP_DEPOSIT_ACCEPTED` chốt voucher, lưu 0đ). Trước khi có V120 test này lỗi đúng `Check constraint 'chk_loyalty_benefit_workshop' is violated` (tái hiện phát hiện); sau V120 đạt. `LoyaltyMySqlMigrationIT`: thêm test 0đ được/âm bị chặn/workshop thiếu số tiền bị chặn/retail có số tiền bị chặn, sửa test cũ "chỉ số dương" và yêu cầu có V119, V120 → 22/22. Toàn bộ `features.loyaltypromotion.**` + Modulith: **301/301**. Hồi quy 003: `MemberQuoteBookingAcceptanceIT` 2/2, `MemberQuoteBookingAcceptanceServiceTest` 7/7; `WaxCastingBookingAcceptanceIT` không khởi động được vì thiếu URL DB của profile `workshopoperations-mysql-test` (môi trường, không liên quan V120). V120 đã áp lên `ppswbs_dev`; số V120 kiểm tra chưa nhánh remote nào dùng.
- **Sửa T101, T102 (cùng ngày):** T101 — FR-020 và A-002 của spec, câu `reserveAcceptedTransaction` trong contracts/interfaces.md và javadoc `AcceptedBenefit`/`AcceptedBenefitRef` không còn công thức `ceil(post/2)`, trỏ sang luật của 003.1 (FR-035: 0đ FREE, 1–204.999đ thu đủ, từ 205.000đ cọc 200.000đ); dòng Status lịch sử duyệt giữ nguyên. T102 — owner chọn **giữ** `BenefitSelector` (không owner nào nhúng hiện tại, nhưng giữ phần dịch lý do vi/en của T081 và test T055/T061); nhãn workshop đổi thành "Thu khi đặt" / "Due at booking" và hint tương ứng; `index.js` ghi rõ lý do giữ. Frontend `vitest` 155/155, `npm run build` đạt, backend biên dịch đạt. Phase 18 không còn task mở.

## 56. Rà soát liên feature 002/006 ↔ 003/008, 2026-11-12

- **Test backend** (một lần chạy chung, rồi chạy tách theo nhóm để loại lỗi "Too many connections"):
  - 006 `features.loyaltypromotion.**` + Modulith: **301/301**. 002 `features.productmanagement.**`: **346/346**.
  - 003 dùng facade 006 (`features.workshopbooking/workshopoperations/workshopsettlement.**`): đạt, không lỗi.
  - Lỗi không thuộc 002/006 (không dính loyalty/catalogue facade): FE-08 `RetailCatalogueMySqlIntegrationTest` 31 lỗi "Variant is not eligible for the selected location" (gán cứng chi nhánh 1, fixture 002 US10), `CartJourneyTest` 1, `GroupedCheckoutIntegrationTest` 1 ("Checkout hold expired…"); `paymentintegration.PaymentIngressServiceTest` 1 (expected "02", was "00"); 003 `WorkshopBookingDtoTests` 1, `WaxCastingScheduleValidationTest` 3 (expected `PACKAGE_SELECTION_INVALID`, was `SALE_NOT_ELIGIBLE`), `WorkshopSettlementContractIT` 1 (danh sách endpoint), `TicketRecoveryIT`/`WaxCastingBookingIntegrationIT`/`OtaBookingFacadeIT` (context H2 không có bảng). IT dùng profile `workshopoperations-mysql-test` không chạy vì thiếu `WORKSHOP_OPERATIONS_TEST_JDBC_URL` (profile ghi rõ chỉ chạy trên DB test được chỉ định; không trỏ sang `ppswbs_dev`).
- **Test frontend:** toàn bộ `npx vitest run` 570/573; 3 lỗi timeout 5 giây khi chạy cả bộ, chạy riêng 68/68. `npm run build` đạt.
- **Màn thật** (phiên Manager): `/promotions`, `/products`, `/products/18` (ưu đãi 006 trên trang 002, chọn chi nhánh trước khi thêm giỏ FE-08), `/workshops`, `/workshops/2/book` (Manager bị chặn đặt: "Không thể xác minh quyền đặt workshop"). Giỏ/checkout FE-08 và báo giá có ưu đãi FE-03 cần phiên Member, chưa chạy.
- **Lệch spec/code tìm thấy:**
  - 006 ↔ 003.3 (lệch spec, T103): 003.3 FR-030/FR-042/FR-043 cần tích điểm và trả điểm theo vé, trả lượt voucher theo nhóm; 006 chỉ có kết quả cả booking. Code 003 hiện vẫn theo cả booking nên chưa lỗi khi chạy.
  - 006 ↔ 008: FE-08 chưa truyền `locationId` (D-009); spec FE-08 chưa có luồng tiền mặt theo đơn chi nhánh (D-011).
  - 003.1 code ↔ 003.1 spec: trang đặt chỗ hiện "Tiền đặt cọc (50%)", spec FR-035 là 200.000đ từ 205.000đ (owner 003).
  - Tài liệu 006 đã sửa: `integration-gates.md` thêm mục tình trạng 2026-11-12. Tài liệu 002 đã sửa: chú thích FR-053, bảng tổng hợp task (002 validation-report mục 2026-11-12).
- **Lưu ý dữ liệu:** `ppswbs_dev` chứa dữ liệu do IT 002/006 tạo (chi nhánh test ở trang đặt workshop, voucher và sản phẩm test). Chụp màn hình cho report trên DB sạch.

## 57. Tích điểm, hủy và trả điểm theo vé workshop (T103, D-012), 2026-11-12

- **Vấn đề:** 003.3 FR-030 (tích điểm theo vé đã checkout), FR-042 (hủy hợp lệ trả điểm của vé; voucher nhóm trả khi mọi vé hủy hợp lệ), FR-043 (Mland hủy trả điểm của vé; voucher nhóm trả một lần dù chỉ một phần) — 006 chỉ có kết quả cả booking (verification mục 56).
- **Thay đổi (nhánh `khuong`, chưa commit):** giỏ `WorkshopFact.cart` tự tạo một phần mỗi vé lúc accept (`BenefitPartAllocator.allocateTickets`: voucher theo giá vé trong phạm vi, điểm theo giá sau voucher có trần mỗi vé, tiền giảm = điểm × giá trị điểm, điểm tích = tổng nhóm chia theo `earnBase`; largest remainder). Bốn outcome `WORKSHOP_TICKET_COMPLETED_AND_FULLY_PAID` / `_VALID_CANCELLATION` / `_MLAND_CANCELLATION` / `_NO_SHOW_FINAL` route qua `grantEarnedPoints` / `restoreCancelledWorkshopBenefits` / `finishIneligibleEarn`. Migration `V121__loyalty_workshop_ticket_parts.sql` thêm `closure` và RESTORED cho bảng phần. Dòng RESTORE của vé trỏ về CONSUME của nhóm. Cọc nhóm gửi lại sau outcome theo vé là no-op; hủy cả booking cập nhật mọi vé. Làm tròn tích điểm **theo nhóm**, owner xác nhận ngày 2026-11-12.
- **Test tự động:**
  - `LoyaltyBranchSettlementTest` 13/13 (thêm: chia theo vé khớp 003.1 — 33.334/33.333/33.333đ voucher, 33/34/33 điểm; vé ngoài phạm vi và vé 0đ; largest remainder có trần; vòng đời vé; outcome theo vé chỉ cho WORKSHOP).
  - `LoyaltyWorkshopFacadeIT` 12/12 (MySQL 8.4 trên `ppswbs_dev`; thêm 4 test: chia theo vé lúc accept; vé 2 hủy hợp lệ trả 34 điểm, vé 1 tích phần của mình một lần, vé 3 không đến → booking GRANTED đúng điểm vé 1, voucher vẫn dùng, tích cả booking sau đó bị conflict, cọc gửi lại no-op; Mland hủy vé 1 trả voucher ngay, hủy hợp lệ vé 2 không trả lần hai; ba vé hủy hợp lệ → voucher trả ở vé cuối, điểm về 1.000).
  - `LoyaltyMySqlMigrationIT` 22/22 (yêu cầu có V119, V120, V121).
  - Toàn bộ `features.loyaltypromotion.**` + `features.workshopbooking/workshopsettlement/workshopoperations.**` + `MemberQuoteBookingAcceptanceIT`/`ServiceTest` + `ModulithArchitectureTests`: **315/315**.
- V121 đã áp lên `ppswbs_dev`; số V121 chưa nhánh remote nào dùng khi làm.
- **Chờ feature khác:** FE-03 accept giỏ bằng `WorkshopFact.cart` (003.1 T090) và gửi outcome theo vé (003.3).

## 58. Đổi số migration 006 để gộp develop, 2026-11-12

- develop (`ad63577`) đã dùng V111–V118 (V111 retail cash, V112 retail branch holds — 002 T124, V113–V118 workshop 003). Ba migration 006 chưa commit trên `khuong` trùng số nên đổi: `V111__loyalty_accepted_benefit_parts.sql` → **V119**, `V112__loyalty_workshop_zero_fee.sql` → **V120**, `V113__loyalty_workshop_ticket_parts.sql` → **V121**. Nội dung không đổi. Các mục 54–57 và tài liệu 006 đã sửa theo số mới (`LoyaltyMySqlMigrationIT` yêu cầu 119, 120, 121).
- `ppswbs_dev` đã chạy ba bản này với số cũ; owner đổi `flyway_schema_history` (111/112/113 → 119/120/121) rồi chạy backend một lần với out-of-order để áp V111–V118 của develop sau khi gộp.
- **Sau khi owner sửa `flyway_schema_history`** (111/112/113 → 119/120/121): lần chạy đầu Flyway báo "resolved migration not applied: 111, 112, 113" vì `target/classes` còn bản build cũ trước khi đổi tên; xóa ba file thừa trong `target/classes/db/migration` thì đạt. `features.loyaltypromotion.**` + `features.workshopbooking/workshopsettlement/workshopoperations.**` + `MemberQuoteBookingAcceptanceIT`/`ServiceTest` + Modulith: 314/315 khi chạy chung, lỗi duy nhất là `LoyaltyWorkshopBookingAcceptanceIT.aCapacityRefusalReservesNothingAndKeepsTheQuoteOpen` (Mockito `WrongTypeOfReturnValue` khi stub spy dùng chung, không liên quan migration); chạy riêng lớp đó 5/5 → **315/315**. `LoyaltyMySqlMigrationIT` 22/22 với V119–V121.

## 59. Sau khi gộp develop vào `khuong` (merge `76cf012`), 2026-11-12

- `ppswbs_dev`: chạy backend một lần với out-of-order → Flyway "Successfully validated 119 migrations", áp V111–V118 của develop ("now at version v118"; V119–V121 của 006 đã có từ trước).
- **Test backend trên code đã gộp:** 006 `features.loyaltypromotion.**` + 003 dùng facade (`features.workshopbooking/workshopsettlement/workshopoperations.**`, `MemberQuoteBookingAcceptanceIT`/`ServiceTest`) + Modulith: 314/315 chạy chung; lỗi duy nhất `LoyaltyRecoverySourceIntegrationIT.aLateDepositAfterAConfirmedUnpaidExpiryChangesNothing` ("Workshop Operations rejected the quoted session selection" — dữ liệu phiên của fixture 003 khi chạy chung), chạy riêng 6/6 → **315/315**. Code 003 mới (giỏ D-010, outcome cả nhóm) chạy cùng phần theo vé của T103 không lỗi.
- **Tích hợp đã có trên develop:** FE-08 truyền `locationId` (D-009, `d8aecc2`); 003.1 dùng `WorkshopFact.cart` + `eligibleLineIndexes` (D-010, `04a7b50`); outcome theo phần D-011 và theo vé D-012 chưa được owner dùng (xem integration-gates mục cập nhật sau gộp).
- **Lỗi không thuộc 002/006:** FE-08 `RetailCatalogueMySqlIntegrationTest` 31 lỗi trên `ppswbs_dev` ("Variant is not eligible for the selected location") vì vẫn gán cứng `BranchOrderCheckoutInput(1L, …)` (dòng 337, 432, 510) thay cho `fixture.testBranch()`; trên schema mới id 1 trùng chi nhánh của fixture nên đạt 32/32. `paymentintegration.PaymentIngressServiceTest` 1 lỗi (có từ trước).

## 60. Rà soát cuối và chạy toàn bộ 006 trên màn thật, 2026-11-12 (tối)

Môi trường như validation-report 002 mục "Rà soát cuối và chạy toàn bộ 002 trên màn thật": `ppswbs_dev`, backend kèm cờ FE-08 `retail.checkout.test-acceptance-enabled=true`, đăng nhập Firebase thật `manager`, `member` (id 8), `staff` (Hoàn Kiếm).

| Bước | Kết quả |
| --- | --- |
| Manager tạo voucher sản phẩm "Voucher rà soát 1211" (mã sinh `MLHGTSPMX6`, 10% trần 100.000 ₫, 10 lượt, 1 lượt/Member, mọi chi nhánh, sản phẩm 1517) | Chi tiết "Đã tạo chương trình", Đã dùng 0/10 (FR-003, FR-006, FR-008) |
| Manager tạo "Giảm tự động rà soát 1211" (5%, trần 50.000 ₫) | Danh sách hiện đủ hai chương trình; Chính sách điểm 10.000 ₫/điểm, 1 điểm = 100 ₫, tối thiểu 10, tối đa 10% (FR-005, FR-024, FR-026) |
| Trang công khai trước/sau giờ bắt đầu | Voucher bắt đầu 21:45 chưa hiện ở `/promotions` lúc 21:42, hiện lúc 21:45; giảm tự động trừ vào giá thẻ và trang chi tiết (FR-011, FR-042) |
| Member lưu voucher | "Đã lưu. Kho Voucher"; Kho Voucher "Dùng được" (FR-012) |
| Giỏ chỉ chọn sản phẩm 1517 | Giảm tự động 450.000 → 427.500 ₫; chọn voucher → 405.000 ₫, voucher thay giảm tự động (FR-014, FR-015); giỏ nhiều sản phẩm dùng khoản giảm lớn nhất 100.000 ₫ của chương trình khác (một ưu đãi mỗi đơn) |
| Checkout tiền mặt tại quầy | Báo giá: Tiền hàng 450.000, Ưu đãi −45.000, điểm 0 ("Cần tối thiểu 10 điểm"), Tổng 405.000 (FR-016) |
| Đặt hàng → Kho Voucher | "Bạn đã dùng hết lượt của mình" (lượt bị giữ, FR-032) |
| Member hủy đơn chưa thanh toán | Kho Voucher lại "Dùng được"; `loyalty_accepted_benefit` 7927 `voucher_state=RELEASED`, `earn_state=INELIGIBLE` (FR-033) |
| Đặt lại 2 chiếc (900.000 − 90.000 = 810.000 ₫), Staff thu tiền mặt tại quầy | 7928 `voucher_state=CONSUMED`, `earn_state=GRANTED`, `earned_points=81` (810.000 / 10.000, làm tròn xuống), `earn_base=810000`; `loyalty_wallet` member 8: số dư 81, giữ 0 (FR-018, FR-028, FR-029, FR-030) |

**Lỗi tìm thấy và đã sửa (chưa commit):** nhãn "Đã lưu. Kho Voucher" dính chữ ("Đã lưu.Kho Voucher") vì `.promo-card .status` là flex — thêm `gap` (`loyalty-promotion.css`).

**Test:** backend `features.loyaltypromotion.**` + `ModulithArchitectureTests` trên database mới `ppswbs_review_loy` **305/305**; frontend 002 + 006 **157/157**.

**Ghi chú:** trang chi tiết chương trình và trang sản phẩm công khai hiện ưu đãi chậm vài giây trên `ppswbs_dev` vì đọc tới 5 trang × 100 chương trình công khai (nhiều chương trình do IT tạo) và mỗi request kiểm tra Firebase. Các ghi nhận FE-08 (cờ đặt hàng, ô tiền khách đưa…) xem validation-report 002.

### Lượt 2 (đêm 2026-11-12 → 2026-11-13): các luồng còn thiếu

**Đối chiếu FR:** mọi FR 006 (FR-001→FR-043) đã có task/kiểm chứng ghi trong `tasks.md`/tài liệu này.

| Bước | Kết quả |
| --- | --- |
| Manager xem chương trình 1166 | Đã dùng 1/10, đang giữ 0, tổng giảm 90.000 ₫ — đơn đã hủy không tính (FR-008) |
| Manager sửa tổng lượt 0, rồi 12 | 0 bị chặn "Không được thấp hơn số lượt đã dùng hoặc đang giữ"; 12 lưu, "lần sửa 2" (FR-009) |
| Manager tạm dừng, mở lại | Khi dừng `GET /api/v1/promotions` không còn `MLHGTSPMX6`; mở lại có lại (FR-009) |
| Manager sửa chính sách điểm, trần 150% | Chặn "Phần trăm từ lớn hơn 0 đến 100…"; hủy, chính sách giữ 10% (FR-026) |
| Member My Loyalty | Có thể dùng 81, số dư 81, giữ 0, lịch sử "+81 Tích điểm" (FR-031) |
| Member giỏ size 13 (500.000) tại Tây Hồ, bật điểm | Giảm tự động −25.000; "dùng tối đa 81 điểm" (= min(81, ⌊10% × 475.000 / 100⌋)); −8.100 ₫ → 466.900 ₫ (FR-016, FR-025) |
| Đặt đơn tiền mặt → My Loyalty → hủy đơn | Có thể dùng 0 / giữ 81 ("Giữ điểm +81"); sau hủy có thể dùng 81 / giữ 0 ("Trả điểm giữ −81") (FR-032, FR-033) |
| Member đặt workshop gói 800.000 ₫, voucher workshop `MLNYM4XMTN` (−100.000), bật 81 điểm | Sau voucher 700.000, điểm −8.100 → 691.900 ₫, cọc 345.950 ₫ (FR-019, FR-020); booking `BK-97EF43DF…`: `loyalty_accepted_benefit` 7930 voucher HELD, điểm HELD, `post_promotion_amount=691900`; ví giữ 81 (FR-021) |
| Member hủy giữ chỗ (chưa cọc) | 7930 voucher RELEASED, điểm RELEASED, `earn_state=INELIGIBLE`; ví 81 / giữ 0 (FR-033, FR-034) |

**Không chạy được:** cọc workshop thành công → chốt, hoàn thành → tích điểm, hủy sau cọc → hoàn: cần VNPay (đang `VNPAY_ENABLED=false`) hoặc màn xác nhận cọc của 003; đã có test backend `LoyaltyWorkshop*IT`.

**Sửa (chưa commit):** câu xác nhận tạm dừng "không dùng được chương trình mới cho đơn mới" → "chương trình này".

**Ghi nhận:** lịch sử điểm hiện nguồn bằng mã checkout dài (`Đơn hàng #8b93b584-…`) còn trang Đơn mua của FE-08 hiện mã ngắn (`#2288A4B6`), khách khó đối chiếu — cần FE-08 truyền mã đơn hiển thị cho 006 nếu muốn khớp.

## 61. Chương trình ưu đãi mẫu, 2026-11-13

- `PromotionSeedRunner` + `promotion-seed.json` (xem quickstart). Chạy thật trên `ppswbs_dev` sau khi dọn dữ liệu thử và có 21 sản phẩm mẫu: log "Promotion seed: 10 sample programme(s) created."; đối tượng đúng (2 voucher × 21 sản phẩm, mã não 6, đá thô 3 + Tây Hồ, đá quý 10 + Hoàn Kiếm, giảm tự động 2 và 4 sản phẩm, 3 voucher workshop, một có Hoàn Kiếm); `/promotions` hiện đủ 10; thẻ "Nhẫn bạc cành lá citrine" 560.000 → 530.000 ₫ kèm nhãn voucher. Khởi động lại: vẫn 10 chương trình, 21 sản phẩm.
- `PromotionSeedRunnerTests` (10 mục đều qua `parseCreate`, mã/tên không trùng) + Modulith 6/6.

## 62. Bằng chứng Session 2026-11-14 (T108), 2026-11-15

Nguồn: speckit-converge 2026-11-15 (Phase 21, T108). Chạy trên cây làm việc của nhánh `khuong` (HEAD `698919b2` cộng phần chưa commit của T107). Không sửa code.

**Database test riêng.** Lần chạy đầu trỏ `LOYALTY_TEST_JDBC_URL` vào `ppswbs_it` (đã có từ trước): Flyway dừng ở validate với "Detected failed migration to version 9 (workshop booking)" nên mọi IT lỗi khi nạp context — lỗi của DB cũ, không phải của code. Không repair hay xóa DB đó. Lần chạy thứ hai dùng DB mới, trống `ppswbs_it_006` (`LOYALTY_TEST_JDBC_URL` và `PM_TEST_JDBC_URL` cùng trỏ vào đó; không chạm `ppswbs_dev`), Flyway áp toàn bộ migration tới V150 trên MySQL 8.4.

| Lệnh / lớp test | Kết quả | Phủ |
| --- | --- | --- |
| `SavedVoucherContractIT` | 11/11 PASS, gồm `publicCardsSayWhenAVoucherHasNoUseLeft` | T107, FR-011: `PublicPromotion.availability` `NO_USES_LEFT`/`ACTIVE` ở danh sách và chi tiết công khai, lượt đang giữ được tính |
| `LoyaltyApiContractIT` | 8/8 PASS | Hợp đồng OpenAPI khớp API thật sau khi `availability` thành trường bắt buộc |
| `PromotionCreateContractIT` | 14/14 PASS, gồm `fixedAmountNeedsNoCapAndACapSentMustEqualTheAmount` | Trần giảm của FIXED (Session 2026-11-14), giảm tự động workshop chỉ `packageIds` (T104, FR-044) |
| `LoyaltyMySqlMigrationIT` | 23/23 PASS | Migration trên DB trống tới V150, gồm V134 (`chk_promotion_program_auto`) và V135 (`chk_loyalty_benefit_guest`) |
| `LoyaltyWorkshopFacadeIT` | 17/17 PASS | Giảm tự động workshop qua facade, snapshot Guest không Member (T104, T106, D-014) |
| `WorkshopAutoDiscountTest` | 14/14 PASS | Chọn khoản giảm lớn nhất, phạm vi theo vé, trần một lần (T104) |
| `npx vitest run src/features/loyalty-promotion` | 4 file, 80/80 PASS: `loyalty.test.jsx` 55, `workshopOffers.test.jsx` 12, `productOffers.test.js` 9, `fixedDiscount.test.js` 4 | Kho Voucher, Voucher của tôi, hiển thị ưu đãi workshop (T105, T107), trần FIXED |
| `npm run build` | PASS (chỉ cảnh báo chunk > 500 kB, có từ trước) | Build frontend sau T107 |

Tổng backend 87/87 PASS (`./mvnw -o test -Dtest=…`, exit 0).

**Chênh lệch số liệu:** T107 ghi "Vitest `loyalty.test.jsx` 96/96", lần chạy này `loyalty.test.jsx` có 55 test (cả thư mục 80). Không tìm thấy tập 96 test tương ứng; số đúng hiện tại là số ở bảng trên. Không sửa dòng của T107 (append-only).

**Không chạy:** cả suite backend, test của 003/008 và kiểm tra trên màn thật — ngoài phạm vi T108.

## 63. Nhãn " · Trong Kho Voucher" trong picker workshop của FE-03 (T109), 2026-11-15

Nguồn: T109, spec.md Session 2026-11-14 (câu "Tên gọi trên giao diện"), FR-012. Đối chiếu trên cây làm việc của nhánh `khuong` (HEAD `698919b2`, `src/workshops` không có thay đổi chưa commit). Không sửa code của FE-03.

| Kiểm tra | Kết quả |
| --- | --- |
| Chữ hiện cho Member | `ppswbs_frontend/src/workshops/CartBenefitPicker.jsx:170` vẫn ghép `' · Trong Kho Voucher'` khi `item.saved` (voucher Member đã lưu). Từ Session 2026-11-14, "Kho Voucher" là trang voucher công khai `/promotions`; kho riêng của Member là "Voucher của tôi", nên nhãn này gây hiểu nhầm. |
| Test bị ảnh hưởng | Không test nào trong `ppswbs_frontend/src` và không tài liệu nào trong `ppswbs-spec` (ngoài tasks.md của 006) khẳng định chuỗi "Trong Kho Voucher". Đổi chữ không làm hỏng test hiện có. |
| Chỗ khác của FE-03 | `WorkshopBookingPage.jsx:116` và `WorkshopCartPage.jsx:61` chỉ dùng "Kho Voucher" trong comment, không hiện cho người dùng; không cần đổi. |

**Thay đổi:** Hồ Hoàng Quốc (owner FE-03) cho phép FE-06 tự sửa. `CartBenefitPicker.jsx:170` đổi `' · Trong Kho Voucher'` thành `' · Trong Voucher của tôi'`. Chỉ đổi chữ, không đổi logic. Comment ở `WorkshopBookingPage.jsx` và `WorkshopCartPage.jsx` giữ nguyên.

| Lệnh | Kết quả |
| --- | --- |
| `npx vitest run src/workshops` | 6 file, 29/29 PASS |

**Trạng thái:** ĐẠT, T109 tick. Không chạy build hay kiểm tra trên màn thật.

## 64. Kiểm chứng cuối trước bàn giao (cả suite, build, màn thật T107/T109), 2026-11-15

Chạy trên cây làm việc của nhánh `khuong` (HEAD `698919b2` cộng phần chưa commit của T107/T109). Không sửa code.

**Cả suite backend.** `./mvnw -o test`; các biến `JDBC_URL`, `LOYALTY_`/`PM_`/`WORKSHOP_OPERATIONS_TEST_JDBC_URL` cùng trỏ vào `ppswbs_it_006` (không chạm `ppswbs_dev`). Hai lần chạy đầu Maven dừng ngay lúc khởi động vì máy hết bộ nhớ ảo (đang mở thêm 3 backend); chạy lại sau khi chúng tắt.

| Phạm vi | Kết quả |
| --- | --- |
| Cả suite | 2433 test, 3 failure, 63 error, 22 skipped (23 phút) |
| `features.loyaltypromotion.**`, `features.productmanagement.**`, `ModulithArchitectureTests` | 780/780 PASS |
| 63 error: các lớp OTA (`Ota*IT`, `WorkshopOtaSnapshotIT`, `WorkshopSettlementMigrationIT`) | Do cấu hình lần chạy: `WORKSHOP_OTA_TEST_JDBC_URL` trỏ vào `ppswbs_it_006`, test OTA đòi schema tiền tố `ppswbs_workshop_test_`. Chạy lại không đặt biến này: các lớp đó SKIPPED như mặc định, 0 error |
| `readyringsales.CartJourneyTest.enforcesMaximumLineAndVariantQuantityLimitsAgainstPersistedCartData` (FE-08) | FAIL, tái hiện khi chạy lại: "Expecting code to raise a throwable" (dòng 115) |
| `workshopbooking.WorkshopBookingContractIT.theCartQuoteSchemaCarriesEveryFieldTheQuoteResponseReturns` (003.1) | FAIL, tái hiện: contract 003.1 không khai báo schema `CartQuote` |
| `paymentintegration.PaymentIngressServiceTest` | FAIL, tái hiện (đã ghi từ mục 59) |

Ba lỗi trên không chạm file nào của 002/006 đang sửa (diff backend của 006 chỉ `PublicPromotionDtos`, `PublicPromotionQueryService`, `SavedVoucherContractIT`).

**Frontend.**

| Lệnh | Kết quả |
| --- | --- |
| `npx vitest run` (cả repo) | 72 file, 598/599 PASS. Lỗi duy nhất `src/workshops/groupBooking.test.jsx` (FE-03): `findByText` hết thời gian khi máy quá tải; chạy riêng 7/7 PASS |
| `npm run build` | PASS (chỉ cảnh báo chunk > 500 kB, có từ trước) |

**Màn thật.** Backend trên `ppswbs_dev` chạy với `--spring.flyway.enabled=false`: khởi động có Flyway dừng ở "Migration checksum mismatch for migration version 144" — `V144__settlement_folio_vnpay_checkout.sql` (003.3) bị sửa ở `b28ede32` sau khi đã áp vào `ppswbs_dev`; không repair DB. Frontend `:5173`. API `GET /api/v1/promotions` trả `availability` (20 thẻ, đều `ACTIVE`).

| Bước | Kết quả |
| --- | --- |
| Guest, header | Link "Kho Voucher" → `/promotions` |
| Guest, `/promotions` | Tab Tất cả / Sản phẩm / Workshop (Sản phẩm → `?scope=PRODUCT`), thẻ dạng vé có mã, HSD, "Điều kiện", "Đăng nhập để lưu" (T107) |
| Guest, `/promotions/373` | Tiêu đề "Chi tiết mã giảm giá", điều kiện áp dụng (thời gian, tối thiểu, dùng cùng điểm, lượt) |
| Member, `/promotions?scope=PRODUCT` sau khi tải lại | MLHK12 và MLGIAM50K hiện "Đã lưu. Voucher của tôi", các thẻ khác "Lưu voucher" — trạng thái lấy từ server (`useSavedVoucherIds`) |
| Member, `/me/saved-vouchers` | "Voucher của tôi", tab "Còn hiệu lực 5" / "Hết hạn / Không dùng được 0", mỗi thẻ có "Dùng ngay" (sản phẩm → `/products`, workshop → `/workshops`) |
| Member, `/workshops/2/book`, mở "Voucher MLAND" (T109) | 5 voucher đã lưu đều có " · Trong Voucher của tôi"; không còn chuỗi "Trong Kho Voucher" |

**Không kiểm trên màn:** chữ "Đã hết mã" — `ppswbs_dev` không có voucher `NO_USES_LEFT`; phần backend có bằng chứng ở `SavedVoucherContractIT.publicCardsSayWhenAVoucherHasNoUseLeft` (mục 62). Không lưu voucher mới để tránh đổi dữ liệu của Member.

**Ghi nhận ngoài 006 (FE-03):** `CartBenefitPicker.jsx:26` chỉ lọc voucher đã lưu theo `availability`, không theo phạm vi, nên picker workshop gợi ý cả voucher sản phẩm (MLGIAM50K, MLHK12) và voucher chỉ cho gói #1 (SV8B634DC5CE) khi đặt gói 2; báo giá sẽ từ chối các mã này. Chuyển owner FE-03.

**Trạng thái:** 006 ĐẠT — backend 006/002/Modulith 780/780, frontend 598/599 (lỗi còn lại của FE-03, chạy riêng đạt), build đạt, T107/T109 đạt trên màn thật. Lỗi còn mở thuộc FE-08, 003.1, 003.3 (V144) và paymentintegration.

## 65. Đơn bán lẻ tích điểm khi giao/nhận xong và hoàn ưu đãi khi hủy sau thanh toán (T144, D-016), 2026-12-12

Nguồn: spec.md Session 2026-12-12, FR-028, FR-035, FR-037; 008 FR-08-074. Chạy trên cây làm việc của nhánh `khuong` (HEAD `011fb60c` cộng phần chưa commit của T144). `khuong` chậm hơn `origin/develop` 154 commit lúc chạy; backend 006 ở hai nhánh giống nhau. Chạy lại trên nền `origin/develop` `8b1dc9b5` cộng T144: unit 006 55/55 và `ModulithArchitectureTests` 9/9; IT MySQL chưa chạy lại trên nền này.

| Kiểm tra | Kết quả |
| --- | --- |
| `LoyaltyBranchSettlementTest`, `LoyaltyLifecycleTest`, `LoyaltyEntityRulesTests` | 55/55 |
| `ModulithArchitectureTests` | 7/7 |
| IT MySQL 8.4, DB trống `ppswbs_it_006_d016`: `LoyaltyBranchSettlementFacadeIT` 10, `LoyaltyWorkshopFacadeIT` 26, `LoyaltyCancellationIT` 6, `LoyaltyEarnIT` 9, `LoyaltyVoucherClaimStackingIT` 8 | 59/59 |

Các ca mới: thanh toán một lần rồi đơn B giao xong tích một lần, đơn A hủy trả đúng điểm và voucher một lần, gửi lại không đổi số dư; hủy đơn không có phần giảm thì voucher vẫn tính đã dùng; mã hết hạn không trả lượt nhưng vẫn trả điểm; đơn trả riêng hoàn từ dòng trừ của chính nó; checkout cũ không có phần giữ điểm đã tích; chưa thanh toán, đã giao hoặc đã hủy thì bị từ chối.

**Chưa kiểm:** toàn bộ suite 006 và luồng thật trên màn, vì FE-08 chưa gửi outcome mới.
