# Feature 010 — Manager Dashboard: Test Audit & Execution Index

**Date created**: 2026-12-13  
**Date updated**: 2026-12-13  
**Feature Owner**: Bùi Trọng Thịnh  
**Last updated by**: Ngô Tiến Đạt  
**UI WIP Policy**: Tạm bỏ qua kiểm tra chart/CSS giao diện; tập trung Backend Unit, Integration, API/System & Business UAT.

---

## 1. `[SPEC-CODE GAP]` Cần Lưu Ý Khi Chạy Test

| ID | Lệch giữa `spec.md`/`tasks.md` và Code | Hành động |
| --- | --- | --- |
| `GAP-010-01` | `JdbcReportingSourceAdapter#retailRevenue` (`RETAIL_REFUNDS`) truy vấn tất cả `retail_refund_requests` theo `currency='VND'` & `created_at` mà chưa lọc trạng thái pending/refunded (trong khi spec `Session 2026-12-12` nêu rõ *pending or refunded*) | Kiểm chứng trên `E2E-010-003` và xác nhận với chủ feature |
| `GAP-010-02` | `010/tasks.md` còn 3 task SQL review (`T026`, `T056`, `T063`) chưa đóng `[x]` | Đối chiếu cùng `ExecutiveReportReadOnlyMySqlTest` |
| `GAP-010-03` | `updated_test_trackers/Report-5.2/Test Case.csv` dòng 20 vẫn ghi `"no controller/integration test exists yet"` dù `Executive Report API.csv` đã có `12/12 Passed` | Cập nhật đồng bộ ở Phase 4 |

---

## 2. Test Cũ Đánh Dấu `[PARTIALLY SUPERSEDED]`

| Case cũ | Lý do | Thay thế |
| --- | --- | --- |
| `E2E-010-001`, `ST_MD_03` | Bước 3 ghi nhận Member mở URL `/manager/dashboard` bị đưa về trang chủ (spec hiện hành yêu cầu `/404` masking); đồng thời thiếu phần hoàn tiền `Session 2026-12-12` & `FR-034..038` | `E2E-010-003` |

---

## 3. Bảng Thực Thi & Log Kết Quả Theo 4 Tầng

| Tầng | Case ID | Lệnh chạy / Kịch bản | Trạng thái | Tester | Ngày chạy | Kết quả |
| --- | --- | --- | --- | --- | --- | --- |
| Unit | `UTC-010-001`, `002` | `./mvnw test "-Dtest=ExecutiveReportServiceTest,ManagerReportingAccessTest,ExecutiveTrendServiceTest,ExecutiveTopSellerServiceTest,ReportingFoundationTest,ReportingPeriodResolverTest"` | NEW (NOT_RUN) | Bùi Trọng Thịnh | | |
| Integration | `ITC-010-001` | `./mvnw test "-Dtest=ExecutiveReportApiTest,ExecutiveReportReadOnlyMySqlTest"` | NEW (NOT_RUN) | Bùi Trọng Thịnh | | |
| System & UAT | `E2E-010-002` | `test-results/E2E-010-002` (`ST_MD_04`) | ACTIVE (`UI WIP DEFERRED`) | Bùi Trọng Thịnh | | |
| System & UAT | `E2E-010-003` | [E2E-010-003](E2E-010-003--retail-refund-deduction-and-today-operations-fr034-038.md) | NEW (NOT_RUN) | Bùi Trọng Thịnh | | Phủ `2026-12-12` & `FR-034..038` |
