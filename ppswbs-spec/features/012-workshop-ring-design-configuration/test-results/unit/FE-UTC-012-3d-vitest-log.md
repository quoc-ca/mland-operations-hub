---
id: FE-UTC-012-3d-vitest
feature: 012-workshop-ring-design-configuration
test_level: unit
language: javascript-vitest
executed_by: Ngô Tiến Đạt
executed_at: 2026-12-08
status: PASS
---

# FE-UTC-012-3d: Kết quả kiểm thử Unit Frontend (Vitest) — 3D Ring Configurator & Downstream Ecosystem

- **Tác giả / Người thực thi**: Ngô Tiến Đạt
- **Ngày thực thi**: 2026-12-08
- **Lệnh thực thi**:
  ```powershell
  npx.cmd vitest run src/features/ringdesignconfiguration src/features/admin-ring-difficulty src/features/designreview src/features/consultationchat
  ```
- **Môi trường**: Vitest `v4.1.12` (jsdom), Node.js tại `ppswbs_frontend`

## Tóm tắt kết quả

- **Test Files**: `21 passed (21)`
- **Tests**: `157 passed (157)`
- **Duration**: `20.51s`
- **Trạng thái**: **PASS**

## Chi tiết các suite 3D và tích hợp liên quan

| Suite File | Tests | Thời gian | Trọng tâm kiểm thử |
| --- | ---: | ---: | --- |
| `src/features/ringdesignconfiguration/tests/engine3d.test.js` | 6 | 88ms | Tính toán 3D `autoFittedEngravingBox`, `estimateEngravingFootprintMm`, khoảng cách 5mm đá-đá và đá-chữ khắc 3D, cách ly mặt trong/ngoài, tính khối lượng đa phân đoạn (`multi-sector`), hỗ trợ `ball-peen` & 6 profile 3D |
| `src/features/ringdesignconfiguration/tests/screens3d.test.jsx` | 3 | 437ms | Render `RingConfiguration3DPage`, chuyển đổi 2D/3D ở entry, điều chỉnh sector count 1..3, đọc difficulty policy & option rules |
| `src/features/ringdesignconfiguration/tests/designDomain.test.js` | 23 | 15ms | Domain formatting, preview summary 2D/3D, constraints & validation |
| `src/features/ringdesignconfiguration/tests/workshopRingDesignApi.test.js` | 10 | 11ms | Payload serialization `renderMode`, `sectors`, `gemstones3d`, `previewImageUrl`, idempotency headers |
| `src/features/ringdesignconfiguration/tests/screens.test.jsx` | 22 | 3035ms | Toàn bộ luồng entry/configurator/evaluation/history/detail modal |
| `src/features/ringdesignconfiguration/tests/ringI18n.test.jsx` | 3 | 753ms | Chuyển đổi ngôn ngữ VI/EN cho `DesignEvaluationPage` |
| `src/features/ringdesignconfiguration/tests/emailVerificationGate.test.jsx` | 1 | 397ms | Chặn lưu thiết kế với Member chưa xác minh email |
| `src/features/admin-ring-difficulty/tests/adminRingDifficulty.test.jsx` | 6 | 1895ms | Admin Ring Difficulty Policy preview/publish & conflict 409 |
| `src/features/designreview/test/designDetailModal.test.jsx` | 3 | 453ms | Modal chi tiết thiết kế `designSnapshot` & `designReference` (2D & 3D) |
| `src/features/consultationchat/tests/AttachedRingHoverRecap.test.jsx` | 1 | 307ms | Hover recap nhẫn đính kèm trong Consultation Chat |
| Các suite còn lại trong `designreview` & `consultationchat` (11 files) | 79 | ~13.0s | AI analysis, quote/clarification, custom orders, chat rules & smart scroll |

<!-- EXECUTION:START -->
- Trạng thái: PASS
- Thực thi bởi: Ngô Tiến Đạt
- Ngày thực thi: 2026-12-09
- Tổng số lượng: Sau khi hoàn tất sửa `BUG-E2E-0057..0065`, chạy lại toàn bộ đạt 21/21 files, 157/157 tests PASS (15.54s) và `vite build` thành công (`6.73s`).
<!-- EXECUTION:END -->
