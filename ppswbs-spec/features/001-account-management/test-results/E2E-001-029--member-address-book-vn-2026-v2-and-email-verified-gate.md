---
format_version: 2
id: E2E-001-029
feature: 001-account-management
test_level: e2e
test_case_type: N
source_ref: spec.md#FR-036,spec.md#FR-038,spec.md#FR-041
target_url: http://localhost:8080/api/v1/accounts/me/addresses
actor_role: Member
browser_tool: browsermcp
health_urls:
  - http://localhost:8080/actuator/health
test_data:
  fixture: member-address-vn-2026-v2
  account_ref: MEMBER_001
  isolation_key: E2E-001-029-20261213
cleanup:
  required: true
  method: delete-created-address
---

> **Phạm vi UI WIP:** Bỏ qua kiểm tra layout UI form sổ địa chỉ đang chỉnh sửa; tập trung xác minh hợp đồng API Backend + CSDL `VN-2026-V2` và cổng `403 EMAIL_NOT_VERIFIED`.

# E2E-001-029: Sổ địa chỉ VN-2026-V2 (Hoàn Kiếm, Hà Nội 01) & Chặn EMAIL_NOT_VERIFIED khi ghi

**Date created**: 2026-12-13
**Date updated**: 2026-12-13
**Author**: Phan Sơn
**Last updated by**: Ngô Tiến Đạt

## 1. Điều kiện

- Backend chạy trên DB đã migrate qua `V235+` (danh mục `VN-2026-V2`).
- Có 1 tài khoản `MEMBER` đã xác minh email (`emailVerified=true`) và 1 tài khoản `MEMBER` chưa xác minh email (`emailVerified=false`).

## 2. Kịch bản kiểm thử (API / System)

1. Gọi `GET /api/v1/administrative-divisions/provinces` và `GET /api/v1/administrative-divisions/provinces/01/communes`: xác nhận danh mục trả 34 tỉnh/thành theo chuẩn GSO `VN-2026-V2`, có `Phường Hoàn Kiếm` dưới mã `01`.
2. Tài khoản `MEMBER` **chưa** xác minh email gọi `POST /api/v1/accounts/me/addresses` với payload hợp lệ -> kỳ vọng **403 `EMAIL_NOT_VERIFIED`** (trong khi `GET /api/v1/accounts/me/addresses` vẫn `200 OK`).
3. Tài khoản `MEMBER` **đã** xác minh email tạo địa chỉ thuộc `01` + `Phường Hoàn Kiếm`, sau đó gọi với mã xã không thuộc tỉnh `01` -> tạo hợp lệ trả `201`, lệch tỉnh trả `400`, bản ghi lưu `directoryVersion = "VN-2026-V2"`.
4. Kiểm tra cờ `[SPEC-CODE GAP]`: gọi `GET /api/v1/administrative-divisions/provinces` **không có Bearer token** -> xác nhận hiện trạng thực tế (code `PublicEndpointPolicy` đang mở public dù `FR-041` ghi authenticated lookup).

## 3. Bằng chứng thực thi

<!-- EXECUTION:START -->
- Latest status: NOT_RUN
- Executed at: NOT_RUN
- Executed by: NOT_RUN
- Test data: NOT_RUN
- Actual result: NOT_RUN
<!-- EXECUTION:END -->
