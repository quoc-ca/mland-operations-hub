---
format_version: 2
id: E2E-014-001
feature: 014-navigation-shell
test_level: e2e
test_case_type: A
source_ref: spec.md#FR-001,spec.md#FR-002
target_url: http://localhost:5173/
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

> **Phạm vi UI WIP:** Giữ nguyên phần layout/CSS sidebar, dropdown & grouping của `navModel.js` ở trạng thái **`DEFERRED (UI WIP)`** (`GAP-014-01..05`); kịch bản này tập trung kiểm chứng ranh giới route RBAC, chặn toàn bộ đường dẫn `/carrier*` về `/404` (`V237` / `R-CAR-RET`), và ngăn rò rỉ yêu cầu API sai vai trò.

# E2E-014-001: Kiểm Tra Ranh Giới Route Theo Role, Chặn `/carrier*` (`V237`) & `/404` Masking

**Created**: 2026-12-13
**Updated**: 2026-12-13
**Owner**: Ngô Tiến Đạt

## 1. Scenario Charter

- **User goal**: Đảm bảo mọi đường dẫn cũ của vai trò `CARRIER` (`/carrier*`) đều trả về trang không tìm thấy (`/404`), và các vai trò khác nhau chỉ truy cập được khu vực điều hướng hợp lệ mà không lộ dữ liệu hay API nội bộ.
- **Starting context**: Mở trình duyệt từ trang chủ công khai `http://localhost:5173/`, thử nghiệm lần lượt các vai trò `Guest`, `Member`, `Staff`, `Manager` và `Admin`.
- **Scope**: Ma trận điều hướng bảo vệ route (`/carrier*` -> `/404`, `/operations/*` & `/manager/*` chặn `Member`/`Guest`, `/system/banners` chặn non-Manager, `/admin/*` chặn non-Admin) trước khi phát sinh request dữ liệu nền.
- **Out of scope**: Kiểm tra bố cục CSS, số lượng tab trong nhóm `navModel.js`, nhãn Việt hóa tab đang WIP (`GAP-014-01..05` -> `DEFERRED (UI WIP)`).

## 2. Preconditions and Test Data

- [ ] Frontend (`http://localhost:5173`) đang chạy với commit `9f11bde9` (bao gồm `R-CAR-RET` `routeAccessGuard.test.tsx`).
- [ ] Fixture `navigation-route-matrix-after-v237` và các tài khoản `MEMBER`, `STAFF`, `MANAGER_001`, `ADMIN`.

## 3. Exploratory Step Contract

### Step 1 — Kiểm tra chặn vĩnh viễn các đường dẫn `/carrier*` trên mọi vai trò

- **User charter**: Xác nhận không còn cổng giao hàng `/carrier` tồn tại đối với Guest, Member, Staff, Manager hoặc Admin.
- **Explore & act**: Ở từng phiên (`Guest`, `Member`, `Staff`, `MANAGER_001`, `Admin`), gõ trực tiếp URL phần `/carrier`, `/carrier/orders`, `/carrier/shipments` trên thanh địa chỉ trình duyệt và quan sát màn hình cùng network.
- **Expected**:
  - Tất cả đường dẫn `/carrier*` đều chuyển hướng/hiển thị trang `404 Not Found` / `Trang không tồn tại`.
  - Không có request nào gọi tới `/api/v1/carrier/*`.
- **Decision rule**:
  - `CONTINUE`: Mọi vai trò đều thấy `/404` và không có API carrier nào được gọi.
  - `LOG_AND_CONTINUE`: URL thanh địa chỉ giữ nguyên hay thay bằng `/404` (ghi chú nhẹ hành vi router).
  - `STOP`: Hiển thị trang cổng `/carrier` hoặc phát sinh request lấy dữ liệu vận đơn carrier.

### Step 2 — Kiểm tra masking `/404` và chặn rò API khi vượt quyền giữa các vai trò

- **User charter**: Đảm bảo Member/Staff/Admin truy cập nhầm URL quản trị hoặc nghiệp vụ ngoài quyền đều bị chặn sạch trước khi gọi API.
- **Explore & act**: Đăng nhập `MEMBER`, thử mở các route điều hành/quản lý; đăng nhập `STAFF`, thử mở khu vực thống kê Manager hoặc Banner Studio; đăng nhập `ADMIN`, thử mở khu vực vận hành nghiệp vụ (`workshop`, `tickets`). Quan sát hiển thị và tab Network.
- **Expected**:
  - Các route sai vai trò đều bị mask sang `/404` hoặc từ chối truy cập rõ ràng.
  - Không phát sinh lệnh đọc/ghi dữ liệu nghiệp vụ trái phép khi route đã bị chặn.
- **Decision rule**:
  - `CONTINUE`: Route guard bảo vệ đúng toàn bộ ranh giới vai trò.
  - `LOG_AND_CONTINUE`: Ghi nhận các điểm UI tab chưa khớp `spec.md` vào nhóm `GAP-014-01..05` (`DEFERRED (UI WIP)`).
  - `STOP`: Role không hợp lệ thấy được trang dữ liệu hoặc kích hoạt được API đọc/ghi nghiệp vụ.

## 4. Evidence and Findings

- Capture a screenshot for every `LOG_AND_CONTINUE` or `STOP` outcome.
- A `LOG_AND_CONTINUE` record contains: problem description, reproduction steps, screenshot path, and (when confirmed defect) its `BUG-LOG.md` reference.
- Capture console or network output only when it materially helps classify or reproduce the finding.

## 5. Execution History

<!-- EXECUTION:START -->
- Latest status: NOT_RUN
- Executed at: NOT_RUN
- Executed by: NOT_RUN
- Browser tool: browsermcp
- Final step: NOT_RUN
- Actual result: NOT_RUN
- Findings: NONE
- Evidence screenshots: NONE
- Bug references: NONE
<!-- EXECUTION:END -->
