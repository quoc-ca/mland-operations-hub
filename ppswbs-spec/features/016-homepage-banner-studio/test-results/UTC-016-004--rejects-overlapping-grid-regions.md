---
id: UTC-016-004
feature: 016-homepage-banner-studio
test_level: unit
test_case_type: A
source_ref: spec.md#FR-005
source_class: edu.fpt.sep490_g22.ppswbs_backend.features.homepagebanners.service.BannerValidationService
source_method: validateForDraft
test_class: edu.fpt.sep490_g22.ppswbs_backend.features.homepagebanners.BannerValidationServiceTest
test_method: rejectsOverlappingGridRegions
---

# UTC-016-004: Layer 2 Grid Rules — Từ chối các vùng lưới Layer 2 bị đè lên nhau (overlapping)

**Date created**: 2026-12-13
**Date updated**: 2026-12-13
**Author**: Bùi Trọng Thịnh
**Last updated by**: Ngô Tiến Đạt

## Test design

- Function code/name: `BannerValidationService#validateForDraft` — Kiểm tra lưới 1..8 x 1..8 và tính không giao nhau của các block nội dung.
- Test requirement: `spec.md#FR-005` — Các vùng block Eyebrow / Heading / Description / CTA không được chồng lấn lên nhau.
- Case type: A

### Preconditions

- Slide chứa ít nhất 2 block có tọa độ lưới chồng lấn.

### Test data and actions

- Action: Gọi `BannerValidationService#validateForDraft(...)`.

### Expected assertions

- Ném lỗi `422 BANNER_VALIDATION_FAILED`.

### Exception and log expectation

- 422 Unprocessable Entity.

## Execution

<!-- EXECUTION:START -->
- Latest status: NOT_RUN
- Executed at: NOT_RUN
- Executed by: NOT_RUN
- Command: ./mvnw test "-Dtest=BannerValidationServiceTest#rejectsOverlappingGridRegions"
- Surefire evidence: NOT_RUN
- Actual result: NOT_RUN
- Runs: 0
- PASS: 0
- FAIL: 0
- ERROR: 0
- SKIPPED: 0
<!-- EXECUTION:END -->
