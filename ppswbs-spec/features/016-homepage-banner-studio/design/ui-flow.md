# UI Flow Design: Homepage Banner Studio (016)

**Date created**: 2026-12-05
**Date updated**: 2026-12-05
**Author**: Phan Sơn
**Last updated by**: Phan Sơn

**Trạng thái**: `DRAFT / PROPOSED`.

## Actors, routes, and authorization

| Actor | Route `/operations/banners` (Banner Studio) | Route `/` & `/home` (Homepage Banner) |
| --- | --- | --- |
| Guest | Chuyển hướng sang trang Đăng nhập và quay lại sau khi đăng nhập | Xem splash (lần đầu / hết hạn TTL 24h) và carousel banner |
| Member / Staff / Admin / Carrier | Route guard mask thẳng sang `/404` trước khi gọi bất kỳ API studio nào | Xem trang chủ bình thường như Guest |
| Active Manager (`≥ 768px`) | Vào đầy đủ Banner Studio; toàn quyền nếu là chủ Draft hoặc chưa có Draft; chỉ xem (`read-only`) nếu Draft do Manager khác khóa | Xem trang chủ bình thường |
| Active Manager (`≤ 767px`) | Hiện thông báo giới hạn kích thước màn hình ("Banner Studio chỉ hỗ trợ chỉnh sửa trên Tablet/Laptop ≥ 768px"), khóa chỉnh sửa bố cục | Xem trang chủ bình thường |

## Screen and interaction flows

| Màn hình / Luồng | Điểm vào & Actor | Workflow ID | Thành phần FE liên kết | API Contract | Trạng thái Loading / Empty / Validation / Success / Error / Partial | Phục hồi |
| --- | --- | --- | --- | --- | --- | --- |
| Danh sách & Workspace Studio | Rail `Hệ thống → Banner trang chủ` (`/operations/banners`), Manager | WF-01 | `BannerStudioPage`, `useBannerStudio` | `GET /banner-management/studio` | Loading skeleton; Empty khi chưa có Draft & Published (`0` slide, nút "Thêm slide đầu tiên"); Partial lock banner nếu `editableByCaller == false` ("Draft đang được chỉnh bởi <tên>") | Nút Tải lại khi lỗi mạng; giữ state cục bộ khi phiên hết hạn để đăng nhập lại |
| Chỉnh sửa Layer 1 & Layer 2 Grid | Chọn/thêm slide trong `BannerStudioPage`, Manager chủ Draft | WF-01, WF-02 | `Layer2GridEditor`, `BannerMediaImage`, `gridRules` | `POST /banner-management/media-uploads`, `GET /banner-management/media/{id}`, `PUT /banner-management/draft` | Validation tại chỗ: định dạng/size ảnh, kích thước lưới `1..8 × 1..8`, chọn vùng chữ nhật liên tục không đè ô, `fontSizePx` `12..72`, `#RRGGBB`, đủ `vi`/`en`; cảnh báo CTA lỗi thời (`staleWarnings`) | Lỗi upload giữ ảnh cũ; lỗi `409` hiện thông báo xung đột phiên bản/chủ khóa |
| Preview 3 màn hình & Kiểm tra tràn | Thanh chuyển tab `Laptop (≥1024) / Tablet (768–1023) / Phone (≤767)` trong Studio | WF-04 | `SlidePreviewFrame` | — (đo DOM trực tiếp trong Studio) | Hiển thị khung tỷ lệ `80vh`; phát hiện `overflow` theo từng viewport và gắn badge cảnh báo đỏ tại viewport bị tràn; vô hiệu nút Xuất bản khi còn viewport bị tràn | Manager chỉnh lại cỡ chữ, rút gọn nội dung hoặc chuyển sang chế độ `PER_DEVICE` cho viewport bị tràn |
| Xuất bản & Hủy nháp | Nút `Xuất bản` / `Hủy nháp` trên header Studio, Manager chủ Draft | WF-03, WF-04 | `BannerStudioPage` | `POST /banner-management/draft/publish`, `DELETE /banner-management/draft` | Loading spinner trên nút đang xử lý (chặn bấm đúp với `Idempotency-Key`); Success toast cập nhật `publishedRevision`; Error summary liệt kê đúng slide/ngôn ngữ/CTA bị lỗi | Lỗi `422` không làm mất dữ liệu Draft đã nhập; cho phép sửa và bấm lại |
| Trang chủ Public (`/`) | Visitor bất kỳ | WF-05, WF-06 | `HomepageSplashGate`, `BannerCarousel`, `useHomepageBanners` | `GET /homepage-banners`, `GET /homepage-banners/media/{id}` | Splash toàn màn hình (`spinner ≤ 5s → dấu tích → fade-out`) khi chưa có cache/quá `24h`/có `?refreshBanner=1`; ẩn mũi tên/chấm tròn nếu có 1 slide; trên Phone `min-height: 80vh` (tự co tỷ lệ chữ hợp lý ở chế độ `SHARED`) | API lỗi / quá `5s` / ảnh #1 lỗi `404` → fade-out sang 3 slides tĩnh mặc định; nếu JSON đã về trước `5s` mà ảnh tải chậm → mở trang trên nền scrim; ảnh cache lỗi `404` → xóa cache và tải lại/fallback |

## Session, data handling, and accessibility

- **Mất phiên đăng nhập**: Nếu phiên Manager hết hạn khi đang chỉnh Draft, `useHttp` điều hướng xác thực lại; các chỉnh sửa chưa lưu lên server cần nhắc cảnh báo `beforeunload` nếu đang dirty, còn dữ liệu đã bấm "Lưu nháp" vẫn nằm an toàn trên server dưới khóa `draftOwnerId`.
- **Phạm vi dữ liệu client**: `localStorage` (`mland:homepage-banner:v1`) chỉ lưu payload banner public (không chứa token, PII, dữ liệu Draft) với hạn `24h`.
- **Accessibility & i18n**: Toàn bộ nhãn Studio và fallback hỗ trợ song ngữ `vi`/`en` qua `messages.js` và `useT`; lưới có nhãn tọa độ hàng/cột và điều hướng bàn phím cho các ô/slide; carousel trang chủ giữ `aria-roledescription="carousel"`, `aria-hidden` cho slide không hiển thị, và nút đóng/chuyển có `aria-label`.

## Open decisions and dependencies

- Cần Tech Lead chốt vị trí tab `system/banners` trong [014-navigation-shell](../../014-navigation-shell/spec.md) và quyền endpoint lookup CTA trên `002`/`003.2` trước khi bắt đầu code.
