# Feature 013 — Staff Consultation Chat: Test Audit & Execution Index

**Date created**: 2026-12-13  
**Date updated**: 2026-12-13  
**Feature Owner**: Ngô Tiến Đạt  
**Last updated by**: Ngô Tiến Đạt  
**UI WIP Policy**: Tạm bỏ qua kiểm thử Vitest & giao diện chat bubble/smart scroll/hover popup và redesign chat desktop (`9f11bde9`: `MemberConsultationPage.jsx`, `ChatMediaBar.jsx` `compactIconOnly`, CTA `'+ tư vấn mới'` / `'+ New chat'` — đang `DEFERRED (UI WIP)`); tập trung Backend Unit, Planned Integration, API/System & Business UAT.

---

## 1. `[SPEC-CODE GAP]` Phát Hiện Khi Rà Soát Code vs Spec

| ID | Nội dung lệch | Vị trí | Hành động |
| --- | --- | --- | --- |
| `GAP-013-01` | `013/spec.md §10` (Non-goals) vẫn còn câu *"Attachments, reference-image uploads..."* và *"WebSocket/SSE"* là non-goal, mâu thuẫn với `§4` (Cloudinary media `V227`), `§12` (SSE) & `ConsultationController` | `013/spec.md §10` | Cập nhật bỏ câu non-goal cũ trong `013/spec.md` |
| `GAP-013-02` | `ConsultationController#uploadChatMedia` mới gọi `authorizeConversationAccess`, chưa kiểm tra `emailVerified == true` cho `MEMBER` như `createConversation` & `sendMessage` | `ConsultationController.java`, `ConsultationMediaService.java` | Kiểm chứng ở `E2E-013-021` |
| `GAP-013-03` | `ConsultationMediaService#attachMessageImages` mới giới hạn số lượng `<= 3` ảnh/tin và giới hạn từng file ở `SharedMediaFacade`, chưa cộng dồn kiểm tra tổng `<= 10 MB` trên mỗi tin nhắn (`spec.md §4`) | `ConsultationMediaService.java` | Kiểm chứng ở `E2E-013-021` |
| `GAP-013-04` | Toàn bộ backend Feature `013` hiện chỉ có **1 file test** (`ConsultationApplicationServiceTest`); **chưa có** `ConsultationMediaServiceTest` và **chưa có bất kỳ Spring `*IT.java`** nào | `ppswbs_backend/src/test/.../consultationchat/` | Bổ sung vào `Planned Unit/IT` trong bảng bên dưới & `Report-5.1`/`5.2` |

---

## 2. Bảng Thực Thi & Log Kết Quả Theo 4 Tầng

| Tầng | Case ID | Lệnh chạy / Tài liệu | Trạng thái | Tester | Ngày chạy | Kết quả |
| --- | --- | --- | --- | --- | --- | --- |
| Unit | `UTC-013-001`, `002` | `./mvnw test "-Dtest=ConsultationApplicationServiceTest"` | NEW (NOT_RUN) | Ngô Tiến Đạt | | Pass validator (13 methods) |
| Unit *(Planned)* | `UTC-013-P01` | `ConsultationMediaServiceTest` (upload `V227`, max 3 images, tổng `<= 10MB`, reject `data:image/...` `400`, fail-closed `503 CHAT_IMAGE_STORAGE_UNAVAILABLE`) | PLANNED UNIT | Ngô Tiến Đạt | | Chưa có file Java |
| Integration *(Planned)* | `ITC-013-P01` | `ConsultationControllerIT` (`@SpringBootTest` + MySQL `V227`: `POST/GET .../media`, SSE `/stream`, `EMAIL_NOT_VERIFIED`, cross-branch scope) | PLANNED IT | Ngô Tiến Đạt | | Hiện `Report-5.2` mới trỏ Vitest |
| System & UAT | `E2E-013-001..020` | Xem 20 file trong `test-results/` | ACTIVE (`UI WIP DEFERRED`) | Ngô Tiến Đạt | | |
| System & UAT | `E2E-013-021` | [E2E-013-021](E2E-013-021--cloudinary-chat-image-upload-sse-and-claim-isolation.md) | NEW (NOT_RUN) | Ngô Tiến Đạt | | Phủ Cloudinary `2026-12-11` + SSE |
