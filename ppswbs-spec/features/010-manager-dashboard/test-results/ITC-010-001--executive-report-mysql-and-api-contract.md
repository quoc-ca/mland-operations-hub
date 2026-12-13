---
id: ITC-010-001
feature: 010-manager-dashboard
test_level: integration
test_case_type: N
source_ref: spec.md#FR-026,spec.md#FR-034
provider_class: edu.fpt.sep490_g22.ppswbs_backend.features.reporting.controller.ExecutiveReportController
provider_method: getReport
consumer_module: edu.fpt.sep490_g22.ppswbs_backend.features.reporting
test_class: edu.fpt.sep490_g22.ppswbs_backend.features.reporting.ExecutiveReportReadOnlyMySqlTest
test_method: fullReportApiAndMySqlReadOnlyQueries
---

# ITC-010-001: Tích hợp Executive Report API & Truy vấn MySQL Read-Only

**Date created**: 2026-12-13
**Date updated**: 2026-12-13
**Author**: Bùi Trọng Thịnh
**Last updated by**: Ngô Tiến Đạt

## 1. Mục tiêu

Kiểm chứng đồng bộ `ExecutiveReportApiTest` (`@WebMvcTest`) và `ExecutiveReportReadOnlyMySqlTest` (`MySQL` thực tế):
- Các endpoint `/api/v1/executive-reports`, `/trends`, `/top-sellers` trả `Cache-Control: no-store`.
- Đơn bán lẻ đã hủy sau thanh toán (`cancelled_at != null`) bị loại khỏi doanh thu bán lẻ, biểu đồ xu hướng và Top Sellers, đồng thời được thống kê ở nhánh canceled / `retailRefundAmount` & `retailRefundCount`.

## 2. Các bước & Kỳ vọng

1. Chạy `./mvnw test "-Dtest=ExecutiveReportApiTest,ExecutiveReportReadOnlyMySqlTest"`.
2. Cả 2 suite pass 100%, không lỗi SQL trên MySQL test DB.

## 3. Bằng chứng thực thi

<!-- EXECUTION:START -->
- Latest status: NOT_RUN
- Executed at: NOT_RUN
- Executed by: NOT_RUN
- Command: `./mvnw test "-Dtest=ExecutiveReportApiTest,ExecutiveReportReadOnlyMySqlTest"`
- Actual result: NOT_RUN
<!-- EXECUTION:END -->
