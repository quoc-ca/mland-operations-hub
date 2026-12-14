---
id: ITC-016-001
feature: 016-homepage-banner-studio
test_level: integration
test_case_type: N
source_ref: spec.md#FR-001,spec.md#FR-012
provider_class: edu.fpt.sep490_g22.ppswbs_backend.features.homepagebanners.controller.BannerManagementController
provider_method: uploadBannerMedia
consumer_module: edu.fpt.sep490_g22.ppswbs_backend.features.homepagebanners
test_class: edu.fpt.sep490_g22.ppswbs_backend.features.homepagebanners.BannerControllersMockMvcTest
test_method: uploadBannerMediaReturns201
---

# ITC-016-001: Tích hợp Controller & Security — Public Cache 7 ngày, Studio Media No-Store & Xung đột Version 409

**Date created**: 2026-12-13
**Date updated**: 2026-12-13
**Author**: Bùi Trọng Thịnh
**Last updated by**: Ngô Tiến Đạt

## 1. Mục tiêu

Kiểm chứng toàn bộ `BannerControllersMockMvcTest` (`5` test cases):
- `GET /api/v1/homepage-banners` & `GET /api/v1/homepage-banners/media/{mediaId}` cho phép truy cập public và trả `Cache-Control: max-age=604800, public`.
- `GET /api/v1/banner-management/media/{mediaId}` trả `Cache-Control: no-store`.
- `POST /api/v1/banner-management/media-uploads` trả `201` (yêu cầu `MANAGER`).
- `POST /api/v1/banner-management/draft/publish` xung đột lock/version trả `409`.

## 2. Lệnh chạy & Kỳ vọng

- Chạy `./mvnw test "-Dtest=BannerControllersMockMvcTest"` -> 5/5 tests PASS.

## 3. Bằng chứng thực thi

<!-- EXECUTION:START -->
- Latest status: NOT_RUN
- Executed at: NOT_RUN
- Executed by: NOT_RUN
- Command: `./mvnw test "-Dtest=BannerControllersMockMvcTest"`
- Actual result: NOT_RUN
<!-- EXECUTION:END -->
