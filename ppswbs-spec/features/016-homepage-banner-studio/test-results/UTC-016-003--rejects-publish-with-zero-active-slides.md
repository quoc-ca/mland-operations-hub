---
id: UTC-016-003
feature: 016-homepage-banner-studio
test_level: unit
test_case_type: A
source_ref: spec.md#FR-003
source_class: edu.fpt.sep490_g22.ppswbs_backend.features.homepagebanners.service.BannerValidationService
source_method: validateForPublish
test_class: edu.fpt.sep490_g22.ppswbs_backend.features.homepagebanners.BannerValidationServiceTest
test_method: rejectsPublishWithZeroActiveSlides
---

# UTC-016-003: Validation Publish — Từ chối xuất bản khi số slide active bằng 0 (hoặc > 5)

**Date created**: 2026-12-13
**Date updated**: 2026-12-13
**Author**: Bùi Trọng Thịnh
**Last updated by**: Ngô Tiến Đạt

## Test design

- Function code/name: `BannerValidationService#validateForPublish` — Kiểm tra ràng buộc toàn bộ tập slide trước khi publish.
- Test requirement: `spec.md#FR-003` — Tập publish phải có từ 1 đến 5 slide active.
- Case type: A

### Preconditions

- Danh sách slide rỗng hoặc tất cả slide đang ẩn.

### Test data and actions

- Action: Gọi `BannerValidationService#validateForPublish(...)`.

### Expected assertions

- Ném lỗi `422 BANNER_PUBLISH_SLIDE_COUNT_INVALID`.

### Exception and log expectation

- 422 Unprocessable Entity.

## Execution

<!-- EXECUTION:START -->
- Latest status: NOT_RUN
- Executed at: NOT_RUN
- Executed by: NOT_RUN
- Command: ./mvnw test "-Dtest=BannerValidationServiceTest#rejectsPublishWithZeroActiveSlides"
- Surefire evidence: NOT_RUN
- Actual result: NOT_RUN
- Runs: 0
- PASS: 0
- FAIL: 0
- ERROR: 0
- SKIPPED: 0
<!-- EXECUTION:END -->
