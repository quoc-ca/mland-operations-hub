---
id: UTC-004-005
feature: 004-ai-chatbox-analysis-and-suggestion
test_level: unit
test_case_type: A
source_ref: tasks.md#T043
source_class: edu.fpt.sep490_g22.ppswbs_backend.designreview.infrastructure.CloudinaryReferenceImageStorageAdapter
source_method: store
test_class: edu.fpt.sep490_g22.ppswbs_backend.designreview.PersistentReferenceImageStorageTest
test_method: cloudinaryMode_failsClosed503WhenUnconfigured_withoutLocalFallback
---

# UTC-004-005: Cloudinary Media (T043) — Chặn fail-closed 503 khi thiếu cấu hình Cloudinary (không fallback lưu đĩa local)

**Date created**: 2026-12-13
**Date updated**: 2026-12-13
**Author**: Ngô Tiến Đạt
**Last updated by**: Ngô Tiến Đạt

## Test design

- Function code/name: `CloudinaryReferenceImageStorageAdapter#store` — Lưu trữ ảnh tham chiếu vào Cloudinary (`type=authenticated`).
- Test requirement: `tasks.md#T043` (`Session 2026-12-10`) — Khi bật chế độ `cloudinary` nhưng thiếu credentials/cấu hình, hệ thống phải fail-closed trả `503 IMAGE_STORAGE_UNAVAILABLE` và tuyệt đối không fallback lưu đĩa local.
- Case type: A

### Preconditions

- Khởi tạo bean storage ở mode `cloudinary` nhưng credentials trống.

### Test data and actions

- Action: Gọi upload qua `ReferenceImageStoragePort#store(...)`.

### Expected assertions

- Ném lỗi HTTP `503` (`IMAGE_STORAGE_UNAVAILABLE`), không tạo bất kỳ file nào trên thư mục đĩa local.

### Exception and log expectation

- 503 Service Unavailable (`IMAGE_STORAGE_UNAVAILABLE`).

## Execution

<!-- EXECUTION:START -->
- Latest status: PASS
- Executed at: 2026-12-13T21:24:28+07:00
- Executed by: Ngô Tiến Đạt
- Command: ./mvnw.cmd test "-Dtest=PersistentReferenceImageStorageTest" (executed with DatNT 31-class unit batch, JDK 21)
- Surefire evidence: ppswbs_backend/target/surefire-reports/TEST-edu.fpt.sep490_g22.ppswbs_backend.designreview.PersistentReferenceImageStorageTest.xml (testcase cloudinaryMode_failsClosed503WhenUnconfigured_withoutLocalFallback verified PASS within 3/3)
- Actual result: PASS (PersistentReferenceImageStorageTest: 3/3 tests passed, 0 failures, 0 errors, 0 skipped)
- Runs: 3
- PASS: 3
- FAIL: 0
- ERROR: 0
- SKIPPED: 0
<!-- EXECUTION:END -->
