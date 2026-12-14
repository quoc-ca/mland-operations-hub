---
format_version: 2
id: E2E-003-001
feature: 003-workshop-management/003.3-workshop-settlement-and-changes
test_level: e2e
test_case_type: A
source_ref: spec.md#FR-033,spec.md#FR-038,spec.md#FR-041,spec.md#FR-043,spec.md#FR-066
target_url: http://localhost:8080/api/v1/workshop-ticket-folios/waiting
actor_role: Manager
browser_tool: browsermcp
health_urls:
  - http://localhost:8080/actuator/health
test_data:
  fixture: workshop-settlement-v222-v223
  account_ref: MANAGER_001
  isolation_key: E2E-003-001-20261213
cleanup:
  required: false
  method: none
---

> **Phạm vi UI WIP:** Tạm bỏ qua kiểm tra giao diện màn `/settlement` / `/refund-account` (`DEFERRED (UI WIP)`); kiểm chứng trực tiếp API & CSDL cho quy tắc `2026-12-09` (`V222`/`V223`: bỏ chuyển khoản ngân hàng/đóng ca tiền mặt/đảo tiền mặt, thêm làm tròn tiền lẻ `< 5.000đ`, email hoàn tiền, hủy vé/Mland remedy & waiting folios).

# E2E-003-001: Settlement Sau `2026-12-09` — Bỏ Bank Transfer/Cash Close, V223 Làm Tròn Tiền Lẻ, Hoàn Tiền & Waiting Folios

**Date created**: 2026-12-13
**Date updated**: 2026-12-13
**Author**: Hồ Hoàng Quốc
**Last updated by**: Ngô Tiến Đạt

## 1. Kịch bản kiểm thử (System FR + UAT `UAT-SET-001/002`)

1. **Từ chối `BANK_TRANSFER` (`V222` 2026-12-09):** Gọi `POST /api/v1/workshop-tickets/{t}/folio/collections` với `method = BANK_TRANSFER` -> bị từ chối; chỉ chấp nhận `CASH` hoặc `VNPAY`.
2. **Làm tròn tiền lẻ `V223` (`FR-033`):** Thu tiền mặt lẻ (không chia hết 1.000đ) bị chặn `400`; thu trọn số dư `< 5.000đ` bị lẻ -> cho phép và làm tròn lên hàng nghìn.
3. **Waiting Folios (`FR-066`/`066a`):** Kiểm tra `GET /api/v1/workshop-ticket-folios/waiting-count` khớp số phần tử của `GET /api/v1/workshop-ticket-folios/waiting`.
4. **Hoàn tiền Ngân hàng & Hủy vé (`FR-038..043`):** Hủy vé > 24h & Mland hủy session remedy (`FR-043` chỉ gợi ý các buổi còn khả dụng), mở link tài khoản hoàn tiền (`RefundAccountLinkController`), Manager xác nhận hoàn tiền (`RefundRequestController`), kiểm tra `GET /api/v1/workshop-audit/settlement-records`.

## 2. Bằng chứng thực thi

<!-- EXECUTION:START -->
- Latest status: NOT_RUN
- Executed at: NOT_RUN
- Executed by: NOT_RUN
- Actual result: NOT_RUN
<!-- EXECUTION:END -->
