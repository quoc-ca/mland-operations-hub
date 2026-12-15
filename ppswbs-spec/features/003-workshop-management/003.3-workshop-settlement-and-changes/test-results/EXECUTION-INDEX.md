# Feature 003.3 — Workshop Settlement & Changes: Test Audit & Execution Index

**Date created**: 2026-12-13  
**Date updated**: 2026-12-13  
**Feature Owner**: Hồ Hoàng Quốc  
**Last updated by**: Ngô Tiến Đạt  
**UI WIP Policy**: Tạm bỏ qua Vitest & layout UI; kiểm chứng Backend Unit, Integration (`*IT`), System & UAT.

---

## 1. Test Cũ Đã Bị Loại Bỏ Sau Cập Nhật `2026-12-09` (`DEPRECATED`)

Các chức năng `BANK_TRANSFER`, `CashReversal`, `AbsorbedUndercharge`, `CashClose` (đóng ca/kết sổ tiền mặt & reconciliation list) đã bị gỡ khỏi Feature `003.3` ngày `2026-12-09` (`V222`/`V223`). Đánh dấu `DEPRECATED` cho các tài liệu tracker cũ sau:

| Tracker / Sheet cũ | Case bị loại (`DEPRECATED`) | Lý do |
| --- | --- | --- |
| `Report-5.1` CSVs | `recordBankTransfer_TC.csv`, `reverse_TC.csv`, `record_TC.csv` (`AbsorbUndercharge`), `voidRecord_TC.csv`, các dòng 61, 63, 64, 65 trong `Functions.csv` | Các hàm & service này đã bị xóa ngày 2026-12-09 |
| `Report-5.2/Settlement API.csv` | `SA_TC17`, `SA_TC18` (`FolioCollectionControllerTest` — cash close/count) | `FolioCollectionController` cash-close endpoints đã bị gỡ |
| `Report-5.2/Settlement MySQL.csv` | `SM_TC01..06` (`CashReversalMysqlIT`), `SM_TC10` (cash close) | `CashReversalMysqlIT` & cash close đã bị xóa |

*(Không phát hiện `[SPEC-CODE GAP]` chức năng ở `003.3`; cột `debt_*` ở bảng `settlement_final_bill` được giữ lại có chủ ý theo `spec.md` dòng 5.)*

---

## 2. Bảng Thực Thi & Log Kết Quả Theo 4 Tầng

| Tầng | Case ID | Lệnh chạy / Tài liệu | Trạng thái | Tester | Ngày chạy | Kết quả |
| --- | --- | --- | --- | --- | --- | --- |
| Unit | `UTC-003-001` | `./mvnw test "-Dtest=FolioCollectionServiceTest,FolioWaitingCountServiceTest,TicketFolioWaitingCountControllerTest,BankRefundServiceTest,TicketChangeServiceTest,TicketSettlementCancellationServiceTest,TicketMlandRemedyServiceTest"` | NEW (NOT_RUN) | Hồ Hoàng Quốc | | Pass validator |
| Unit *(Base)* | `UTC-003.3-BASE` | `./mvnw test "-Dtest=TicketFolioApiServiceTest,FolioCorrectionServiceTest,GroupTicketChangeServiceTest,TicketChangeRequestServiceTest,VariableChargeServiceTest,WorkshopLoyaltyOutcomeProcessorTest,SettlementAuditReviewServiceTest"` | ACTIVE (41 classes) | Hồ Hoàng Quốc | | Bao gồm test từ chối `BANK_TRANSFER` |
| Integration | `ITC-003-001` | [ITC-003-001](ITC-003-001--waiting-folios-audit-review-and-cancellation-outbox.md) | NEW (NOT_RUN) | Hồ Hoàng Quốc | | |
| Integration *(Base)* | `ITC-003.3-BASE` | `./mvnw test "-Dtest=CrossLocationChangeMysqlIT,RefundAccountMysqlIT,WorkshopSettlementContractIT,WorkshopSettlementMigrationIT,WorkshopSettlementStatusContractIT"` | ACTIVE | Hồ Hoàng Quốc | | Trừ `SM_TC01..06,10` & `SA_TC17..18` |
| System & UAT | `ST_FS_01..04`, `ST_TC_01..07`, `UAT-SET-001/002` | `Report-5.3/Ticket Folio Settlement.csv` & `Ticket Session Change.csv` | ACTIVE (`UI WIP DEFERRED`) | Hồ Hoàng Quốc | | |
| System & UAT | `E2E-003-001` | [E2E-003-001](E2E-003-001--v222-cash-vnpay-only-v223-rounding-and-ticket-change.md) | NEW (NOT_RUN) | Hồ Hoàng Quốc | | Phủ `V222`/`V223` & hoàn tiền |
