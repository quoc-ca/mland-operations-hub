# Feature 013 — Staff Consultation Chat: Test Audit & Execution Index

**Date created**: 2026-12-13  
**Date updated**: 2026-12-13  
**Feature Owner**: Ngô Tiến Đạt  
**Last updated by**: Ngô Tiến Đạt  
**UI WIP Policy**: Tạm bỏ qua kiểm thử Vitest & giao diện chat bubble/smart scroll/hover popup và redesign chat desktop (`9f11bde9`: `MemberConsultationPage.jsx`, `ChatMediaBar.jsx` `compactIconOnly`, CTA `'+ tư vấn mới'` / `'+ New chat'` — đang `DEFERRED (UI WIP)`); tập trung Backend Unit, Planned Integration, API/System & Business UAT.

---

## 1. `[SPEC-CODE GAP]` Phát Hiện Khi Rà Soát Code vs Spec

| ID | Nội dung lệch | Vị trí | Trạng thái xử lý (2026-12-13) |
| --- | --- | --- | --- |
| `GAP-013-01` | `013/spec.md §10` trước đây còn ghi ảnh/SSE là non-goal | `013/spec.md §10` | **FIXED** (đã cập nhật bỏ câu non-goal mâu thuẫn) |
| `GAP-013-02` | `ConsultationController#uploadChatMedia` trước đây thiếu kiểm tra `emailVerified` | `ConsultationController.java` | **FIXED** (chặn `403 EMAIL_NOT_VERIFIED`, xác minh tại `ConsultationControllerIT` `1/1 PASS`) |
| `GAP-013-03` | `ConsultationMediaService#attachMessageImages` trước đây chưa cộng dồn kiểm tra tổng `<= 10 MB` trên mỗi tin nhắn | `ConsultationMediaService.java`, `SharedMediaFacade.java` | **FIXED** (`MAX_TOTAL_BYTES_PER_MESSAGE = 10 MB`, xác minh tại `UTC-013-004` & `ModulithArchitectureTests` `9/9 PASS`) |
| `GAP-013-04` | Backend `013` trước đây thiếu `ConsultationMediaServiceTest` và `*IT` | `consultationchat` tests | **FIXED** (bổ sung `ConsultationMediaServiceTest` `2/2 PASS` & `ConsultationControllerIT` `1/1 PASS`) |

---

## 2. Bảng Thực Thi & Log Kết Quả Theo 4 Tầng

| Tầng | Case ID | Lệnh chạy / Tài liệu | Trạng thái | Tester | Ngày chạy | Kết quả |
| --- | --- | --- | --- | --- | --- | --- |
| Unit | `UTC-013-001..004` | `./mvnw.cmd test "-Dtest=ConsultationApplicationServiceTest,ConsultationMediaServiceTest"` | PASS | Ngô Tiến Đạt | 2026-12-13 | `15/15 PASS` (`ConsultationApplicationServiceTest` `13/13`, `ConsultationMediaServiceTest` `2/2`) |
| Integration | `ITC-013-001` | [ITC-013-001](ITC-013-001--consultation-media-sse-and-branch-scope-it.md) (`ConsultationControllerIT`) | PASS | Ngô Tiến Đạt | 2026-12-13 | `1/1 PASS` (Cloudinary V227, `EMAIL_NOT_VERIFIED`, SSE `X-Accel-Buffering: no`, scope chi nhánh `404`; Modulith `9/9 PASS`) |
| System & UAT | `E2E-013-001..020` | Xem 20 file trong `test-results/` | `NOT_RUN` *(UI WIP DEFERRED)* | Ngô Tiến Đạt | | |
| System & UAT | `E2E-013-021` | [E2E-013-021](E2E-013-021--cloudinary-chat-image-upload-sse-and-claim-isolation.md) | `NOT_RUN` *(v2 template)* | Ngô Tiến Đạt | | Chat desktop UI `DEFERRED (UI WIP)` |
