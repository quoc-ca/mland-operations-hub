# Workflow Design: 015 Personalized Product Recommendations

**Date created**: 2026-12-01
**Date updated**: 2026-12-01
**Author**: thinh
**Last updated by**: thinh

Trạng thái: DRAFT/PROPOSED. Tên class/method lấy từ [architecture.md](architecture.md).

## Workflow index

| ID | Workflow | Trigger và actor | Yêu cầu nguồn | Data flow | Trạng thái |
| --- | --- | --- | --- | --- | --- |
| WF-01 | Đọc cài đặt | Member; hộp thoại hoặc trang hồ sơ mở | FR-018, FR-020a | DF-01 | proposed |
| WF-02 | Đổi cài đặt | Member bấm "Bật"/"Không, cảm ơn" hoặc công tắc | FR-019, FR-020, FR-020b, FR-025 | DF-02 | proposed |
| WF-03 | Ghi lượt xem | Member mở trang chi tiết sản phẩm | FR-013–017 | DF-03 | proposed |
| WF-04 | Xóa lịch sử xem | Member xác nhận "Xóa lịch sử xem hàng" | FR-021, FR-025 | DF-04 | proposed |
| WF-05 | Lấy gợi ý | Trang giỏ hàng / đơn của tôi tải; giỏ thay đổi | FR-001–012, FR-020c | DF-05 | proposed |
| WF-06 | Xóa lượt xem quá hạn | Scheduler hằng ngày | FR-023 | DF-06 | proposed |
| WF-07 | Hộp thoại sau đăng nhập | Member đăng nhập tương tác thành công | FR-020a–b | DF-07 | proposed |

## WF-01: Đọc cài đặt

- Trigger và actor: Member; `PersonalizationPrompt` (sau đăng nhập) hoặc `PrivacySettingsSection` (trang hồ sơ).
- Preconditions: token Firebase hợp lệ; tài khoản ACTIVE, vai trò MEMBER.
1. `PersonalizationController.getSetting` nhận request.
2. `PersonalizationActorResolver.requireActiveMember` lấy actor từ `ActorContext`; sai vai trò/trạng thái → 403.
3. `PersonalizationSettingService.read` đọc dòng theo `member_account_id`; không có dòng → `NOT_ANSWERED`, `changedAt = null`.
4. Trả 200 theo contract.

### Failure, recovery, and integrity
1. 401/403: client không hiện hộp thoại; mục hồ sơ hiện thông báo không tải được.
2. Chỉ đọc, không có tác dụng phụ; không cần chống trùng.

## WF-02: Đổi cài đặt

- Trigger: hộp thoại ("Bật" → ON, "Không, cảm ơn" → OFF) hoặc công tắc hồ sơ.
- Preconditions: như WF-01; body `state ∈ {ON, OFF}`.
1. `PersonalizationController.updateSetting` validate body (Bean Validation, cấm field lạ).
2. Resolver xác định Member.
3. `PersonalizationSettingService.update` mở transaction, `findForUpdate` khóa dòng; chưa có dòng thì tạo mới (trùng khóa do request song song → đọc lại và khóa).
4. Trạng thái mới trùng trạng thái cũ → không ghi gì, trả trạng thái hiện tại.
5. Khác → lưu `state`, `changed_at`; `PersonalizationAuditService.settingChanged(from, to)` trong cùng transaction; commit.
6. Trả 200 với trạng thái mới.

### Failure, recovery, and integrity
1. 400 khi body sai; client giữ trạng thái cũ, báo lỗi, cho thử lại.
2. Lỗi DB → rollback cả cài đặt lẫn audit; client báo lỗi.
3. Idempotent: gửi lại cùng giá trị không tạo audit thứ hai.
4. Tắt (OFF) không xóa lượt xem cũ (spec Assumptions); khóa dòng bảo đảm WF-03 chạy sau không ghi thêm.

## WF-03: Ghi lượt xem

- Trigger: `PublicProductDetailPage` tải xong với `productId`; người dùng đã đăng nhập vai trò MEMBER (kiểm tra phía client chỉ để không gọi thừa).
1. `useRecordProductView` gọi `recordView(productId)` một lần cho mỗi `productId` trong vòng đời trang.
2. `PersonalizationController.recordView` validate `productId`; resolver xác định Member.
3. `ProductViewService.record` mở transaction, `lockOrNull` khóa dòng cài đặt; không có dòng hoặc khác ON → kết thúc.
4. `CatalogueSalesFacade.categoriesOfProducts([productId])`; không có hoặc chưa publish → kết thúc.
5. `existsRecent(member, product, now − 30 phút)` đúng → kết thúc.
6. Lưu `MemberProductView(member, product, now)`; commit.
7. Luôn trả 204.

### Failure, recovery, and integrity
1. Mọi lỗi (mạng, 4xx, 5xx) bị hook bỏ qua; trang sản phẩm không đổi (FR-016).
2. Nhiều tab cùng lúc: khóa dòng cài đặt tuần tự hóa theo Member, chỉ một bản ghi trong 30 phút (R5).
3. Song song với WF-04: thứ tự khóa quyết định; WF-03 sau WF-04 có thể tạo một bản ghi mới, đúng ý nghĩa "xem sau khi xóa".
4. Không lưu IP/thiết bị (FR-014); không ghi audit cho lượt xem.

## WF-04: Xóa lịch sử xem

- Trigger: `PrivacySettingsSection` → hộp xác nhận → "Xóa".
1. `PersonalizationController.deleteViews`; resolver xác định Member.
2. `ProductViewService.deleteAll` mở transaction; khóa dòng cài đặt nếu có.
3. `deleteByMember(member)` (JPQL bulk delete) lấy số dòng đã xóa.
4. `PersonalizationAuditService.historyDeleted(member, count)`; commit.
5. Trả 204; client hiện "Đã xóa lịch sử xem hàng".

### Failure, recovery, and integrity
1. Lỗi → rollback, client báo lỗi, cho thử lại; thao tác idempotent (xóa lần hai trả 204, count 0).
2. Không đụng đơn hàng, giỏ hàng, trạng thái cài đặt (FR-021).
3. WF-05 chạy sau commit không thấy bản ghi đã xóa.

## WF-05: Lấy gợi ý

- Trigger: `RecommendationStrip` mount ở trang giỏ hàng / đơn của tôi; sự kiện `RETAIL_CART_CHANGED`.
1. `PersonalizationController.listRecommendations`; resolver xác định Member.
2. `RecommendationService.recommend` đọc trạng thái (WF-01 bước 3), transaction chỉ đọc.
3. Nếu ON: lấy `paidLinesSince(member, now − 90 ngày)`, `currentCartLines(member)`, `findSince(member, now − 90 ngày)`. Mọi trạng thái: lấy `purchasedVariantIds(member)` (mọi lần mua, không giới hạn thời gian) và giỏ hiện tại để loại trừ (FR-003; thinh, 2026-12-14, review).
4. Map variant → product (`readSaleFacts`), product → category (`categoriesOfProducts`); bỏ sản phẩm không còn tồn tại.
5. `InterestScorer.score` tính điểm danh mục (trọng số 5/4/1, suy giảm e^(−ngày/14)).
6. Lấy ứng viên theo danh mục điểm cao: sản phẩm bán chạy 90 ngày của danh mục đó trước, rồi 50 sản phẩm mới nhất (`listRecommendable`); loại đã mua và đang trong giỏ (FR-010; thinh, 2026-12-14, review).
7. Bổ sung bán chạy (`bestSellingVariants` 90 ngày → `readRecommendable`), rồi hàng mới (`listRecommendable` NEWEST).
8. `InterestScorer.select` chọn tối đa 8, gắn lý do; `personalized = true` khi có ít nhất một lý do PURCHASED/IN_CART/VIEWED.
9. Trả 200.

### Failure, recovery, and integrity
1. Facade lỗi → 5xx typed; client ẩn dải, không toast (FR-006).
2. Không ON → bỏ phần chấm điểm của bước 3–6, chỉ fallback (FR-020c); giỏ và lần mua chỉ dùng để loại trừ, không thành tín hiệu hay lý do (thinh, 2026-12-14, review).
3. Không ghi gì; không cache (R4) nên luôn phản ánh xóa/tắt mới nhất.

## WF-06: Xóa lượt xem quá hạn

- Trigger: `@Scheduled` theo cron cấu hình (mặc định 03:15 hằng ngày); tắt được bằng `app.scheduling.enabled`.
1. `ProductViewRetentionJob.purgeScheduled` gọi `purgeOlderThan(now − 90 ngày)`.
2. `deleteOlderThan(cutoff)` xóa hàng loạt; log số dòng, không log id.

### Failure, recovery, and integrity
1. Lỗi → log; lần chạy sau xóa bù (điều kiện theo thời gian nên idempotent).
2. Chạy trùng trên nhiều instance cho cùng kết quả (xóa lặp vô hại).

## WF-07: Hộp thoại sau đăng nhập

- Trigger: đăng nhập tương tác thành công trong `AuthPage` (email và Google redirect).
1. `AuthPage` gọi `markInteractiveSignIn()` ngay trước `navigate(afterSignInPath)`; nhánh Google gọi khi xử lý `mland:auth-bootstrap-complete`.
2. `PersonalizationPromptRoute` (router, bọc "/" và `AppLayout`) render `PersonalizationPrompt`; component gọi `consumeInteractiveSignIn()` (đọc rồi xóa cờ).
3. Không có cờ, hoặc vai trò khác MEMBER → không làm gì.
4. Gọi WF-01; `NOT_ANSWERED` → mở hộp thoại; ON/OFF → không làm gì.
5. "Bật" → WF-02 ON; "Không, cảm ơn" → WF-02 OFF; đóng (nút X, Esc) → không gọi API.
6. Hộp thoại đóng, người dùng ở nguyên trang.

### Failure, recovery, and integrity
1. WF-01 lỗi → không hiện hộp thoại; lần đăng nhập sau thử lại.
2. WF-02 lỗi → hộp thoại giữ mở, báo lỗi, cho thử lại.
3. Tải lại trang không có cờ → không hiện (khôi phục phiên không kích hoạt).
4. `sessionStorage` không dùng được → bỏ qua hộp thoại; Member vẫn bật được trong hồ sơ.
