# Feature 001 — Account Management: Test Audit & Execution Index

**Date created**: 2026-12-13  
**Date updated**: 2026-12-13  
**Feature Owner**: Phan Sơn  
**Last updated by**: Ngô Tiến Đạt  
**UI WIP Policy**: Tạm bỏ qua kiểm thử layout/Vitest frontend; tập trung Backend Unit, Integration, API/System & Business UAT.

---

## 1. Các `[SPEC-CODE GAP]` Cần Chủ Feature Xác Nhận Khi Chạy Test

| ID | Nội dung lệch giữa `spec.md` và Code hiện tại | Hành động khi test |
| --- | --- | --- |
| `GAP-001-01` | `FR-041` ghi tra cứu danh mục tỉnh/xã cần xác thực, nhưng `PublicEndpointPolicy.ALWAYS_PUBLIC` đang mở public `GET /api/v1/addresses/**` và `GET /api/v1/administrative-divisions/**` | Ghi nhận kết quả thực tế ở `E2E-001-029`, hỏi chủ feature xác nhận giữ public hay khóa |
| `GAP-001-02` | `FR-027` bản gốc ghi Identity Gate không resolve Workshop Location, nhưng bản mở rộng `R-ACL` (`spec.md` dòng 388, `2026-11-26`, đang chờ xác nhận chủ feature Phan Sơn) đã cho phép `AccountFacadeImpl#resolveActor` (dòng 90–140) trả `activeLocationIds`; đồng thời `AdminAccountService` (dòng 192–196, 361–364) chưa kiểm tra `locationId` còn `ACTIVE` qua module Workshop | Kiểm tra trong `ITC-001-002`/`ITC-001-004` & xác nhận chủ feature |
| `GAP-001-03` | `AdminAccountService#createInternalAccount` (dòng 159–168) có fallback UID giả lập (`inv-test-...`/`inv-sim-...`) thay vì fail-closed khi Firebase lỗi; `assignRoleAndLocation` cho phép `newRole == MEMBER` khi rỗng `locationIds` | Kiểm chứng ở `E2E-001-030` |
| `GAP-001-04` | `AccountController#toAccountResponse` hardcode `"Location " + id` làm tên hiển thị chi nhánh; chưa thấy validation định dạng `AccountId` mờ hóa theo `FR-033` trên path `@PathVariable Long` | Báo cáo kết quả log |

---

## 2. Danh Mục Test Cũ Đã Đánh Dấu `[DEPRECATED / ARCHIVED]`

| File / Case cũ | Lý do không còn áp dụng | Thay thế bởi |
| --- | --- | --- |
| `E2E-001-025`, `E2E-001-026`, `E2E-001-028`, `ST_IA_02..04` | Vai trò `CARRIER` & cổng `/carrier*` đã bị xóa vĩnh viễn ở `V237` + `R-CAR-RET` (`T143`, `2026-12-13`: `spec.md`, `accountmanagement.css`, `routeAccessGuard.test.tsx` `18/18` passed) | `E2E-001-030` (bước xác nhận từ chối `CARRIER`) |
| `archived/UTC-001-003--...md` | Tham chiếu hàm không tồn tại (`MemberAddressService#validateAndResolveDivisions`) & dữ liệu `VN-2026-V1` cũ | `UTC-001-008..010` (`VN-2026-V2`) |
| `archived/UTC-001-006--...md` | Tham chiếu method chưa có trong `MemberAddressServiceTest`; đã tách sang `Planned Unit Tests` bên dưới | `MemberAddressIntegrationTest` + `Planned Unit #2` |
| `E2E-001-002`, `ST_MA_06` | Dùng danh mục cũ `VN-2026-V1` (`Phường Hàng Trống`, `Hà Nội`) | `E2E-001-029` (`VN-2026-V2` + `EMAIL_NOT_VERIFIED`) |
| `E2E-001-013..020`, `E2E-001-022` | Chú ý anchor `FR-041` trong frontmatter cũ tương ứng `FR-046`/`FR-047` hiện hành | Giữ bằng chứng lịch sử; ưu tiên đối chiếu `FR-046`/`FR-047` |

---

## 3. Bảng Thực Thi & Log Kết Quả Theo 4 Tầng (Chưa Chạy — Giao Chủ Feature)

### Tầng 1 — Unit Test (JUnit 5 + Mockito)
| Case ID | File / Lệnh chạy | Trạng thái | Tester | Ngày chạy | Kết quả (PASS/FAIL) | Ghi chú / Defect |
| --- | --- | --- | --- | --- | --- | --- |
| `UTC-001-001..005` | `./mvnw test "-Dtest=AccountFacadeImplTest,MemberAddressServiceTest"` (trừ `003` đã archive) | ACTIVE | Phan Sơn | | | |
| `UTC-001-007` | `./mvnw test "-Dtest=AccountBootstrapServiceTest#bootstrapAccount_ConcurrentInsertConflict_RecoversInSeparateRequiresNewTx"` | NEW (NOT_RUN) | Phan Sơn | | | |
| `UTC-001-008..010` | `./mvnw test "-Dtest=AdministrativeDivisionServiceTest"` | NEW (NOT_RUN) | Phan Sơn | | | |
| `UTC-001-011` | `./mvnw test "-Dtest=AccountFacadeImplTest#testListActiveStaffEmails_ReturnsSortedAndDeduplicated"` | NEW (NOT_RUN) | Phan Sơn | | | |
| `UTC-001-P01` *(Planned)* | `MemberAddressServiceTest#updateAddress_staleVersionThrows409` *(Chưa có Java code)* | PLANNED UNIT | Phan Sơn | | | Xem `updated_test_trackers/Report-5.1` |
| `UTC-001-P02` *(Planned)* | `AdminAccountServiceTest` (R-INV validation, fail-closed Firebase, no CARRIER) | PLANNED UNIT | Phan Sơn | | | Bổ sung Java `*Test` |
| `UTC-001-P03` *(Planned)* | `InvitationServiceTest` & `InvitationExchangeServiceTest` (48h TTL, 5m cooldown, exchange/complete) | PLANNED UNIT | Phan Sơn | | | Bổ sung Java `*Test` |
| `UTC-001-P04` *(Planned)* | `ProfileServiceTest` / `EmailSyncServiceTest` / `SuspensionServiceTest` | PLANNED UNIT | Phan Sơn | | | Bổ sung Java `*Test` |

### Tầng 2 — Integration Test (`*IT`)
| Case ID | Lệnh chạy Maven | Trạng thái | Tester | Ngày chạy | Kết quả | Ghi chú |
| --- | --- | --- | --- | --- | --- | --- |
| `ITC-001-001..003` | `./mvnw test "-Dtest=AccountFacadeTargetAccountIT"` | ACTIVE | Phan Sơn | | | `ITC-001-001` đã superseded phần Manager cũ -> xem note trong file |
| `ITC-001-004` | `./mvnw test "-Dtest=InternalAccountInvitationIT"` | NEW (NOT_RUN) | Phan Sơn | | | Phủ toàn bộ R-INV |
| `ITC-001-005` | `./mvnw test "-Dtest=AccountAccessRulesIT,SecurityFilterChainSyncIT"` | NEW (NOT_RUN) | Phan Sơn | | | Phủ R-ACL, R-SEC-SYNC & no `CARRIER` |
| `ITC-001-BASE` | `./mvnw test "-Dtest=AccountAuthenticationIT,AccountManagementSecurityIT,AccountProtectionIT,AccountSelfServiceIT,InternalAccountAdministrationIT,MemberAddressIntegrationTest"` | ACTIVE | Phan Sơn | | | Hồi quy toàn bộ API 001 |

### Tầng 3 & 4 — System Test (FR/NFR) & Business UAT
| Case ID | Tài liệu chi tiết | Loại | Trạng thái | Tester | Ngày chạy | Kết quả |
| --- | --- | --- | --- | --- | --- | --- |
| `E2E-001-029` | [E2E-001-029](E2E-001-029--member-address-book-vn-2026-v2-and-email-verified-gate.md) | System FR + API | NEW (NOT_RUN) | Phan Sơn | | UI form để `DEFERRED (UI WIP)`, test API |
| `E2E-001-030` | [E2E-001-030](E2E-001-030--admin-internal-invitation-r-inv-and-collision-replacement.md) | System FR + UAT (`UAT-ACC-002`) | NEW (NOT_RUN) | Phan Sơn | | Thay thế `CARRIER` trong `UAT-ACC-002` |
| `E2E-001-021, 023, 024` | Các file cùng mã trong `test-results/` | System FR / UAT | ACTIVE (`UI WIP DEFERRED` cho bước layout) | Phan Sơn | | |
