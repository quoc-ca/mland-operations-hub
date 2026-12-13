---
id: ITC-002-001
feature: 002-product-management
test_level: integration
test_case_type: A
source_ref: spec.md#FR-049,spec.md#FR-064,spec.md#FR-069
provider_class: edu.fpt.sep490_g22.ppswbs_backend.features.productmanagement.controller.ManagementProductApiController
provider_method: addBranchSizes
consumer_module: edu.fpt.sep490_g22.ppswbs_backend.features.productmanagement
test_class: edu.fpt.sep490_g22.ppswbs_backend.features.productmanagement.CatalogueAddSizeIT
test_method: addSizeToExistingBranchAndScopeChecks
---

# ITC-002-001: Tích hợp FE-002 Mở rộng — Thêm size sau lưu (FR-069), Tab counts (FR-064), Branch Stock & Cloudinary

**Date created**: 2026-12-13
**Date updated**: 2026-12-13
**Author**: Đào Trọng Khương
**Last updated by**: Ngô Tiến Đạt

## 1. Mục tiêu

Kiểm chứng các bộ IT của `002` mới phát triển sau milestone 20/11 mà `Report-5.2` chưa ghi nhận đầy đủ:
- `CatalogueAddSizeIT` (`POST /api/v1/catalogue-management/products/{productId}/branches/{locationId}/sizes`, `FR-069`–`FR-070`)
- `CatalogueListTabsIT` (`GET /products?tab=...`, `GET /products/tab-counts`, `FR-064`–`FR-065`)
- `CatalogueBranchStockIT`, `CatalogueBranchSalesIT` (`FR-046`–`FR-055`, Staff ngừng bán/cập nhật số lượng trong scope chi nhánh)
- `CataloguePriceProposalIT` (`PRICE_REJECTED` filter, `FR-066` 1-step Manager change)
- `CatalogueCloudinaryIT`, `CatalogueManagementMediaIT`, `CatalogueMediaAvailabilityIT`

## 2. Lệnh chạy & Kỳ vọng

- Chạy `./mvnw test "-Dtest=CatalogueAddSizeIT,CatalogueListTabsIT,CatalogueBranchStockIT,CatalogueBranchSalesIT,CataloguePriceProposalIT,CatalogueCloudinaryIT,CatalogueManagementMediaIT,CatalogueMediaAvailabilityIT"` -> 100% PASS trên `PM_TEST_JDBC_URL`.

## 3. Bằng chứng thực thi

<!-- EXECUTION:START -->
- Latest status: NOT_RUN
- Executed at: NOT_RUN
- Executed by: NOT_RUN
- Command: `./mvnw test "-Dtest=CatalogueAddSizeIT,CatalogueListTabsIT,CatalogueBranchStockIT,CatalogueBranchSalesIT,CataloguePriceProposalIT,CatalogueCloudinaryIT,CatalogueManagementMediaIT,CatalogueMediaAvailabilityIT"`
- Actual result: NOT_RUN
<!-- EXECUTION:END -->
