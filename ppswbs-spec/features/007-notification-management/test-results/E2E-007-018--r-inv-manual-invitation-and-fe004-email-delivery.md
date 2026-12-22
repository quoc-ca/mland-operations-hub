---
format_version: 2
id: E2E-007-018
feature: 007-notification-management
test_level: e2e
test_case_type: A
source_ref: spec.md#FR-034,spec.md#FR-035,spec.md#FR-027
target_url: http://localhost:8080/api/v1/notification-requests
actor_role: Admin
browser_tool: browsermcp
health_urls:
  - http://localhost:8080/actuator/health
test_data:
  fixture: notification-r-inv-manual-and-fe004
  account_ref: ADMIN_001
  isolation_key: E2E-007-018-20261213
cleanup:
  required: false
  method: none
---

> **Phạm vi UI WIP:** Tạm bỏ qua kiểm tra bố cục màn hình Admin Notifications UI; tập trung kiểm thử API RBAC (`/404` masking note cho UI), `GET .../manual-invitation`, `POST .../redeliver` và kích hoạt email FE-004.

# E2E-007-018: Notification R-INV Manual Invitation, RBAC Isolation & Email Giao Dịch FE-004

**Date created**: 2026-12-13
**Date updated**: 2026-12-13
**Author**: Bùi Trọng Thịnh
**Last updated by**: Ngô Tiến Đạt

## 1. Kịch bản kiểm thử (API / System + UAT)

1. **RBAC API:** `STAFF` / `MEMBER` gọi `/api/v1/notification-templates` hoặc `/api/v1/notification-requests` -> `403`. *(Route masking UI `/404` -> `DEFERRED (UI WIP)`).*
2. **R-INV Manual Fallback (`FR-034`):** Sau khi 1 bản ghi `INTERNAL_ACCOUNT_INVITATION` thất bại đủ 2 lần và link còn hạn, `ADMIN` gọi `GET /api/v1/notification-requests/{id}/manual-invitation` -> `200 OK`, header `Cache-Control: no-store`, nội dung chứa subject/HTML/text; `MANAGER`/`STAFF` gọi -> `403`.
3. **FE-004 Transactional Emails (`FR-035`..`FR-038`):** Trigger `CUSTOM_ORDER_QUOTE_APPROVED`, `DESIGN_REQUEST_REJECTED`, `DESIGN_REQUEST_CLARIFICATION_REQUIRED` và xác nhận bản ghi notification được enqueue đúng template active và HTML escaped.
4. **Cờ `[SPEC-CODE GAP]`:** Kiểm tra `POST /api/v1/notification-requests/{id}/redeliver` (`OperationalService#redeliverWithRefreshedCredential` — hiện chưa gọi lại facade nguồn để cấp credential mới theo `FR-019`).

## 2. Bằng chứng thực thi

<!-- EXECUTION:START -->
- Latest status: NOT_RUN
- Executed at: NOT_RUN
- Executed by: NOT_RUN
- Test data: NOT_RUN
- Actual result: NOT_RUN
<!-- EXECUTION:END -->
