---
id: UTC-016-001
feature: 016-homepage-banner-studio
test_level: unit
test_case_type: A
source_ref: spec.md#FR-001
source_class: edu.fpt.sep490_g22.ppswbs_backend.features.homepagebanners.service.BannerStudioService
source_method: loadStudio
test_class: edu.fpt.sep490_g22.ppswbs_backend.features.homepagebanners.BannerStudioServiceTest
test_method: rejectsNonManagerActor
---

# UTC-016-001: Banner Studio — Từ chối truy cập nếu actor không phải Manager đang hoạt động

**Date created**: 2026-12-13
**Date updated**: 2026-12-13
**Author**: Bùi Trọng Thịnh
**Last updated by**: Ngô Tiến Đạt

## Test design

- Function code/name: `BannerStudioService#loadStudio` — Tải trạng thái draft & published của Banner Studio.
- Test requirement: `spec.md#FR-001` — Chỉ `MANAGER` đang `ACTIVE` mới được phép vào studio / lưu / hủy / xuất bản banner.
- Case type: A

### Preconditions

- Mockito isolation trên các repository `HomepageBanner*` và `SharedMediaFacade`.

### Test data and actions

- Action: Gọi `BannerStudioService#loadStudio(staffOrAdminOrMemberActor)`.

### Expected assertions

- Ném `HomepageBannerException` với `BANNER_ACCESS_DENIED` (HTTP `403`).

### Exception and log expectation

- 403 `BANNER_ACCESS_DENIED`.

## Execution

<!-- EXECUTION:START -->
- Latest status: NOT_RUN
- Executed at: NOT_RUN
- Executed by: NOT_RUN
- Command: ./mvnw test "-Dtest=BannerStudioServiceTest#rejectsNonManagerActor"
- Surefire evidence: NOT_RUN
- Actual result: NOT_RUN
- Runs: 0
- PASS: 0
- FAIL: 0
- ERROR: 0
- SKIPPED: 0
<!-- EXECUTION:END -->
