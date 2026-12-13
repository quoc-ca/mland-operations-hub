---
format_version: 2
id: E2E-004-031
feature: 004-ai-chatbox-analysis-and-suggestion
test_level: e2e
test_case_type: N
source_ref: spec.md#Session-2026-12-10,spec.md#access-and-state-rules-2026-11-26
target_url: http://localhost:8080/api/v1/design-requests
actor_role: Member
browser_tool: browsermcp
health_urls:
  - http://localhost:8080/actuator/health
test_data:
  fixture: custom-design-member-cloudinary-v22
  account_ref: MEMBER_001
  isolation_key: E2E-004-031-20261213
cleanup:
  required: true
  method: clean-test-dr-and-cloudinary
---

> **Phạm vi UI WIP:** Tạm bỏ qua kiểm tra giao diện màn tạo request / review / clarification (`DEFERRED (UI WIP)`); kiểm chứng toàn bộ luồng nghiệp vụ Member-only (`401`/`403 EMAIL_NOT_VERIFIED`), Cloudinary persistence, atomic Review-Quote loop (`DR -> CO` chỉ khi Manager duyệt) & email giao dịch FE-007.

# E2E-004-031: Vòng Đời Thiết Kế Tùy Chỉnh v2.2 — Member-Only, Cloudinary Persistence, Clarification & Vòng Lặp Thẩm Duyệt/Báo Giá

**Date created**: 2026-12-13
**Date updated**: 2026-12-13
**Author**: Ngô Tiến Đạt
**Last updated by**: Ngô Tiến Đạt

## 1. Kịch bản kiểm thử (System FR + UAT `UAT-DES-002` mới)

1. **Chặn Guest & Chưa Xác Minh Email:**
   - Guest gọi `POST /api/v1/design-requests` hoặc `GET /api/v1/design-requests/{id}/tracking` -> `401`.
   - Member `emailVerified=false` gọi `POST /api/v1/design-requests` -> `403 EMAIL_NOT_VERIFIED` (vẫn `GET` được danh sách của mình).
2. **Tạo Yêu Cầu Kèm Ảnh Cloudinary (`V226`, `T043`):**
   - Member gửi multipart với `consentVersion = "2026-12-10-v2"`, 2 ảnh hợp lệ (kèm `designReference` `DRAFT`/`SAVED` thuộc mình từ `012`; thử đính kèm `ARCHIVED` hoặc của người khác -> `422 DESIGN_REFERENCE_INVALID`).
   - Xác nhận ảnh lưu lên Cloudinary (`storage_provider = CLOUDINARY`, đọc qua `GET /api/v1/design-requests/images/{ref}` trả `200`, `no-store`; Member khác/Admin đọc -> `404`).
   - Khi cấu hình `APP_DESIGN_REVIEW_IMAGE_STORAGE=cloudinary` thiếu credentials -> trả `503 IMAGE_STORAGE_UNAVAILABLE`, không fallback local.
3. **Clarification Loop (`T044`):**
   - Manager thử quyết định trực tiếp khi `NEED_REVIEW` -> bị chặn `403`. Staff chọn `CLARIFICATION_REQUIRED` kèm giải thích -> `200`, enqueue email `DESIGN_REQUEST_CLARIFICATION_REQUIRED` (`007`).
   - Member sửa bằng `If-Match-Version` sai -> `409`; đúng version -> giữ lịch sử version cũ và xóa vĩnh viễn ảnh bị thay thế trên Cloudinary sau commit.
4. **Atomic Staff Accept + Quote & Manager Loop (`v2`):**
   - Staff chọn `ACCEPT_AND_QUOTE` (kèm báo giá > 0 và `validityHours` 24–72h) -> `QUOTE_PENDING` (Member thấy `"Đang xử lý"`).
   - Manager từ chối quote -> quay lại `NEED_REVIEW`. Staff trình quote lại -> Manager duyệt -> sinh `CO-xxxx` (`FULL_PAYMENT_PENDING`) và enqueue email `CUSTOM_ORDER_QUOTE_APPROVED`.
5. **Kiểm tra `[SPEC-CODE GAP]`:** Kiểm tra `PriceProposalController` (`/api/v1/price-proposals/...`) xem có còn route AI legacy ngoài spec `§2` hay không (`GAP-004-04`).

## 2. Bằng chứng thực thi

<!-- EXECUTION:START -->
- Latest status: NOT_RUN
- Executed at: NOT_RUN
- Executed by: NOT_RUN
- Actual result: NOT_RUN
<!-- EXECUTION:END -->
