---
id: UTC-011-003
feature: 011-review-management
test_level: unit
test_case_type: A
source_ref: tasks.md#T061
source_class: edu.fpt.sep490_g22.ppswbs_backend.features.reviewmanagement.service.ReviewMediaService
source_method: attachReviewImages
test_class: edu.fpt.sep490_g22.ppswbs_backend.features.reviewmanagement.ReviewMediaServiceTest
test_method: attachReviewImages_rejectsNewInlineBase64
---

# UTC-011-003: Review Media Guard — Từ chối chuỗi ảnh inline Base64 mới (REVIEW_IMAGE_BASE64_NOT_ALLOWED)

**Date created**: 2026-12-13
**Date updated**: 2026-12-13
**Author**: Ngô Tiến Đạt
**Last updated by**: Ngô Tiến Đạt

## Test design

- Function code/name: `ReviewMediaService#attachReviewImages` — Gắn URL media hợp lệ vào review và chặn `data:image/...` mới.
- Test requirement: `tasks.md#T061` — Từ chối mọi `data:image/...` mới trong payload tạo/sửa review với lỗi `REVIEW_IMAGE_BASE64_NOT_ALLOWED`, trong khi vẫn giữ tương thích đọc ảnh cũ.
- Case type: A

### Preconditions

- Payload review mới gửi kèm URL `data:image/png;base64,...`.

### Test data and actions

- Action: Gọi `ReviewMediaService#attachReviewImages(...)`.

### Expected assertions

- Ném lỗi với mã `REVIEW_IMAGE_BASE64_NOT_ALLOWED` (HTTP `400`).

### Exception and log expectation

- 400 Bad Request.

## Execution

<!-- EXECUTION:START -->
- Latest status: PASS
- Executed at: 2026-12-13T21:24:28+07:00
- Executed by: Ngô Tiến Đạt
- Command: ./mvnw.cmd test "-Dtest=ReviewMediaServiceTest" (executed with DatNT 31-class unit batch, JDK 21)
- Surefire evidence: ppswbs_backend/target/surefire-reports/TEST-edu.fpt.sep490_g22.ppswbs_backend.features.reviewmanagement.ReviewMediaServiceTest.xml (testcase attachReviewImages_rejectsNewInlineBase64 verified PASS within 4/4)
- Actual result: PASS (ReviewMediaServiceTest: 4/4 tests passed, 0 failures, 0 errors, 0 skipped)
- Runs: 4
- PASS: 4
- FAIL: 0
- ERROR: 0
- SKIPPED: 0
<!-- EXECUTION:END -->
