# Implementation Design Approval: 015 Personalized Product Recommendations

**Date created**: 2026-12-01
**Date updated**: 2026-12-01
**Author**: thinh
**Last updated by**: thinh

## Approval status

**Status**: APPROVED FOR IMPLEMENTATION

> Recorded by thinh from the Tech Lead's written approval. Evidence: chat message from Hồ Hoàng Quốc to Bùi Trọng Thịnh, 2026-12-01 01:33 (Asia/Bangkok): "Duyệt 015 theo approval.md, phạm vi T001-T034", replying to thinh's 01:31 request that summarised the decisions below. Screenshot kept by thinh.

## Approved revision and scope

- Design revision: `spec.md`, `plan.md`, `research.md`, `data-model.md`, `contracts/personalization-api.openapi.yaml`, `contracts/facade-extensions.md`, `quickstart.md`, `design/architecture.md`, `design/workflows.md`, `design/ui-flow.md`, `tasks.md` — content as of 2026-12-01 01:31 (working tree, not yet committed; add the commit id when committed)
- Approved implementation scope: tasks T001–T034 (US1–US3, FR-001–FR-025 incl. FR-020a–c, WF-01–WF-07). Exclusions below.
- Approval date: 2026-12-01
- Tech Lead: Hồ Hoàng Quốc

## Decisions to approve

| Decision | Proposed value | Source | Approved? |
| --- | --- | --- | --- |
| New backend module `personalization` | Owns setting, view records, audit | research R1 | ☑ |
| Cross-module reads via facades only | Extend FE-02 `CatalogueSalesFacade` (3 read methods); new FE-08 `MemberRetailSignalFacade` | research R2, contracts/facade-extensions.md | ☑ |
| FE-02 facade owner agreement | Đặng Thị Khương agreed (relayed by thinh, 2026-12-01) | plan O1 | ☑ |
| Opt-in via post-sign-in prompt; default off | Deviation from Report 2 "no per-feature consent" accepted (relayed by thinh, 2026-12-01) | spec FR-020–020c, plan O2 | ☑ |
| Prompt touches FE-01 AuthPage/ProfilePage and FE-14 AppLayout | Phan Sơn and Hồ Hoàng Quốc agreed (relayed by thinh, 2026-12-01) | spec scope table | ☑ |
| "For you" order of the public product list (2026-12-01; a home page strip agreed with Hồ Hoàng Quốc was removed the same day) | Đặng Thị Khương (FE-02 list page and `GET /api/v1/products` param `preferredCategoryIds`) agreed (relayed by thinh, 2026-12-01). New route `GET /members/me/category-interests` | spec FR-026–FR-028 | ☑ |
| Scoring | Weights 5/4/1, e^(−days/14), 90-day window, max 8, fallback best seller → new arrival | spec FR-007–012, research R3, R9 | ☑ |
| View retention | 90 days, daily purge | spec FR-023 | ☑ |
| Concurrency | Per-Member row lock for all writes; 30-minute dedupe | research R5 | ☑ |
| API contract | 5 routes under `/api/v1/members/me/...`, typed 403 `PERSONALIZATION_MEMBER_REQUIRED` | contracts/personalization-api.openapi.yaml | ☑ |
| Migration | One append-only migration, next free number at implementation | research R7 | ☑ |

## Exclusions and remaining blockers

- Audit-event retention period: TBD (research R8). Audit rows are kept until decided; does not block implementation.
- Privacy Policy text for the personalization purpose: required before go-live, not before implementation (plan O4).
- Report 2 consent statement and `DB.md`/`APIs.md` synchronization: documentation follow-up (task T034).
