# Feature Specification: Personalized Product Recommendations

**Date created**: 2026-12-01
**Date updated**: 2026-12-14
**Author**: thinh
**Last updated by**: thinh

**Feature Branch**: `015-personalized-recommendations`

**Status**: Draft

**Input**: User description: "Phase 1 personalization for ready-ring sales: a 'For you' recommendation strip for Members based on their own cart, purchase history and product views; record product views on the product detail page; a personalization on/off switch and a 'delete viewing history' action in the Member profile page."

## Scope and source alignment

This feature adds system-decided recommendations to the Member retail journey. It is the
project's first capability where two Members opening the same page see different content
without choosing a filter. Existing filters and sorting remain unchanged.

| Item | Status | Source |
| --- | --- | --- |
| Feature owner and author | Stakeholder statement | thinh, in session 2026-12-01 |
| Product detail page may record Member product views (FE-02 surface) | Stakeholder statement, relayed by thinh | Đặng Thị Khương agreed, 2026-12-01 |
| Personalization switch and delete action placed in the Member profile page (FE-01 surface) | Stakeholder statement, relayed by thinh | Phan Sơn agreed, 2026-12-01 |
| Post-sign-in personalization prompt (FE-01 sign-in flow / FE-14 app shell surface) | Stakeholder statement, relayed by thinh | Phan Sơn and Hồ Hoàng Quốc agreed, 2026-12-01 |
| Design approver | Stakeholder statement | Hồ Hoàng Quốc named as Tech Lead approver; no `approval.md` exists yet |
| General Terms and Privacy Policy cover processing purposes | Known baseline | `spec-general.md` §Privacy notice and consent |
| No per-feature consent checkbox in V1 | Known baseline | Report 2 (summarized in `documents/PROJECT-STATUS.md`) |

The relayed agreements above must be confirmed by the named owners before implementation
handoff. They are not approval records.

### In scope

1. A "You may also like" recommendation strip on the Member cart page only (thinh 2026-12-01: not on the order list page; a home page strip was tried and removed the same day).
1a. The public product list (and the ready-ring carousel on the home page `/`, capped at 9–12 products) in the Member's "for you" order: with the default sort and no category filter, the Member's categories of interest come first (updated 2026-12-03 for the `/` redesign; originally added 2026-12-01 with Đặng Thị Khương's agreement).
2. Recording a Member's product views on the public product detail page.
3. A personalization switch and a "delete viewing history" action in the Member profile page.
3a. A personalization prompt shown right after a Member signs in, until the Member turns personalization on or declines.
4. A best-seller fallback when personalization is off or has no usable signal.
5. Automatic deletion of product-view records older than 90 days.

### Out of scope

- A separate "You may also like" recommendation strip with reason labels on the home page `/` (removed on 2026-12-01; note that `/` ready-ring carousel ordering by preferred categories is in scope under 1a as of 2026-12-03).
- A "You may also like" strip on the product detail page.
- "Recently viewed" strip.
- "People who viewed this also viewed" (item-to-item) recommendations.
- Wishlist, dwell-time measurement, search-keyword tracking, material-based scoring.
- Recommendations for Guests, including browser-only history.
- Any screen where Staff, Manager or Admin can see an individual Member's viewing history.
- Workshop package recommendations.
- Click-through analytics for recommendations.

## User Scenarios & Testing *(mandatory)*

### User Story 1 - See recommendations based on my own activity (Priority: P1)

A Member who has turned personalization on and has bought or added rings to the cart opens
the cart page. The system shows up to 8 products under "You may also like" (Vietnamese: "Có thể bạn cũng thích"). Each
product shows a reason label that names the activity behind it.

**Why this priority**: This is the visible proof of personalization. It uses only data the
Member already gave for purchasing, so it delivers value without the view-tracking story.

**Independent Test**: Seed two Members with personalization on and purchases in different categories. Open the cart
page as each Member. The two strips differ and each reason label names that Member's own
purchase or cart item.

**Acceptance Scenarios**:

1. **Given** Member A bought a product in category "Couple rings" 3 days ago, **When** A opens the cart page, **Then** the strip shows products from "Couple rings" first, with a reason label naming the bought product.
2. **Given** Member A and Member B have activity in different categories, **When** each opens the cart page, **Then** the first recommended product differs between them.
3. **Given** a product is in A's cart, **When** the strip is shown, **Then** that product does not appear in the strip, and products from its category may appear with a reason label naming the cart item.
4. **Given** A already bought product P, **When** the strip is shown, **Then** P does not appear in the strip.
5. **Given** A has no purchase, cart item or view in the last 90 days, **When** A opens the cart page, **Then** the strip shows best-selling products labelled "Best seller" (Vietnamese: "Bán chạy").

---

### User Story 2 - Product views improve my recommendations (Priority: P2)

A signed-in Member opens product detail pages. The system records which product was viewed
and when. Recent views add interest to that product's category in the strip.

**Why this priority**: Views show interest before purchase, which makes recommendations
useful for new buyers. It depends on Story 1 for display.

**Independent Test**: A Member with no purchases views three products from one category,
then opens the cart page. The strip leads with that category and the reason label names a
viewed product.

**Acceptance Scenarios**:

1. **Given** personalization is on, **When** a Member opens a product detail page, **Then** one view record is stored with the Member, the product and the time.
2. **Given** a Member reopens the same product within 30 minutes, **When** the page loads again, **Then** no additional view record is stored.
3. **Given** a Guest opens a product detail page, **When** the page loads, **Then** no view record is stored.
4. **Given** personalization is off for a Member, **When** that Member opens a product detail page, **Then** no view record is stored.
5. **Given** recording a view fails, **When** the Member opens a product detail page, **Then** the page still displays normally and no error is shown.

---

### User Story 3 - Control and delete my data (Priority: P2)

In the profile page, a Member sees a "Privacy" section with a personalization switch and a
"Delete viewing history" action. Turning personalization off stops recording and stops
personal recommendations. Deleting history removes all stored view records of that Member.

**Why this priority**: Recording views makes this control a legal obligation under the
Personal Data Protection Law 2025 (rights to withdraw consent and to request deletion).
It must ship together with Story 2.

**Independent Test**: A Member with view records deletes history, then opens the cart page.
The strip no longer uses views. A second Member turns personalization off; the strip shows
only best sellers and new views are not recorded.

**Acceptance Scenarios**:

1. **Given** a Member turns personalization off, **When** the Member opens the cart page, **Then** the strip shows best sellers only, with no reason label naming the Member's activity.
2. **Given** personalization is off, **When** the Member turns it on again, **Then** recording resumes from that moment and recommendations use the Member's remaining signals.
3. **Given** a Member has view records, **When** the Member confirms "Delete viewing history", **Then** all view records of that Member are permanently removed and a success message is shown.
4. **Given** the Member opens the delete action, **When** the confirmation dialog is shown, **Then** it states that only viewing history is deleted and that orders and cart are not affected.
5. **Given** a Member has no view records, **When** the Member deletes history, **Then** the action succeeds with the same success message.
6. **Given** Member A, **When** A deletes history or changes the switch, **Then** no other Member's data or setting changes.
7. **Given** a Member has never answered the personalization prompt, **When** the Member signs in successfully, **Then** a prompt dialog is shown over the page the Member lands on, explaining what is collected and why, with "Turn on" and "No, thanks" actions.
8. **Given** the prompt is shown, **When** the Member selects "Turn on", **Then** personalization becomes on, the dialog closes and the Member stays on the same page.
9. **Given** the prompt is shown, **When** the Member selects "No, thanks", **Then** personalization stays off, the dialog closes and it is not shown at later sign-ins.
10. **Given** the prompt is shown, **When** the Member closes it without choosing, **Then** personalization stays off and the prompt is shown again at the next sign-in.
11. **Given** a Member has already answered the prompt, **When** the Member signs in, **Then** no prompt is shown.
12. **Given** an account without the Member role signs in, **When** sign-in completes, **Then** no prompt is shown.

---

### Edge Cases

- A recommended product becomes unpublished or not buyable at any branch: it must not appear the next time the strip loads.
- Fewer than 8 eligible products exist: show the eligible ones; if none, hide the strip.
- All personally scored categories contain only products the Member already bought or has in cart: fill the strip with best sellers.
- Best-seller data is empty (no completed sales in the window): fill with the most recently published buyable products, labelled "New arrival" (Vietnamese: "Mới về").
- A viewed product is later deleted from the catalogue: its view records no longer contribute and are removed by normal expiry or deletion.
- The Member opens the same product in several tabs at once: at most one view record is kept within the 30-minute window.
- The Member deletes history while a strip is loading: the next load must not use deleted records.
- A Member account becomes inactive: no view is recorded for it and its records follow normal expiry.
- The recommendation service is unavailable: the cart page still works; the strip is hidden.
- Prices and availability shown in the strip must match the current catalogue values, not values at the time of the view.

## Requirements *(mandatory)*

### Functional Requirements

**Display**

- **FR-001**: System MUST show a "For you" strip with at most 8 products to an active Member on the Member cart page only (thinh 2026-12-01: removed from the order list page).
- **FR-002**: System MUST show only products that are published and buyable at one or more branches at the time the strip loads.
- **FR-003**: System MUST exclude products the Member already bought and products currently in the Member's cart, whatever the personalization state. "Already bought" covers every purchase with no time limit (the 90-day window of FR-007 applies to scoring only) (thinh, 2026-12-14, review).
- **FR-004**: Each recommended product MUST carry one reason label: "Similar to <product> you bought", "Similar to <product> in your cart", "Similar to <product> you viewed" (Vietnamese "Cùng loại với <product> bạn đã mua / trong giỏ của bạn / bạn đã xem"; wording changed by thinh 2026-12-01), "Best seller", or "New arrival".
- **FR-005**: Selecting a recommended product MUST open its existing product detail page.
- **FR-006**: The strip MUST NOT block or delay the main content of the page; when it cannot load, it MUST be hidden without an error message.

**Scoring**

- **FR-007**: System MUST compute an interest score per product category for each Member from signals in the last 90 days.
- **FR-008**: Signal weights MUST be: purchased item 5, item currently in cart 4, product view 1.
- **FR-009**: Newer signals MUST weigh more: a signal's weight is multiplied by e^(−age in days / 14), so a 14-day-old signal counts about 37% of a same-day signal.
- **FR-010**: System MUST fill the strip from the scored categories taking turns in rank order (round 1: the best product of each category from the highest score down; then round 2, and so on), so a strong category cannot take every slot (changed by thinh 2026-12-01 from "highest-scoring categories first"). Within a category, best-selling products come first, also when the category has more products than the newest ones read as candidates (thinh, 2026-12-14, review).
- **FR-011**: When personal signals fill fewer than 8 slots, System MUST fill the rest with best sellers, then with newest published buyable products.
- **FR-012**: "Best seller" MUST mean the highest total quantity sold in accepted retail orders during the last 90 days. A retail order cancelled after payment (FE-08 FR-08-078: carrier return, pickup not collected, Staff cancellation) is neither sold nor bought, for FR-003, FR-004 and FR-012 (thinh, 2026-12-14, review).

**View recording**

- **FR-013**: System MUST record a product view when an active Member with personalization on opens a product detail page.
- **FR-014**: A view record MUST contain only the Member, the product and the view time. It MUST NOT contain IP address, device, location or referrer.
- **FR-015**: System MUST store at most one view record per Member and product within 30 minutes.
- **FR-016**: Recording failure MUST NOT affect the product detail page.
- **FR-017**: System MUST NOT record views for Guests or for accounts without the Member role.

**Control and deletion**

- **FR-018**: The Member profile page MUST show a "Privacy" section with a personalization switch and a "Delete viewing history" action, each with a one-sentence explanation of its effect.
- **FR-019**: When personalization is off, System MUST stop recording views and MUST show only best sellers or new arrivals in the strip.
- **FR-020**: Personalization MUST be off for every Member until the Member turns it on, either in the personalization prompt or in the profile switch.
- **FR-020a**: While a Member has not answered the prompt, System MUST show the personalization prompt as a dialog immediately after each successful Member sign-in. The prompt MUST state the data used (purchases, cart items, product views), the purpose, the 90-day limit for views, and that the setting can be changed in the profile.
- **FR-020b**: "Turn on" MUST set personalization on; "No, thanks" MUST keep it off and stop the prompt from appearing again. Closing without a choice MUST keep it off and show the prompt again at the next sign-in. The dialog MUST NOT redirect the Member or cancel the page they signed in to.
- **FR-020c**: While personalization is off, System MUST NOT use the Member's purchases, cart or views for recommendations, and MUST NOT record views. The only exception is the FR-003 exclusion: purchases and cart items may be read to leave those products out, never as a scoring signal or a reason label (thinh, 2026-12-14, review).
- **FR-021**: "Delete viewing history" MUST ask for confirmation, then permanently delete every view record of that Member, and MUST NOT change orders, cart or the switch state.
- **FR-022**: A Member MUST be able to change the switch and delete history only for their own account; the server MUST enforce this.
- **FR-023**: System MUST automatically delete view records older than 90 days at least once per day.
- **FR-024**: System MUST NOT expose an individual Member's view records on any Staff, Manager or Admin screen or API.
- **FR-025**: System MUST keep an audit entry for each switch change and each history deletion, containing the Member, the action and the time, without listing viewed products.
- **FR-026** (2026-12-01): Withdrawn the same day at thinh's request: no recommendation strip on the home page.
- **FR-027** (2026-12-01): System MUST expose the Member's scored categories (FR-007–FR-009), highest first, at most 20, and the best sellers of those categories (FR-012 quantity, highest first, at most 50); empty when personalization is not on, without reading purchases, cart or views (FR-020c).
- **FR-028** (2026-12-01): The public product list MUST accept an optional ordered list of preferred category IDs (at most 20). With the default sort, products of those categories MUST come first in that order; inside each of them the listed best sellers (optional ordered product IDs, at most 50) MUST come first in their order, then the rest by name; every other product follows in the default name order; an explicit sort MUST ignore it; unknown IDs MUST be ignored. For a signed-in Member with no sort and no category filter, the client MUST send the FR-027 categories and best sellers, with no note about the order on the page (thinh 2026-12-01); Guests and failures keep the normal order.
- **FR-029** (2026-12-01): The "ready rings" section of the home page MUST use the FR-028 order for a signed-in Member with FR-027 categories (default sort, categories and best sellers sent); everyone else keeps the newest rings. It MUST load once, after the FR-027 answer.

### Key Entities *(include if feature involves data)*

- **Product view record**: one Member viewed one product at one time. Expires after 90 days. Owned by this feature.
- **Personalization setting**: per Member: not answered, on, or off, with the time of the last change. Owned by this feature.
- **Interest signal**: a derived input from a purchase, a cart item or a view record; not stored separately.
- **Recommendation**: a derived list of up to 8 products with reason labels; computed on request, not stored as a business record.
- **Product, category, cart item, retail order**: existing records owned by FE-02 and FE-08; read only.

## Success Criteria *(mandatory)*

### Measurable Outcomes

- **SC-001**: In a demo with two seeded Members whose activity is in different categories, the first recommended product differs on both pages in 100% of runs.
- **SC-002**: Every product in the strip has a reason label that matches the Member's actual activity or the fallback rule, in 100% of checked cases.
- **SC-003**: No unpublished, unbuyable, already-bought or in-cart product appears in the strip in any acceptance test.
- **SC-004**: After "Delete viewing history", zero view records remain for that Member, verified within the same session.
- **SC-005**: With personalization off, zero new view records are stored across 20 product page visits.
- **SC-006**: The cart page shows its main content at the same time with or without the strip; strip failure never shows an error to the Member.
- **SC-007**: No view record older than 90 days exists 24 hours after it expires.
- **SC-008**: A Member who has not selected "Turn on" has zero view records and never sees a reason label naming their own activity.

## Assumptions

- The recommendation unit is a product, not a variant; the strip links to the existing product page where the Member chooses variant and branch.
- Category is the only interest dimension in Phase 1, because products have a category but no material attribute.
- The 90-day window and the 14-day decay come from the proposal discussed on 2026-12-01; they are tunable in planning without changing behavior described here.
- The Privacy Policy text must add "personalized product recommendations" as a processing purpose before go-live. Writing that text is outside this feature.
- The prompt asks for an explicit, per-purpose choice. This differs from the Report 2 baseline of no per-feature consent checkbox; the Tech Lead must confirm this deviation in `approval.md`.
- The prompt appears after an interactive sign-in only. A Member whose session was already active when this feature ships sees it at their next sign-in; until then personalization stays off.
- The prompt touches the FE-01 sign-in flow or the FE-14 app shell; planning chooses where it mounts after the owners agree.
- Turning personalization off does not delete existing view records; the Member can delete them with the separate action, and expiry still applies.
- Staff, Manager and Admin accounts that also hold the Member role are treated as Members on Member pages.
- The post-checkout confirmation view is not a placement in Phase 1, because FE-08 has no separate confirmation route; planning may add it if one exists.
- Sale and category data are read through FE-02 and FE-08 public boundaries; this feature does not read their tables directly (constitution, principle I).
