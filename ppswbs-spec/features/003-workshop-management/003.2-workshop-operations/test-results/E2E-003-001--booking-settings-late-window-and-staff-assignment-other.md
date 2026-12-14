---
format_version: 2
id: E2E-003-001
feature: 003-workshop-management/003.2-workshop-operations
test_level: e2e
test_case_type: N
source_ref: spec.md#FR-066,spec.md#FR-074,spec.md#FR-075,spec.md#FR-047
target_url: http://localhost:8080/api/v1/workshop-booking-settings
actor_role: Manager
browser_tool: browsermcp
health_urls:
  - http://localhost:8080/actuator/health
test_data:
  fixture: workshop-operations-settings-and-audit
  account_ref: MANAGER_001
  isolation_key: E2E-003-001-20261213
cleanup:
  required: true
  method: restore-default-booking-settings
---

> **Phạm vi UI WIP:** Tạm bỏ qua kiểm tra giao diện màn Booking Settings / Session Board / Audit tab (`DEFERRED (UI WIP)`); kiểm chứng trực tiếp qua Backend APIs & audit events.

# E2E-003-001: Vận Hành Workshop — Cấu Hình Đặt Chỗ (`FR-074/075`), Gán Staff Lý Do Khác (`FR-066`), Ma Trận Gói & Audit Review

**Date created**: 2026-12-13
**Date updated**: 2026-12-13
**Author**: Hồ Hoàng Quốc
**Last updated by**: Ngô Tiến Đạt

## 1. Kịch bản kiểm thử (System FR + UAT `UAT-WOP-001`)

1. **Booking Settings (`FR-075`):** Manager gọi `GET/PUT /api/v1/workshop-booking-settings`, thử giá trị ngoài miền cho phép (rejected `400`/`422`), stale version (`409`), `STAFF`/`ADMIN` ghi -> `403`.
2. **Ma trận gói & chi nhánh (`FR-037..040`):** `PUT /api/v1/workshop-package-availability/{packageId}/locations/{locationId}` bật/tắt bán gói tại chi nhánh, kiểm tra public packages phản ánh chính xác.
3. **Gán Staff & lý do `"OTHER"` (`FR-066` 2026-12-09):** Thay đổi Staff phụ trách session với reason code `OTHER` thiếu note -> bị chặn; đủ note -> thành công và sinh audit event.
4. **Check-in, Undo & Correction (`FR-058..060`):** Quét QR, đảo check-in, sửa điểm danh sau check-in trong cửa sổ 24h và `AuditReview` (`GET /api/v1/workshop-audit/operations-events`).

## 2. Bằng chứng thực thi

<!-- EXECUTION:START -->
- Latest status: NOT_RUN
- Executed at: NOT_RUN
- Executed by: NOT_RUN
- Actual result: NOT_RUN
<!-- EXECUTION:END -->
