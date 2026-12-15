---
format_version: 2
id: E2E-016-001
feature: 016-homepage-banner-studio
test_level: e2e
test_case_type: N
source_ref: spec.md#FR-001,spec.md#FR-002,spec.md#FR-009,spec.md#FR-012
target_url: http://localhost:8080/api/v1/banner-management/studio
actor_role: Manager
browser_tool: browsermcp
health_urls:
  - http://localhost:8080/actuator/health
test_data:
  fixture: homepage-banner-studio-lifecycle
  account_ref: MANAGER_001
  isolation_key: E2E-016-001-20261213
cleanup:
  required: true
  method: restore-or-discard-test-draft
---

> **Phạm vi UI WIP:** Tạm bỏ qua kiểm tra lưới Layer 2 preview 80vh 3 viewport / carousel CSS trên browser (`DEFERRED (UI WIP)`); kiểm chứng đầy đủ luồng nghiệp vụ qua API Studio & Public Homepage Banner (`FR-001..012`).

# E2E-016-001: Vòng Đời Banner Studio — Lock Draft, Upload Cloudinary Media, Song Ngữ, Allowlist CTA & Publish

**Date created**: 2026-12-13
**Date updated**: 2026-12-13
**Author**: Bùi Trọng Thịnh
**Last updated by**: Ngô Tiến Đạt

## 1. Kịch bản kiểm thử (System FR + UAT `UAT-BANNER-001`)

1. **Chặn quyền (`FR-001`):** `STAFF` / `MEMBER` / `ADMIN` gọi `GET /api/v1/banner-management/studio` -> `403 BANNER_ACCESS_DENIED`. Guest đọc `GET /api/v1/homepage-banners` -> `200 OK`.
2. **Upload & Draft Lock (`FR-002`, `FR-012`):** Manager A tải ảnh (`POST /api/v1/banner-management/media-uploads` + `Idempotency-Key`) -> `201`, lưu `DRAFT` (`PUT /draft` + `If-Match-Version`). Manager B đọc `studio` -> xem được read-only, thử `PUT /draft` -> `409 BANNER_DRAFT_LOCKED_BY_OTHER`. Guest gọi `GET /api/v1/homepage-banners/media/{draftOnlyMediaId}` -> bị chặn `404`.
3. **Validation Publish (`FR-003`, `FR-005`, `FR-008`, `FR-009`):** Manager A thử publish thiếu `en` hoặc 0 slide hoặc external URL CTA -> `422 BANNER_VALIDATION_FAILED` / `BANNER_PUBLISH_SLIDE_COUNT_INVALID` / `BANNER_CTA_TARGET_UNAVAILABLE`.
4. **Publish & Stale CTA Safety:** Publish 2 slide hợp lệ -> `GET /api/v1/homepage-banners` trả tập mới (không còn cache cũ) và `GET /api/v1/homepage-banners/media/{publishedMediaId}` trả `200 OK` (`max-age=604800`). Sau khi ẩn/xóa sản phẩm mục tiêu của 1 CTA, public endpoint tự lược bỏ CTA stale đó mà không trả link chết 404.
5. **Kiểm tra `[SPEC-CODE GAP]`:** Kiểm tra trường `MethodArgumentNotValidException` trả mã `400 BANNER_VALIDATION_FAILED` thay vì `422` (`GAP-016-03`).

## 2. Bằng chứng thực thi

<!-- EXECUTION:START -->
- Latest status: NOT_RUN
- Executed at: NOT_RUN
- Executed by: NOT_RUN
- Actual result: NOT_RUN
<!-- EXECUTION:END -->
