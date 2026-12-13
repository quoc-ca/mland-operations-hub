---
id: UTC-002-001
feature: 002-product-management
test_level: unit
test_case_type: N
source_ref: spec.md#FR-001
source_class: edu.fpt.sep490_g22.ppswbs_backend.features.productmanagement.service.PublicCatalogueQueryService
source_method: list
test_class: edu.fpt.sep490_g22.ppswbs_backend.features.productmanagement.PublicCataloguePreferredCategoriesTest
test_method: preferredCategoriesComeFirstInTheGivenOrderEachByName
---

# UTC-002-001: Public Catalogue — Danh mục ưu tiên xếp trước theo đúng thứ tự, bên trong xếp theo tên

**Date created**: 2026-12-13
**Date updated**: 2026-12-13
**Author**: Đào Trọng Khương
**Last updated by**: Ngô Tiến Đạt

## Test design

- Function code/name: `PublicCatalogueQueryService#list` — Truy vấn danh mục sản phẩm công khai có hỗ trợ tham số `preferredCategoryIds`.
- Test requirement: `spec.md#FR-001` (liên thông FE-015 `FR-028`) — Khi không chọn sort tường minh, sản phẩm thuộc các danh mục ưu tiên phải hiển thị trước theo thứ tự ID danh mục, sau đó mới đến các sản phẩm khác.
- Case type: N

### Preconditions

- Mockito isolation trên `PublicCatalogueQueryRepository`.

### Test data and actions

- Action: Gọi `PublicCatalogueQueryService#list(filter)` với `preferredCategoryIds` đã cho.

### Expected assertions

- Các nhóm sản phẩm thuộc danh mục ưu tiên lên đầu theo đúng thứ tự truyền vào, trong mỗi nhóm sắp xếp theo tên.

### Exception and log expectation

- None.

## Execution

<!-- EXECUTION:START -->
- Latest status: NOT_RUN
- Executed at: NOT_RUN
- Executed by: NOT_RUN
- Command: ./mvnw test "-Dtest=PublicCataloguePreferredCategoriesTest#preferredCategoriesComeFirstInTheGivenOrderEachByName"
- Surefire evidence: NOT_RUN
- Actual result: NOT_RUN
- Runs: 0
- PASS: 0
- FAIL: 0
- ERROR: 0
- SKIPPED: 0
<!-- EXECUTION:END -->
