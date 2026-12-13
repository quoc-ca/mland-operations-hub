# Feature 014 — Navigation Shell: Test Audit & Execution Index

**Date created**: 2026-12-13  
**Date updated**: 2026-12-13  
**Feature Owner**: Ngô Tiến Đạt  
**Last updated by**: Ngô Tiến Đạt  
**UI WIP Policy**: Feature 014 không sở hữu API backend riêng (`contracts/reads.md`); các mục render sidebar/topbar UI được đánh dấu **`DEFERRED (UI WIP)`**, giữ lại phần kiểm tra **Route Matrix / `/404` Masking & Rà soát Gap Spec vs `navModel.js`**.

---

## 1. `[SPEC-CODE GAP]` Phát Hiện Khi Rà Soát `014/spec.md` vs `ppswbs_frontend/src/shared/nav/navModel.js`

| ID | Nội dung lệch | Hành động khi hoàn thiện UI |
| --- | --- | --- |
| `GAP-014-01` | `FR-002` quy định tối đa **5 tabs mỗi group**, nhưng `workshop` trong `navModel.js` hiện có **6 tabs** (`sessions`, `locations`, `packages`, `availability`, `add-ons`, `booking-settings`) | Xác nhận với chủ feature giữ 6 tabs hay gộp theo spec |
| `GAP-014-02` | `navModel.js` đang có các tab ngoài `014/spec.md` `FR-002`: `products/ring-tier-mapping` (nhãn `Difficulty-Tier Workshop Mapping` chưa Việt hóa), `customers/custom-refunds`, `retail/delivery-zones`, `retail/retail-refunds`, `workshop/booking-settings`, `tickets/refund-key` | Bổ sung vào `014/spec.md` sau khi ổn định UI |
| `GAP-014-03` | `collect` trong `navModel.js` chỉ còn `1` tab (`folio`) trong khi `FR-002` còn ghi `5` tab (vì `cash-close`/`reconciliation`/`absorbed` đã bỏ trong `003.3` `2026-12-09`) | Cập nhật `014/spec.md` đồng bộ với `003.3` |
| `GAP-014-04` | `customers/consultations` trong `navModel.js` dùng nhãn `'Hỗ trợ'`/`'Consultation'` và `to: '/operations/consultations?status=OPEN'` thay vì `'Tư vấn'` và `?status=OPEN&unclaimed=true` theo `FR-005` | Chốt lại cùng UI 013/014 |
| `GAP-014-05` | `workshop/sessions` và `tickets/change-requests` dùng điều kiện `notAdmin = role !== 'ADMIN'` (sẽ trả `true` cho `MEMBER`/Guest nếu không có outer role guard) | Đảm bảo route guard outer + `E2E-014-001` kiểm tra chặn `MEMBER` |
| `GAP-014-06` | **FIXED**: `ppswbs_frontend/src/shared/nav/useNavBadges.test.jsx:117` đã gỡ tham chiếu `Carrier` cũ (chuẩn hóa với `routeAccessGuard.test.tsx`); `GAP-014-01..05` giữ nguyên hiện trạng `navModel.js` theo chỉ đạo (`DEFERRED (UI WIP)`). | Xong phần test sync |

---

## 2. Bảng Thực Thi & Log Kết Quả Theo 4 Tầng

| Tầng | Case ID | Nội dung kiểm thử | Trạng thái | Tester | Ngày chạy | Kết quả |
| --- | --- | --- | --- | --- | --- | --- |
| Unit | `UTC-014-N/A` | Không có Java unit test (`014` không sở hữu backend logic; `useNavBadges.test.jsx` đã dọn `Carrier`) | `DEFERRED (UI WIP)` | Ngô Tiến Đạt | 2026-12-13 | UI WIP deferred (`useNavBadges.test.jsx` dọn xong) |
| Integration | `ITC-014-N/A` | Route permission sync & badge endpoints thuộc về `001` (`SecurityFilterChainSyncIT`), `003.2`, `003.3`, `013` | `COVERED BY FEATURE IT` | Ngô Tiến Đạt | | Xem `001`/`003.3` |
| System & UAT | `E2E-014-001` | [E2E-014-001](E2E-014-001--route-guard-404-masking-and-no-carrier-tabs.md) (chuẩn v2 template; RBAC route boundary & `/carrier*` 404; layout sidebar `DEFERRED (UI WIP)`) | `NOT_RUN` *(v2 template / `UI WIP`)* | Ngô Tiến Đạt | | |
