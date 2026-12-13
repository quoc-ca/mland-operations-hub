---
format_version: 2
id: E2E-013-021
feature: 013-staff-consultation-chat
test_level: e2e
test_level_note: API_SYSTEM_AND_UAT
test_case_type: B
source_ref: spec.md#2026-11-22-saved-design-entry-point,tasks.md#T013-075
target_url: http://localhost:8080/api/v1/consultations
actor_role: Member
browser_tool: browsermcp
health_urls:
  - http://localhost:8080/actuator/health
test_data:
  fixture: consultation-chat-cloudinary-media-and-sse
  account_ref: MEMBER_001
  isolation_key: E2E-013-021-20261213
cleanup:
  required: true
  method: close-test-conversation
---

> **Phạm vi UI WIP:** Tạm bỏ qua kiểm tra UI bong bóng chat, hover recap `AttachedRingHoverRecap`, smart scroll trên trình duyệt (`DEFERRED (UI WIP)`); kiểm chứng trực tiếp API cho gửi ảnh Cloudinary trong chat (`2026-12-11`), SSE `/stream`, `EMAIL_NOT_VERIFIED`, `CHAT_NOT_CLAIMED_BY_YOU` và đọc ảnh đính kèm thiết kế an toàn.

# E2E-013-021: Chat Tư Vấn — Gửi Ảnh Cloudinary, Chặn Base64/503, SSE Stream & Cách Ly Quyền Đọc Ảnh

**Date created**: 2026-12-13
**Date updated**: 2026-12-13
**Author**: Ngô Tiến Đạt
**Last updated by**: Ngô Tiến Đạt

## 1. Kịch bản kiểm thử (System FR + UAT `UAT-CHAT-001` mở rộng)

1. **Email Verification Gate (`T013-075`):** Member `emailVerified=false` gọi `POST /api/v1/consultations` hoặc `POST .../messages` -> **`403 EMAIL_NOT_VERIFIED`**.
2. **Upload & Gửi Ảnh Cloudinary (`V227`, `2026-12-11`):**
   - Gửi inline `data:image/...` trong `imageUrls` của `POST /api/v1/consultations/{ref}/messages` -> bị chặn **`400 CHAT_IMAGE_BASE64_NOT_ALLOWED`**.
   - Upload hợp lệ qua `POST /api/v1/consultations/{ref}/media` -> `201`, gửi tin nhắn đính kèm 3 ảnh -> thành công; gửi 4 ảnh trong 1 tin -> **`CHAT_MEDIA_LIMIT_EXCEEDED`**.
   - Khi Cloudinary lỗi/chưa cấu hình -> **`503 CHAT_IMAGE_STORAGE_UNAVAILABLE`**.
3. **Cách ly đọc ảnh (`GET /api/v1/consultations/{ref}/media/{mediaId}`):** Member sở hữu và Staff/Manager đúng chi nhánh đọc được `200`; Member khác hoặc Staff ngoài chi nhánh đọc -> **`403 CHAT_ACCESS_DENIED`**.
4. **Kiểm tra `[SPEC-CODE GAP]`:**
   - Gọi `POST /api/v1/consultations/{ref}/media` bằng tài khoản Member `emailVerified=false` (`GAP-013-02`).
   - Thử đính kèm 3 ảnh có tổng dung lượng `> 10 MB` trong 1 tin nhắn xem có vượt qua không (`GAP-013-03`).
5. **SSE Stream & Claim/Close/Hide:** Staff khác chưa claim gửi tin -> `403 CHAT_NOT_CLAIMED_BY_YOU`; mở `GET .../stream` nhận event tin mới theo thời gian thực; đóng chat rồi xóa/ẩn (`DELETE /{ref}`).

## 2. Bằng chứng thực thi

<!-- EXECUTION:START -->
- Latest status: NOT_RUN
- Executed at: NOT_RUN
- Executed by: NOT_RUN
- Actual result: NOT_RUN
<!-- EXECUTION:END -->
