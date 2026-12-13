# Feature 012 — Workshop Ring Design Configuration: Test Audit & Execution Index

**Date created**: 2026-12-13  
**Date updated**: 2026-12-13  
**Feature Owner**: Ngô Tiến Đạt  
**Last updated by**: Ngô Tiến Đạt  
**UI WIP Policy**: Tạm bỏ qua kiểm thử Vitest & giao diện canvas 3D/fullscreen/mobile UI và màn chọn chế độ 2D/3D mới (`ed29de8f`: `RingDesignEntryPage.jsx`, `RingConfigurationPage.jsx`, `RingConfiguration3DPage.jsx` — đang `DEFERRED (UI WIP)`); tập trung Backend Unit, Integration (`*IT`), API/System & Business UAT.

---

## 1. `[SPEC-CODE GAP]` Phát Hiện Khi Rà Soát Code vs Spec

| ID | Nội dung lệch | Vị trí | Trạng thái xử lý (2026-12-13) |
| --- | --- | --- | --- |
| `GAP-012-01` | Endpoint `POST /api/v1/workshop-designs/{designId}/attach-to-booking` & `attachToBooking` | `WorkshopRingDesignController.java:143` | **KEPT LEGACY** (chỉ giữ code theo quyết định chủ feature; test cũ gắn nhãn `DEPRECATED`) |
| `GAP-012-02` | `ManagerDesignRuleAdapter.java:372-376` trước đây chặn tổng `engraving.items.size() <= 2` | `ManagerDesignRuleAdapter.java` | **FIXED** (`<= 2 TEXT` và `<= 2 SYMBOL` độc lập; xác minh tại `UTC-012-012` / `RingDesign3dRuleAndFacadeTest` `3/3 PASS`) |
| `GAP-012-03` | `GuestDesignSessionServiceImpl` còn giữ trong code | `GuestDesignSessionServiceImpl.java` | **KEPT LEGACY** (controller trả `401 DESIGN_MEMBER_AUTH_REQUIRED`; unit test legacy vẫn `5/5 PASS`) |

---

## 2. Test Cũ Đã Đánh Dấu `[DEPRECATED]`

| Nhóm Case cũ | Lý do | Thay thế |
| --- | --- | --- |
| `E2E-012-005`, `018`, `ITC-012-001`, `GuestDesignSessionServiceTest`, `resolveAndTouchSession_TC.csv` | Phiên Guest DB 20 phút đã bị gỡ sau Member-only rebaseline (`spec.md §1`) | `E2E-012-025` (`401`) |
| `E2E-012-021`, `022`, `ITC-012-003`, `attachToBooking_TC.csv`, `RD_TC08/09/10` | Gắn design trực tiếp vào booking (`attach-to-booking`) đã bị gỡ | Đã gỡ khỏi luồng chuẩn |
| `E2E-012-001`, `003`, `004`, `020`, `024`, `ITC-012-002`, `005` | Dùng `packageReference` cũ, tương thích chi nhánh, `waxAbove` & `Silver Clay S999` đã bị thay bởi `V235` 4-tier + 3D (`2026-12-05`/`12`) | `ITC-012-006`, `E2E-012-025`, `E2E-009-006` |

---

## 3. Bảng Thực Thi & Log Kết Quả Theo 4 Tầng

| Tầng | Case ID | Lệnh chạy / Tài liệu | Trạng thái | Tester | Ngày chạy | Kết quả |
| --- | --- | --- | --- | --- | --- | --- |
| Unit | `UTC-012-004..012` & `unit/*` | `./mvnw.cmd test "-Dtest=RingSurfaceMath3dTest,DesignMediaServiceTest,RingDesign3dRuleAndFacadeTest,ManagerRingModelServiceTest,WorkshopRingDesign3dServiceUnitTest,ManagerDesignRuleAdapterTest,WorkshopRingDesignApplicationServiceTest,GuestDesignSessionServiceTest"` | PASS | Ngô Tiến Đạt | 2026-12-13 | `40/40 PASS` (`4+3+3+4+1+10+10+5`) |
| Integration | `ITC-012-006` + `012` ITs | `./mvnw.cmd test "-Dtest=RingDesign3dIntegrationTest,RingDesignT041aAndT041bTest,ManagerRingModelControllerMockMvcTest,WorkshopRingDesignControllerMockMvcTest,WorkshopRingDesignIntegrationTest,AdminRingDifficultyIntegrationTest,AdminRingDifficultyControllerMockMvcTest"` | PASS | Ngô Tiến Đạt | 2026-12-13 | `40/40 PASS` (`2+4+5+10+7+6+6`) |
| System & UAT | `E2E-012-025` | [E2E-012-025](E2E-012-025--3d-ring-configurator-5mm-clearance-engraving-and-v235-models.md) (`UAT-DES-001` mới) | `NOT_RUN` *(v2 template)* | Ngô Tiến Đạt | | Canvas/Fullscreen 3D `DEFERRED (UI WIP)` |
| System *(Base)* | `E2E-012-012..017,023`, `E2E-UAT-004` | Các kịch bản tham số & i18n còn hiệu lực trong `test-results/` | `NOT_RUN` *(UI WIP DEFERRED)* | Ngô Tiến Đạt | | |
