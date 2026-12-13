# Feature 006 — Loyalty & Promotion: Test Audit & Execution Index

**Date created**: 2026-12-13  
**Date updated**: 2026-12-13  
**Feature Owner**: Đào Trọng Khương  
**Last updated by**: Ngô Tiến Đạt  
**UI WIP Policy**: Tạm bỏ qua kiểm thử Vitest & hiển thị badge/giá gạch ngang/form validation live trên UI (`FR-042`, `FR-045`, `FR-048`, `FR-049` gắn `DEFERRED (UI WIP)`); tập trung toàn bộ quy tắc Backend Unit, Integration (`*IT`), System & UAT.

---

## 1. `[SPEC-CODE GAP]` & Test Cũ Cần Đánh Dấu Trong Trackers

| Item / Case cũ | Trạng thái | Lý do | Thay thế |
| --- | --- | --- | --- |
| `Report-5.2/Loyalty Points & Checkout.csv` (`LC_TC06`, `LC_TC08`) | `DEPRECATED` | Mô tả cộng điểm ngay khi thanh toán retail (`RETAIL_FULLY_PAID`), trái với `D-016` (`2026-12-12`, chỉ tích điểm khi `RETAIL_BRANCH_COMPLETED`) | `ITC-006-001` (`LoyaltyBranchSettlementFacadeIT`) |
| `Report-5.2/Promotion Management.csv` (`PM_TC10`) | `PARTIALLY SUPERSEDED` | Chỉ kiểm tra lưu voucher `PUBLIC`, chưa có `CLAIM_REQUIRED` save-holds-use (`FR-046`) | `ITC-006-001` (`LoyaltyVoucherClaimStackingIT`) |
| `Report-5.3/Loyalty Checkout.csv` (`ST_LC_05`, `ST_LC_06`) & `UAT-LOY-002` | `DEPRECATED / OUTDATED` | `ST_LC_05` còn nhắc bàn giao GHTK cũ (`"Đang giao"`); `ST_LC_06` dùng công thức cọc workshop cũ `ceil(post/2)` | `E2E-006-001` |

*(Không phát hiện `[SPEC-CODE GAP]` giữa code `loyaltypromotion` và `spec.md` `2026-12-12`.)*

---

## 2. Bảng Thực Thi & Log Kết Quả Theo 4 Tầng

| Tầng | Case ID | Lệnh chạy / Tài liệu | Trạng thái | Tester | Ngày chạy | Kết quả |
| --- | --- | --- | --- | --- | --- | --- |
| Unit | `UTC-006-001..002` | `./mvnw test "-Dtest=LoyaltyBranchSettlementTest,VoucherDistributionRulesTest,WorkshopAutoDiscountTest,LoyaltyLifecycleTest,LoyaltyCalculationTest"` | NEW (NOT_RUN) | Đào Trọng Khương | | Phủ `D-016` + stacking |
| Unit *(Base)* | `UTC-006-BASE` | `./mvnw test "-Dtest=LoyaltyRetailQuoteTest,LoyaltyWorkshopCartQuoteTest,LoyaltyWorkshopQuoteTest,PromotionBranchTargetParsingTest,TicketVoucherScopeServiceTest,LoyaltyAuthorizationTests,LoyaltyEntityRulesTests"` | ACTIVE | Đào Trọng Khương | | |
| Integration | `ITC-006-001` | [ITC-006-001](ITC-006-001--retail-branch-settlement-and-voucher-claim-stacking.md) | NEW (NOT_RUN) | Đào Trọng Khương | | `D-016` + `FR-046`/`047` |
| Integration *(Base)* | `ITC-006-BASE` | `./mvnw test "-Dtest=LoyaltyAccountContractIT,LoyaltyApiContractIT,LoyaltyCancellationIT,LoyaltyEarnIT,LoyaltyMySqlConcurrencyIT,LoyaltyRetailCheckoutIT,LoyaltyWorkshopSourceIntegrationIT,PromotionManagementContractIT,SavedVoucherContractIT"` | ACTIVE | Đào Trọng Khương | | |
| System & UAT | `E2E-006-001` | [E2E-006-001](E2E-006-001--claim-required-voucher-stacking-and-d016-retail-earn-restore.md) (`UAT-LOY-001/002`) | NEW (NOT_RUN) | Đào Trọng Khương | | UI badge/form `DEFERRED (UI WIP)` |
