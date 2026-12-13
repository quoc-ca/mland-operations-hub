# Feature 002 — Product Management: Test Audit & Execution Index

**Date created**: 2026-12-13  
**Date updated**: 2026-12-13  
**Feature Owner**: Đào Trọng Khương  
**Last updated by**: Ngô Tiến Đạt  
**UI WIP Policy**: Tạm bỏ qua kiểm thử Vitest & UX/layout frontend (`FR-068` gallery prev/next, `FR-071` inline form validation gắn `DEFERRED (UI WIP)`); tập trung Backend Unit, Integration (`*IT`), API/System & Business UAT.

---

## 1. `[SPEC-CODE GAP]` Cần Lưu Ý Khi Chạy Test

| ID | Nội dung lệch | Hành động |
| --- | --- | --- |
| `GAP-002-01` | Message lỗi của `CatalogueErrorCode.SIZE_LIST_IMMUTABLE` vẫn ghi *"Sizes cannot be added or changed after the product is saved"* dù `FR-069` / `POST /products/{id}/branches/{locationId}/sizes` đã cho phép thêm size mới sau khi lưu | Ghi nhận trong `E2E-002-001` để chủ feature chuẩn hóa wording lỗi |
| `GAP-002-02` | Nhiều file Java unit test ở `002` kết thúc bằng `Tests` (số nhiều, VD: `CatalogueDomainTests`, `ManagementProductQueryServiceTests`) nên `validate-unit-test-cases.ps1` (yêu cầu đuôi `*Test`) không ánh xạ trực tiếp vào `UTC-*.md` được nếu chưa đổi tên class | Đưa trực tiếp các `*Tests.java` vào bảng thực thi dưới đây và `Report-5.1`; các file `UTC-002-001..002` map với `*Test.java` |

---

## 2. Bảng Thực Thi & Log Kết Quả Theo 4 Tầng

| Tầng | Case ID | Lệnh chạy / Tài liệu | Trạng thái | Tester | Ngày chạy | Kết quả |
| --- | --- | --- | --- | --- | --- | --- |
| Unit (`*Test`) | `UTC-002-001..002` | `./mvnw test "-Dtest=PublicCataloguePreferredCategoriesTest,PublicCatalogueKeywordTest,VietnameseNameMatcherTest,LoyaltyProductTargetAdapterBranchTest"` | NEW (NOT_RUN) | Đào Trọng Khương | | Pass validator |
| Unit (`*Tests` suite) | `UTC-002-BASE` | `./mvnw test "-Dtest=CatalogueCommandExecutorTests,CatalogueDomainTests,CatalogueEntityRulesTests,CatalogueImportTests,ManagementProductQueryServiceTests,ProductBranchStockLegacyQuantityTests,ProductCategoryListTests,PublicCatalogueAvailabilityTests,CloudinaryMediaStorageAdapterTests"` | ACTIVE (Chưa có `.md` lẻ) | Đào Trọng Khương | | Phủ 19 class unit |
| Unit *(Planned)* | `UTC-002-P01..P04` | Unit test riêng (không Spring) cho `UpdateProductService`, `DeleteProductService`, `ProductPublicationService`, `PriceProposalService`, `ProductBranchStockService` | PLANNED UNIT | Đào Trọng Khương | | Hiện chủ yếu mới phủ bằng `*IT` |
| Integration | `ITC-002-001` | [ITC-002-001](ITC-002-001--catalogue-add-size-and-branch-stock-fr069.md) (`CatalogueAddSizeIT,CatalogueListTabsIT,CatalogueBranchStockIT,CatalogueBranchSalesIT,CataloguePriceProposalIT,CatalogueCloudinaryIT`) | NEW (NOT_RUN) | Đào Trọng Khương | | Bổ sung từ gap `Report-5.2` |
| Integration (Base) | `ITC-002-BASE` | `./mvnw test "-Dtest=CatalogueApiIT,CatalogueImportApiIT,CataloguePublicApiIT,CataloguePriceIT,CataloguePublicationIT,CatalogueReviewIT,CatalogueCategoryIT,CatalogueLifecycleIT,CatalogueReturnedSaleIT"` | ACTIVE | Đào Trọng Khương | | Xem `Report-5.2` |
| System & UAT | `ST_PL_01..08`, `ST_IC_01..06`, `UAT-PRD-001..002` | Xem `updated_test_trackers/Report-5.3` & `Report-5.5` | ACTIVE (`FR-068/071 UI WIP DEFERRED`) | Đào Trọng Khương | | |
| System & UAT | `E2E-002-001` | [E2E-002-001](E2E-002-001--catalogue-tabs-price-proposal-and-add-size-fr064-070.md) | NEW (NOT_RUN) | Đào Trọng Khương | | Phủ `FR-049..051`, `FR-064..070` |
