# Architecture Design: Homepage Banner Studio (016)

**Date created**: 2026-12-05
**Date updated**: 2026-12-08
**Author**: Phan Sơn
**Last updated by**: Phan Sơn

**Trạng thái**: `DRAFT / PROPOSED` (chờ Tech Lead phê duyệt trong `approval.md`).

## Scope and source map

| Yêu cầu / Kịch bản | Nguồn chuẩn | Phản hồi kiến trúc | Task | Kiểm chứng |
| --- | --- | --- | --- | --- |
| FR-001, FR-002 (Khóa Draft theo người tạo, phân quyền Manager) | [spec.md](../spec.md#requirements-mandatory) | `BannerManagementController`, `BannerStudioService`, `HomepageBannerSet` (`draftOwnerId`, `@Version`) | T006–T011 | MockMvc auth + lock tests |
| FR-003–FR-009 (2 Layer, lưới ≤ 8×8, song ngữ, CTA allowlist) | [spec.md](../spec.md#requirements-mandatory), [data-model.md](../data-model.md) | `BannerValidationService`, `Layer2GridEditor`, `SlidePreviewFrame`, facade tra cứu `002`/`003.2` | T007, T013–T017 | Unit rule + Vitest studio |
| FR-010, FR-011 (Splash 5s + preload ảnh #1, TTL 24h, fallback, 1 slide) | [spec.md](../spec.md#requirements-mandatory), [research.md](../research.md#d-03-homepage-first-load-splash-24h-ttl-cache--recovery) | `useHomepageBanners`, `bannerCache`, `HomepageSplashGate`, `BannerCarousel`, `PublicHomepageBannerController` | T008, T018–T020 | Vitest timer/404 + E2E |
| FR-012 (Tách quyền media Draft vs Published, Audit) | [spec.md](../spec.md#requirements-mandatory), [SharedMediaFacade](../../../../ppswbs_backend/src/main/java/edu/fpt/sep490_g22/ppswbs_backend/features/productmanagement/facade/SharedMediaFacade.java) | `BannerStudioService` gắn ref `DRAFT` ngay khi upload và `PUBLISHED` khi publish + `HomepageBannerAuditEvent` | T006, T010–T011 | Integration + Modulith test |

## Implementation tree and ownership

```text
ppswbs_frontend/src/
├── features/homepage-banners/                   [proposed — plan.md]
│   ├── api/bannerStudioApi.js                   [proposed — OpenAPI contract]
│   ├── api/useBannerApi.js                      [proposed]
│   ├── application/bannerCache.js               [proposed — constitution §III exception]
│   ├── application/useBannerStudio.js           [proposed]
│   ├── application/useHomepageBanners.js        [proposed]
│   ├── domain/gridRules.js                      [proposed]
│   ├── domain/ctaAllowlist.js                   [proposed]
│   ├── domain/defaultFallbackSlides.js          [proposed]
│   ├── ui/BannerStudioPage.jsx                  [proposed]
│   ├── ui/Layer2GridEditor.jsx                  [proposed]
│   ├── ui/SlidePreviewFrame.jsx                 [proposed]
│   ├── ui/BannerMediaImage.jsx                  [proposed — blob auth preview cho Draft]
│   ├── ui/HomepageSplashGate.jsx                [proposed]
│   ├── ui/BannerCarousel.jsx                    [proposed]
│   ├── ui/messages.js                           [proposed]
│   └── routes.jsx                               [proposed]
├── features/landing/HomePage.jsx                [existing — cập nhật tích hợp HomepageSplashGate & BannerCarousel]
└── app/router.jsx                               [existing — đăng ký route `/operations/banners`]

ppswbs_backend/src/main/java/.../features/
├── homepagebanners/                             [proposed — Spring Modulith module]
│   ├── package-info.java                        [proposed — boundary Modulith]
│   ├── controller/PublicHomepageBannerController.java   [proposed]
│   ├── controller/BannerManagementController.java       [proposed]
│   ├── controller/HomepageBannerExceptionHandler.java   [proposed]
│   ├── dto/PublicBannerDtos.java                [proposed]
│   ├── dto/BannerStudioDtos.java                [proposed]
│   ├── dao/HomepageBannerSetRepository.java     [proposed]
│   ├── dao/HomepageBannerSlideRepository.java   [proposed]
│   ├── dao/HomepageBannerAuditRepository.java   [proposed]
│   ├── entity/HomepageBannerSet.java            [proposed]
│   ├── entity/HomepageBannerSlide.java          [proposed]
│   ├── entity/HomepageBannerAuditEvent.java     [proposed]
│   └── service/
│       ├── BannerStudioService.java             [proposed]
│       ├── PublicBannerQueryService.java        [proposed]
│       └── BannerValidationService.java         [proposed]
├── productmanagement/facade/                    [existing — mở rộng SharedMediaFacade.upload(...) + query sản phẩm public cho CTA picker]
└── workshopoperations/facade/                   [existing — dùng WorkshopOperationsFacade; đề xuất bổ sung query danh sách gói đã xuất bản cho CTA picker]
```

Hướng phụ thuộc: `homepagebanners` chỉ gọi một chiều tới `accountmanagement.facade` (`CurrentAccountActor`), `productmanagement.facade` (`SharedMediaFacade` và read-only product lookup), và `workshopoperations.facade` (read-only package lookup). Không tạo phụ thuộc ngược từ `002` hoặc `003.2` về `016`.

## Production-unit blueprint

| Đường dẫn | Loại / Trạng thái | Trách nhiệm | Class / Component / Export | Public / Use-case methods hoặc props | Phụ thuộc cho phép | Nguồn |
| --- | --- | --- | --- | --- | --- | --- |
| `.../homepagebanners/controller/PublicHomepageBannerController.java` | Controller `[proposed]` | Trả cấu hình banner đã xuất bản (`/` permitAll trong cả `SecurityConfiguration` và `IdentityGateFilter`) và stream ảnh Published (`Cache-Control: public, max-age=604800`) | `PublicHomepageBannerController` | `getPublishedHomepageBanners()`, `getPublishedBannerMedia(mediaId)` | `PublicBannerQueryService`, `SharedMediaFacade` | `contracts/homepage-banner-studio.openapi.yaml` |
| `.../homepagebanners/controller/BannerManagementController.java` | Controller `[proposed]` | Giao diện REST cho Manager Studio: đọc workspace, upload/xem ảnh Draft, lưu/hủy/publish Draft | `BannerManagementController` | `getStudioState()`, `uploadMedia(file, key)`, `previewMedia(mediaId)`, `saveDraft(...)`, `discardDraft(...)`, `publishDraft(...)` | `BannerStudioService`, `CurrentAccountActor` | `contracts/homepage-banner-studio.openapi.yaml` |
| `.../homepagebanners/service/BannerStudioService.java` | Service `[proposed]` | Điều phối transaction khóa `draftOwnerId`, gắn/giải phóng `SharedMediaFacade`, promote Draft → Published, ghi Audit | `BannerStudioService` | `loadStudio(actor)`, `uploadDraftMedia(actor, file)`, `openStudioMedia(actor, mediaId)`, `saveDraft(actor, version, req)`, `discardDraft(actor, version)`, `publishDraft(actor, version)` | Repositories nội bộ, `BannerValidationService`, `SharedMediaFacade`, Facades CTA | `spec.md` FR-001..009, FR-012 |
| `.../homepagebanners/service/BannerValidationService.java` | Service `[proposed]` | Kiểm tra kích thước lưới `1..8`, vùng chữ nhật không chồng đè, `fontSizePx` `12..72`, `#RRGGBB`, song ngữ `vi`/`en`, số slide `1..5`, CTA allowlist | `BannerValidationService` | `validateForDraft(slides)`, `validateForPublish(slides, allowlist)` | Facades CTA (`002`, `003.2`) | `data-model.md` §3 |
| `.../homepagebanners/service/PublicBannerQueryService.java` | Service `[proposed]` | Đọc bản `PUBLISHED`, lọc/ẩn các CTA trỏ tới sản phẩm/gói không còn public | `PublicBannerQueryService` | `getPublishedBanner()` | `HomepageBannerSetRepository`, Facades CTA (`002`, `003.2`) | `spec.md` FR-009, FR-010 |
| `.../productmanagement/facade/SharedMediaFacade.java` | Facade `[approved 2026-12-08]` | Bổ sung `upload(...)` (chạy ngoài DB transaction với UUID `commandId`) bên cạnh `attachOwned`, `release`, `open`, và `CatalogueSalesFacade.listPublishedProducts()` + `WorkshopOperationsFacade.listPublishedPackages()` cho CTA picker | `SharedMediaFacade`, `CatalogueSalesFacade`, `WorkshopOperationsFacade` | `upload(...)`, `listPublishedProducts()`, `listPublishedPackages()` | Nội bộ `002` / `003.2` | `research.md` D-01/D-05, `tasks.md` T006 |
| `.../homepagebanners/dao/*` & `entity/*` | JPA `[proposed]` | Lưu `homepage_banner_sets`, `homepage_banner_slides`, `homepage_banner_audit_events` | `HomepageBannerSet`, `HomepageBannerSlide`, `HomepageBannerAuditEvent` | CRUD JPA chuẩn | Nội bộ `homepagebanners` | `data-model.md` §2 |
| `.../features/homepage-banners/api/bannerStudioApi.js` | API Client `[proposed]` | Gọi HTTP qua `useHttp`, map DTO sang mô hình FE, gửi `Idempotency-Key` & `If-Match-Version` | `bannerStudioApi(request)` | `getPublicBanners()`, `getStudio()`, `uploadMedia(key, file)`, `previewMedia(mediaId)`, `saveDraft(key, version, body)`, `discardDraft(key, version)`, `publishDraft(key, version)` | `shared/api/http`, `useHttp` | `constitution.md` §III |
| `.../features/homepage-banners/application/bannerCache.js` | Application `[proposed]` | Quản lý cache `localStorage` key `mland:homepage-banner:v1` với TTL 24 giờ và tự xóa khi ảnh lỗi | `readBannerCache()`, `writeBannerCache(data)`, `invalidateBannerCache()` | `read`, `write`, `invalidate` | Web `localStorage` | `research.md` D-03 |
| `.../features/homepage-banners/application/useHomepageBanners.js` | Hook `[proposed]` | Điều phối splash gate tối đa 5s, preload ảnh Slide #1, TTL 24h, recovery `404` và fallback 3 slides tĩnh | `useHomepageBanners(language)` | Trả `{ phase, slides, isFallback, handleImageError }` | `bannerStudioApi`, `bannerCache`, `defaultFallbackSlides` | `spec.md` FR-010, FR-011 |
| `.../features/homepage-banners/application/useBannerStudio.js` | Hook `[proposed]` | State cục bộ Studio, theo dõi `editableByCaller`, dirty state, validate DOM overflow trước publish | `useBannerStudio()` | `reload()`, `uploadImage(...)`, `saveDraft()`, `discardDraft()`, `publishDraft(overflowFlags)` | `bannerStudioApi`, `gridRules` | `spec.md` FR-001..008 |
| `.../features/homepage-banners/ui/BannerStudioPage.jsx` | Page `[proposed]` | Màn hình Studio cho Manager (`≥ 768px`), khóa sửa trên `≤ 767px`, cảnh báo nếu Draft đang bị Manager khác giữ | `BannerStudioPage` | Route `/operations/banners` | `useBannerStudio`, `Layer2GridEditor`, `SlidePreviewFrame` | `ui-flow.md` |
| `.../features/homepage-banners/ui/Layer2GridEditor.jsx` | Component `[proposed]` | Cho chọn tỉ lệ lưới tối đa `8×8`, kéo/chọn vùng chữ nhật liên tục, gán nội dung/style/CTA | `Layer2GridEditor` | Props `{ layout, content, allowlist, readOnly, onChange }` | `gridRules`, `ctaAllowlist` | `spec.md` FR-005 |
| `.../features/homepage-banners/ui/SlidePreviewFrame.jsx` | Component `[proposed]` | Render preview 3 màn (`Laptop ≥1024`, `Tablet 768–1023`, `Phone ≤767`) tỉ lệ `80vh` và báo tràn DOM | `SlidePreviewFrame` | Props `{ slide, language, viewport, onOverflowChange }` | `BannerMediaImage` | `spec.md` FR-006, FR-007 |
| `.../features/homepage-banners/ui/HomepageSplashGate.jsx` & `BannerCarousel.jsx` | Components `[proposed]` | Splash toàn màn hình (`spinner → checkmark → fade-out`) và Carousel 1 hoặc 2–5 slides (`min-height: 80vh` trên Phone) | `HomepageSplashGate`, `BannerCarousel` | Props `{ phase, slides, onImageError }` | `useT` / `I18nProvider` | `spec.md` FR-010, FR-011 |

## Libraries and integrations

| Tầng | Thư viện / Phiên bản | Trạng thái | Mục đích | Lý do | Nguồn duyệt |
| --- | --- | --- | --- | --- | --- |
| Backend | Spring Boot 3 / Spring Web / Spring Data JPA / Flyway / Spring Modulith | `existing` | REST API, validation, persistence, module boundary | Stack chuẩn của dự án | `constitution.md` §I |
| Backend | Cloudinary Java SDK (qua `SharedMediaFacade` của `002`) | `existing` | Lưu trữ và đọc ảnh Layer 1 private | Tái sử dụng hạ tầng media tập trung | `002-product-management` |
| Frontend | React 19, `react-router`, Vitest, Testing Library | `existing` | UI Studio, Carousel, kiểm thử | Stack chuẩn JS/JSX của dự án | `constitution.md` §III |

*(Không thêm thư viện bên thứ ba mới.)*

## Data flows

### DF-01: Upload ảnh Layer 1 & Lưu Draft (`WF-01`, `WF-02`)

```text
BannerStudioPage → useBannerStudio → bannerStudioApi.uploadMedia / saveDraft
→ BannerManagementController.uploadMedia / saveDraft
→ BannerStudioService (kiểm tra MANAGER + lock draftOwnerId + @Version)
→ BannerValidationService.validateForDraft → SharedMediaFacade.attachOwned("homepagebanners", "DRAFT")
→ HomepageBannerSetRepository / SlideRepository + AuditRepository → 200/201 BannerStudioStateResponse
error: lock owned by other → 409 BANNER_DRAFT_LOCKED_BY_OTHER → UI khóa chế độ read-only kèm tên chủ Draft
```

### DF-02: Xuất bản Draft (`WF-04`)

```text
SlidePreviewFrame (báo không tràn cả 3 viewport) → BannerStudioPage → useBannerStudio.publishDraft
→ bannerStudioApi.publishDraft(Idempotency-Key, If-Match-Version)
→ BannerManagementController.publishDraft → BannerStudioService.publishDraft
→ BannerValidationService.validateForPublish (1..5 slides, vi/en đủ, CTA allowlist, grid hợp lệ)
→ SharedMediaFacade.attachOwned("PUBLISHED") + release(ảnh thừa) → copy sang PUBLISHED + xóa lock DRAFT + Audit → 200
error: vi phạm rule/tràn/số slide → 422 BANNER_VALIDATION_FAILED → giữ nguyên bản PUBLISHED và DRAFT
```

### DF-03: Tải trang chủ, Splash 5s, Cache 24h & Fallback (`WF-05`, `WF-06`)

```text
HomePage → useHomepageBanners → bannerCache.readBannerCache()
├─ [Hit & chưa quá 24h] → render ngay BannerCarousel (0ms splash)
│   └─ nếu <img> báo lỗi 404 → bannerCache.invalidateBannerCache() → gọi lại API hoặc fallback 3 slides tĩnh
└─ [Miss / hết 24h / hard reload] → HomepageSplashGate (spinner max 5s)
    → bannerStudioApi.getPublicBanners() → PublicHomepageBannerController → PublicBannerQueryService (lọc CTA ẩn)
    → preload Slide #1 (<img src="/api/v1/homepage-banners/media/{id}">)
    ├─ [Kịp ≤ 5s] → checkmark → fade-out → writeBannerCache(TTL 24h) → BannerCarousel
    └─ [Quá 5s / lỗi API / lỗi ảnh #1] → fallback defaultFallbackSlides (3 slides) → fade-out → BannerCarousel
```

## Open decisions and dependencies

1. **Mở rộng Facade đọc danh sách CTA allowlist trên `002` & `003.2` (`proposed`)**: Cần xác nhận Tech Lead cho phép bổ sung hàm tra cứu gọn danh sách sản phẩm đang xuất bản (`productmanagement.facade`) và gói workshop đang xuất bản (`workshopoperations.facade`) để `016` kiểm tra CTA hợp lệ mà không đọc chéo repository.
2. **Định danh module Modulith**: Kiểm chứng package `features.homepagebanners` qua `ModulithArchitectureTests` sau khi dựng khung code.
