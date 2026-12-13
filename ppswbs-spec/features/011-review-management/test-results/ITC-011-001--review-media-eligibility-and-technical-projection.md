---
id: ITC-011-001
feature: 011-review-management
test_level: integration
test_case_type: N
source_ref: tasks.md#T060,tasks.md#T062
provider_class: edu.fpt.sep490_g22.ppswbs_backend.features.reviewmanagement.controller.ReviewController
provider_method: getTechnicalProjection
consumer_module: edu.fpt.sep490_g22.ppswbs_backend.features.reviewmanagement
test_class: edu.fpt.sep490_g22.ppswbs_backend.features.reviewmanagement.ReviewControllerMockMvcTest
test_method: getTechnicalProjection_AsAdmin_Returns200
---

# ITC-011-001: Tích hợp FE-011 — Balance Due Gate (T060), Technical Projection RBAC & Reject Guest Lookup (401)

**Date created**: 2026-12-13
**Date updated**: 2026-12-13
**Author**: Ngô Tiến Đạt
**Last updated by**: Ngô Tiến Đạt

## 1. Mục tiêu

Kiểm chứng các controller & adapter test hiện có của `reviewmanagement` chưa có trong `Report-5.2`:
- `ReviewControllerMockMvcTest`: từ chối `POST /api/v1/review-eligibility/lookup` (`401`), cho `ADMIN`/`MANAGER` xem `/technical-projection`, chặn `MEMBER` (`403`), pagination cursor & validation.
- `InternalWorkshopAttendanceAdapterTest`: `BALANCE_DUE` chỉ chặn vé còn dư nợ chưa tất toán (`T060`).
- **Lưu ý thiếu IT:** Hiện chưa có `@SpringBootTest` IT nào phủ DB thật cho `POST /api/v1/reviews/media` và `GET /api/v1/reviews/{id}/media/{mediaId}` (đã đưa vào danh sách `Planned IT`).

## 2. Lệnh chạy & Kỳ vọng

- Chạy `./mvnw test "-Dtest=ReviewControllerMockMvcTest,InternalWorkshopAttendanceAdapterTest,ReviewApplicationServiceTest,ReviewMediaServiceTest,ReviewModerationServiceTest,ReviewPublicReadServiceTest,ReviewReplyServiceTest,ReviewImageSizeTest"` -> 100% PASS.

## 3. Bằng chứng thực thi

<!-- EXECUTION:START -->
- Latest status: NOT_RUN
- Executed at: NOT_RUN
- Executed by: NOT_RUN
- Command: `./mvnw test "-Dtest=ReviewControllerMockMvcTest,InternalWorkshopAttendanceAdapterTest,ReviewApplicationServiceTest,ReviewMediaServiceTest,ReviewModerationServiceTest,ReviewPublicReadServiceTest,ReviewReplyServiceTest,ReviewImageSizeTest"`
- Actual result: NOT_RUN
<!-- EXECUTION:END -->
