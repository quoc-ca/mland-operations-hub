---
id: UTC-011-002
feature: 011-review-management
test_level: unit
test_case_type: A
source_ref: tasks.md#T061
source_class: edu.fpt.sep490_g22.ppswbs_backend.features.reviewmanagement.service.ReviewMediaService
source_method: openReviewMedia
test_class: edu.fpt.sep490_g22.ppswbs_backend.features.reviewmanagement.ReviewMediaServiceTest
test_method: openReviewMedia_enforcesPublicVsHiddenVisibility
---

# UTC-011-002: Review Media Access — Kiểm soát hiển thị ảnh theo trạng thái PUBLIC vs HIDDEN/REMOVED

**Date created**: 2026-12-13
**Date updated**: 2026-12-13
**Author**: Ngô Tiến Đạt
**Last updated by**: Ngô Tiến Đạt

## Test design

- Function code/name: `ReviewMediaService#openReviewMedia` — Đọc luồng bytes ảnh của review theo quyền & trạng thái kiểm duyệt.
- Test requirement: `tasks.md#T061` — Review `PUBLIC` cho phép người dùng công khai xem ảnh; review `HIDDEN`/`REMOVED` chặn người ngoài và chỉ cho phép Staff/Manager/Admin theo chính sách.
- Case type: A

### Preconditions

- Review có ảnh đính kèm chuyển từ `PUBLIC` sang `HIDDEN`.

### Test data and actions

- Action: Gọi `ReviewMediaService#openReviewMedia(reviewId, mediaId, guestOrOtherMemberActor)`.

### Expected assertions

- Trả ảnh khi `PUBLIC`; từ chối (`404`/`403`) khi bị ẩn/gỡ đối với người ngoài.

### Exception and log expectation

- Không làm lộ ảnh của review đã bị gỡ/ẩn.

## Execution

<!-- EXECUTION:START -->
- Latest status: PASS
- Executed at: 2026-12-13T21:24:28+07:00
- Executed by: Ngô Tiến Đạt
- Command: ./mvnw.cmd test "-Dtest=ReviewMediaServiceTest" (executed with DatNT 31-class unit batch, JDK 21)
- Surefire evidence: ppswbs_backend/target/surefire-reports/TEST-edu.fpt.sep490_g22.ppswbs_backend.features.reviewmanagement.ReviewMediaServiceTest.xml (testcase openReviewMedia_enforcesPublicVsHiddenVisibility verified PASS within 4/4)
- Actual result: PASS (ReviewMediaServiceTest: 4/4 tests passed, 0 failures, 0 errors, 0 skipped)
- Runs: 4
- PASS: 4
- FAIL: 0
- ERROR: 0
- SKIPPED: 0
<!-- EXECUTION:END -->
