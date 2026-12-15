---
id: UTC-015-002
feature: 015-personalized-recommendations
test_level: unit
test_case_type: B
source_ref: spec.md#FR-023
source_class: edu.fpt.sep490_g22.ppswbs_backend.features.personalization.service.InterestScorer
source_method: score
test_class: edu.fpt.sep490_g22.ppswbs_backend.features.personalization.InterestScorerTest
test_method: signalsOutsideThe90DayWindowAreIgnored
---

# UTC-015-002: Recommendations Privacy Window — Bỏ qua tín hiệu xem/tương tác quá 90 ngày (WINDOW)

**Date created**: 2026-12-13
**Date updated**: 2026-12-13
**Author**: Bùi Trọng Thịnh
**Last updated by**: Ngô Tiến Đạt

## Test design

- Function code/name: `InterestScorer#score` — Tính điểm quan tâm theo cửa sổ trượt 90 ngày (`WINDOW = Duration.ofDays(90)`).
- Test requirement: `spec.md#FR-023` — Mọi tín hiệu vượt quá cửa sổ 90 ngày không được tính vào điểm gợi ý cá nhân hóa.
- Case type: B

### Preconditions

- Tập tín hiệu có mốc `at` trước thời điểm hiện tại `> 90` ngày.

### Test data and actions

- Action: Gọi `InterestScorer.score(signals, now)`.

### Expected assertions

- Danh sách `CategoryInterest` trả về rỗng.

### Exception and log expectation

- None.

## Execution

<!-- EXECUTION:START -->
- Latest status: NOT_RUN
- Executed at: NOT_RUN
- Executed by: NOT_RUN
- Command: ./mvnw test "-Dtest=InterestScorerTest#signalsOutsideThe90DayWindowAreIgnored"
- Surefire evidence: NOT_RUN
- Actual result: NOT_RUN
- Runs: 0
- PASS: 0
- FAIL: 0
- ERROR: 0
- SKIPPED: 0
<!-- EXECUTION:END -->
