---
id: UTC-016-005
feature: 016-homepage-banner-studio
test_level: unit
test_case_type: N
source_ref: spec.md#FR-009
source_class: edu.fpt.sep490_g22.ppswbs_backend.features.homepagebanners.service.BannerValidationService
source_method: resolveCtaPath
test_class: edu.fpt.sep490_g22.ppswbs_backend.features.homepagebanners.BannerValidationServiceTest
test_method: collectsStaleWarningsAndResolvesPaths
---

# UTC-016-005: CTA Targets — Phân giải allowlist path & thu thập cảnh báo khi sản phẩm/gói CTA ngừng xuất bản

**Date created**: 2026-12-13
**Date updated**: 2026-12-13
**Author**: Bùi Trọng Thịnh
**Last updated by**: Ngô Tiến Đạt

## Test design

- Function code/name: `BannerValidationService#resolveCtaPath` / `collectStaleWarnings` — Kiểm tra và phân giải đường dẫn CTA an toàn.
- Test requirement: `spec.md#FR-009` — Chỉ nhận trang/product/package hợp lệ trong allowlist và phát hiện CTA stale khi mục tiêu không còn xuất bản.
- Case type: N

### Preconditions

- Slide chứa CTA trỏ đến PAGE, PRODUCT và WORKSHOP_PACKAGE (có cả ID còn publish và ID đã ngưng).

### Test data and actions

- Action: Gọi `resolveCtaPath(...)` & `collectStaleWarnings(...)`.

### Expected assertions

- Trả đúng path hợp lệ và liệt kê cảnh báo cho CTA trỏ tới mục tiêu đã gỡ/ẩn.

### Exception and log expectation

- None.

## Execution

<!-- EXECUTION:START -->
- Latest status: NOT_RUN
- Executed at: NOT_RUN
- Executed by: NOT_RUN
- Command: ./mvnw test "-Dtest=BannerValidationServiceTest#collectsStaleWarningsAndResolvesPaths"
- Surefire evidence: NOT_RUN
- Actual result: NOT_RUN
- Runs: 0
- PASS: 0
- FAIL: 0
- ERROR: 0
- SKIPPED: 0
<!-- EXECUTION:END -->
