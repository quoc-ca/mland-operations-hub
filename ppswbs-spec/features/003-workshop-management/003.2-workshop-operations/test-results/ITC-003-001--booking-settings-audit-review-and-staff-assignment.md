---
id: ITC-003-001
feature: 003-workshop-management/003.2-workshop-operations
test_level: integration
test_case_type: A
source_ref: spec.md#FR-066,spec.md#FR-074,spec.md#FR-075
provider_class: edu.fpt.sep490_g22.ppswbs_backend.features.workshopoperations.controller.WorkshopBookingSettingsController
provider_method: updateSettings
consumer_module: edu.fpt.sep490_g22.ppswbs_backend.features.workshopbooking
test_class: edu.fpt.sep490_g22.ppswbs_backend.workshopoperations.WorkshopBookingSettingsMySqlIT
test_method: onlyAManagerMayWriteAndRangesAreChecked
---

# ITC-003-001: Tích hợp 003.2 — WorkshopBookingSettings (V2xx), Audit Review & Phân công Staff (FR-066)

**Date created**: 2026-12-13
**Date updated**: 2026-12-13
**Author**: Hồ Hoàng Quốc
**Last updated by**: Ngô Tiến Đạt

## 1. Mục tiêu

Kiểm chứng các suite IT của `003.2` còn thiếu trong `Report-5.2`:
- `WorkshopBookingSettingsMySqlIT` (`GET/PUT /api/v1/workshop-booking-settings`, Manager-only write, kiểm tra range ở DB, optimistic lock & audit).
- `AuditReviewIT` (`GET /api/v1/workshop-audit/operations-events`).
- `StaffSessionAssignmentRuleIT` (`FR-066`: bao gồm lý do `"OTHER"` bắt buộc ghi chú, Staff theo location).
- `TicketAttendanceFinalizationMySqlIT`, `PerTicketChangeIT`, `TicketQrReissueIT`, `WorkshopClosureIT`.

## 2. Lệnh chạy & Kỳ vọng

- Chạy `./mvnw test "-Dtest=WorkshopBookingSettingsMySqlIT,AuditReviewIT,StaffSessionAssignmentRuleIT,TicketAttendanceFinalizationMySqlIT,PerTicketChangeIT,TicketQrReissueIT,WorkshopClosureIT"` -> 100% PASS.

## 3. Bằng chứng thực thi

<!-- EXECUTION:START -->
- Latest status: NOT_RUN
- Executed at: NOT_RUN
- Executed by: NOT_RUN
- Command: `./mvnw test "-Dtest=WorkshopBookingSettingsMySqlIT,AuditReviewIT,StaffSessionAssignmentRuleIT,TicketAttendanceFinalizationMySqlIT,PerTicketChangeIT,TicketQrReissueIT,WorkshopClosureIT"`
- Actual result: NOT_RUN
<!-- EXECUTION:END -->
