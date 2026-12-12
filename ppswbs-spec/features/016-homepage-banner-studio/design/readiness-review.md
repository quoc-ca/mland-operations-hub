# Readiness Review & D01–D20 Gate Mapping: Homepage Banner Studio (016)

**Date created**: 2026-12-05
**Date updated**: 2026-12-08
**Author**: Phan Sơn
**Last updated by**: Phan Sơn

**Trạng thái tổng thể**: `READY FOR IMPLEMENTATION` (Tech Lead **Phan Sơn** đã phê duyệt toàn bộ thiết kế & facade tại [approval.md](../approval.md) ngày `2026-12-08`).

## D01–D20 Gate Mapping

| Gate | Trạng thái | Nguồn ánh xạ | Ghi chú / Khoảng trống còn mở |
| --- | --- | --- | --- |
| D01 (Mục tiêu, phạm vi, acceptance) | `MET` (Draft) | [spec.md](../spec.md#scope-and-clarifications) | Đã chốt đủ 3 user stories, 12 FR, 5 SC, phạm vi ngoài (Size Guide, Logo, `og:image`, Auth banner). |
| D02 (Baseline, đề xuất, TBD) | `MET` (Draft) | [spec.md](../spec.md), [plan.md](../plan.md) | Toàn bộ `016` mang trạng thái `PROPOSED`, chờ Tech Lead duyệt hợp đồng & facade. |
| D03 (Module ownership, Modulith) | `MET` (Draft) | [architecture.md](architecture.md#implementation-tree-and-ownership) | Module mới `homepagebanners`; phụ thuộc một chiều tới `001`, `002`, `003.2`; cần `ModulithArchitectureTests` khi code. |
| D04 (Luồng chính, lỗi, phục hồi) | `MET` (Draft) | [workflows.md](workflows.md) | Đánh số `WF-01`–`WF-06`, có đủ nhánh lỗi, phục hồi và fallback. |
| D05 (Actor, quyền, server-side check) | `MET` (Draft) | [spec.md](../spec.md#fr-001), [ui-flow.md](ui-flow.md) | Chỉ `MANAGER` active; non-Manager mask `/404` ở FE và `403` ở BE; Draft media private. |
| D06 (API, DTO, validation, error) | `MET` (Draft) | [homepage-banner-studio.openapi.yaml](../contracts/homepage-banner-studio.openapi.yaml) | Đầy đủ route, schema, `Idempotency-Key`, `If-Match-Version`, typed error codes. |
| D07 (Schema, ownership, invariant) | `MET` (Draft) | [data-model.md](../data-model.md) | `homepage_banner_sets`, `homepage_banner_slides`, `homepage_banner_audit_events`; không lộ entity qua API. |
| D08 (State & transition) | `MET` (Draft) | [data-model.md](../data-model.md#4-state-transitions) | `NO_PUBLISHED` ↔ `DRAFT_LOCKED(owner)` → `PUBLISHED(rev N)`. |
| D09 (Stateless/stateful, cache 24h) | `MET` (Draft) | [research.md](../research.md#d-03-homepage-first-load-splash-24h-ttl-cache--recovery) | Cache `localStorage` chỉ lưu JSON public, TTL `24h`, bypass hard reload, tự xóa khi `404`. |
| D10 (Transaction boundary & audit) | `MET` (Draft) | [workflows.md](workflows.md#wf-04-xuất-bản-banner-lên-trang-chủ) | Publish thực hiện trong 1 transaction DB (cập nhật set/slides + audit; ref media đồng bộ). |
| D11 (Concurrency, lock, idempotency) | `MET` (Draft) | [workflows.md](workflows.md#wf-02-tạo--lưu-draft-khóa-theo-người-tạo) | Khóa creator `draftOwnerId` + `@Version` (`If-Match-Version`) + `Idempotency-Key`. |
| D12 (Tích hợp Cloudinary/`002`/`003.2`) | `MET` (Approved 2026-12-08) | [architecture.md](architecture.md#open-decisions-and-dependencies), [approval.md](../approval.md) | Đã chốt mở rộng `SharedMediaFacade.upload(...)` (ngoài DB transaction, UUID `Idempotency-Key`) và `CatalogueSalesFacade.listPublishedProducts()` + `WorkshopOperationsFacade.listPublishedPackages()`. |
| D13 (Dữ liệu nhạy cảm & retention) | `MET` (Draft) | [data-model.md](../data-model.md#23-homepage_banner_audit_events) | Không lưu/log PII khách trên public payload hoặc audit; ảnh theo retention 30 ngày của `002`. |
| D14 (UI, loading/empty/overflow/a11y) | `MET` (Draft) | [ui-flow.md](ui-flow.md) | Có đầy đủ splash 5s, empty state, preview 3 màn (`≤767`, `768–1023`, `≥1024`), check tràn, `min-height: 80vh`. |
| D15 (Migration append-only) | `MET` (Draft) | [plan.md](../plan.md) | Dự kiến `V217__homepage_banner_studio.sql` append-only; khi chưa publish trang chủ giữ fallback 3 slides tĩnh. |
| D16 (CORS/CSRF/Bearer/Public) | `MET` (Draft) | [homepage-banner-studio.openapi.yaml](../contracts/homepage-banner-studio.openapi.yaml) | `/api/v1/homepage-banners/**` public GET; `/api/v1/banner-management/**` bearer Manager + CSRF/CORS chuẩn hệ thống. |
| D17 (Vận hành) | `NOT APPLICABLE — không đổi hạ tầng triển khai` | [plan.md](../plan.md) | Dùng lại backend Spring Boot, MySQL, Cloudinary và Vercel/Vite SPA hiện có. |
| D18 (Traceability & tasks) | `MET` (Draft) | [tasks.md](../tasks.md) | Đầy đủ trace yêu cầu → thiết kế → task → kiểm chứng. |
| D19 (Kế hoạch kiểm chứng) | `MET` (Draft) | [quickstart.md](../quickstart.md) | Có unit/integration/Modulith/Vitest và chuyển giao kịch bản E2E cho `ppswbs-testing/`. |
| D20 (Nhất quán & Approval) | `MET` (Approved 2026-12-08) | [approval.md](../approval.md) | Tech Lead **Phan Sơn** đã ký duyệt phạm vi đầy đủ ngày `2026-12-08`. |
