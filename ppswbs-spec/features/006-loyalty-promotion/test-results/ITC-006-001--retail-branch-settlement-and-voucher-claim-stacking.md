---
id: ITC-006-001
feature: 006-loyalty-promotion
test_level: integration
test_case_type: B
source_ref: spec.md#FR-028,spec.md#FR-035,spec.md#FR-046,spec.md#FR-047
provider_class: edu.fpt.sep490_g22.ppswbs_backend.features.loyaltypromotion.service.DefaultLoyaltyFacade
provider_method: restoreCancelledRetailBenefits
consumer_module: edu.fpt.sep490_g22.ppswbs_backend.features.readyringsales
test_class: edu.fpt.sep490_g22.ppswbs_backend.features.loyaltypromotion.LoyaltyBranchSettlementFacadeIT
test_method: afterOnePaymentEachBranchOrderEarnsOnHandoverOrGivesItsPointsAndVoucherBack
---

# ITC-006-001: Tích hợp D-016 & FR-046/047 — Tích điểm khi giao xong, Hoàn điểm/Voucher khi hủy sau thanh toán & Stacking

**Date created**: 2026-12-13
**Date updated**: 2026-12-13
**Author**: Đào Trọng Khương
**Last updated by**: Ngô Tiến Đạt

## 1. Mục tiêu

Kiểm chứng các bộ IT mới tháng 12/2026 chưa có trong `Report-5.2`:
- `LoyaltyBranchSettlementFacadeIT`: 1 checkout trả trước chia thành 2 đơn nhánh; 1 đơn giao thành công -> earn đúng part; 1 đơn hủy sau thanh toán -> trả điểm của part đó; voucher chỉ hoàn lại khi **tất cả** đơn nhánh dùng chung voucher đều kết thúc hủy và voucher vẫn còn hạn.
- `LoyaltyVoucherClaimStackingIT`: Lưu voucher `CLAIM_REQUIRED` giữ 1 lượt ngay khi lưu (`FR-046`, 2 người race chỉ 1 người lấy được lượt cuối), stacking auto-discount + 1 voucher (`FR-047`), từ chối voucher khi giảm giá còn `0` (`VOUCHER_NO_EXTRA_DISCOUNT`).

## 2. Lệnh chạy & Kỳ vọng

- Chạy `./mvnw test "-Dtest=LoyaltyBranchSettlementFacadeIT,LoyaltyVoucherClaimStackingIT,LoyaltyBranchVoucherFacadeIT,PromotionTargetWarningIT"` -> 100% PASS trên `LOYALTY_TEST_JDBC_URL`.

## 3. Bằng chứng thực thi

<!-- EXECUTION:START -->
- Latest status: NOT_RUN
- Executed at: NOT_RUN
- Executed by: NOT_RUN
- Command: `./mvnw test "-Dtest=LoyaltyBranchSettlementFacadeIT,LoyaltyVoucherClaimStackingIT,LoyaltyBranchVoucherFacadeIT,PromotionTargetWarningIT"`
- Actual result: NOT_RUN
<!-- EXECUTION:END -->
