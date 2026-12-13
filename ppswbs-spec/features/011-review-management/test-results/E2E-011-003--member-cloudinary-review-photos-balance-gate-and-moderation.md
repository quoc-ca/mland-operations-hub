---
format_version: 2
id: E2E-011-003
feature: 011-review-management
test_level: e2e
test_case_type: A
source_ref: tasks.md#T060,tasks.md#T061,tasks.md#T064
target_url: http://localhost:8080/api/v1/reviews
actor_role: Member
browser_tool: browsermcp
health_urls:
  - http://localhost:8080/actuator/health
test_data:
  fixture: review-member-cloudinary-and-balance-due
  account_ref: MEMBER_001
  isolation_key: E2E-011-003-20261213
cleanup:
  required: true
  method: clean-test-review-and-cloudinary
---

> **Phạm vi UI WIP:** Tạm bỏ qua kiểm tra layout UI form đánh giá / trang chủ teaser (`DEFERRED (UI WIP)`); kiểm chứng trực tiếp API cho từ chối Guest lookup, `BALANCE_DUE`, upload ảnh Cloudinary (`T061`), kiểm duyệt `HIDDEN`/`REMOVED`, và `technical-projection`.

# E2E-011-003: Đánh Giá Member-Only (`T060` Balance Gate) & Ảnh Cloudinary (`T061`–`T064`)

**Date created**: 2026-12-13
**Date updated**: 2026-12-13
**Author**: Ngô Tiến Đạt
**Last updated by**: Ngô Tiến Đạt

## 1. Kịch bản kiểm thử (System FR + UAT `UAT-REV-001` mới)

1. **Từ chối Guest (`401`):** Gọi `POST /api/v1/review-eligibility/lookup` -> `401 REVIEW_NOT_AUTHORIZED`. Guest vẫn đọc được `GET /api/v1/reviews` (`200 OK`).
2. **Kiểm tra điều kiện nguồn & `BALANCE_DUE` (`T060`):**
   - Member có vé workshop đã check-in nhưng còn nợ folio (`BALANCE_DUE`) gọi `GET /api/v1/reviews/eligible-sources` hoặc `POST /api/v1/reviews` -> bị từ chối với thông báo chưa hoàn tất thanh toán folio.
   - Sau khi tất toán folio xong (hoặc có đơn retail `DELIVERED`/`PICKED_UP`), tạo review thành công.
3. **Upload ảnh Cloudinary (`T061`–`T064`):**
   - Thử gửi inline `data:image/...` trong `POST /api/v1/reviews` -> bị chặn **`400 REVIEW_IMAGE_BASE64_NOT_ALLOWED`**.
   - Upload qua `POST /api/v1/reviews/media` -> `201`, gắn URL media vào `POST /api/v1/reviews` -> thành công.
   - Đọc `GET /api/v1/reviews/{id}/media/{mediaId}` khi `PUBLIC` -> `200`; sau khi Staff ẩn (`PATCH /visibility` -> `HIDDEN`), Guest/Member khác đọc URL ảnh đó -> bị chặn!
4. **Chỉnh sửa review, Reply & Technical Projection:** Sửa review giữ trạng thái `PUBLIC`; Manager/Admin gọi `GET /api/v1/reviews/{id}/technical-projection` -> `200`; Member gọi -> `403`.

## 2. Bằng chứng thực thi

<!-- EXECUTION:START -->
- Latest status: NOT_RUN
- Executed at: NOT_RUN
- Executed by: NOT_RUN
- Actual result: NOT_RUN
<!-- EXECUTION:END -->
