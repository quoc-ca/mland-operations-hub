---
format_version: 2
id: E2E-012-025
feature: 012-workshop-ring-design-configuration
test_level: e2e
test_case_type: B
source_ref: spec.md#31-parallel-3d-mode-rendermode-2d--3d,spec.md#42-interactive-3d-parameters--2d-parity-boundaries
target_url: http://localhost:8080/api/v1/workshop-designs
actor_role: Member
browser_tool: browsermcp
health_urls:
  - http://localhost:8080/actuator/health
test_data:
  fixture: ring-design-3d-v235-and-cloudinary
  account_ref: MEMBER_001
  isolation_key: E2E-012-025-20261213
cleanup:
  required: true
  method: archive-or-delete-test-design
---

> **Phạm vi UI WIP:** Tạm bỏ qua kiểm tra WebGL canvas, nút Toàn màn hình, lật chiều khắc trên mặt nhẫn 3D & layout di động trên browser (`DEFERRED (UI WIP)`); kiểm chứng đầy đủ quy trình Backend API (`012` + `009`) cho chế độ `3D`, giới hạn 10 đá & `5mm`, khắc 3D mặt ngoài, tính giá đồng bộ 2D/3D, gợi ý 4-tier (`V235`), Manager Model 3D CRUD & Cloudinary media.

# E2E-012-025: Thiết Kế Nhẫn 3D (`renderMode=3D`), Giới Hạn 5mm, Khắc Mặt Ngoài, Gợi Ý 4-Tier (`V235`) & Cloudinary Media

**Date created**: 2026-12-13
**Date updated**: 2026-12-13
**Author**: Ngô Tiến Đạt
**Last updated by**: Ngô Tiến Đạt

## 1. Kịch bản kiểm thử (System FR + UAT `UAT-DES-001` mới)

1. **Member-only & Email Gate:** Guest gọi `POST /api/v1/workshop-designs` -> `401`; Member `emailVerified=false` -> `403 EMAIL_NOT_VERIFIED`.
2. **Thiết kế 3D & Bất biến Chế Độ:**
   - Gọi `GET /api/v1/workshop-design-options?renderMode=3D` -> lấy danh mục hỗ trợ 3D và mẫu 3D active (`V235`).
   - Upload ảnh khắc/preview qua `POST /api/v1/workshop-designs/media` -> `201` (gửi inline `data:image/...` -> `400`).
   - Tạo bản nháp `renderMode=3D` (`sectorCount` 1..8, 10 viên đá, khoảng cách >= `5.0mm`, khắc `OUTER_BAND` cách đá >= `5.0mm`). Thử lưu version mới đổi `renderMode` sang `2D` -> bị chặn; đặt 11 viên đá hoặc 2 viên cách nhau `< 5mm` -> bị chặn `422`.
3. **Thẩm Định & Gợi Ý 4-Tier (`V235`):** Gọi `POST /api/v1/workshop-designs/{id}/evaluate` -> nhận `tier` (`EASY`/`MEDIUM`/`HARD`/`VERY_HARD`) hoặc `TOO_RISKY`, kèm gói đề xuất đã map qua `ManagerDifficultyTierRecommendationController` (không hardcode `PKG-*`).
4. **Manager 3D Suggested Model & SSE Lock:** Manager khóa sửa model (`POST /edit-lock`), upload media, lưu model 3D active; nếu xóa ảnh hoặc upload thất bại (`503`) -> không cho bật `isActive=true`.
5. **Kiểm tra `[SPEC-CODE GAP]`:**
   - Thử gửi `2 TEXT + 1 SYMBOL` ở chế độ 2D/3D xem `ManagerDesignRuleAdapter` dòng 372 có chặn nhầm tổng > 2 không (`GAP-012-02`).
   - Kiểm tra `POST /api/v1/workshop-designs/{id}/attach-to-booking` (`GAP-012-01`).

## 2. Bằng chứng thực thi

<!-- EXECUTION:START -->
- Latest status: NOT_RUN
- Executed at: NOT_RUN
- Executed by: NOT_RUN
- Actual result: NOT_RUN
<!-- EXECUTION:END -->
