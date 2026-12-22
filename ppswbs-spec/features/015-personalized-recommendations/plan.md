# Implementation Plan: Personalized Product Recommendations

**Date created**: 2026-12-01
**Date updated**: 2026-12-01
**Author**: thinh
**Last updated by**: thinh

**Branch**: `015-personalized-recommendations` | **Spec**: [spec.md](spec.md)
**Input**: Feature specification from `ppswbs-spec/features/015-personalized-recommendations/spec.md`
**Status**: DRAFT/PROPOSED. Not approved for implementation. Approval requires `approval.md` signed by the Tech Lead (Hồ Hoàng Quốc), recording the FE-02 facade owner's agreement (Đặng Thị Khương).

## Summary

A new backend module `personalization` stores two Member-owned records: the personalization
setting (NOT_ANSWERED / ON / OFF) and product-view records. It computes up to 8
recommendations per request from purchases, cart lines and views, using category scores with
time decay, and falls back to best sellers and new arrivals. Cross-module data comes only
through named facades: two new read methods on FE-02 `productmanagement` and one new read
facade on FE-08 `readyringsales`. The frontend adds a `personalization` feature that supplies
a recommendation strip (cart page; removed from the order page by thinh on 2026-12-01), a view-recording hook (product detail page),
a privacy section (profile page) and a post-sign-in prompt (app layout).

## Technical Context

**Language/Version**: Java 21 (backend); JavaScript/JSX with React 19 (frontend)
**Primary Dependencies**: Spring Boot 3.4.1, Spring Modulith 1.3.1, Spring Data JPA, Flyway 11.15; React Router 7, Vite 7. No new dependency.
**Storage**: MySQL 8; three new tables owned by `personalization` (see [data-model.md](data-model.md)). Browser `sessionStorage` holds one non-credential UI flag for the prompt.
**Testing**: JUnit 5 + Mockito (domain and service), Spring Boot Test + MySQL IT (migration, repositories, concurrency), `ModulithArchitectureTests`; Vitest + Testing Library (frontend).
**Target Platform**: Existing Spring Boot service and React SPA.
**Project Type**: Web application (separate backend and frontend).
**Performance Goals**: Strip request completes within 500 ms p95 on the local dev dataset; it never delays the page's main content (FR-006). Derived from SC-006; no project-wide target exists.
**Constraints**: No raw SQL; no reads of other modules' tables; no IP/device data; view records ≤ 90 days; only the owning Member reads or deletes their data.
**Scale/Scope**: Mland scale (20–30 customers/day/branch, small catalogue). Per-request computation without cache is sufficient (research R4).

## Constitution Check

*GATE: Must pass before Phase 0 research. Re-check after Phase 1 design.*

| Principle | Check | Result |
| --- | --- | --- |
| I. Module integrity | New `features/personalization/{controller,dto,dao,entity,service,facade}`; own `@ApplicationModule`; depends only on `accountmanagement :: facade`, `productmanagement :: facade`, `readyringsales :: facade`. No module depends on `personalization`, so no cycle. | Pass |
| I. JPA only, no raw SQL | All persistence via Spring Data/JPQL; aggregates for best sellers via JPQL inside `readyringsales`. Direct SQL adapters (precedent in `reporting`, `reviewmanagement`) rejected (R2). | Pass |
| I. Append-only Flyway | One new migration; number chosen at implementation after checking parallel branches (R7). | Pass |
| II. Identity | Actor from `ActorContext.requireCurrentActor()`; feature checks `role == MEMBER` and `status == ACTIVE` server-side. No PII beyond account id; no IP/device. | Pass |
| III. Contract | Versioned plural kebab-case routes under `/api/v1/members/me/...`; DTOs; Bean Validation; typed errors; OpenAPI in [contracts/](contracts/). Routes fall under the existing authenticated `/api/**` policy (fail-closed). | Pass |
| III. Frontend | UI states defined in quickstart and design pack; route guards are not authorization. Vertical-slice baseline is still pending ratification; follow the existing `features/<capability>/` layout used by `retail-order`. | Pass (with noted pending baseline) |
| IV. Evidence | Unit, MySQL IT (empty DB + upgrade), Modulith, contract/authorization, Vitest coverage planned (quickstart). | Pass |
| V. Explicit decisions | Retention 90 days and opt-in from spec; audit retention left TBD (R8); stateless/stateful split documented (R6). | Pass with one TBD |

Post-design re-check: unchanged. No Complexity Tracking entries.

## Project Structure

### Documentation (this feature)

```text
ppswbs-spec/features/015-personalized-recommendations/
├── spec.md
├── plan.md              # this file
├── research.md
├── data-model.md
├── quickstart.md
├── contracts/
│   ├── personalization-api.openapi.yaml
│   └── facade-extensions.md
├── checklists/requirements.md
├── design/              # next: $feature-design (architecture, workflows, ui-flow)
├── tasks.md             # next: $speckit-tasks
└── approval.md          # Tech Lead record before implementation
```

### Source Code (repository root)

```text
ppswbs_backend/src/main/java/edu/fpt/sep490_g22/ppswbs_backend/features/
├── personalization/                       # NEW module (owner: thinh)
│   ├── package-info.java                  # @ApplicationModule(allowedDependencies = {accountmanagement::facade, productmanagement::facade, readyringsales::facade})
│   ├── controller/PersonalizationController.java
│   ├── dto/PersonalizationDtos.java
│   ├── dao/{MemberPersonalizationSettingRepository, MemberProductViewRepository, PersonalizationAuditRepository}.java
│   ├── entity/{MemberPersonalizationSetting, MemberProductView, PersonalizationAuditEvent, PersonalizationState}.java
│   ├── service/{PersonalizationActorResolver, PersonalizationSettingService, ProductViewService, RecommendationService, InterestScorer, ProductViewRetentionJob}.java
│   └── facade/                            # empty in Phase 1 (no consumer)
├── productmanagement/facade/CatalogueSalesFacade.java     # EXTEND: 2 read methods (owner: Khương)
└── readyringsales/facade/MemberRetailSignalFacade.java    # NEW read facade (owner: thinh)

ppswbs_backend/src/main/resources/db/migration/V2xx__personalization.sql
ppswbs_backend/src/test/java/.../features/personalization/   # unit, MySQL IT, controller security tests

ppswbs_frontend/src/features/personalization/                 # NEW (owner: thinh)
├── index.js                     # public exports: RecommendationStrip, PrivacySettingsSection, PersonalizationPrompt, useRecordProductView, markInteractiveSignIn
├── infrastructure/personalizationApi.js
├── application/usePersonalizationApi.js
├── ui/{RecommendationStrip, PrivacySettingsSection, PersonalizationPrompt}.jsx
├── messages.js
└── tests/
Touch points (owner agreement relayed 2026-12-01):
├── features/retail-order/ui/cart/MemberCartPage.jsx          # mount strip (thinh)
├── (MemberOrdersPage.jsx: no strip, thinh 2026-12-01)
├── features/product-management/ui/public/PublicProductDetailPage.jsx  # call useRecordProductView (Khương)
├── features/accountmanagement/components/ProfilePage.tsx     # mount PrivacySettingsSection (Sơn)
├── features/accountmanagement/components/AuthPage.tsx        # call markInteractiveSignIn before navigate (Sơn)
└── app/router.jsx                                            # PersonalizationPromptRoute above "/" and AppLayout (Quốc)
```

**Structure Decision**: Web application with the existing `ppswbs_backend` and `ppswbs_frontend`. A new backend module keeps view/setting data owned by one feature; FE-02 and FE-08 only gain read-only facade methods.

## Phase outputs

- Phase 0: [research.md](research.md) — decisions R1–R8.
- Phase 1: [data-model.md](data-model.md), [contracts/personalization-api.openapi.yaml](contracts/personalization-api.openapi.yaml), [contracts/facade-extensions.md](contracts/facade-extensions.md), [quickstart.md](quickstart.md).
- Next: `$feature-design` (design pack), then `$speckit-tasks`, `$speckit-analyze`, then `approval.md`.

## Open items before approval

| ID | Item | Owner |
| --- | --- | --- |
| O1 | FE-02 facade extension (three read methods) — agreed, relayed by thinh 2026-12-01; record in `approval.md` | Đặng Thị Khương |
| O2 | Deviation from Report 2 "no per-feature consent" baseline — accepted, relayed by thinh 2026-12-01; record in `approval.md`; Report 2 text to be synchronized | Hồ Hoàng Quốc |
| O3 | Audit-event retention period (R8) | Mland / Tech Lead |
| O4 | Privacy Policy text adds the personalization purpose before go-live | Mland |

## Complexity Tracking

None.
