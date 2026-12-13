---
id: ITC-012-006
feature: 012-workshop-ring-design-configuration
test_level: integration
test_case_type: B
source_ref: tasks.md#T041b,tasks.md#T045,tasks.md#T054
provider_class: edu.fpt.sep490_g22.ppswbs_backend.features.ringdesignconfiguration.controller.ManagerDifficultyTierRecommendationController
provider_method: updateDifficultyTierRecommendations
consumer_module: edu.fpt.sep490_g22.ppswbs_backend.features.ringdesignconfiguration
test_class: edu.fpt.sep490_g22.ppswbs_backend.features.ringdesignconfiguration.RingDesignT041aAndT041bTest
test_method: createDesignCrossModeBlockedAndLegacyDesignResolvedDynamically
---

# ITC-012-006: Tích hợp V235 3D Ring Configurator, Tier Recommendation Mapping & Suggested Models 2D/3D

**Date created**: 2026-12-13
**Date updated**: 2026-12-13
**Author**: Ngô Tiến Đạt
**Last updated by**: Ngô Tiến Đạt

## 1. Mục tiêu

Kiểm chứng các suite Integration mới nhất (tháng 12/2026) cho Feature `012`:
- `RingDesign3dIntegrationTest`: full 3D lifecycle (`sectorCount` 1..8, bảo toàn `vOffset` khi parse JSON Jackson, `RENDER_MODE` bất biến).
- `RingDesignT041aAndT041bTest`: Manager mapping 4 bậc (`EASY`, `MEDIUM`, `HARD`, `VERY_HARD`) vào gói `003.2`, tạo Suggested Model `3D`, chặn đổi chế độ 2D <-> 3D trên model/design có sẵn.
- `ManagerRingModelControllerMockMvcTest`: stream ảnh model public `max-age=604800`, upload media, edit-lock SSE conflict `409`.
- `RingDesign3dRuleAndFacadeTest`: trong chế độ 3D cho phép khắc mặt ngoài (`OUTER_BAND`) cùng đá nếu giữ khoảng cách `>= 5mm`, trong khi 2D vẫn giữ quy tắc chặn khắc ngoài khi có đá; tích phân khối lượng nhiều sector & `multiSectorBonus`.

## 2. Lệnh chạy & Kỳ vọng

- Chạy `./mvnw test "-Dtest=RingDesign3dIntegrationTest,RingDesignT041aAndT041bTest,ManagerRingModelControllerMockMvcTest,RingDesign3dRuleAndFacadeTest,ManagerRingModelServiceTest,WorkshopRingDesign3dServiceUnitTest"` -> 100% PASS.

## 3. Bằng chứng thực thi

<!-- EXECUTION:START -->
- Latest status: PASS
- Executed at: 2026-12-13T21:24:28+07:00
- Executed by: Ngô Tiến Đạt
- Command: `./mvnw.cmd test "-Dtest=RingDesign3dIntegrationTest,RingDesignT041aAndT041bTest,ManagerRingModelControllerMockMvcTest,RingDesign3dRuleAndFacadeTest,ManagerRingModelServiceTest,WorkshopRingDesign3dServiceUnitTest"`
- Surefire evidence: target `ppswbs_backend/target/surefire-reports/TEST-edu.fpt.sep490_g22.ppswbs_backend.features.ringdesignconfiguration.RingDesignT041aAndT041bTest.xml` (RingDesign3dIntegrationTest 2/2, RingDesignT041aAndT041bTest 4/4, ManagerRingModelControllerMockMvcTest 5/5, RingDesign3dRuleAndFacadeTest 3/3, ManagerRingModelServiceTest 4/4, WorkshopRingDesign3dServiceUnitTest 1/1)
- Actual result: PASS (19/19 tests passed, 0 failures, 0 errors, 0 skipped)
<!-- EXECUTION:END -->
