---
format_version: 2
id: E2E-009-006
feature: 009-administrative-parameter-configuration
test_level: e2e
test_case_type: B
source_ref: spec.md#user-journey-and-acceptance
target_url: http://localhost:8080/api/v1/admin/workshop-ring-difficulty/active
actor_role: Admin
browser_tool: browsermcp
health_urls:
  - http://localhost:8080/actuator/health
test_data:
  fixture: admin-ring-difficulty-3d-v2
  account_ref: ADMIN_001
  isolation_key: E2E-009-006-20261213
cleanup:
  required: false
  method: none
---

> **Phạm vi UI WIP:** Tạm bỏ qua kiểm tra giao diện form `/admin/ring-difficulty`; tập trung kiểm chứng API Preview/Publish bộ tham số mới (bao gồm `PROFILE_3D`, `TEXTURE_3D`, `multiSectorBonus` & `STD-3D-MULTI-SECTOR`), bỏ Wax/Silver Clay cũ.

# E2E-009-006: Cấu hình Ngưỡng Độ Khó Nhẫn — Tham số 3D (`PROFILE_3D`, `TEXTURE_3D`, `multiSectorBonus`) & Preview Impact

**Date created**: 2026-12-13
**Date updated**: 2026-12-13
**Author**: Đào Trọng Khương
**Last updated by**: Ngô Tiến Đạt

## 1. Kịch bản kiểm thử (System FR + UAT)

1. `ADMIN` gọi `GET /api/v1/admin/workshop-ring-difficulty/active` -> kiểm tra payload chứa `PROFILE_3D`, `TEXTURE_3D`, `multiSectorBonus` và **không** yêu cầu tham số Wax Casting hay Silver Clay cũ.
2. `MANAGER` hoặc `STAFF` hoặc Admin bị `SUSPENDED` gọi API -> trả `403`.
3. `ADMIN` gọi `POST /api/v1/admin/workshop-ring-difficulty/preview` với ngưỡng hợp lệ -> nhận `previewReference` + báo cáo tác động lên model 2D/3D active và trường hợp chuẩn `STD-3D-MULTI-SECTOR`.
4. Thử publish khi chưa preview (`PREVIEW_REQUIRED` 400), sai/sửa payload sau preview (`PREVIEW_MISMATCH` 409), sai `policyVersion` (`409 POLICY_VERSION_CONFLICT`), và cấu hình khiến mẫu đang `ACTIVE` vượt ngưỡng `TOO_RISKY` (`422 INVALID_POLICY` / `MODEL_TOO_RISKY`).
5. Publish hợp lệ kèm `Idempotency-Key` -> `201 Created`, phiên bản mới active, replay cùng key trả kết quả cũ.
6. **Ghi chú `[SPEC-CODE GAP]`:** Đối chiếu `009/spec.md` (vẫn nhắc Wax Casting / Silver Clay cũ) với `012/spec.md` §4.1 (`2026-12-12`) để cập nhật đồng bộ tài liệu 009.

## 2. Bằng chứng thực thi

<!-- EXECUTION:START -->
- Latest status: NOT_RUN
- Executed at: NOT_RUN
- Executed by: NOT_RUN
- Test data: NOT_RUN
- Actual result: NOT_RUN
<!-- EXECUTION:END -->
