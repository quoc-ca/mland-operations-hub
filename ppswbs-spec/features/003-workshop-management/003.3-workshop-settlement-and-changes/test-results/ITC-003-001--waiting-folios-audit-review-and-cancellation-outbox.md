---
id: ITC-003-001
feature: 003-workshop-management/003.3-workshop-settlement-and-changes
test_level: integration
test_case_type: N
source_ref: spec.md#FR-066,spec.md#FR-038,spec.md#FR-041
provider_class: edu.fpt.sep490_g22.ppswbs_backend.features.workshopsettlement.controller.TicketFolioStatusController
provider_method: listWaitingFolios
consumer_module: edu.fpt.sep490_g22.ppswbs_backend.features.workshopsettlement
test_class: edu.fpt.sep490_g22.ppswbs_backend.workshopsettlement.ManagerHomeWaitingCountsIT
test_method: refundWaitingCountEqualsTheListItOpens
---

# ITC-003-001: Tích hợp 003.3 — Waiting Folios Count (FR-066/066a), Audit Review, Outbox Hủy Vé & Ảnh Biên Lai

**Date created**: 2026-12-13
**Date updated**: 2026-12-13
**Author**: Hồ Hoàng Quốc
**Last updated by**: Ngô Tiến Đạt

## 1. Mục tiêu

Kiểm chứng các suite IT mới `003.3` chưa có trong `Report-5.2`:
- `ManagerHomeWaitingCountsIT` (`FR-066`/`066a`: waiting folios & pending refunds count khớp chính xác với danh sách trả về, chỉ Manager thấy queue hoàn tiền).
- `SettlementAuditReviewIT` (`GET /api/v1/workshop-audit/settlement-records`).
- `CancellationHandoffOutboxIT`, `RefundReceiptImageMysqlIT`, `WorkshopSettlementMysqlIT`, `RefundAccountMysqlIT`, `CrossLocationChangeMysqlIT`.

## 2. Lệnh chạy & Kỳ vọng

- Chạy `./mvnw test "-Dtest=ManagerHomeWaitingCountsIT,SettlementAuditReviewIT,CancellationHandoffOutboxIT,RefundReceiptImageMysqlIT,WorkshopSettlementMysqlIT"` -> 100% PASS (lưu ý bỏ `CashReversalMysqlIT` đã xóa).

## 3. Bằng chứng thực thi

<!-- EXECUTION:START -->
- Latest status: NOT_RUN
- Executed at: NOT_RUN
- Executed by: NOT_RUN
- Command: `./mvnw test "-Dtest=ManagerHomeWaitingCountsIT,SettlementAuditReviewIT,CancellationHandoffOutboxIT,RefundReceiptImageMysqlIT,WorkshopSettlementMysqlIT"`
- Actual result: NOT_RUN
<!-- EXECUTION:END -->
