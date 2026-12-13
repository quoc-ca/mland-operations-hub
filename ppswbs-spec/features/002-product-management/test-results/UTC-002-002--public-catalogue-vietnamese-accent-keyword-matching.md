---
id: UTC-002-002
feature: 002-product-management
test_level: unit
test_case_type: B
source_ref: spec.md#FR-030
source_class: edu.fpt.sep490_g22.ppswbs_backend.features.productmanagement.service.PublicCatalogueQueryService
source_method: list
test_class: edu.fpt.sep490_g22.ppswbs_backend.features.productmanagement.PublicCatalogueKeywordTest
test_method: aPlainKeywordMatchesEveryAccentedForm
---

# UTC-002-002: Public Search — Từ khóa không dấu khớp mọi biến thể tiếng Việt có dấu

**Date created**: 2026-12-13
**Date updated**: 2026-12-13
**Author**: Đào Trọng Khương
**Last updated by**: Ngô Tiến Đạt

## Test design

- Function code/name: `PublicCatalogueQueryService#list` — Tìm kiếm từ khóa theo tên sản phẩm bằng `VietnameseNameMatcher`.
- Test requirement: `spec.md#FR-030` — Tìm kiếm từ khóa không phân biệt hoa thường và bỏ dấu tiếng Việt (khớp cả dạng NFC/NFD).
- Case type: B

### Preconditions

- Tập sản phẩm mẫu có tên chứa dấu tiếng Việt (`Nhẫn`, `Đá`, ...).

### Test data and actions

- Input: từ khóa không dấu.
- Action: Gọi `PublicCatalogueQueryService#list(filter)`.

### Expected assertions

- Kết quả trả về đầy đủ các sản phẩm có tên tiếng Việt có dấu tương ứng theo thứ tự tên.

### Exception and log expectation

- None.

## Execution

<!-- EXECUTION:START -->
- Latest status: NOT_RUN
- Executed at: NOT_RUN
- Executed by: NOT_RUN
- Command: ./mvnw test "-Dtest=PublicCatalogueKeywordTest#aPlainKeywordMatchesEveryAccentedForm"
- Surefire evidence: NOT_RUN
- Actual result: NOT_RUN
- Runs: 0
- PASS: 0
- FAIL: 0
- ERROR: 0
- SKIPPED: 0
<!-- EXECUTION:END -->
