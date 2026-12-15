---
id: UTC-016-002
feature: 016-homepage-banner-studio
test_level: unit
test_case_type: A
source_ref: spec.md#FR-002
source_class: edu.fpt.sep490_g22.ppswbs_backend.features.homepagebanners.service.BannerStudioService
source_method: uploadDraftMedia
test_class: edu.fpt.sep490_g22.ppswbs_backend.features.homepagebanners.BannerStudioServiceTest
test_method: uploadAcquiresDraftLockAndBlocksOtherManager
---

# UTC-016-002: Banner Draft Lock — Upload media giữ khóa theo creator và chặn Manager thứ hai sửa đè

**Date created**: 2026-12-13
**Date updated**: 2026-12-13
**Author**: Bùi Trọng Thịnh
**Last updated by**: Ngô Tiến Đạt

## Test design

- Function code/name: `BannerStudioService#uploadDraftMedia` — Tải ảnh Layer 1 cho draft và khóa draft theo `draftOwnerId`.
- Test requirement: `spec.md#FR-002` — Chỉ Manager giữ khóa draft mới được upload/chỉnh sửa; Manager khác bị từ chối `409 BANNER_DRAFT_LOCKED_BY_OTHER`.
- Case type: A

### Preconditions

- Draft đang tồn tại với `draftOwnerId` của Manager A.

### Test data and actions

- Action: Manager B gọi `uploadDraftMedia(...)` / `saveDraft(...)`.

### Expected assertions

- Trả `409 BANNER_DRAFT_LOCKED_BY_OTHER`.

### Exception and log expectation

- 409 Conflict.

## Execution

<!-- EXECUTION:START -->
- Latest status: NOT_RUN
- Executed at: NOT_RUN
- Executed by: NOT_RUN
- Command: ./mvnw test "-Dtest=BannerStudioServiceTest#uploadAcquiresDraftLockAndBlocksOtherManager"
- Surefire evidence: NOT_RUN
- Actual result: NOT_RUN
- Runs: 0
- PASS: 0
- FAIL: 0
- ERROR: 0
- SKIPPED: 0
<!-- EXECUTION:END -->
