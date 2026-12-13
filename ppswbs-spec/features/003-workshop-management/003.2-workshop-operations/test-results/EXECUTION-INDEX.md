# Feature 003.2 — Workshop Operations: Test Audit & Execution Index

**Date created**: 2026-12-13  
**Date updated**: 2026-12-13  
**Feature Owner**: Hồ Hoàng Quốc  
**Last updated by**: Ngô Tiến Đạt  
**UI WIP Policy**: Tạm bỏ qua Vitest & layout Session Board/Check-in/Audit UI và màn danh sách slot mới (`d21c6f29`: `OperationsDashboardPage.jsx`, `workshop-operations.css` — `DEFERRED (UI WIP)`); kiểm chứng Backend Unit, Integration (`*IT`), System & UAT.

---

## 1. Nhận Định Đối Chiếu Code vs Spec
- Backend (`BookingWindowPolicy`, `WorkshopBookingSettingsController`, `StandardizedReasonCode.OTHER_REQUIRES_NOTE`, `WorkshopPackageAvailabilityService`) đồng bộ chặt với `003.2/spec.md` (`2026-12-07`, `2026-12-09`); không phát hiện `[SPEC-CODE GAP]` nghiệp vụ.
- `test-results/` của `003.2` trước đây trống (`0` file) — đã khởi tạo bộ case mới cho đợt cập nhật tháng 12.

---

## 2. Bảng Thực Thi & Log Kết Quả Theo 4 Tầng

| Tầng | Case ID | Lệnh chạy / Tài liệu | Trạng thái | Tester | Ngày chạy | Kết quả |
| --- | --- | --- | --- | --- | --- | --- |
| Unit | `UTC-003-001` | `./mvnw test "-Dtest=BookingWindowPolicyTest,GroupCapacityServiceTest,CheckInServiceTest,AttendanceCorrectionWindowPolicyTest,StaffAutoAssignmentServiceTest,WorkshopBookingSettingsService*"` | NEW (NOT_RUN) | Hồ Hoàng Quốc | | Pass validator |
| Unit *(Base)* | `UTC-003.2-BASE` | `./mvnw test "-Dtest=AttendanceRosterTest,BookingAttendanceOutcomeServiceTest,CapacityHoldServiceDeadlineTest,EquivalentReplacementSessionServiceTest,StaffSeesOnlyAssignedSessionsTest,TicketChangeOptionsServiceTest,WorkshopAddOnServiceTest,WorkshopLocationServiceTest,WorkshopPackageAvailabilityServiceTest,WorkshopSlotServiceOverlapTest,AuditReviewServiceTest"` | ACTIVE (27 classes) | Hồ Hoàng Quốc | | |
| Integration | `ITC-003-001` | [ITC-003-001](ITC-003-001--booking-settings-audit-review-and-staff-assignment.md) | NEW (NOT_RUN) | Hồ Hoàng Quốc | | |
| Integration *(Base)* | `ITC-003.2-BASE` | `./mvnw test "-Dtest=CheckInIT,CapacityHoldIT,WorkshopSessionManagementIT,WorkshopPackageAvailabilityIT,WorkshopLifecycleIT,WorkshopPackageIT,ManagerBookingLookupIT"` | ACTIVE (29 classes) | Hồ Hoàng Quốc | | |
| System & UAT | `ST_WO_01..05`, `UAT-WOP-001` | `updated_test_trackers/Report-5.3/Workshop Check-in.csv` | ACTIVE (`UI WIP DEFERRED`) | Hồ Hoàng Quốc | | |
| System & UAT | `E2E-003-001` | [E2E-003-001](E2E-003-001--booking-settings-late-window-and-staff-assignment-other.md) | NEW (NOT_RUN) | Hồ Hoàng Quốc | | Phủ `FR-066/074/075/047` |
