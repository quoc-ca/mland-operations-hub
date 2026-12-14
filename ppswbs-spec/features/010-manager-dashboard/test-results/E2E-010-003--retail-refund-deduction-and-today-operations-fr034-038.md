---
format_version: 2
id: E2E-010-003
feature: 010-manager-dashboard
test_level: e2e
test_case_type: A
source_ref: spec.md#FR-026,spec.md#FR-034
target_url: http://localhost:8080/api/v1/executive-reports
actor_role: Manager
browser_tool: browsermcp
health_urls:
  - http://localhost:8080/actuator/health
test_data:
  fixture: manager-dashboard-refunds-and-daily-ops
  account_ref: MANAGER_001
  isolation_key: E2E-010-003-20261213
cleanup:
  required: false
  method: none
---

> **Phạm vi UI WIP:** Tạm bỏ qua kiểm tra giao diện chart/card UI; kiểm tra trực tiếp payload JSON của Dashboard APIs + hoạt động trong ngày (`FR-034..038`).

# E2E-010-003: Doanh Thu Sau Hoàn Tiền Bán Lẻ (`Session 2026-12-12`), Chặn Quyền & Hoạt Động Trong Ngày

**Date created**: 2026-12-13
**Date updated**: 2026-12-13
**Author**: Bùi Trọng Thịnh
**Last updated by**: Ngô Tiến Đạt

## 1. Kịch bản kiểm thử (System FR + UAT)

1. **Loại trừ đơn bán lẻ hủy sau thanh toán (`Session 2026-12-12`, `FR-026`):** Tạo/ghi nhận 1 đơn retail đã thanh toán VNPay rồi bị hủy (hoàn tiền `CARRIER_RETURNED` hoặc `INSPECTION_FAILED`). Gọi `GET /api/v1/executive-reports?periodType=MONTH` và `/trends`, `/top-sellers`:
   - Doanh thu bán lẻ & số đơn thanh toán **không** tính đơn bị hủy này.
   - `retailRefundAmount` & `retailRefundCount` phản ánh đúng khoản hoàn tiền.
2. **Kiểm tra `[SPEC-CODE GAP]` (`GAP-010-01`):** Đối chiếu nếu có `retail_refund_requests` ở trạng thái khác pending/refunded xem SQL có tính thừa không.
3. **Today's Operations & Recent Events (`FR-034..038`):** Kiểm tra API tóm tắt vận hành trong ngày (sessions, check-in, chờ nhận lại hàng/chờ hoàn tiền) trả đúng phạm vi chi nhánh của Manager.
4. **Phân quyền API:** `STAFF`, `MEMBER`, `ADMIN` gọi `/api/v1/executive-reports` -> `403`. *(UI `/404` masking `DEFERRED (UI WIP)`).*

## 2. Bằng chứng thực thi

<!-- EXECUTION:START -->
- Latest status: NOT_RUN
- Executed at: NOT_RUN
- Executed by: NOT_RUN
- Test data: NOT_RUN
- Actual result: NOT_RUN
<!-- EXECUTION:END -->
