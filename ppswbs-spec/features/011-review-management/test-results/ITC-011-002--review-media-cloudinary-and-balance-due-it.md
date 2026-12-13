---
id: ITC-011-002
feature: 011-review-management
test_level: integration
test_case_type: B
source_ref: tasks.md#T060,tasks.md#T062
provider_class: edu.fpt.sep490_g22.ppswbs_backend.features.reviewmanagement.controller.ReviewController
provider_method: uploadReviewMedia
consumer_module: edu.fpt.sep490_g22.ppswbs_backend.features.reviewmanagement
test_class: edu.fpt.sep490_g22.ppswbs_backend.features.reviewmanagement.ReviewMediaAndEligibilityIT
test_method: eligibleSourcesBalanceDue_cloudinaryUploadAndVisibilityIsolation
---

# ITC-011-002: Tích hợp `/reviews/eligible-sources` (`BALANCE_DUE`), `/reviews/media` Cloudinary & Cô lập hiển thị

**Date created**: 2026-12-13
**Date updated**: 2026-12-13
**Author**: Ngô Tiến Đạt
**Last updated by**: Ngô Tiến Đạt

## 1. Mục tiêu

Kiểm chứng toàn bộ hợp đồng `@SpringBootTest` + Spring Security cho Feature `011` (`T060`, `T062`):
- `GET /api/v1/reviews/eligible-sources` trả trạng thái `BALANCE_DUE` với vé chưa tất toán.
- `POST /api/v1/reviews/media` tải ảnh qua `SharedMediaFacade` (`201 Created`) và `POST /api/v1/reviews` chặn `data:image/...` (`400 REVIEW_IMAGE_BASE64_NOT_ALLOWED`).
- `GET /api/v1/reviews/{id}/media/{mediaId}` cho phép xem khi `PUBLIC` và chặn (`401`) khách ngoài (`Guest`) sau khi Staff chuyển `HIDDEN`.
- Member `SUSPENDED` bị chặn (`403`) khi tạo đánh giá mới (`GAP-011-01`).

## 2. Lệnh chạy

- `./mvnw test "-Dtest=ReviewMediaAndEligibilityIT"`

## 3. Bằng chứng thực thi

<!-- EXECUTION:START -->
- Latest status: PASS
- Executed at: 2026-12-13T21:24:28+07:00
- Executed by: Ngô Tiến Đạt
- Command: `./mvnw.cmd test "-Dtest=ReviewMediaAndEligibilityIT"`
- Surefire evidence: target `ppswbs_backend/target/surefire-reports/TEST-edu.fpt.sep490_g22.ppswbs_backend.features.reviewmanagement.ReviewMediaAndEligibilityIT.xml` (ReviewMediaAndEligibilityIT 1/1)
- Actual result: PASS (1/1 tests passed, 0 failures, 0 errors, 0 skipped)
<!-- EXECUTION:END -->
