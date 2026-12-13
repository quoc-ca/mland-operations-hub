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
| `GAP-011-01` | `[SPEC-CODE GAP]` | `ReviewController#createReview`/`editReview` chỉ check `role == MEMBER` mà chưa check `actor.status() == ACTIVE` (nhờ `IdentityGateFilter` chặn ở ngoài); các lớp `GuestEligibilityHandle*` vẫn nằm trong code |
| `GAP-011-02` | `[SPEC-CODE GAP]` | `011/tasks.md` `T062`–`T064` (Cloudinary UI/E2E) vẫn để `- [ ]` dù Backend & Frontend đã có code; chưa có `@SpringBootTest` IT DB thật cho `/reviews/media` |

---

## 2. Bảng Thực Thi & Log Kết Quả Theo 4 Tầng

| Tầng | Case ID | Lệnh chạy / Tài liệu | Trạng thái | Tester | Ngày chạy | Kết quả |
| --- | --- | --- | --- | --- | --- | --- |
| Unit | `UTC-011-001..003` | `./mvnw test "-Dtest=ReviewMediaServiceTest,ReviewApplicationServiceTest,ReviewModerationServiceTest,ReviewPublicReadServiceTest,ReviewReplyServiceTest,ReviewImageSizeTest,InternalWorkshopAttendanceAdapterTest"` | NEW (NOT_RUN) | Ngô Tiến Đạt | | Pass validator |
| Unit *(Planned)* | `UTC-011-P01` | Unit test riêng cho `ReviewEligibilityService#getMemberEligibleSources` (`BALANCE_DUE` + retail lines + `delivered` vs `paid`) | PLANNED UNIT | Ngô Tiến Đạt | | |
| Integration | `ITC-011-001` | [ITC-011-001](ITC-011-001--review-media-eligibility-and-technical-projection.md) | NEW (NOT_RUN) | Ngô Tiến Đạt | | |
| Integration *(Planned)* | `ITC-011-P01` | `@SpringBootTest` + MySQL test DB cho `POST /api/v1/reviews/media`, `GET .../media/{mediaId}`, và `GET /api/v1/reviews/eligible-sources` | PLANNED IT | Ngô Tiến Đạt | | Chưa có `*IT` DB thật |
| System & UAT | `E2E-011-003` | [E2E-011-003](E2E-011-003--member-cloudinary-review-photos-balance-gate-and-moderation.md) (`UAT-REV-001` mới) | NEW (NOT_RUN) | Ngô Tiến Đạt | | UI teaser `DEFERRED (UI WIP)` |
