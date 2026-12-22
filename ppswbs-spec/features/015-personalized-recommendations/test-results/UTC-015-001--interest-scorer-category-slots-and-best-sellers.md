---
id: UTC-015-001
feature: 015-personalized-recommendations
test_level: unit
test_case_type: N
source_ref: spec.md#FR-027
source_class: edu.fpt.sep490_g22.ppswbs_backend.features.personalization.service.InterestScorer
source_method: select
test_class: edu.fpt.sep490_g22.ppswbs_backend.features.personalization.InterestScorerTest
test_method: categoriesTakeTurnsInRankOrderWithTheCategoryReasonAndBestSellersFirstInsideACategory
---

# UTC-015-001: Recommendations — Các danh mục quan tâm luân phiên theo thứ hạng và ưu tiên bán chạy

**Date created**: 2026-12-13
**Date updated**: 2026-12-13
**Author**: Bùi Trọng Thịnh
**Last updated by**: Ngô Tiến Đạt

## Test design

- Function code/name: `InterestScorer#select` — Chọn tối đa `MAX_ITEMS = 8` sản phẩm gợi ý cá nhân hóa theo hạng danh mục và best sellers.
- Test requirement: `spec.md#FR-027` — Khi bật cá nhân hóa, danh mục điểm cao đứng trước, xoay vòng phân bổ slot và ưu tiên sản phẩm bán chạy của từng danh mục.
- Case type: N

### Preconditions

- Danh sách `CategoryInterest` đã xếp hạng cùng danh sách ứng viên & best-sellers từng danh mục.

### Test data and actions

- Action: Gọi `InterestScorer.select(...)`.

### Expected assertions

- Kết quả `personalized == true`, thứ tự chọn xoay vòng đúng thứ hạng danh mục và ưu tiên best-sellers bên trong.

### Exception and log expectation

- None.

## Execution

<!-- EXECUTION:START -->
- Latest status: NOT_RUN
- Executed at: NOT_RUN
- Executed by: NOT_RUN
- Command: ./mvnw test "-Dtest=InterestScorerTest#categoriesTakeTurnsInRankOrderWithTheCategoryReasonAndBestSellersFirstInsideACategory"
- Surefire evidence: NOT_RUN
- Actual result: NOT_RUN
- Runs: 0
- PASS: 0
- FAIL: 0
- ERROR: 0
- SKIPPED: 0
<!-- EXECUTION:END -->
