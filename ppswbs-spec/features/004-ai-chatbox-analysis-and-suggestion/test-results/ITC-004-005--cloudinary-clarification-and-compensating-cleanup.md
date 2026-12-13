---
id: ITC-004-005
feature: 004-ai-chatbox-analysis-and-suggestion
test_level: integration
test_case_type: A
source_ref: tasks.md#T043,tasks.md#T044,spec.md#FR-001
provider_class: edu.fpt.sep490_g22.ppswbs_backend.designreview.application.DesignAnalysisService
provider_method: reviseDesignRequest
consumer_module: edu.fpt.sep490_g22.ppswbs_backend.designreview
test_class: edu.fpt.sep490_g22.ppswbs_backend.designreview.DesignRequestClarificationIT
test_method: revise_enforcesMandatoryIfMatchVersion_andReplaceHardDeletesOldImagesAfterCommit
---

# ITC-004-005: Tích hợp FE-004 Media & Bảo Mật — Cloudinary Clarification, Bù Trừ Khi DB Lỗi & Access Isolation

**Date created**: 2026-12-13
**Date updated**: 2026-12-13
**Author**: Ngô Tiến Đạt
**Last updated by**: Ngô Tiến Đạt

## 1. Mục tiêu

Kiểm chứng toàn bộ các suite Integration Test mới của `designreview` sau các bản v2 / v2.2 (Cloudinary):
- `DesignRequestClarificationIT`: bắt buộc `If-Match-Version`, `afterCommit` hard-delete ảnh cũ khi replace ở bước `clarify`, compensation delete trên storage khi lưu DB thất bại.
- `DesignImageAccessIT`: chỉ owner/Staff/Manager đọc được `/api/v1/design-requests/images/{imageReference}` với `Cache-Control: no-store`, `nosniff`, `CSP sandbox`; Member khác & Admin bị `404`.
- `DesignQuoteAccessIT`: cô lập quyền đọc báo giá `GET /api/v1/custom-design-requests/{id}/quote`, `legacyCustomOrderQuoteApprovalRoutesAreAbsent`.
- `DesignReferenceOwnershipIT`: snapshot thiết kế `012` của chính Member (`DRAFT`/`SAVED`), chặn `ARCHIVED` & thiết kế của người khác.

## 2. Lệnh chạy & Kỳ vọng

- Chạy `./mvnw test "-Dtest=DesignRequestClarificationIT,DesignImageAccessIT,DesignQuoteAccessIT,DesignReferenceOwnershipIT,PersistentReferenceImageStorageTest"` -> 100% PASS.

## 3. Bằng chứng thực thi

<!-- EXECUTION:START -->
- Latest status: NOT_RUN
- Executed at: NOT_RUN
- Executed by: NOT_RUN
- Command: `./mvnw test "-Dtest=DesignRequestClarificationIT,DesignImageAccessIT,DesignQuoteAccessIT,DesignReferenceOwnershipIT,PersistentReferenceImageStorageTest"`
- Actual result: NOT_RUN
<!-- EXECUTION:END -->
