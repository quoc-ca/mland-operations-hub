---
id: ITC-013-001
feature: 013-staff-consultation-chat
test_level: integration
test_case_type: B
source_ref: spec.md#CHAT_IMAGE_STORAGE_UNAVAILABLE
provider_class: edu.fpt.sep490_g22.ppswbs_backend.features.consultationchat.web.ConsultationController
provider_method: uploadChatMedia
consumer_module: edu.fpt.sep490_g22.ppswbs_backend.features.consultationchat
test_class: edu.fpt.sep490_g22.ppswbs_backend.features.consultationchat.ConsultationControllerIT
test_method: uploadMediaSendAttachmentsSseAndEmailVerifiedGate
---

# ITC-013-001: Tích hợp `ConsultationController` — Cloudinary `V227`, `EMAIL_NOT_VERIFIED`, SSE `/stream` & Cách ly Chi nhánh

**Date created**: 2026-12-13
**Date updated**: 2026-12-13
**Author**: Ngô Tiến Đạt
**Last updated by**: Ngô Tiến Đạt

## 1. Mục tiêu

Kiểm chứng toàn bộ hợp đồng `@SpringBootTest` + MockMvc của Feature `013`:
- Member chưa xác thực email (`emailVerified=false`) gọi `POST /api/v1/consultations/{ref}/media` bị chặn `403 EMAIL_NOT_VERIFIED` (`GAP-013-02`).
- Member hợp lệ upload ảnh Cloudinary, gửi tin đính kèm ảnh và đọc ảnh qua `GET .../media/{mediaId}` (`X-Content-Type-Options: nosniff`).
- `GET .../stream` trả SSE stream với header `X-Accel-Buffering: no`.
- Staff chi nhánh khác truy cập cuộc hội thoại đã gán cho chi nhánh 1 trả `404 CHAT_NOT_FOUND`.

## 2. Lệnh chạy

- `./mvnw test "-Dtest=ConsultationControllerIT"`

## 3. Bằng chứng thực thi

<!-- EXECUTION:START -->
- Latest status: PASS
- Executed at: 2026-12-13T21:24:28+07:00
- Executed by: Ngô Tiến Đạt
- Command: `./mvnw.cmd test "-Dtest=ConsultationControllerIT"`
- Surefire evidence: target `ppswbs_backend/target/surefire-reports/TEST-edu.fpt.sep490_g22.ppswbs_backend.features.consultationchat.ConsultationControllerIT.xml` (ConsultationControllerIT 1/1)
- Actual result: PASS (1/1 tests passed, 0 failures, 0 errors, 0 skipped)
<!-- EXECUTION:END -->
