# Data Model: Personalized Product Recommendations

**Date created**: 2026-12-01
**Date updated**: 2026-12-01
**Author**: thinh
**Last updated by**: thinh

All tables are owned by module `personalization`. `member_account_id` is the canonical account id
from `accountmanagement` (`CurrentAccountActor.accountId`). No foreign key crosses module
boundaries; ids of other modules are stored as plain values and checked through facades.

## member_personalization_settings

| Column | Type | Null | Rule |
| --- | --- | --- | --- |
| member_account_id | BIGINT | no | Primary key |
| state | VARCHAR(16) | no | `ON` or `OFF` (absence of a row means `NOT_ANSWERED`) |
| changed_at | DATETIME(6) | no | UTC time of last change |
| version | BIGINT | no | Optimistic version, also the row locked for per-Member serialization (R5) |

State transitions:

| From | To | Trigger | Allowed |
| --- | --- | --- | --- |
| NOT_ANSWERED (no row) | ON | Prompt "Turn on" or profile switch | Yes |
| NOT_ANSWERED (no row) | OFF | Prompt "No, thanks" or profile switch | Yes |
| ON | OFF / OFF | ON | Profile switch | Yes |
| ON / OFF | NOT_ANSWERED | — | No (no endpoint returns a Member to unanswered) |

## member_product_views

| Column | Type | Null | Rule |
| --- | --- | --- | --- |
| id | BIGINT AUTO_INCREMENT | no | Primary key |
| member_account_id | BIGINT | no | Owner |
| product_id | BIGINT | no | FE-02 product id; validated as published via facade before insert |
| viewed_at | DATETIME(6) | no | UTC |

Indexes: `(member_account_id, viewed_at)` for scoring and deletion; `(member_account_id, product_id, viewed_at)` for the 30-minute check; `(viewed_at)` for the purge job.

Invariants:
- A row exists only while the owner's state was `ON` at insert time (FR-013, FR-019).
- At most one row per Member and product within any 30 minutes (FR-015, R5).
- No row older than 90 days survives a daily purge (FR-023).
- No IP, device, location or referrer column (FR-014).

## personalization_audit_events

| Column | Type | Null | Rule |
| --- | --- | --- | --- |
| id | BIGINT AUTO_INCREMENT | no | Primary key |
| member_account_id | BIGINT | no | Actor and subject (always the same Member) |
| action | VARCHAR(32) | no | `SETTING_CHANGED`, `VIEW_HISTORY_DELETED` |
| from_state | VARCHAR(16) | yes | For `SETTING_CHANGED`: `NOT_ANSWERED`, `ON`, `OFF` |
| to_state | VARCHAR(16) | yes | For `SETTING_CHANGED` |
| deleted_count | INT | yes | For `VIEW_HISTORY_DELETED` |
| correlation_id | VARCHAR(64) | yes | From `CorrelationIdFilter` |
| occurred_at | DATETIME(6) | no | UTC |

No product id is stored (FR-025). Retention: TBD (research R8).

## Derived, not stored

- **Interest signal**: `(categoryId, sourceProductId, kind ∈ {PURCHASE, CART, VIEW}, at)` built from facade reads and view rows.
- **Recommendation**: `(PublicProduct, reason {code ∈ PURCHASED, IN_CART, VIEWED, BEST_SELLER, NEW_ARRIVAL; sourceProductId?; sourceProductName?})`, at most 8.

## Read-only data from other modules (via facades)

| Data | Owner | Facade method |
| --- | --- | --- |
| variant → product, product → category, published/buyable products by category, newest buyable products, `PublicProduct` card | FE-02 | see [contracts/facade-extensions.md](contracts/facade-extensions.md) |
| Member paid order lines since a time, current cart lines, best-selling variants | FE-08 | `MemberRetailSignalFacade` |
