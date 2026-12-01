# Research: Personalized Product Recommendations

**Date created**: 2026-12-01
**Date updated**: 2026-12-01
**Author**: thinh
**Last updated by**: thinh

Evidence labels: **Fact** = observed in repository; **Proposal** = decision for approval.

## R1 — Module placement

- **Decision (Proposal)**: New module `features/personalization`.
- **Rationale**: View records and the setting are new data with their own lifecycle and retention. Placing them in `readyringsales` would mix catalogue-browsing data into order processing; placing them in `productmanagement` would give FE-02 a Member-data responsibility.
- **Alternatives**: extend `readyringsales` (rejected: ownership mix); extend `accountmanagement` (rejected: not identity data).
- **Fact**: Module pattern from `loyaltypromotion/package-info.java` (`@ApplicationModule(allowedDependencies=...)`) and `facade/package-info.java` (`@NamedInterface("facade")`).

## R2 — Reading other modules' data

- **Decision (Proposal)**: Read through facades only. Extend `CatalogueSalesFacade` (FE-02) with two read methods and add `MemberRetailSignalFacade` (FE-08). See [contracts/facade-extensions.md](contracts/facade-extensions.md).
- **Rationale**: Constitution principle I forbids raw SQL and cross-module table reads.
- **Alternatives rejected**: SQL adapters joining `retail_*` and `catalogue_*` tables, as in `reporting/source/JdbcReporting*Adapter` and `reviewmanagement/eligibility/InternalRetailFulfilmentAdapter` (Fact). They work today but violate principle I and break when the owner changes schema. Reusing `ReportingTopSellerPort` is not possible: `reporting` has no facade (Fact).
- **Fact**: `CatalogueSalesFacade.readSaleFacts(variantIds)` returns `CartSaleFact` with productId but no categoryId or images; product lists by category exist only in internal `PublicCatalogueQueryService`.

## R3 — Scoring

- **Decision (Proposal)**: Pure function `InterestScorer`: for each signal in the last 90 days, `score[category] += weight × exp(−ageDays / 14)`; weights purchase 5, cart 4, view 1 (FR-007–FR-009). Candidate order: categories by score desc, taking turns one product per round (changed by thinh 2026-12-01; first version filled the top category first); within category, best-selling first, then newest. Exclude purchased, in-cart, unpublished and unbuyable products. Fill to 8 with best sellers, then new arrivals.
- **Reason label**: for a category slot, the most recent strongest signal in that category names the source product.
- **Rationale**: Deterministic and unit-testable without database; explainable labels.
- **Alternatives**: SQL scoring (rejected, R2); item-to-item (out of scope).

## R4 — Caching

- **Decision**: No cache. Compute on request.
- **Rationale**: Small data (≤ 90 days of one Member's signals; small catalogue). Cache would add invalidation on cart change, deletion and setting change (FR-019, FR-021), which is where privacy bugs appear.
- **Revisit**: if p95 > 500 ms on dev dataset.

## R5 — View deduplication and concurrency

- **Decision (Proposal)**: All Member write operations (record view, change setting, delete history) lock the Member's setting row (`PESSIMISTIC_WRITE`) in one transaction. Record view: if state ≠ ON → no-op; if a view of the same product exists within 30 minutes → no-op; else insert.
- **Rationale**: Serializes per Member, so multi-tab views (edge case), delete-during-record and off-during-record are consistent. Contention is per Member only.
- **Alternatives**: time-bucket unique key (rejected: two views 1 minute apart across a bucket boundary both stored, breaks FR-015); no lock (rejected: duplicate rows under parallel tabs).

## R6 — Stateless and stateful interactions

| Interaction | Type | State owner / storage | Lifecycle |
| --- | --- | --- | --- |
| All personalization API calls | Stateless (Firebase bearer per request, existing `IdentityGateFilter`) | — | — |
| Personalization setting | Stateful | `personalization`, MySQL | Until changed by Member; no expiry |
| Product-view records | Stateful | `personalization`, MySQL | 90 days, daily purge, Member deletion |
| "Just signed in" UI flag | Client-only, not credential | Browser `sessionStorage` | Set before post-sign-in navigation; removed when read |

- **Fact**: `AuthPage.tsx` email sign-in navigates without an event; Google redirect dispatches `mland:auth-bootstrap-complete`; `AuthProvider` does not distinguish interactive sign-in from session restore. Hence the flag (R6 last row).

## R7 — Migration

- **Fact**: Highest migration is `V213__custom_design_member_email_templates.sql`; `spring.flyway.out-of-order=true`.
- **Decision**: Take the next free number at implementation time after checking open branches; never reuse a number.

## R8 — Audit

- **Decision (Proposal)**: Own table `personalization_audit_events`, following the `LoyaltyAuditService.record(actor, action, object, safeDetail)` pattern (Fact). Records setting changes and history deletions with counts only, never product ids (FR-025).
- **TBD — Mland decision required**: audit retention period. Project baseline keeps business audit evidence 5 years for payments; no rule exists for this data. Until decided, audit rows are not purged.

## R9 — Best seller and new arrival definitions

- **Decision (Proposal)**: Best seller = quantity in retail order items whose order payment state is `PAID` in the last 90 days, the same paid filter FE-10 uses (Fact: `JdbcReportingTopSellerAdapter` filters `payment_state='PAID'`). Computed by JPQL aggregate inside `readyringsales` and exposed by its facade. New arrival = published, buyable products by `createdAt` desc, from FE-02 facade.

## R10 — Frontend reuse

- **Fact**: `PublicProductGrid` (exported by `features/product-management/index.js`) renders `PublicProduct` items and supports a `standalone` strip layout. Cart changes dispatch `RETAIL_CART_CHANGED`.
- **Decision**: Recommendation items carry the `PublicProduct` shape plus a reason, so the strip reuses `PublicProductGrid`. The strip reloads on `RETAIL_CART_CHANGED`.
