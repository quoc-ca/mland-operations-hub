---
format_version: 2
id: E2E-014-001
feature: 014-navigation-shell
test_level: e2e
test_case_type: A
source_ref: spec.md#FR-001,spec.md#FR-002
target_url: http://localhost:5173/operations
actor_role: Manager
browser_tool: browsermcp
health_urls:
  - http://localhost:5173
test_data:
  fixture: navigation-route-matrix-after-v237
  account_ref: MANAGER_001
  isolation_key: E2E-014-001-20261213
cleanup:
  required: false
  method: none
---

> **Phạm vi UI WIP:** Bỏ qua kiểm tra thẩm mỹ CSS/dropdown/badge UI (`DEFERRED (UI WIP)`); khi chạy chỉ kiểm tra điều hướng RBAC, chặn đường dẫn `/carrier*` trả `/404`, và không rò dữ liệu endpoint sai vai trò.

# E2E-014-001: Kiểm Tra Ranh Giới Route Theo Role, Chặn `/carrier*` (`V237`) & `/404` Masking

**Date created**: 2026-12-13
**Date updated**: 2026-12-13
**Author**: Ngô Tiến Đạt
**Last updated by**: Ngô Tiến Đạt

## 1. Kịch bản kiểm thử (System FR + UAT Boundary)

1. Đăng nhập lần lượt `GUEST`, `MEMBER`, `STAFF`, `MANAGER`, `ADMIN`:
   - Mở `/carrier`, `/carrier/orders`, `/carrier/stats` -> đều phải trả `/404`, không gọi bất kỳ API `/api/v1/carrier/*` nào.
   - `STAFF` / `MEMBER` mở `/operations/manager-home` hoặc `/system/banners` hoặc `/manager/dashboard` -> bị mask sang `/404` trước khi gọi dữ liệu.
   - `ADMIN` chỉ vào khu `/admin/*`, thử mở `/operations/workshop/sessions` hoặc `/operations/tickets/change-requests` -> không có quyền thao tác nghiệp vụ.
2. *(UI layout, badge polling UX, 5-tab grouping trong `navModel.js`: **`DEFERRED (UI WIP)`** — ghi nhận các gap `GAP-014-01..06`).*

## 2. Bằng chứng thực thi

<!-- EXECUTION:START -->
- Latest status: NOT_RUN (PARTIAL DEFERRED UI WIP)
- Executed at: NOT_RUN
- Executed by: NOT_RUN
- Actual result: NOT_RUN
<!-- EXECUTION:END -->
