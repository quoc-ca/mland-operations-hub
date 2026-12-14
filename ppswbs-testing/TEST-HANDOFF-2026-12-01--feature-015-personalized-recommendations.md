# Test Handoff — Feature-015 Personalized Product Recommendations

Date created: 2026-12-01  
Date updated: 2026-12-01  
Author: thinh  
Last updated by: thinh

This is a test plan only. No scenario is evidence of execution until it has a
browsermcp or automated execution block with screenshots/logs.

Source of truth: `ppswbs-spec/features/015-personalized-recommendations/spec.md` (US1–US3, FR-001–FR-025,
SC-001–SC-008). Developer evidence (unit, MySQL IT, Vitest, build):
`ppswbs-spec/features/015-personalized-recommendations/test-results/phase4-verification.md` to
`phase7-verification.md`.

## What the feature does (black-box charter)

- An ACTIVE Member gets a "Có thể bạn cũng thích" / "You may also like" strip of at most 8 products on the cart page (not on the
  "My orders" page). Each product has one reason line: bought, in cart, viewed (naming the Member's own product),
  "Bán chạy" / "Best seller" or "Mới về" / "New arrival".
- Personalization is off until the Member turns it on: a dialog right after each sign-in while unanswered, or the
  "Quyền riêng tư" / "Privacy" section of the profile. Off means: no view is recorded and the strip shows only best
  sellers / new arrivals.
- A Member with personalization on has product detail page views recorded (at most one per product per 30 minutes,
  kept 90 days). The profile can delete the whole viewing history.

## Data to prepare (QA fixture, no credentials in this file)

- Member A, Member B: ACTIVE MEMBER accounts that have never answered the dialog (fresh accounts are simplest).
- One STAFF account; a Guest browser.
- Catalogue: two categories with at least 4 published, buyable products each; one unpublished product in category 1.
- Member A has a PAID order of a category-1 product; Member B has a PAID order of a category-2 product.

## Scenarios

| ID | Actor | Scenario | Expected result | Trace |
|---|---|---|---|---|
| E2E-015-001 | Member A (unanswered) | Sign in with email/password | Dialog "Gợi ý dành riêng cho bạn" over the landing page, states data used (orders, cart, views), purpose, 90-day limit, where to change; "Bật" and "Không, cảm ơn" | US3-7, FR-020a |
| E2E-015-002 | Member A | Choose "Bật" | Dialog closes, same page, no redirect. Sign out and in again: no dialog | US3-8, FR-020b |
| E2E-015-003 | Member B (unanswered) | Choose "Không, cảm ơn"; open cart | Only "Bán chạy" / "Mới về" reasons. Next sign-in: no dialog | US3-9, US3-1, FR-019 |
| E2E-015-004 | Fresh Member | Close the dialog with × or Esc; sign out and in | Dialog shown again | FR-020b |
| E2E-015-005 | Unanswered Member, signed in | Reload the browser | No dialog (only an interactive sign-in shows it) | FR-020a |
| E2E-015-006 | Member A (on) | Open cart page | First products are from category 1 with "Cùng loại với … bạn đã mua" naming A's product; the bought product and the unpublished product are absent; at most 8 cards; each card opens its product page | US1-1, US1-4, FR-001–005, SC-003 |
| E2E-015-007 | Member A and Member B (both on) | Compare the first recommended product | Different for A and B on the cart page | US1-2, SC-001 |
| E2E-015-008 | Member A (on) | Add a category-2 product to the cart; look at the strip on the cart page | The cart product is not in the strip; category-2 products may appear with "Cùng loại với … trong giỏ của bạn" | US1-3, SC-003 |
| E2E-015-009 | Member B (on) | Open three category-1 product pages, then the cart | Category-1 products with "Cùng loại với … bạn đã xem" | US2-1, FR-013 |
| E2E-015-010 | Member B (on) | Reopen one of those products within 30 minutes | No additional view record (DB check by QA fixture or support query) | US2-2, FR-015 |
| E2E-015-011 | Guest; STAFF | Open product pages | No view record for them; no dialog, no strip, no privacy section | US2-3, FR-017 |
| E2E-015-012 | Member (on) | Profile → Quyền riêng tư → switch off; open 20 product pages; open cart | Zero new view records; strip shows fallback reasons only | US3-1, SC-005, SC-008 |
| E2E-015-013 | Member (off) | Switch on again; open a product page | Recording resumes from that moment | US3-2 |
| E2E-015-014 | Member with views | "Xóa lịch sử xem hàng" | Confirmation states only viewing history is deleted, orders and cart unaffected; after confirming "Đã xóa lịch sử xem hàng"; zero view records; strip no longer cites viewed products; orders, cart and switch unchanged | US3-3, US3-4, SC-004 |
| E2E-015-015 | Member without views | Delete history | Same success message | US3-5 |
| E2E-015-016 | Member A, Member B | A deletes history and switches off | B's records and setting unchanged | US3-6, FR-022 |
| E2E-015-017 | Member | Block the recommendations call (DevTools) and the view call | Cart and product pages render normally; strip hidden; no error message | FR-006, FR-016, SC-006 |
| E2E-015-018 | Member | Recommended product becomes unpublished or unbuyable; reload cart | It is gone from the strip | FR-002, edge case |
| E2E-015-021 | Member A (on, bought in category 1) | Open `/products` with no sort and no category | First products are from category 1, best sellers of category 1 first, then the rest of category 1 by name (no note); total count unchanged | FR-027, FR-028 |
| E2E-015-022 | Member A (on) | Choose a sort (price) or a category filter on `/products` | Order is the chosen sort only | FR-028 |
| E2E-015-023 | Member (off) and Guest | Open `/products` | Normal name order | FR-027, FR-028 |
| E2E-015-024 | Member A (on) vs Guest | Open the home page, section "Nhẫn có sẵn" | Member A: rings of category 1 first (best sellers first); Guest: newest rings | FR-029 |

SC-007 (no view older than 90 days after the daily purge) is covered by the automated MySQL IT
`ProductViewMySqlIT` (91-day row removed, 89-day row kept). The schedule (03:15 daily) can be checked only on a
long-running environment.

## Known limitation at handoff

- The reason line uses an optional `caption` prop added to FE-02's `PublicProductGrid` on 2026-12-01 (owner
  Khương to review). If that change is reverted, E2E-015-003, 006, 008, 009, 012, 014 cannot pass their reason checks.
- The strip heading is "Có thể bạn cũng thích" / "You may also like" (changed by thinh from "Dành cho bạn").

## Execution requirements

- E2E v2 case (`format_version: 2`) created with `$e2e-test-specify`, black-box from spec.md; screenshots for 001,
  006, 012, 014 at least.
- DB checks (010, 012, 014, 016) use a read-only query on `member_product_views` / `member_personalization_settings`
  of the test database; no secret in the case file.
