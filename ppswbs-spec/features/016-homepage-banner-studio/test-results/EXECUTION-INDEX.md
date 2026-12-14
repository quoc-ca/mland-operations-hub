# Feature 016 — Homepage Banner Studio: Test Audit & Execution Index

**Date created**: 2026-12-13  
**Date updated**: 2026-12-13  
**Feature Owner**: Bùi Trọng Thịnh  
**Last updated by**: Ngô Tiến Đạt  
**UI WIP Policy**: Các bài kiểm tra giao diện 3 viewport (`80vh` Laptop/Tablet/Phone), carousel UI và grid editor gắn `DEFERRED (UI WIP)`; tập trung kiểm chứng Backend Unit, MockMvc/API Integration & Business UAT qua API.

---

## 1. `[SPEC-CODE GAP]` Cần Lưu Ý Khi Chạy Test

| ID | Nội dung lệch | Hành động |
| --- | --- | --- |
| `GAP-016-01` | `016/tasks.md` `T002`–`T026` vẫn để `- [ ]` dù Backend (`features/homepagebanners`, `V219`) và Frontend (`features/homepage-banners`) đã có code | Đối chiếu cập nhật status sau khi chạy bộ test |
| `GAP-016-02` | `tasks.md` `T004` đặt tên migration là `V217__homepage_banner_studio.sql`, thực tế trong repo là `V219__homepage_banner_studio.sql` | Lưu ý khi chạy DB verify |
| `GAP-016-03` | `HomepageBannerErrorCode.BANNER_VALIDATION_FAILED` ánh xạ `422`, trong khi `HomepageBannerExceptionHandler#handleValidation` (DTO `@Valid`) trả HTTP `400` cùng code `BANNER_VALIDATION_FAILED` | Xác nhận ở `E2E-016-001` |

---

## 2. Bảng Thực Thi & Log Kết Quả Theo 4 Tầng

| Tầng | Case ID | Lệnh chạy / Kịch bản | Trạng thái | Tester | Ngày chạy | Kết quả |
| --- | --- | --- | --- | --- | --- | --- |
| Unit | `UTC-016-001..005` | `./mvnw test "-Dtest=BannerStudioServiceTest,BannerValidationServiceTest"` | NEW (NOT_RUN) | Bùi Trọng Thịnh | | Pass validator |
| Unit *(Planned)* | `UTC-016-P01` | `PublicBannerQueryServiceTest` (lược bỏ CTA stale khi target ngừng publish, kiểm tra published media) | PLANNED UNIT | Bùi Trọng Thịnh | | Bổ sung Java `*Test` |
| Integration | `ITC-016-001` | `./mvnw test "-Dtest=BannerControllersMockMvcTest"` | NEW (NOT_RUN) | Bùi Trọng Thịnh | | |
| Integration *(Planned)* | `ITC-016-P01` | Full `@SpringBootTest` + MySQL test DB cho `V219`, `SharedMediaFacade` attach/release khi publish/discard | PLANNED IT | Bùi Trọng Thịnh | | Chưa có `*IT` DB thật |
| System & UAT | `E2E-016-001` | [E2E-016-001](E2E-016-001--banner-studio-draft-lock-publish-and-public-api.md) (`UAT-BANNER-001`) | NEW (NOT_RUN) | Bùi Trọng Thịnh | | UI 3-viewport preview `DEFERRED (UI WIP)` |
