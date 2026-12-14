# Workflow Design: Homepage Banner Studio (016)

**Date created**: 2026-12-05
**Date updated**: 2026-12-08
**Author**: Phan Sơn
**Last updated by**: Phan Sơn

**Trạng thái**: `DRAFT / PROPOSED`.

## Workflow index

| ID | Workflow | Trigger và Actor | Yêu cầu nguồn | Data flow liên quan | Trạng thái |
| --- | --- | --- | --- | --- | --- |
| WF-01 | Mở Studio & Tải ảnh Layer 1 | Manager mở `/operations/banners` hoặc chọn file ảnh | FR-001, FR-004, FR-012 | [DF-01](architecture.md#df-01-upload-ảnh-layer-1--lưu-draft-wf-01-wf-02) | Proposed |
| WF-02 | Tạo / Lưu Draft (Khóa theo người tạo) | Manager bấm Lưu nháp trong Studio | FR-002, FR-004–FR-008 | [DF-01](architecture.md#df-01-upload-ảnh-layer-1--lưu-draft-wf-01-wf-02) | Proposed |
| WF-03 | Hủy Draft | Manager chủ Draft bấm Hủy nháp | FR-002, FR-012 | [DF-01](architecture.md#df-01-upload-ảnh-layer-1--lưu-draft-wf-01-wf-02) | Proposed |
| WF-04 | Xuất bản Banner lên Trang chủ | Manager chủ Draft bấm Xuất bản | FR-002–FR-009, FR-012 | [DF-02](architecture.md#df-02-xuất-bản-draft-wf-04) | Proposed |
| WF-05 | Khách mở Trang chủ (Splash 5s, Cache 24h & Fallback) | Guest/Member truy cập `/` hoặc `/home` | FR-010, FR-011 | [DF-03](architecture.md#df-03-tải-trang-chủ-splash-5s-cache-24h--fallback-wf-05-wf-06) | Proposed |
| WF-06 | Tự phục hồi khi ảnh trong cache lỗi 404 | Trình duyệt bắn `onError` trên ảnh Layer 1 | FR-010 | [DF-03](architecture.md#df-03-tải-trang-chủ-splash-5s-cache-24h--fallback-wf-05-wf-06) | Proposed |

## WF-01: Mở Studio & Tải ảnh Layer 1

- Trigger và actor: Manager active mở trang `/operations/banners` (≥ 768px) hoặc chọn file ảnh JPEG/PNG/WebP để upload vào Layer 1 (ảnh chính hoặc ảnh Phone).
- Preconditions và authorization: Tài khoản có role `MANAGER` và trạng thái `ACTIVE`. Truy cập từ role khác bị chặn ở route (`/404`) và backend (`403`).
- Data flow liên quan: `DF-01`.

1. `BannerStudioPage` gọi `useBannerStudio` → `bannerStudioApi.getStudio()` tải `BannerStudioStateResponse`.
2. Nếu DB chưa có bản Published và chưa có Draft, server trả về Draft rỗng (`0` slides, `editableByCaller = true`). Nếu đã có Draft do Manager khác khóa, trả về `editableByCaller = false` kèm `draftOwnerName`.
3. Khi Manager hợp lệ chọn ảnh Layer 1, client kiểm tra định dạng (`image/jpeg|png|webp`) và dung lượng (`≤ 5MB`), rồi gọi `uploadMedia(idempotencyKey, file)`.
4. `BannerStudioService.uploadDraftMedia` kiểm tra khóa `draftOwnerId` (nếu Draft đang thuộc Manager khác thì từ chối `409`), gọi `SharedMediaFacade.upload(...)` (chạy **ngoài** DB transaction với `UUID` `Idempotency-Key`) rồi mở transaction gắn ngay `SharedMediaFacade.attachOwned(actorId, "homepagebanners", "DRAFT", mediaId)`.
5. Trả `mediaId`; FE preview ảnh bằng authenticated `blob` URL qua `BannerMediaImage`.

### Failure, recovery, and integrity

1. File sai định dạng/quá dung lượng hoặc lỗi upload mạng → giữ nguyên ảnh cũ trên slide đang sửa, hiện thông báo lỗi và cho phép chọn lại.
2. Draft đang bị Manager khác khóa → nút upload/lưu/xuất bản bị vô hiệu hóa; nếu gọi API trực tiếp, server trả `409 BANNER_DRAFT_LOCKED_BY_OTHER`.
3. Mọi upload đều có `Idempotency-Key`; retry giữ nguyên `mediaId` đã gắn vào `"DRAFT"`.

## WF-02: Tạo / Lưu Draft (Khóa theo người tạo)

- Trigger và actor: Manager bấm **Lưu nháp** sau khi thêm/sửa slide, chỉnh lưới Layer 2 (`≤ 8×8`), vùng chữ nhật, nội dung song ngữ, style (`fontSizePx`, `#RRGGBB`, `align`), hoặc CTA.
- Preconditions và authorization: Active Manager trên viewport `≥ 768px`; hoặc chưa có Draft, hoặc caller chính là `draftOwnerId`.
- Data flow liên quan: `DF-01`.

1. `useBannerStudio` kiểm tra điều kiện hình học cơ bản ở client (vùng chữ nhật liên tục, không đè ô, `1..5` hoặc `0..5` trong lúc nháp) và gửi `PUT /api/v1/banner-management/draft` kèm `Idempotency-Key` và `If-Match-Version`.
2. `BannerStudioService.saveDraft` khóa bản ghi `homepage_banner_sets` (`DRAFT`), xác minh `draftOwnerId == null || draftOwnerId.equals(actorId)` và khớp `version`.
3. `BannerValidationService.validateForDraft` kiểm tra kích thước lưới `1..8`, không chồng ô, `fontSizePx` `12..72`, mã màu `#RRGGBB`, không chứa URL ngoài allowlist.
4. Gắn các `mediaId` mới dùng trong Draft (`attachOwned("DRAFT")`), giải phóng ref ảnh Draft không còn trong danh sách (nếu không thuộc `PUBLISHED`), cập nhật `draft_owner_id = actorId`, tăng `@Version`, ghi `HomepageBannerAuditEvent` (`DRAFT_CREATED`/`DRAFT_SAVED`).
5. Trả về `BannerStudioStateResponse` mới nhất.

### Failure, recovery, and integrity

1. Khác `draftOwnerId` → `409 BANNER_DRAFT_LOCKED_BY_OTHER`; sai `If-Match-Version` → `409 BANNER_VERSION_CONFLICT` (UI yêu cầu tải lại trạng thái mới).
2. Sai dữ liệu lưới/màu/font/CTA → `422 BANNER_VALIDATION_FAILED`, giao dịch rollback hoàn toàn, dữ liệu người dùng trên form FE vẫn được giữ nguyên để sửa tiếp.

## WF-03: Hủy Draft

- Trigger và actor: Manager đang giữ khóa Draft bấm **Hủy nháp** và xác nhận.
- Preconditions và authorization: Active Manager trùng với `draftOwnerId`.
- Data flow liên quan: `DF-01`.

1. FE gửi `DELETE /api/v1/banner-management/draft` kèm `Idempotency-Key` và `If-Match-Version`.
2. `BannerStudioService.discardDraft` kiểm tra `draftOwnerId.equals(actorId)` và khớp `version`.
3. Giải phóng mọi ref media của `"DRAFT"` không còn nằm trong `"PUBLISHED"` qua `SharedMediaFacade.release`.
4. Xóa các slide của `"DRAFT"`, đặt `draft_owner_id = null`, ghi `HomepageBannerAuditEvent` (`DRAFT_DISCARDED`).
5. Trả về trạng thái dựa trên bản `PUBLISHED` hiện tại (hoặc rỗng nếu chưa từng publish).

### Failure, recovery, and integrity

1. Khác `draftOwnerId` → `403/409`; lỗi DB → rollback toàn giao dịch, không giải phóng nhầm media của `"PUBLISHED"`.

## WF-04: Xuất bản Banner lên Trang chủ

- Trigger và actor: Manager chủ Draft bấm **Xuất bản** sau khi đã kiểm tra preview Laptop, Tablet, Phone không bị tràn.
- Preconditions và authorization: Preview trên cả 3 viewport trong Studio không báo tràn (`overflow == false`), và caller là `draftOwnerId`.
- Data flow liên quan: `DF-02`.

1. FE khóa nút Publish nếu `SlidePreviewFrame` báo tràn ở bất kỳ viewport nào; khi hợp lệ thì gọi `POST /api/v1/banner-management/draft/publish`.
2. `BannerStudioService.publishDraft` xác minh `draftOwnerId.equals(actorId)` và `If-Match-Version`.
3. `BannerValidationService.validateForPublish` kiểm tra: tổng số slide `isActive == true` nằm trong `[1..5]`, mỗi slide active đều có `primaryMediaId` hợp lệ, đủ cả `vi` và `en` cho mọi khối có nội dung, toàn bộ CTA mục tiêu còn đang public/active, lưới không chồng đè.
4. Trong cùng transaction: gắn ref `"PUBLISHED"` cho các ảnh active mới, thay thế các slide thuộc set `"PUBLISHED"`, tăng `publishedRevision`, xóa set `"DRAFT"` & mở khóa `draftOwnerId = null`, giải phóng các ref ảnh cũ không còn dùng trong `"PUBLISHED"`, ghi `HomepageBannerAuditEvent` (`BANNER_PUBLISHED`).
5. Trả `BannerStudioStateResponse` với `publishedRevision` mới.

### Failure, recovery, and integrity

1. Vi phạm số slide (`0` hoặc `> 5`), thiếu song ngữ, hoặc CTA hết hiệu lực → `422 BANNER_VALIDATION_FAILED` / `BANNER_PUBLISH_SLIDE_COUNT_INVALID` / `BANNER_CTA_TARGET_UNAVAILABLE`, ghi audit từ chối nếu cần, giữ nguyên cả `PUBLISHED` và `DRAFT` để Manager sửa lại.

## WF-05: Khách mở Trang chủ (Splash 5s, Cache 24h & Fallback)

- Trigger và actor: Khách (Guest/Member) mở route `/` hoặc `/home`.
- Preconditions và authorization: Endpoint public không yêu cầu đăng nhập.
- Data flow liên quan: `DF-03`.

1. `HomePage` gọi `useHomepageBanners` kiểm tra `bannerCache.readBannerCache()` (kiểm tra TTL `24h` và query `?refreshBanner=1`; `F5` thông thường trong `24h` không bỏ qua cache).
2. Nếu cache còn hạn (`≤ 24h`) và không có `?refreshBanner=1` → bỏ qua splash, hiển thị `BannerCarousel` ngay (`0ms`).
3. Nếu chưa có cache, hết hạn hoặc có `?refreshBanner=1` → `HomepageSplashGate` phủ toàn màn hình với spinner, khởi chạy bộ đếm tối đa `5000ms` và gọi `GET /api/v1/homepage-banners`.
4. `PublicBannerQueryService` đọc bản `PUBLISHED`, kiểm tra trạng thái public của các CTA `PRODUCT`/`WORKSHOP_PACKAGE` (ẩn CTA nếu đã ngừng bán) và trả danh sách slide.
5. Nếu `hasPublished == true` và slide #1 tồn tại: FE preload ảnh nền slide #1 (`primaryImageUrl` hoặc `phoneImageUrl` theo viewport hiện tại). Khi payload và ảnh #1 xong trong `≤ 5s`, spinner dừng, hiện dấu tích, fade-out vào trang chủ và lưu cache với TTL `24h`. Các slide `2..5` tải nền.
6. Nếu API JSON đã về trước `5s` mà chỉ do ảnh #1 tải chậm quá `5s`, splash mở khóa ở mốc `5s` và hiển thị slide đã xuất bản trên nền scrim tối trong lúc ảnh tải tiếp. Chỉ khi API lỗi, chưa có bản publish (`hasPublished == false`), API quá `5s`, hoặc ảnh #1 lỗi `404` mới chuyển sang 3 slides tĩnh mặc định (`defaultFallbackSlides`).

### Failure, recovery, and integrity

1. Quá 5s không có phản hồi hoặc ảnh #1 lỗi → không bao giờ treo splash vô hạn; luôn nhả giao diện sau tối đa `5s` với 3 slides tĩnh mặc định.
2. Khi chỉ có `1` slide active → ẩn nút prev/next, ẩn chấm tròn và tắt vòng lặp `10s`.

## WF-06: Tự phục hồi khi ảnh trong cache lỗi 404

- Trigger và actor: Phần tử `<img>` trên `BannerCarousel` bắn sự kiện `onError` khi đang render từ cache `localStorage`.
- Preconditions và authorization: Công khai.
- Data flow liên quan: `DF-03`.

1. `useHomepageBanners.handleImageError` gọi `bannerCache.invalidateBannerCache()`.
2. Gọi lại `GET /api/v1/homepage-banners` một lần (không treo lại splash toàn màn hình). Nếu lấy được cấu hình mới và ảnh mới hợp lệ thì cập nhật cache và hiển thị; nếu lỗi tiếp thì chuyển sang `defaultFallbackSlides` (3 slides tĩnh).
3. Không bao giờ để lại khung ảnh vỡ trên màn hình `80vh`.
