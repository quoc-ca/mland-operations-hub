---
format_version: 2
id: E2E-002-001
feature: 002-product-management
test_level: e2e
test_case_type: N
source_ref: spec.md#FR-049,spec.md#FR-064,spec.md#FR-066,spec.md#FR-069
target_url: http://localhost:8080/api/v1/catalogue-management/products
actor_role: Manager
browser_tool: browsermcp
health_urls:
  - http://localhost:8080/actuator/health
test_data:
  fixture: catalogue-fr064-to-fr070
  account_ref: MANAGER_001
  isolation_key: E2E-002-001-20261213
cleanup:
  required: true
  method: delete-or-unpublish-test-product
---

> **Phạm vi UI WIP:** Tạm bỏ qua kiểm tra inline form validation `FR-071` và nút prev/next ảnh `FR-068` trên browser (`DEFERRED (UI WIP)`); kiểm chứng đầy đủ quy trình Backend API cho tab phân loại trạng thái, thêm size sau khi tạo, Staff dừng bán theo chi nhánh và Manager đổi giá 1 bước.

# E2E-002-001: Vòng Đời Sản Phẩm Mở Rộng — Tab Counts (`FR-064`), Thêm Size Sau Lưu (`FR-069`), Ngừng Bán Chi Nhánh & Đổi Giá 1 Bước

**Date created**: 2026-12-13
**Date updated**: 2026-12-13
**Author**: Đào Trọng Khương
**Last updated by**: Ngô Tiến Đạt

## 1. Kịch bản kiểm thử (System FR + UAT `UAT-PRD-001` mở rộng)

1. **Tab & Counter (`FR-064`, `FR-065`):** Staff/Manager gọi `GET /api/v1/catalogue-management/products/tab-counts` và `GET /products?tab=PRICE_REJECTED` -> khớp số lượng và lọc đúng nhóm cần xử lý giá bị từ chối.
2. **Thêm Size sau khi lưu (`FR-069`, `FR-070`):** Trên sản phẩm đã tồn tại ở chi nhánh 1, gọi `POST /api/v1/catalogue-management/products/{productId}/branches/1/sizes` thêm size `19` (trong dải 5..29) -> `201/200` sinh SKU 25 ký tự duy nhất, không sửa được các size cũ; thử thêm size ngoài 5..29 hoặc trùng -> bị từ chối (`400`/`409`).
3. **Kiểm tra `[SPEC-CODE GAP]` (`GAP-002-01`):** Kiểm tra text lỗi của `SIZE_LIST_IMMUTABLE` (vẫn ghi *"Sizes cannot be added or changed after the product is saved"* dù `FR-069` cho phép thêm size qua endpoint riêng).
4. **Staff Branch Scope (`FR-049`, `FR-051`):** Staff chi nhánh 1 gọi `PUT /products/{id}/branches/1/sale-status` tắt bán -> `200 OK`; gọi lên chi nhánh 2 -> `403 BRANCH_OUT_OF_SCOPE`.
5. **Manager Đổi Giá 1 Bước (`FR-066`):** Manager đề xuất và áp dụng giá mới cho biến thể mà không phá lịch sử giá cũ; Public `GET /api/v1/products/{id}` phản ánh đúng giá & trạng thái chi nhánh mới.

## 2. Bằng chứng thực thi

<!-- EXECUTION:START -->
- Latest status: NOT_RUN
- Executed at: NOT_RUN
- Executed by: NOT_RUN
- Actual result: NOT_RUN
<!-- EXECUTION:END -->
