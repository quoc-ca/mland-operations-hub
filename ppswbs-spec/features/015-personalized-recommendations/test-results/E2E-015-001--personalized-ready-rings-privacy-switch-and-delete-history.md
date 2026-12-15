---
format_version: 2
id: E2E-015-001
feature: 015-personalized-recommendations
test_level: e2e
test_case_type: N
source_ref: spec.md#FR-017,spec.md#FR-019,spec.md#FR-021,spec.md#FR-027,spec.md#FR-028
target_url: http://localhost:8080/api/v1/products
actor_role: Member
browser_tool: browsermcp
health_urls:
  - http://localhost:8080/actuator/health
test_data:
  fixture: personalized-recommendations-and-privacy
  account_ref: MEMBER_001
  isolation_key: E2E-015-001-20261213
cleanup:
  required: true
  method: reset-personalization-switch-and-delete-views
---

> **Phạm vi UI WIP:** Tạm bỏ qua kiểm tra UI dialog nhắc bật cá nhân hóa sau đăng nhập (`FR-020a`/`FR-020b`) và phần thẻ trang chủ UI (`DEFERRED (UI WIP)`); kiểm chứng trực tiếp API cho công tắc riêng tư, ghi nhận view >90 ngày, xóa lịch sử xem, và sắp xếp ưu tiên danh mục/bán chạy (`FR-027`, `FR-028`, `FR-029`).

# E2E-015-001: Cá Nhân Hóa & Bảo Vệ Riêng Tư — Switch Off/On, Xóa Lịch Sử Xem & Sắp Xếp Danh Mục Ưu Tiên (`FR-027/028`)

**Date created**: 2026-12-13
**Date updated**: 2026-12-13
**Author**: Bùi Trọng Thịnh
**Last updated by**: Ngô Tiến Đạt

## 1. Kịch bản kiểm thử (System FR + UAT `UAT-REC-001`)

1. **Mặc định Tắt (`FR-019`, `FR-020`, `FR-020c`, `FR-027`):** Member mới bật mặc định ở trạng thái OFF; gọi endpoint lấy danh mục ưu tiên `FR-027` -> trả rỗng (không đọc giỏ/đơn/lượt xem); xem sản phẩm khi OFF không ghi nhận `product_view`.
2. **Bật Switch & Ghi View (`FR-017`, `FR-018`):** Member bật switch ON (sinh bản ghi audit không lộ sản phẩm); Guest/Staff xem sản phẩm -> không ghi `product_view`; Member xem sản phẩm -> ghi nhận view.
3. **Sắp Xếp Công Khai (`FR-028`):** Gửi danh mục ưu tiên (`preferredCategoryIds`) và best sellers (`FR-027`) vào `GET /api/v1/products` (mặc định không sort) -> nhóm danh mục ưu tiên lên đầu đúng thứ tự; gửi explicit `sort` -> bỏ qua ưu tiên.
4. **Xóa Lịch Sử Xem (`FR-021`, `FR-022`):** Member tự gọi xóa lịch sử xem -> xóa sạch view của mình, **không** đổi trạng thái switch đang ON, **không** ảnh hưởng đơn hàng/giỏ; Member khác/Staff gọi hộ -> `403`.

## 2. Bằng chứng thực thi

<!-- EXECUTION:START -->
- Latest status: NOT_RUN
- Executed at: NOT_RUN
- Executed by: NOT_RUN
- Actual result: NOT_RUN
<!-- EXECUTION:END -->
