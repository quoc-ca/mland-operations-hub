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
- Latest status: NOT_RUN
- Executed at: NOT_RUN
- Executed by: NOT_RUN
- Command: ./mvnw test "-Dtest=ReviewMediaServiceTest#attachReviewImages_rejectsNewInlineBase64"
- Surefire evidence: NOT_RUN
- Actual result: NOT_RUN
- Runs: 0
- PASS: 0
- FAIL: 0
- ERROR: 0
- SKIPPED: 0
<!-- EXECUTION:END -->
