# Architecture Design: 015 Personalized Product Recommendations

**Date created**: 2026-12-01
**Date updated**: 2026-12-01
**Author**: thinh
**Last updated by**: thinh

Trạng thái: DRAFT/PROPOSED. Mọi node `proposed` chưa được phép code cho tới khi `approval.md` có chữ ký Tech Lead.
Nguồn chuẩn: schema ở [data-model.md](../data-model.md); API ở [contracts/personalization-api.openapi.yaml](../contracts/personalization-api.openapi.yaml); facade ở [contracts/facade-extensions.md](../contracts/facade-extensions.md).

## Scope and source map

| Requirement / scenario | Nguồn | Phản hồi kiến trúc | Task | Kiểm chứng |
| --- | --- | --- | --- | --- |
| FR-001–006 dải "Dành cho bạn" | spec US1 | `RecommendationService` + `RecommendationStrip` | T020–T026 | `RecommendationServiceTest`, Vitest strip |
| FR-007–012 chấm điểm, fallback | spec, research R3, R9 | `InterestScorer` (hàm thuần) | T018–T019 | `InterestScorerTest` |
| FR-013–017 ghi lượt xem | spec US2, R5 | `ProductViewService.record` khóa dòng cài đặt | T014–T016, T027 | `ProductViewServiceTest`, MySQL IT song song |
| FR-018–022, 020a–c cài đặt, hộp thoại, xóa | spec US3, R6 | `PersonalizationSettingService`, `ProductViewService.deleteAll`, `PersonalizationPrompt`, `PrivacySettingsSection` | T010–T013, T028–T031 | service tests, controller security test, Vitest |
| FR-023 xóa sau 90 ngày | spec, R7 | `ProductViewRetentionJob` | T017 | MySQL IT purge |
| FR-024 không lộ cho Staff/Manager/Admin | spec | Không có route nội bộ; `PersonalizationActorResolver` chỉ nhận MEMBER | T009 | controller security test |
| FR-025 audit | spec, R8 | `PersonalizationAuditService` | T012 | service tests |

## Implementation tree and ownership

```text
ppswbs_backend/src/main/java/edu/fpt/sep490_g22/ppswbs_backend/features/
  personalization/                                        [proposed — plan.md, research R1]
    package-info.java                                     [proposed — mẫu loyaltypromotion/package-info.java]
    controller/PersonalizationController.java             [proposed]
    dto/PersonalizationDtos.java                          [proposed]
    dao/MemberPersonalizationSettingRepository.java       [proposed]
    dao/MemberProductViewRepository.java                  [proposed]
    dao/PersonalizationAuditEventRepository.java          [proposed]
    entity/MemberPersonalizationSetting.java              [proposed]
    entity/MemberProductView.java                         [proposed]
    entity/PersonalizationAuditEvent.java                 [proposed]
    entity/PersonalizationState.java                      [proposed]
    service/PersonalizationActorResolver.java             [proposed]
    service/PersonalizationSettingService.java            [proposed]
    service/ProductViewService.java                       [proposed]
    service/RecommendationService.java                    [proposed]
    service/InterestScorer.java                           [proposed]
    service/PersonalizationAuditService.java              [proposed]
    service/ProductViewRetentionJob.java                  [proposed]
  productmanagement/facade/CatalogueSalesFacade.java      [existing — mở rộng proposed, chủ: Khương]
  productmanagement/facade/(boundary records mới)         [proposed]
  productmanagement/service/(cài đặt facade)              [existing — bổ sung proposed]
  readyringsales/facade/MemberRetailSignalFacade.java     [proposed — chủ: thinh]
  readyringsales/facade/MemberRetailSignalFacadeImpl.java [proposed]
  readyringsales/dao/(truy vấn JPQL bổ sung)              [proposed]
  accountmanagement/facade/ActorContext.java              [existing]
ppswbs_backend/src/main/resources/db/migration/V2xx__personalization.sql   [proposed — số chốt khi code, R7]

ppswbs_frontend/src/features/personalization/             [proposed — plan.md]
  index.js                                                [proposed]
  infrastructure/personalizationApi.js                    [proposed]
  application/usePersonalizationApi.js                    [proposed]
  application/useRecordProductView.js                     [proposed]
  application/signInMarker.js                             [proposed]
  ui/RecommendationStrip.jsx                              [proposed]
  ui/PersonalizationPrompt.jsx                            [proposed]
  ui/PrivacySettingsSection.jsx                           [proposed]
  ui/personalization.css                                  [proposed]
  messages.js                                             [proposed]
  tests/                                                  [proposed]
ppswbs_frontend/src/shared/api/useHttp.js                 [existing]
ppswbs_frontend/src/features/product-management/index.js (PublicProductGrid)  [existing]
```

Chiều phụ thuộc backend: `personalization → accountmanagement::facade`, `personalization → productmanagement::facade`, `personalization → readyringsales::facade`. Không module nào phụ thuộc ngược vào `personalization`. `readyringsales → productmanagement` đã có sẵn, không tạo vòng.

Chiều phụ thuộc frontend: `retail-order`, `product-management`, `accountmanagement`, `app` chỉ import từ `features/personalization/index.js`. `personalization` chỉ import `shared/*` và export công khai `PublicProductGrid` của `product-management`.

## Production-unit blueprint

| Path | Loại / trạng thái | Trách nhiệm | Tên | Method / props dự thảo | Phụ thuộc được phép | Nguồn |
| --- | --- | --- | --- | --- | --- | --- |
| personalization/controller | Controller, proposed | Transport, Bean Validation, map DTO; không chứa nghiệp vụ | `PersonalizationController` | `getSetting`, `updateSetting`, `recordView`, `deleteViews`, `listRecommendations` | service nội bộ | contracts |
| personalization/dto | DTO, proposed | Request/response theo OpenAPI | `PersonalizationDtos` (records) | — | — | contracts |
| personalization/service | Service, proposed | Xác định Member ACTIVE từ actor; ném lỗi `PERSONALIZATION_MEMBER_REQUIRED` | `PersonalizationActorResolver` | `requireActiveMember(request)` | `ActorContext` | R6, FR-022 |
| personalization/service | Service, proposed | Đọc/đổi trạng thái; khóa dòng; ghi audit khi đổi thật | `PersonalizationSettingService` | `read(memberId)`, `update(memberId, state)`, `lockOrNull(memberId)` | repositories, audit service | FR-018–020c |
| personalization/service | Service, proposed | Ghi lượt xem (chống trùng 30 phút), xóa toàn bộ | `ProductViewService` | `record(memberId, productId)`, `deleteAll(memberId)` | setting service, view repo, `CatalogueSalesFacade.categoriesOfProducts` | FR-013–017, FR-021 |
| personalization/service | Service, proposed | Gom tín hiệu, gọi scorer, lấy thẻ sản phẩm, gắn lý do | `RecommendationService` | `recommend(memberId)` | setting service, view repo, 2 facade | FR-001–012 |
| personalization/service | Domain helper, proposed | Hàm thuần chấm điểm và xếp thứ tự | `InterestScorer` | `score(signals, now)`, `select(scores, candidates, exclusions, limit)` | không | R3 |
| personalization/service | Service, proposed | Ghi audit an toàn | `PersonalizationAuditService` | `settingChanged(...)`, `historyDeleted(memberId, count)` | audit repo | FR-025, R8 |
| personalization/service | Job, proposed | Xóa lượt xem > 90 ngày mỗi ngày | `ProductViewRetentionJob` | `purgeScheduled()`, `purgeOlderThan(cutoff)` | view repo | FR-023 |
| personalization/dao | Repository, proposed | JPA | `MemberPersonalizationSettingRepository` | `findForUpdate(memberId)` | — | R5 |
| personalization/dao | Repository, proposed | JPA, JPQL bulk delete | `MemberProductViewRepository` | `existsRecent(memberId, productId, since)`, `findSince(memberId, since)`, `deleteByMember(memberId)`, `deleteOlderThan(cutoff)` | — | data-model |
| personalization/dao | Repository, proposed | JPA | `PersonalizationAuditEventRepository` | `save` | — | data-model |
| personalization/entity | Entity, proposed | Ánh xạ 3 bảng; enum trạng thái | `MemberPersonalizationSetting`, `MemberProductView`, `PersonalizationAuditEvent`, `PersonalizationState` | — | — | data-model |
| productmanagement/facade | Facade, existing + proposed | 3 hàm đọc mới | `CatalogueSalesFacade` | `categoriesOfProducts`, `listRecommendable`, `readRecommendable` | nội bộ FE-02 | facade-extensions |
| readyringsales/facade | Facade, proposed | Tín hiệu mua, giỏ, bán chạy | `MemberRetailSignalFacade` | `paidLinesSince`, `currentCartLines`, `bestSellingVariants` | DAO nội bộ FE-08 | facade-extensions |
| FE personalization/infrastructure | API client, proposed | Gọi 5 route, map DTO | `createPersonalizationApi(http)` | `getSetting`, `updateSetting`, `recordView`, `deleteViews`, `listRecommendations` | `shared/api` | contracts |
| FE personalization/application | Hook, proposed | Bọc `useHttp` | `usePersonalizationApi()` | trả client | `useHttp` | — |
| FE personalization/application | Hook, proposed | Gửi lượt xem một lần mỗi `productId`, nuốt lỗi | `useRecordProductView(productId)` | — | `useAuth`, `useRole`, client | FR-016 |
| FE personalization/application | Module, proposed | Cờ "vừa đăng nhập" trong `sessionStorage` | `markInteractiveSignIn()`, `consumeInteractiveSignIn()` | — | browser API (bọc try/catch) | R6 |
| FE personalization/ui | Component, proposed | Dải gợi ý, ẩn khi lỗi/rỗng, tải lại khi giỏ đổi | `RecommendationStrip` | props: `placement` (`cart`, `orders`) | client, `PublicProductGrid` | FR-001–006 |
| FE personalization/ui | Component, proposed | Hộp thoại sau đăng nhập | `PersonalizationPrompt` | không props | client, `useRole`, `signInMarker` | FR-020a–b |
| FE personalization/ui | Component, proposed | Mục Quyền riêng tư: công tắc + xóa có xác nhận | `PrivacySettingsSection` | không props | client | FR-018–021 |

## Libraries and integrations

| Lớp | Thư viện / phiên bản | Trạng thái | Mục đích | Lý do | Nguồn |
| --- | --- | --- | --- | --- | --- |
| BE | Spring Boot 3.4.1, Spring Data JPA, Bean Validation | existing | Persistence, validation | Baseline | pom.xml, constitution |
| BE | Spring Modulith 1.3.1 | existing | Khai báo module, kiểm tra ranh giới | Nguyên tắc I | pom.xml |
| BE | Flyway 11.15 | existing | Migration | Nguyên tắc I | pom.xml |
| BE | `@Scheduled` (Spring) | existing | Job purge | Mẫu `notificationmanagement/RetentionService` | code |
| FE | React 19, React Router 7 | existing | UI | Baseline | package.json |
| FE | Vitest 4, Testing Library | existing | Test | Baseline | package.json |
| — | Không thêm thư viện mới | — | — | — | — |

## Data flows

**DF-01 Đọc cài đặt** (WF-01)
```text
PersonalizationPrompt / PrivacySettingsSection → usePersonalizationApi → personalizationApi.getSetting
→ PersonalizationController.getSetting → PersonalizationActorResolver.requireActiveMember
→ PersonalizationSettingService.read → MemberPersonalizationSettingRepository → 200 {state}
error: resolver → 403 PERSONALIZATION_MEMBER_REQUIRED → component không hiện (prompt) / hiện lỗi tải (section)
```

**DF-02 Đổi cài đặt** (WF-02)
```text
PersonalizationPrompt "Bật"/"Không, cảm ơn" hoặc PrivacySettingsSection công tắc → personalizationApi.updateSetting
→ PersonalizationController.updateSetting → resolver → PersonalizationSettingService.update
→ khóa dòng (findForUpdate) hoặc tạo dòng → PersonalizationAuditService.settingChanged → 200 {state}
error: 400 VALIDATION_FAILED / mạng → component giữ trạng thái cũ, báo lỗi, cho thử lại
```

**DF-03 Ghi lượt xem** (WF-03)
```text
PublicProductDetailPage → useRecordProductView → personalizationApi.recordView
→ PersonalizationController.recordView → resolver → ProductViewService.record
→ PersonalizationSettingService.lockOrNull → (state ≠ ON → kết thúc)
→ CatalogueSalesFacade.categoriesOfProducts (published?) → MemberProductViewRepository.existsRecent → save → 204
error: mọi lỗi → hook bỏ qua, trang sản phẩm không đổi
```

**DF-04 Xóa lịch sử** (WF-04)
```text
PrivacySettingsSection "Xóa" → hộp xác nhận → personalizationApi.deleteViews
→ PersonalizationController.deleteViews → resolver → ProductViewService.deleteAll
→ khóa dòng → MemberProductViewRepository.deleteByMember → PersonalizationAuditService.historyDeleted → 204
error: mạng/5xx → báo lỗi, giữ nút để thử lại (thao tác idempotent)
```

**DF-05 Lấy gợi ý** (WF-05)
```text
RecommendationStrip → personalizationApi.listRecommendations → PersonalizationController.listRecommendations
→ resolver → RecommendationService.recommend
→ PersonalizationSettingService.read
→ (ON) MemberRetailSignalFacade.paidLinesSince + currentCartLines; MemberProductViewRepository.findSince
→ CatalogueSalesFacade.readSaleFacts (variant→product) + categoriesOfProducts
→ InterestScorer.score → CatalogueSalesFacade.listRecommendable (theo danh mục)
→ MemberRetailSignalFacade.bestSellingVariants → CatalogueSalesFacade.readRecommendable
→ InterestScorer.select → 200 {personalized, items}
error: bất kỳ lỗi → RecommendationStrip ẩn, không toast
```

**DF-06 Purge** (WF-06)
```text
Spring scheduler → ProductViewRetentionJob.purgeScheduled → purgeOlderThan(now − 90 ngày)
→ MemberProductViewRepository.deleteOlderThan → log số dòng (không log id)
error: ngoại lệ → log, lần chạy sau thử lại
```

**DF-07 Hộp thoại sau đăng nhập** (WF-07)
```text
AuthPage (email + Google) → signInMarker.markInteractiveSignIn → navigate
→ PersonalizationPromptRoute (router, trên "/" và AppLayout) → PersonalizationPrompt → consumeInteractiveSignIn → (MEMBER) DF-01 → NOT_ANSWERED → mở hộp thoại → DF-02
```

## Open decisions and dependencies

| Mục | Nguồn | Tác động | Người quyết | Chặn bàn giao? |
| --- | --- | --- | --- | --- |
| Thời hạn giữ audit | research R8 | Chưa có job xóa audit | Mland / Quốc | Không (giữ nguyên dữ liệu) |
| Số migration | research R7 | Trùng số với nhánh khác | Người code, kiểm tra lúc code | Không |
| Câu chữ Chính sách bảo mật | plan O4 | Chỉ chặn go-live | Mland | Không |
