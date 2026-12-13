---
id: UTC-011-001
feature: 011-review-management
test_level: unit
test_case_type: A
source_ref: tasks.md#T061
source_class: edu.fpt.sep490_g22.ppswbs_backend.features.reviewmanagement.service.ReviewMediaService
source_method: uploadReviewMedia
test_class: edu.fpt.sep490_g22.ppswbs_backend.features.reviewmanagement.ReviewMediaServiceTest
test_method: uploadReviewMedia_failsClosed503WhenStorageUnavailable
---

# UTC-011-001: Review Cloudinary (T061) — Trả 503 fail-closed khi kho ảnh Cloudinary chưa sẵn sàng

**Date created**: 2026-12-13
**Date updated**: 2026-12-13
**Author**: Ngô Tiến Đạt
**Last updated by**: Ngô Tiến Đạt

## Test design

- Function code/name: `ReviewMediaService#uploadReviewMedia` — Tải ảnh đính kèm đánh giá ở trạng thái staging thông qua `SharedMediaFacade`.
- Test requirement: `tasks.md#T061` (`2026-12-11` Cloudinary migration) — Khi hạ tầng Cloudinary không khả dụng/chưa cấu hình, trả lỗi fail-closed `503 REVIEW_IMAGE_STORAGE_UNAVAILABLE` và không fallback sang lưu DB base64 hay local.
- Case type: A

### Preconditions

- Mockito isolation: `SharedMediaFacade` báo lỗi hạ tầng không khả dụng.

### Test data and actions

- Action: Gọi `ReviewMediaService#uploadReviewMedia(...)` với Member hợp lệ.

### Expected assertions

- Ném lỗi HTTP `503` với code `REVIEW_IMAGE_STORAGE_UNAVAILABLE`.

### Exception and log expectation

- 503 Service Unavailable.

## Execution

<!-- EXECUTION:START -->
- Latest status: PASS
- Executed at: 2026-12-13T21:24:28+07:00
- Executed by: Ngô Tiến Đạt
- Command: ./mvnw.cmd test "-Dtest=ReviewMediaServiceTest" (executed with DatNT 31-class unit batch, JDK 21)
- Surefire evidence: ppswbs_backend/target/surefire-reports/TEST-edu.fpt.sep490_g22.ppswbs_backend.features.reviewmanagement.ReviewMediaServiceTest.xml (testcase uploadReviewMedia_failsClosed503WhenStorageUnavailable verified PASS within 4/4)
- Actual result: PASS (ReviewMediaServiceTest: 4/4 tests passed, 0 failures, 0 errors, 0 skipped)
- Runs: 4
- PASS: 4
- FAIL: 0
- ERROR: 0
- SKIPPED: 0
<!-- EXECUTION:END -->
