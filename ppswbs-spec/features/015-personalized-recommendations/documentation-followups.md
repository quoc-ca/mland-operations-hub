# Documentation Follow-ups: 015 Personalized Product Recommendations

**Date created**: 2026-12-01
**Date updated**: 2026-12-01
**Author**: thinh
**Last updated by**: thinh

Task T034. These are documentation changes for their owners, not code. None of them blocks the implemented
behaviour; items marked "before go-live" must be closed before the feature is enabled for real Members.

| # | Document | Change needed | Source | Owner | When |
| --- | --- | --- | --- | --- | --- |
| D1 | `ppswbs-spec/DB.md` | Add `member_personalization_settings`, `member_product_views`, `personalization_audit_events` (columns, indexes, invariants as in `data-model.md`; migration `V216__personalization.sql` (renumbered from V214)) | data-model.md | DB.md maintainer | Next doc sync |
| D2 | `ppswbs-spec/APIs.md` | Add the five routes under `/api/v1/members/me/`: GET/PUT `personalization-settings`, POST/DELETE `product-views`, GET `product-recommendations` (contract `contracts/personalization-api.openapi.yaml`) | contract | APIs.md maintainer | Next doc sync |
| D3 | Report 2 (consent statement) | Report 2 says there is no per-feature consent. 015 adds an opt-in (default off, prompt after sign-in, profile switch). Synchronize the statement | plan O2, approval.md | Hồ Hoàng Quốc | Next report revision |
| D4 | Privacy Policy | Add the personalization purpose: data used (orders, cart, product views), 90-day view retention, opt-in and how to turn off/delete | plan O4 | Mland | Before go-live |
| D5 | Audit retention | Decide how long `personalization_audit_events` rows are kept; until then they are not purged | research R8, plan O3 | Mland / Tech Lead | Before go-live |
| D6 | `contracts/personalization-api.openapi.yaml` | The 403 description says non-MEMBER or inactive → `PERSONALIZATION_MEMBER_REQUIRED`. In the running system SUSPENDED and PENDING_SETUP accounts are stopped earlier by the shared identity filter of 001 with `ACCOUNT_SUSPENDED` / `ACCOUNT_PENDING_SETUP`. Align the wording | phase2-verification.md | Tech Lead | Next contract revision |
| D7 | FE-02 `PublicProductGrid` | Optional `caption` prop so each card of the 015 strip shows its reason line (FR-004). Applied 2026-12-01 on thinh's instruction (see `test-results/phase6-verification.md`); needs Khương's review before commit | phase6-verification.md | Đặng Thị Khương (review), thinh (apply after agreement) | Before QA E2E of the reason labels |
| D8 | `ppswbs-spec/APIs.md`, FE-02 contract | Add the sixth 015 route `GET /api/v1/members/me/category-interests` and the optional query params `preferredCategoryIds` (at most 20) and `preferredProductIds` (at most 50) of the public `GET /api/v1/products` (comma-separated IDs, default sort only) | spec FR-027–FR-028 | APIs.md maintainer, Đặng Thị Khương | Next doc sync |
