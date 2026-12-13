# Feature 011 — Review Management: Test Audit & Execution Index

**Date created**: 2026-12-13  
**Date updated**: 2026-12-13  
**Feature Owner**: Ngô Tiến Đạt  
**Last updated by**: Ngô Tiến Đạt  
**UI WIP Policy**: Tạm bỏ qua kiểm thử Vitest & giao diện UI review/teaser; tập trung Backend Unit, Integration (`*IT`), API/System & Business UAT.

---

## 1. `[SPEC-CODE GAP]` & Test Cũ Cần Đánh Dấu (`DEPRECATED`)

| Item / Case cũ | Trạng thái | Chi tiết |
| --- | --- | --- |
| `E2E-011-002`, `ST_RV_02` | `DEPRECATED` | Test tra cứu & tạo đánh giá bằng Guest handle; đã bỏ hoàn toàn (`401 REVIEW_NOT_AUTHORIZED`). Thay bằng `E2E-011-003` |
| `Report-5.1/validateGuestHandle_TC.csv` | `DEPRECATED` | Test `validateGuestHandle` cũ không còn áp dụng cho endpoint công khai |
| `ReviewEligibilityServiceTest#guestLookup_Success`, `#validateGuestHandle_*` | `DEPRECATED CODE TEST` | Vẫn test hàm legacy chưa dọn trong code dù controller trả `401` |
| `GAP-011-01` | **FIXED** | `ReviewController#createReview`/`editReview` đã bổ sung kiểm tra `actor.status() != ActorStatus.ACTIVE` (xác minh trong `ReviewMediaAndEligibilityIT`); giữ class legacy `GuestEligibilityHandle*` |
| `GAP-011-02` | **FIXED** | Đã tick `[x]` `011/tasks.md#T062`, giữ `T063` UI WIP; bổ sung `UTC-011-004` (`ReviewEligibilityServiceTest`) & `ITC-011-002` (`ReviewMediaAndEligibilityIT`) |

---

## 2. Bảng Thực Thi & Log Kết Quả Theo 4 Tầng

| Tầng | Case ID | Lệnh chạy / Tài liệu | Trạng thái | Tester | Ngày chạy | Kết quả |
| --- | --- | --- | --- | --- | --- | --- |
| Unit | `UTC-011-001..004` & MockMvc/Unit suite | `./mvnw.cmd test "-Dtest=ReviewMediaServiceTest,ReviewEligibilityServiceTest,ReviewApplicationServiceTest,ReviewControllerMockMvcTest,ReviewModerationServiceTest,ReviewPublicReadServiceTest,ReviewReplyServiceTest,ReviewImageSizeTest,InternalWorkshopAttendanceAdapterTest"` | PASS | Ngô Tiến Đạt | 2026-12-13 | `47/47 PASS` (`0` fail, `0` err, `0` skip) |
| Integration | `ITC-011-001` | [ITC-011-001](ITC-011-001--review-media-eligibility-and-technical-projection.md) | PASS | Ngô Tiến Đạt | 2026-12-13 | `42/42 PASS` (`ReviewControllerMockMvcTest` `10/10`, `InternalWorkshopAttendanceAdapterTest` `1/1`, unit suite `31/31`) |
| Integration | `ITC-011-002` | [ITC-011-002](ITC-011-002--review-media-cloudinary-and-balance-due-it.md) (`ReviewMediaAndEligibilityIT`) | PASS | Ngô Tiến Đạt | 2026-12-13 | `1/1 PASS` (`BALANCE_DUE`, `/reviews/media`, `401` HIDDEN guest, `403` SUSPENDED) |
| System & UAT | `E2E-011-003` | [E2E-011-003](E2E-011-003--member-cloudinary-review-photos-balance-gate-and-moderation.md) (`UAT-REV-001` mới) | `NOT_RUN` *(v2 template)* | Ngô Tiến Đạt | | UI teaser `DEFERRED (UI WIP)` |
