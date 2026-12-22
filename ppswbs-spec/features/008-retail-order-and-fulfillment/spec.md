# Feature Specification: Retail Order and Fulfillment

**Feature Branch**: `008-retail-order-and-fulfillment`

**Created**: 2026-10-22

**Status**: Draft

**Input**: User description: "Start the specification for FE-08, covering retail sales and order fulfillment, including the handoff from FE-02 product data to the Member purchase journey."

**Selected decisions for this draft**: automatic GHTK shipment creation after
verified payment; GHTK shipping fee included in checkout; prepaid delivery with
no COD; retry after provider failure; webhook-first status synchronization with
status-API fallback; contract-first development with a mock provider until real
credentials are available.

**Delivery redesign (Session 2026-12-09, after the defense committee's
feedback)**: delivery inside the branch's inner-city wards is made by the shop's
own Staff for a flat 30,000 VND, at most three attempts, each agreed with the
customer first; other addresses go to GHTK (real GHTK orders, Session 2026-12-12), and
out-of-zone branch orders over 20,000,000 VND are pickup only. Delivery is
prepaid, the customer inspects the goods with the shipper (đồng kiểm) before
signing, and nothing is returned after sign-off. Failed deliveries, GHTK returns
and uncollected pickups cancel the order and create a refund request that a
Manager settles by hand in the VNPay merchant portal. The "Nhanh" label is
dropped. See Session 2026-12-09 and FR-08-053 to FR-08-078.

## Scope and source alignment

This feature specifies the Member retail purchase journey and the shop-side
fulfillment journey for ready-to-sell products. It covers the FE-08 use cases
from product selection through cart management, fulfilment selection, shipping
fee quotation, checkout, full payment, order review, pickup, and GHTK shipment
handoff.

The current project business baseline supplies the existing retail rules for
this draft. GHTK API-based quotation, shipment creation, and status tracking
are in scope for FE-08 (V1 calls GHTK only for the delivery-fee quotation; creating
shipments and tracking them by API are deferred, see Session 2026-11-25); the existing
baseline inventories must be synchronized with this decision before implementation:

- Retail checkout is available to authenticated active Members only.
- Before browsing or selecting products for purchase, the Member selects an
  active processing branch. Catalogue availability and purchase eligibility are
  evaluated in that branch context. Each product added to the cart records the
  branch selected at that time; changing the selected branch does not rewrite
  existing cart lines, and newly added products use the newly selected branch.
- At checkout, cart lines are grouped by their recorded branch as separate
  branch orders, similar to separate shops in a marketplace. Each branch order
  has its own fulfilment choice, shipping information, preparation state, and
  carrier status, while the Member may review the grouped checkout together.
- The Member chooses a payment method for the grouped checkout: one VNPay
  payment for the combined total, or, only when every branch order is store
  pickup, cash at each branch counter when the goods are collected. The
  checkout summary MUST show each branch order's item subtotal and GHTK
  shipping fee separately, followed by the combined payable total.
- Like a marketplace cart, the Member ticks the cart lines to buy, either one
  line at a time, all lines of a branch, or every line. Only the ticked lines
  are revalidated and become the grouped checkout; unticked lines stay in the
  cart unchanged and are not priced, held, or removed by that checkout. The
  complete set of branch orders for the ticked lines is accepted together or
  not at all.
- A verified full VNPay payment, or a full cash collection confirmed by
  authorized Staff of the branch, is required before a branch order's sale is
  completed, except for an approved checkout whose payable total is zero.
- The Member chooses store pickup or delivery during checkout. For delivery the
  system decides from the recipient's ward who delivers: the shop's own Staff
  inside the branch's inner-city wards (`SHOP_DELIVERY`), otherwise GHTK
  (Session 2026-12-09). Recipient data is required before the delivery fee
  and payment are accepted.
- After verified full payment, the system creates the GHTK shipment through the
  provider API, stores the returned tracking identifiers, receives status
  webhooks, and uses status retrieval as a fallback. *(Deferred beyond V1,
  Session 2026-11-25: V1 records the shipment in the platform and the simulated
  GHTK partner portal records its steps. Lifted by Session 2026-12-11 and, for
  every retail GHTK order, by Session 2026-12-12: the order is created at GHTK
  and its steps come from GHTK.)*
- Delivery status is visible to the Member. *(Session 2026-12-09 replaces "no
  delivery-failure resolution, cancellation or refund workflows": FE-08 now
  counts failed attempts, cancels the order after three failures, a GHTK return
  or an uncollected pickup, and records a refund that a Manager makes by hand in
  the VNPay merchant portal. Returns after the customer signed for the goods
  stay out of scope.)*

The feature consumes product/catalogue data from FE-02, promotion and loyalty
eligibility from FE-06 and payment capability from the shared payment domain;
it sends no email or SMS (Session 2026-12-09). It does not
own catalogue maintenance, promotion policy administration, payment-provider
configuration, accounting, or executive reporting in FE-10.

### FE-02 to FE-08 ownership boundary

- FE-02 owns the published product catalogue, product and variant identity,
  configuration eligibility, displayed price inputs, and availability inputs.
  For FE-08 V1 GHTK quotation, FE-08 owns the fixed chargeable-weight rule
  defined below; FE-02 does not need to supply per-variant weight or dimensions.
- FE-08 owns the Member purchase command and all purchase-side state: adding a
  configured variant to the Member's cart, editing the cart, checkout, payment,
  order history, order details, and retail fulfilment.
- A Product Details page may present an **Add to Cart** action, but the action
  belongs to the FE-08 purchase journey and MUST use the FE-02 catalogue data
  only as an eligibility and pricing source.
- Public browsing or viewing product details MUST NOT create a cart, order,
  payment attempt, stock hold, or sold-quantity deduction. Those effects begin
  only when an authenticated Member submits a valid FE-08 purchase action.
- FE-08 MUST revalidate the current FE-02 product and variant data before
  checkout and MUST freeze the accepted product facts in the retail order so
  later catalogue changes do not rewrite an accepted purchase.

## Clarifications

### Session 2026-10-22

- Q: Should an unpaid retail checkout hold expire after 15 minutes from checkout acceptance, releasing held quantities and benefits when no valid full payment is confirmed? → A: Yes. The system automatically expires the hold after a maximum of 15 minutes, releases the held quantities and benefits, and sends late payment evidence to manual operational review instead of reopening the expired hold automatically. *(The VNPay hold is 10 minutes since Session 2026-11-22.)*
- Q: How is chargeable weight calculated for a ready-ring GHTK quote? → A: FE-08 uses a fixed estimate of 50 grams for every ordered ring, including its packaging. For each branch parcel, chargeable weight equals the sum of ordered ring quantities in that branch multiplied by 50 grams. This V1 rule does not require per-product weight or dimensions from FE-02 and does not accept a Staff override.
- Q: When GHTK returns multiple fee components, which components should be included in the Member's payable checkout total? → A: Include the delivery fee and only mandatory surcharges explicitly approved by Mland; do not automatically include GHTK insurance fees.
- Q: If VNPay confirms payment but GHTK shipment creation fails, how should the system handle the paid order? → A: Preserve the paid Mland order in a shipment-pending state, notify or surface the exception to Staff, and retry safely with the same partner order identifier; do not create a duplicate shipment or automatically refund the Member.
- Q: When a Member views a GHTK order, how much tracking information should be displayed? → A: Display only the latest normalized carrier status, the latest update time, and the provider-supplied estimated delivery date when available; do not expose the raw provider event history.

### Session 2026-10-23

- Q: Which feature owns purchase actions shown after a Member browses the FE-02
  catalogue? → A: FE-02 owns catalogue data and public browsing; FE-08 owns
  Add to Cart, cart management, checkout, payment, retail order history and
  details, and fulfilment. A Product Details page may invoke the FE-08 purchase
  action, but browsing alone creates no purchase-side state.
- Q: Is GHTK API integration allowed as part of the first FE-08 release? → A:
  Yes. GHTK API quotation, shipment creation, and status tracking are in scope;
  development uses a mock provider until real GHTK Partner credentials and
  access are available.
- Q: Who may process a retail order and hand it over within a branch? → A:
  Staff may process orders only within the assigned branch; a Manager may
  process orders only within an explicitly delegated branch and action scope.
  Staff or Managers from another branch must be denied access and operations.
- Q: When does the Member choose the processing branch? → A: The Member
  chooses an active processing branch before browsing or selecting products.
  Each cart line records the branch selected when that product was added. If the
  Member later changes branch, existing cart lines keep their original branch,
  while newly added products use the newly selected branch.
- Q: How should a cart containing products from multiple branches behave at
  checkout? → A: The cart behaves like a marketplace cart with multiple shops.
  The system groups cart lines by branch and creates a separate branch order for
  each group. Each branch order has its own fulfilment and carrier lifecycle,
  while the Member can review the grouped checkout together.
- Q: How should a Member pay for branch orders from one grouped checkout? →
  A: The Member makes one VNPay payment for the combined total. The checkout
  clearly shows each branch order's item subtotal and its own GHTK shipping fee
  separately, then shows the combined payable total. A verified result applies
  to all branch orders in that grouped checkout exactly once.

### Session 2026-10-24

- Q: Does FE-08 own the complete retail promotion and loyalty lifecycle through
  the FE-06 named interface? → A: Yes. FE-08 obtains benefit previews from
  trusted server-priced facts, calls `reserveAcceptedTransaction` through
  `loyaltypromotion::facade` in the same source transaction that creates the
  grouped checkout and all holds, settles benefits and grants earned points
  once after verified full payment or approved zero-total acceptance, and
  releases held benefits plus marks pending earn ineligible only after an
  authoritative unpaid payment failure or expiry. Ambiguous or conflicting payment evidence
  remains unresolved for reconciliation and does not release, consume, grant,
  or extend benefits.
- Q: When does FE-08 persist GHTK recipient data used to obtain a shipping
  quote? → A: The validated recipient draft remains only in the current
  checkout session while the Member requests or refreshes a quote. FE-08
  persists the immutable recipient snapshot only when the Member accepts the
  complete grouped checkout; it creates neither a server-side checkout draft
  nor a draft order merely to obtain a quote.
- Q: Can a Member change fulfilment after accepting checkout? → A: No. The
  accepted checkout freezes each branch's fulfilment method, recipient snapshot,
  and shipping fee. If an unpaid checkout needs a different fulfilment choice,
  the Member cancels that checkout and creates a new checkout, which obtains a
  new quote before acceptance.
- Q: Which feature owns the product-list API consumed by the retail journey?
  → A: FE-02 owns catalogue endpoints and authoritative product, variant, price,
  stock, and shipping facts. FE-08 owns cart and checkout commands and consumes
  only FE-02-validated facts; it does not publish a competing product-list API.
- Q: When may a Member cancel an accepted unpaid checkout? → A: The Member may
  cancel only before FE-08 initiates payment with VNPay. Cancellation immediately
  releases inventory and held benefits and restores the cart; once payment has
  been initiated, the checkout cannot be self-cancelled because provider payment
  evidence may still arrive and must be reconciled safely. *(Superseded by
  Session 2026-11-18: an unpaid VNPay checkout can also be cancelled after the
  Member opened VNPay; see FR-08-039.)*
- Q: What if the cart is full or its variant quantity limit prevents restoring
  every cancelled item? → A: Complete the cancellation and release the holds,
  restore only what fits without removing existing cart items, and report the
  unrestored quantity to the Member. Repeated cancellation returns the saved result.
- Q: How is an approved zero-total grouped checkout completed? → A: FE-08 does
  not initiate VNPay. It records one idempotent internal zero-total acceptance,
  settles the reserved benefits, grants any eligible earned points, and proceeds
  to fulfilment using the same safeguards as a verified paid checkout.
- Q: Does FE-08 officially replace Report 3's manual-only GHTK rule with
  automatic GHTK API integration in the first release? → A: Yes. Automatic
  GHTK fee quotation, shipment creation, webhook/status synchronization and
  Member tracking are official V1 FE-08 scope. Development and automated tests
  use a mock provider until approved GHTK Partner access is available; Report 3
  must be synchronized with this decision.
- Q: If production does not have approved GHTK Partner access or the GHTK
  integration is disabled, which fulfilment choices remain available? → A: The
  system displays a safe notice asking the Member to contact Staff for support,
  disables GHTK selection, and continues to offer store pickup. It does not use
  mock GHTK responses or silently create a manual carrier workflow in production.
- Q: In a multi-branch checkout, what happens when GHTK is unavailable for only
  one branch? → A: Only the affected branch loses its GHTK option and requires
  the Member to select store pickup; other eligible branches may continue with
  GHTK. The system recalculates the grouped total and requires the Member to
  confirm it again without silently changing fulfilment or removing items.
- Q: If a GHTK quote expires or changes before the Member starts payment, how
  is the new total handled? → A: The system obtains a new quote, displays the
  fee difference and recalculated grouped total, and requires the Member to
  confirm the complete checkout again before creating a payment attempt. It
  does not silently update the payable amount or redirect to VNPay.
- Q: If GHTK fails or times out while the Member requests a shipping quote,
  what checkout data and recovery actions remain available? → A: The system
  preserves the cart and recipient draft within the current checkout session,
  creates no payment attempt, and lets the Member retry the quote or explicitly
  change only the affected branch to pickup.

### Session 2026-11-12

- Q: Must the Member buy the whole cart at once? → A: No. The cart works like a
  marketplace cart: each line, each branch group, and the whole cart have a
  tick box, and every sellable line is ticked by default. Checkout, benefit
  preview, shipping quotes, holds, and the accepted branch orders cover only
  the ticked lines. Unticked lines stay in the cart with their quantities.
  After acceptance, only the purchased lines leave the cart; if the checkout is
  later released or cancelled, those lines are restored as before.
- Q: What if the ticked lines change between preview and acceptance? → A: The
  checkout is rejected as stale whenever a ticked line is removed or its
  quantity changes, or the cart version changes, and the Member reviews a new
  preview. Lines that cannot be sold are shown but cannot be ticked.
- Q: VNPay rejects payments under 5,000 VND. How can a Member pay a small
  amount? → A: (Approved by the lecturer, 2026-11-12.) A checkout whose branch
  orders are all store pickup may be paid in cash at each branch counter when
  the goods are collected. Cash has no minimum; the 5,000 VND floor applies
  only to VNPay. A checkout with any GHTK branch order is paid by VNPay only;
  GHTK cash-on-delivery is not offered.
- Q: How long are goods held for a cash order? → A: Each cash branch order is
  accepted immediately and held for 3 days (72 hours) from acceptance. If it
  is not paid and collected by then, it is cancelled automatically and its
  goods and benefits are released.
- Q: Can a multi-branch checkout use cash? → A: Yes. Each branch order is paid
  and confirmed separately at its own counter. The discount is allocated per
  branch order; when a branch order is cash-confirmed, its share of the
  benefits is settled and its earned points are granted.
- Q: What happens to the voucher and points if one branch order is never
  collected? → A: That branch order is cancelled and the points used for its
  share are returned. (Revised 2026-11-13 with FE-06, D-011.) The voucher counts
  as used as soon as a branch order that carries a share of the voucher
  discount is paid, and it is returned once every branch order carrying a
  share ended unpaid (cancelled or expired), even if a branch order without a
  share was paid. When no branch order carries a voucher share, every branch
  order counts as carrying it.
- Q: Can the Member cancel a cash order? → A: Yes, any branch order that Staff
  has not yet confirmed as paid, with the same release rules as expiry.
- Q: How is cash recorded? → A: Staff of the branch confirm the exact payable
  amount in full (no partial payment), recording the amount received and the
  change returned. Managers see confirmed retail cash per branch and Vietnam
  calendar day. Counting the cash drawer and closing the day belong to a
  future branch cash book shared with workshop (003.3 FR-036) and are out of
  FE-08 V1 scope.
- Q: Which recipient address does checkout use? → A: The Member's saved
  addresses (account address book), marketplace style. Opening checkout shows
  the default saved address (or the first one when none is default); a
  "Change" action lists every saved address to pick another. The Member can
  add a new address or update one in a form inside checkout without leaving
  the page; a newly added address is saved to the address book and selected
  at once. Changing the address re-quotes the GHTK fee of every GHTK branch
  automatically. The chosen address is copied into the order's
  recipient snapshot only at acceptance.
- Q: Must the Member press "recalculate" and tick "I have reviewed the total"?
  → A: No. Checkout recalculates the complete total automatically whenever
  the selected lines, address, fulfilment, shipping fee, benefit, points, or
  payment method change, and shows the new total. Any change still
  invalidates the previous preview; "Place order" is enabled only while the
  displayed total belongs to the latest preview, and pressing it is the
  Member's acceptance of that displayed total.
- Q: How are GHTK fee validity and benefit lines shown at checkout? → A:
  Marketplace style: the GHTK option shows "Nhanh" and its fee, without the
  quote expiry time or a manual "refresh fee" link. Voucher, points, and
  shipping lines appear in the payment details only when they are non-zero.
  When "Place order" is pressed after a fee or preview has expired, checkout
  re-quotes quietly; if the fee or total is unchanged the order is placed,
  otherwise a short notice (about 3 seconds) states the old and new fee or
  the new total, and the Member presses "Place order" again (FR-08-033).
  *(Session 2026-12-09: the "Nhanh" label is dropped; the delivery option shows
  "Shop giao nội thành" or "Giao qua GHTK" and its fee.)*
- Q: How are vouchers chosen in the cart and at checkout? → A: Marketplace
  style. The cart applies by itself the saved voucher with the largest
  estimated saving among those usable for the ticked lines (active, minimum
  reached, not refused by FE-06) and shows each ticked line's price after its
  proportional share of that discount, marked "Đã áp dụng mã giảm giá". The
  Member may pick another voucher or none; the choice, and the points switch,
  carry over to checkout. The voucher sheet lists usable vouchers first with a
  radio and marks the best one; vouchers that cannot apply are dimmed below
  with the reason; a choice takes effect only after "Đồng ý". A voucher FE-06
  refuses is removed with a short notice instead of an error box. FE-06 still
  calculates the binding discount at checkout.
- Q: How is one checkout's discount split between its branch orders? → A: In
  proportion, not all on the first branch. When the quote is previewed, the
  voucher discount is spread only over the branch orders holding the lines the
  voucher discounts (FE-06 eligible lines), in proportion to those lines'
  amounts; the points discount is spread over all branch orders in proportion
  to each one's amount after the voucher. Shares are floored and the rounding
  remainder goes to the largest branch, so they add up to the checkout total
  and no branch is discounted below zero. This share is each branch order's
  discount and therefore its cash amount at the counter.
- Q: How are the Member's orders organised? → A: Like a marketplace "My
  purchases" page, one card per branch order, grouped into tabs with counts:
  All, Awaiting payment (VNPay not yet paid), Awaiting store pickup (pickup
  orders not yet collected, paid by VNPay or awaiting counter cash), Shipping
  (paid GHTK orders not yet delivered, with the shipment step shown on the
  card), Completed (collected or delivered), and Cancelled (cancelled or
  expired). There is no return/refund tab because returns are out of scope.
- Q: How are the Staff's retail tasks organised? → A: One "Branch retail
  orders" page for the actor's branches, replacing the separate pickup-desk
  and shipment pages (their old addresses open the matching tab). Tabs follow
  the day's work with counts: Awaiting counter cash (soonest hold deadline
  first, highlighted when under 24 hours), Awaiting customer collection,
  To hand to GHTK, Shipping, and History (collected or delivered). A summary
  shows today's confirmed cash, orders whose hold expires within 24 hours, and
  open tasks. Each card offers only the one action of its tab.

### Session 2026-10-25

- Q: When must a benefit preview be recalculated and accepted again? → A: FE-08
  invalidates the prior preview/acceptance when the cart, selected benefit,
  fulfilment choice, or shipping quote and fee changes. The Member must review
  the recalculated complete total and accept it again before checkout.
- Q: How are stock and FE-06 benefits reserved at checkout acceptance? → A:
  `reserveAcceptedTransaction` is mandatory in the same source transaction as
  grouped checkout creation, inventory holds, and immutable snapshots. Any
  required failure rolls back the complete acceptance.
- Q: What happens after payment succeeds? → A: After the backend verifies a
  full VNPay payment, FE-08 settles the held benefit and then asks FE-06 to
  grant earned points exactly once under FE-06 policy. Shipping is excluded
  from the promotion and point-earning base.
- Q: What happens after an authoritative unpaid payment failure or expiry? →
  A: FE-08 releases the complete inventory/benefit hold bundle, marks pending
  point earning ineligible, and restores the source cart. Ambiguous or late
  payment evidence remains in reconciliation and does not release holds.
- Q: When may a Member cancel? → A: Only in `ACCEPTED_UNPAID`, before FE-08
  persists VNPay initiation. Once `PAYMENT_INITIATED`, self-cancellation is
  rejected and provider payment evidence is reconciled. *(Superseded by Session
  2026-11-18; see FR-08-039.)*

## Actors and permissions

| Actor | Permission |
| --- | --- |
| Member | Select an active processing branch before browsing products, add eligible configured variants to the Member's own cart, edit the cart, choose fulfilment, review shipping fees, checkout, pay, and view only the Member's own orders and permitted shipment status. |
| Staff | Review and process paid retail orders within the assigned branch, prepare orders, confirm a counter cash collection for a pickup order of the assigned branch, record customer pickup, and complete the physical GHTK handoff when authorized. Since Session 2026-12-09 a Staff member of the branch also takes an inner-city delivery as its shipper ("Nhận giao") and records its appointments, departures and results, and confirms that a returned parcel is back at the branch ("Đã nhận lại hàng"). |
| Manager | Perform retail operational actions within an explicitly delegated branch/action scope, review retail payments that need manual reconciliation, and view daily confirmed retail cash per permitted branch; a Manager does not automatically receive unrestricted cross-branch access. Counter cash and customer handover stay with Staff (C2, 2026-11-26). Since Session 2026-12-09 a Manager of a delegated branch also maintains the branch's inner-city wards and marks retail refund requests as refunded after refunding them in the VNPay merchant portal; a Manager does not deliver. |
| Guest | Browse public products only; cannot create a retail cart checkout or retail order. |
| Admin | May manage technical/account configuration but cannot use administrative authority as a retail-order business override. |
| VNPay | Receive payment initiation requests and return provider payment evidence for server-side verification. |
| GHTK | Calculate shipping fees, accept shipment creation requests, return tracking identifiers, and notify Mland of shipment-status changes. |

### Session 2026-11-14

- Q: FE-001 moved Member addresses to the two-level model after the 2025
  administrative merger (Province -> Ward/Commune, no district; migration V150).
  What does a GHTK delivery need? → A: Province, ward/commune and the detailed
  address. A district is optional and sent only when an older address still has
  one; if GHTK does not match that old district, the quote is retried once with
  the two-level address. This follows GHTK's fee API, where `province` and `ward`
  are required and `district` is optional.
- Q: Can a Member use a public voucher without saving it first? → A: Yes. The
  voucher picker lists saved vouchers and the public active product vouchers.
  Each one is checked with FE-06 for the chosen lines, and the best real saving
  is suggested. FE-06 does not require saving a voucher before its code is used.
- Q: Is a benefit re-checked when the order is placed? → A: Yes. A voucher that
  ended, ran out or now gives a different discount since the preview is refused
  at order time, and the Member reviews the new total.

### Session 2026-11-18

- Q: What turns on real VNPay payment for Ready Rings on a server? → A:
  `VNPAY_ENABLED=true`, as for workshop payments (Thinh, 2026-11-18). The
  `retail-vnpay` Spring profile is no longer needed: the deployed server ran
  the `default` profile and every Ready Rings payment was refused while
  workshop payments worked. Any non-local run now uses the VNPay payment
  adapter, which answers "unavailable" while VNPay is disabled; the
  unpaid-expiry job runs only when VNPay is enabled. The `local` profile keeps
  the demo payment adapter.
- Q: How are Member orders grouped, and what happens after payment? → A:
  (Thinh, 2026-11-18, supervisor feedback) Newest first, in tabs Tất cả, Chờ
  thanh toán, Chờ lấy hàng, Chờ giao hàng, Chờ nhận tại cửa hàng, Đã giao and
  Đã hủy; there is no return tab. After paying (or placing a cash or zero-total
  order) the list opens the tab of that order: Chờ lấy hàng for GHTK, Chờ nhận
  tại cửa hàng for pickup, Tất cả when one checkout mixes both. Leaving VNPay
  without paying opens Chờ thanh toán.
- Q: What are the order stages? → A: GHTK: Staff "Đang chuẩn bị hàng" (Member
  Chờ lấy hàng) → Staff "Đã chuẩn bị xong" → "Chờ ĐVVC lấy hàng" (shipment
  `READY_FOR_CARRIER`, Member "Chờ GHTK lấy hàng") → courier collected →
  "Đã bàn giao cho ĐVVC" (Member Chờ giao hàng, "Đang giao hàng") → delivered →
  Staff "Hoàn thành", Member "Đã giao". `IN_TRANSIT` stays only for older
  shipments. Until the GHTK partner account exists, Staff records the two
  courier steps as a simulation. Pickup: "Đang chuẩn bị hàng" → "Đã chuẩn bị
  xong" → "Chờ khách nhận" (Member "Sẵn sàng nhận hàng") → handed over →
  "Hoàn thành".
- Q: How long is an unpaid VNPay order kept in Chờ thanh toán? → A: The
  existing 15-minute hold, not 24 hours *(10 minutes since Session
  2026-11-22)*. The VNPay link now lives for the whole
  hold and is stored; "Thanh toán" reopens it (one VNPay transaction per
  checkout) and a countdown shows the time left. "Hủy đơn" also works after the
  Member opened VNPay without paying; it returns the products to the cart and
  releases the voucher and points. A payment that still arrives afterwards goes
  to the Manager reconciliation queue.

### Session 2026-11-20

- Q: Who records the courier's steps? → A: A simulated GHTK partner portal
  (Thinh, 2026-11-20, supervisor request). An active account with role
  `CARRIER` ("Đối tác vận chuyển (GHTK)", added by FE-01) opens `/carrier`
  (orders) and `/carrier/stats` (statistics). It sees the GHTK shipments of
  every branch with GHTK's own words: Đã tiếp nhận (`PREPARING`), Đang lấy
  hàng (`READY_FOR_CARRIER`), Đang giao hàng (`HANDED_TO_CARRIER`), Đã giao
  hàng (`DELIVERED`). It records only "Đã lấy hàng" and "Giao thành công"
  through `/api/v1/carrier/shipments`; packing stays with Staff. It sees the
  pickup branch, recipient name, phone and address, item count and shipping
  fee, never product prices, vouchers, points or Member account data. The
  statistics page shows, for a day, week, month or year in Vietnam time,
  shipments received, picked up and delivered, the average time from pickup
  to delivery, shipping fees of delivered shipments, a trend chart and a
  per-branch table. No failed delivery or return. Until FE-01 adds the role,
  Staff keeps recording the two courier steps as a simulation. *(Superseded for
  retail orders, Session 2026-12-12: the portal shows only the custom-order
  GHTK shipments created before 2026-12-12, spec 004 v2.3.)*
- Q: FE-01 now provides `CARRIER` (V190, Sơn). What changes? → A: (Thinh,
  2026-11-20) The FE-01 partner home stays at `/carrier` and links to the
  orders page, now `/carrier/orders`; statistics stay at `/carrier/stats`.
  The Staff simulation is removed: Staff only records "Đã chuẩn bị xong"
  (`READY_FOR_CARRIER`) and the server refuses any courier step from Staff.
- Q: How does Staff finish a cash-at-the-counter order? → A: (Thinh,
  2026-11-20) In "Chờ thu tiền mặt" Staff presses "Xác nhận đã thu <amount>"
  once the customer pays the exact amount: payment and handover are recorded
  in one transaction (`/counter-cash-handovers`) and the order goes to
  "Hoàn thành"; if it fails nothing is recorded and Staff presses again. There is no cash-received or
  change entry and no "hand over now" option, so "Chờ khách nhận" holds only
  paid VNPay pickup orders. Staff tabs, in order: Đơn hàng cần chuẩn bị, Chờ
  ĐVVC lấy hàng, Đã bàn giao ĐVVC, Chờ thu tiền mặt, Chờ khách nhận, Hoàn
  thành; the page (and the GHTK partner's orders page) opens at the first
  tab, left to right, that has orders. Success and information messages
  appear at the top for about 5 seconds and disappear; errors stay. Moving
  an order or shipment to its next step needs no confirmation dialog on the
  GHTK partner page.
- Q: Does the Member see when the order was received? → A: Yes (Thinh,
  2026-11-20). Each branch order records when it was received, at the counter
  handover or the GHTK delivery; Đơn mua shows it with the paid time, and the
  Staff history shows "Giao cho khách lúc".
- Q: Where does a cash order go after "Đặt hàng"? → A: Straight to Đơn mua
  (Thinh, 2026-11-20), with a notice to pay at the counter before the deadline.

### Session 2026-11-22

- Q: How long is an unpaid VNPay checkout held? → A: 10 minutes from
  acceptance (Thinh, 2026-11-22), down from 15. The stored VNPay link lives
  for the same 10 minutes, so the link and the hold end together and match
  the 10-minute VNPay link of GBR-04. Counter cash keeps its 72-hour hold. The
  checkout quote itself stays valid for 15 minutes before "Đặt hàng".
- Q: Can the Member still cancel after opening VNPay? → A: Yes; FR-08-039 now
  states the Session 2026-11-18 rule, which the earlier "only before payment
  initiation" wording contradicted.
- Q: Where does Staff start the day? → A: The Staff home (`/staff/home`, inside
  the operations shell) shows two cards, Workshop and Đơn hàng, each with the
  number of items waiting. The Đơn hàng card counts "Chờ thu tiền mặt",
  "Đơn hàng cần chuẩn bị" and "Chờ khách nhận" and opens the same order list
  as "Đơn bán lẻ chi nhánh".
- Q: How are discounts shown at checkout? → A: Like Shopee (Thinh, 2026-11-22):
  Tổng tiền hàng, Tổng tiền phí vận chuyển, Ưu đãi sản phẩm (automatic
  discount), Voucher giảm giá (with the code), Giảm bằng điểm, Tổng thanh
  toán, then "Tiết kiệm" with the sum of the discounts. Stacking the automatic
  discount and a voucher comes from FE-06 (Khương, V195, Session 2026-11-22
  of 006): the preview returns `autoDiscount`, `voucherDiscount` and per-line
  `lineDiscounts`. FE-08 spreads the programme discount over branch orders
  with `lineDiscounts` (each branch gets the shares of its own lines), returns
  `autoDiscountAmount` and `voucherDiscountAmount` in the checkout quote, ranks
  vouchers by their own `voucherDiscountAmount`, and counts a requested voucher
  only when FE-06 applied that code. A quote without the two parts is shown on
  the line that matches it. Order details show one "Tổng ưu đãi" line.

### Session 2026-11-25 (consolidation against the code and the later sessions)

- Q: Which GHTK functions are in V1? → A: (Thinh, 2026-11-25) Only the delivery-fee
  quotation (FR-08-024). The shipment record, its internal tracking number and its
  status history live in the platform; the GHTK partner portal (Session 2026-11-20)
  records "Đã lấy hàng" and "Giao thành công". *(Superseded, Session 2026-12-12:
  retail GHTK orders are created at GHTK and leave the portal.)* Shipment creation, retry, webhook,
  status API and provider estimated delivery (FR-08-025 to FR-08-034) wait for a real
  partner agreement. The route allowlist of the partner role includes `/carrier`,
  `/carrier/orders` and `/carrier/stats`.
- Q: Does the cart open with every line ticked? → A: No (T077). It opens with nothing
  ticked; "Mua lại" ticks only the lines it added back and lists those it could not add.
  FR-08-005a is amended; the best voucher is previewed only for ticked lines.
- Q: What happens to an unpaid VNPay checkout at the 10-minute deadline? → A: If the
  Member never opened VNPay, the job expires it. If VNPay was opened, the hold is
  released only after the IPN or a signed status query shows that no successful payment
  exists; an unconfirmed result goes to the Manager reconciliation queue and never
  releases or settles. The Member can cancel at any time before payment (FR-08-039).
- Q: How is a cash branch order cancelled? → A: Per branch order (FR-08-046): the
  Member cancels one unpaid cash branch order through its checkout without touching the
  other branch orders; the 72-hour expiry also works per branch order.
- Q: Is the Member verified when the order is picked up? → A: No (Thinh, 2026-11-25).
  The customer gives the order code and Staff of the branch hands the order over, as
  the code does and as US4 already stated; FR-08-017 is amended and T088 is closed.
- Q: How far does a Manager reach in retail? → A: (Thinh, 2026-11-25) Only the branches
  delegated to the Manager; the counter handover stays with Staff (T089). The global
  Manager scope of the cross-feature permission matrix does not apply to retail.
- Q: Does a Manager open the branch retail work, and which actions stay with Staff? → A:
  (Thinh, 2026-11-26, C2) Yes: `/staff/retail-orders`, `/staff/retail-shipments` and
  `/staff/retail-pickups` allow STAFF and MANAGER. A Manager of a delegated branch may
  pack orders like Staff: a GHTK parcel (Đang chuẩn bị hàng → Chờ ĐVVC lấy hàng,
  `StaffRetailShipmentService`) and a pickup order (Đang chuẩn bị hàng → Chờ khách nhận,
  `PickupOperationsService.prepare`); this extends the owner decision of 2026-10-30 in
  US4, which named Staff only. Confirming counter cash (FR-08-045) and handing an order
  to the customer stay with Staff, so the person who reconciles the cash does not also
  collect it; these buttons are hidden from a Manager, whose request gets 403
  (`RetailCashCollectionService`, `PickupOperationsService.handOver`). "Retail operational
  actions" in the Manager row of the actor table means the order list and this packing (T090).
- Q: Does V1 have a delivery note and the FR-08-013 length limits? → A: No. The code
  has no delivery note, and the checkout takes the recipient from the saved address
  (FE-01), which accepts a name and an address of up to 255 characters. The note and
  the limits of FR-08-013 (name 1–100, address 10–500, note up to 500) remain the target
  and are an open gap, not a decision.
- Q: Is the 30-day removal of recipient data (FR-08-023) built? → A: No. The owner chose
  on 2026-11-25 not to build it now; the requirement stays in the spec as not
  implemented.
- Q: Which weight does GHTK get for a fee quote? → A: 50 g per ring (FR-08-040).
- Q: When is the branch chosen? → A: With the size when the Member adds a line from the
  product page ("Thêm vào giỏ hàng" or "Mua ngay"), not before browsing; each cart line
  keeps the branch chosen then. "Mua ngay" puts the line in the cart and opens checkout
  with it ticked.
- Q: Which orders can be bought again? → A: Delivered, picked-up and cancelled orders
  ("Mua lại"), adding only the rings that are still sold and listing the ones skipped.
  When the voucher or the shipping quote is refused at "Đặt hàng" the page shows the
  reason and "Cập nhật lại" recalculates before the Member orders again.
- Q: Which product name does an order show? → A: The current catalogue name, SKU and
  size when they can be read, otherwise the accepted ones; quantity, price, discount and
  total are always the frozen ones.
- Q: Do the cash tables still show "Khách đưa" and "Tiền thối"? → A: The Manager's daily
  cash table keeps both columns; with the one-step collection Staff enter no cash-received
  value, so "Khách đưa" equals the collected amount and "Tiền thối" is zero.

### Session 2026-11-29

- Q: A VNPay checkout was opened but the Member never paid, and VNPay answers the
  status query with "transaction not found" instead of a failure. Should the order
  stay "Chờ thanh toán" until the Member cancels it? → A: (Thinh, 2026-11-29) No.
  Five minutes after the hold deadline, a `PAYMENT_INITIATED` checkout without a
  verified success is treated as an authoritative unpaid expiry: inventory, held
  benefits and the source cart are released as in FR-08-038. The status query
  still runs first, so a verified failure or success is used when available.
  A success that arrives after the deadline was already never applied to the
  order (it goes to `LATE_OR_INVALID_STATE`); after this release it stays in the
  Manager reconciliation queue, and the Member contacts the shop for help.
  If a verified success already exists, even a late one parked for
  reconciliation, the checkout is not released and stays for the Manager.
  The 60-minute `QUERY_UNRESOLVED` record no longer applies to such checkouts.

### Session 2026-12-09 (delivery redesign after the defense committee's feedback)

Committee feedback: valuable rings were offered a "Nhanh" delivery, and the rules
for who delivers, when and where, direct handover, inspection on delivery, the
right item and address, and when each fact is recorded were too thin. The
lecturer suggested splitting inner-city delivery by the shop from GHTK delivery.
All answers below are Thinh's decisions of 2026-12-09 unless marked otherwise.

- Q: Who delivers a retail order? → A: The recipient's ward decides. Each branch
  has a list of inner-city wards; an address in one of them is delivered by the
  shop's own Staff (`SHOP_DELIVERY`), any other address by GHTK. The Member only
  chooses "Nhận tại cửa hàng" or "Giao hàng"; the checkout shows which one
  applies ("Shop giao nội thành" or "Giao qua GHTK") and its fee. The "Nhanh"
  label of Session 2026-11-12 is dropped.
- Q: Which wards count as inner city? → A: Only wards of type `WARD` (phường) in
  the branch's own province in the administrative directory
  (`administrative_communes`); a `COMMUNE` (xã) or `SPECIAL_ZONE` (đặc khu) is
  always out of zone. A Manager of the branch picks the inner-city wards on a
  screen that lists, as suggestions, every `WARD` of the branch's province; the
  server refuses any other ward. The branch's province is set by the system
  (seeded), not by the Manager. A branch with no inner-city ward sends every
  delivery to GHTK.
- Q: What does inner-city delivery cost? → A: A flat 30,000 VND per branch order,
  paid at checkout, covering all three attempts; no attempt costs extra
  (Thinh, 2026-12-09, replacing an earlier +30,000 VND for the third attempt).
  There is no free shipping threshold, whatever the order value. GHTK delivery
  costs the fee GHTK quotes.
- Q: Can a very valuable order go by GHTK? → A: No. A branch order whose goods
  value (list price × quantity, before discounts) is over 20,000,000 VND, the
  GHTK maximum compensation, cannot use GHTK and is pickup only when its address
  is out of zone. Inner-city delivery by the shop has no value limit.
- Q: How is a delivered order paid? → A: Prepaid by VNPay only, for both
  `SHOP_DELIVERY` and `GHTK` (no cash on delivery). Cash at the counter stays
  for pickup orders only (FR-08-041).
- Q: When does the customer choose a delivery time? → A: Only for inner-city
  delivery, at checkout: "Bất kỳ lúc nào" (8:00–20:00 every day) or "Giờ hành
  chính" (8:00–17:00, Monday to Friday). The shipper always calls the customer to
  agree a date and slot inside that window before setting out. GHTK has no time
  choice; the customer only sees GHTK's status.
- Q: Who is the shipper? → A: A Staff member of the branch presses "Nhận giao"
  on a packed order and becomes the Staff in charge of it. The customer always
  sees that Staff member's name and phone number from the Staff account; it does
  not change. If that Staff member cannot go, another Staff of the branch may
  deliver in practice; the system does not track who physically went, and any
  Staff of the branch may record the appointment, departure and result, each
  stored with its actual actor (Thinh, 2026-12-09).
- Q: What counts as a failed attempt? → A: Three unanswered calls in one day;
  the customer postponing after the shipper has set out; the customer not being
  at the address on arrival. A change asked by the customer before the shipper
  sets out is a reschedule, not an attempt: at most two reschedules per order,
  each to a slot within 3 days; the third request counts as a failed attempt.
  A change caused by the shop (shipper unavailable, missed appointment) never
  counts.
- Q: Is there a fee for the third attempt? → A: No (Thinh, 2026-12-09). The
  third-attempt fee and its separate VNPay payment were dropped; after a failed
  first or second attempt the shipper simply agrees the next appointment.
- Q: What happens after three failed attempts? → A: The order is cancelled and
  the goods value the customer paid is refunded; the delivery fees are kept.
  The goods come back to the branch.
- Q: What happens on delivery? → A: The shipper hands the parcel to the
  recipient on the order at the order's address only, or to another person
  there who gives the correct order code; the shipper notes that person's name
  (Thinh, 2026-12-09). The customer inspects the goods with
  the shipper (đồng kiểm: right item, size, condition) before signing. After the
  customer signs, the order is delivered and no return or exchange is accepted.
  If the inspection fails, the fault is the shop's: the order is cancelled and
  refunded in full (goods and every delivery fee paid).
- Q: Can the customer switch to store pickup? → A: Yes, at any time before the
  goods are on their way (inner city: before the shipper sets out; GHTK: before
  the courier collects the parcel). The goods are then held at the branch for 3
  days. The delivery fee is refunded only if no attempt was made yet.
- Q: How long are pickup goods held? → A: Every paid pickup order (paid by VNPay
  at checkout, or switched from delivery) is held 3 days (72 hours) from the
  moment it is ready for pickup. If it is not collected by then, the system
  cancels it and creates a refund request for the goods value paid; the goods
  are already at the branch and return to stock at once. Cash pickup orders keep
  their own 72-hour rule (FR-08-043/046) and need no refund.
- Q: What happens with GHTK failures? → A: GHTK retries on its own; V1 records
  its result through the simulated partner portal (since Session 2026-12-12:
  from GHTK's own status, FR-08-082). A GHTK return is handled like
  three failed attempts (goods refunded, fee kept), except a return because the
  inspection failed, which is refunded in full.
- Q: How is money refunded? → A: By hand, outside the system. The cancellation
  creates a refund request with the amount the system computed. A Manager of the
  branch refunds it in the VNPay merchant portal (the money goes back to the
  original card or account), then marks it "Đã hoàn tiền" with the VNPay refund
  transaction code. The system never calls a VNPay refund API.
- Q: Is the customer notified? → A: No email. The customer follows the order in
  "Đơn của tôi", which shows the shipper's name and phone, the delivery window
  and appointment, the attempt count and the reason of each failed attempt, and
  the cancellation and refund status with the refund transaction code.
- Q: What happens to the stock of a cancelled paid order? → A: It returns to the
  branch's sellable stock when Staff press "Đã nhận lại hàng" for the returned
  parcel; an uncollected pickup order returns to stock when it is cancelled.
- Q: What happens to the voucher and points of a cancelled paid order? → A: FE-06
  gets a new outcome for a retail branch order cancelled after payment: it gives
  back the points used, gives back the voucher when it is still valid, and takes
  back the points earned. FE-06 today only releases held (unpaid) benefits for
  retail; the outcome is requested from FE-06 (Khương). Until it exists the
  cancellation and refund still happen and FE-08 keeps the restoration pending.
  *(Superseded Session 2026-12-12, FE-06 D-016: points are earned when the
  branch order is delivered or picked up, so a cancelled paid order has none to
  take back; FE-06 gives back the used points and voucher. See FR-08-074.)*

### Session 2026-12-10 (Slice B screens and contract)

When the frontend of Slice B (T100, T101) started, most Staff action labels, the
slot and reason labels, the "Giao thành công" form, the Member card lines, a place
for a Staff member who delivers instead of the Staff in charge, and the API of
Slice B were not written down (frontend ERROR-LOG FE-DESIGN-0001). All answers
below are Thinh's decisions of 2026-12-10.

- Q: Which labels do the Staff delivery actions use? → A: "Nhận giao" (`TAKE`),
  "Hẹn giao" (`SCHEDULE`), "Khách dời lịch" (`RESCHEDULE_CUSTOMER`), "Shop đổi
  lịch" (`RESCHEDULE_SHOP`), "Bắt đầu giao" (`DEPART`), "Giao thành công"
  (`DELIVERED`) and "Giao không thành công" (`FAIL`).
- Q: How are the slots and reasons shown? → A: Slots "Sáng (8:00–12:00)",
  "Chiều (12:00–17:00)" and "Tối (17:00–20:00)". Failure reasons: `NO_ANSWER`
  "Không liên lạc được (3 cuộc gọi trong ngày)", `CUSTOMER_POSTPONED` "Khách hẹn
  lại sau khi shop đã đi giao", `CUSTOMER_ABSENT` "Khách vắng khi shop đến" and
  `CUSTOMER_RESCHEDULED_TOO_OFTEN` "Khách xin dời lịch lần thứ 3". Shop-change
  reasons: `SHIPPER_UNAVAILABLE` "Nhân viên giao bận" and
  `SHOP_MISSED_APPOINTMENT` "Shop lỡ hẹn".
- Q: What does the "Giao thành công" form ask? → A: A required tick "Khách đã
  đồng kiểm và ký nhận", then "Người nhận": "Đúng người trên đơn" (default) or
  "Người nhận thay". A substitute receiver needs "Tên người nhận thay" and "Mã đơn
  người nhận đọc"; the server checks the code against the order code (FR-08-052,
  FR-08-064).
- Q: How does the Member card show the delivery facts (FR-08-075)? → A: "Shop
  giao" or "Giao qua GHTK" with the fee; for `SHOP_DELIVERY` also "Khung giờ
  nhận: <window>", "Người giao: <name> · <phone>" once a shipper is assigned,
  "Lịch hẹn: <Sáng|Chiều|Tối> <dd/MM> (<hours>)", for example "Lịch hẹn: Sáng
  12/12 (8:00–12:00)", "Đang giao lần n/3 · Đã dời lịch k/2" and one line per
  counted failure "Lần i không thành công: <reason> · <time>".
- Q: Where does a Staff member who delivers instead of the Staff in charge find
  the order (FR-08-060, User Story 7 scenario 9)? → A: The tab "Đơn tôi giao"
  lists the actor's own active deliveries first, then a section "Đồng nghiệp đang
  giao" with the branch's other active shop deliveries (`SCHEDULING`,
  `SCHEDULED`, `OUT_FOR_DELIVERY`) and the same actions. The tab count counts the
  actor's own deliveries only.
- Q: What does the Slice B API carry? → A: As recorded in data-model.md
  "Delivery redesign" and the OpenAPI contract: the Staff transition body adds
  `action`, `date`, `slot`, `reason`, `inspectionConfirmed`,
  `receivedByRecipient`, `receiverName` and `orderCode`; the Staff list and
  detail add `fulfilmentMethod` and `shopDelivery`; the Member order adds
  `delivery`, which never carries a Staff account id.

### Session 2026-12-10 (Slice C screens)

Before the frontend of Slice C (T102 to T107), the Manager refund page, the
cause labels, the Slice C lines of the Member card and the new Staff and GHTK
partner buttons had no wording (frontend ERROR-LOG FE-DESIGN-0002). All answers
below are Thinh's decisions of 2026-12-10.

- Q: How does the Manager page "Hoàn tiền bán lẻ" look (FR-08-078)? → A: Tabs
  "Chờ hoàn tiền" and "Đã hoàn tiền" with counts; the sidebar item "Hoàn tiền
  bán lẻ" sits next to "Vùng giao nội thành". A card shows the order code, the
  branch, the cause, the refund amount, "Mã GD VNPay gốc" and the creation time.
  A pending card has the field "Mã giao dịch hoàn tiền" and the button "Xác nhận
  đã hoàn tiền", which asks "Xác nhận đã hoàn <amount> cho đơn <code>? Mã giao
  dịch: <refund code>"; a refunded card shows "Đã hoàn tiền · Mã GD <code> ·
  <Manager> · <time>".
- Q: Which cause labels do the Manager, the Member and the history use? → A:
  `DELIVERY_FAILED` "Giao không thành công 3 lần", `CARRIER_RETURNED` "GHTK hoàn
  hàng về shop", `INSPECTION_FAILED` "Đồng kiểm không đạt",
  `PICKUP_NOT_COLLECTED` "Quá 72 giờ không đến nhận" and `SWITCHED_TO_PICKUP`
  "Chuyển sang nhận tại cửa hàng (hoàn phí giao)".
- Q: What does the Member card add (FR-08-068, FR-08-069, FR-08-075)? → A: A
  ready pickup order with a deadline shows "Nhận hàng trước <time>". "Chuyển
  sang nhận tại cửa hàng" appears when FR-08-068 allows it and asks "Chuyển đơn
  <code> sang nhận tại <branch>? Phí giao <fee> sẽ được hoàn. Hàng giữ 72 giờ kể
  từ khi sẵn sàng." or, once an attempt started, "… Phí giao không được hoàn vì
  shop đã đi giao. …". A cancelled paid order shows "Lý do huỷ: <cause>" and
  "Hoàn tiền: <amount> · Chờ hoàn tiền" or "Hoàn tiền: <amount> · Đã hoàn tiền ·
  Mã GD <code>".
- Q: Which buttons do Staff and the GHTK partner get (FR-08-065, FR-08-070,
  FR-08-073)? → A: On an `OUT_FOR_DELIVERY` shop delivery, Staff have "Đồng kiểm
  không đạt" with the reason "Sai mẫu" (`WRONG_ITEM`), "Sai size" (`WRONG_SIZE`)
  or "Hàng lỗi hoặc hỏng" (`DAMAGED`), stored as the history reason. The Staff tab
  "Chờ nhận lại hàng" follows "Đã giao GHTK" and offers "Đã nhận lại hàng", asked
  again before it is recorded. On a `HANDED_TO_CARRIER` shipment the GHTK partner
  portal offers "Hoàn về shop" and "Đồng kiểm không đạt", each asked again.
  *(Superseded, Session 2026-12-12: the portal no longer has these buttons; a
  GHTK return comes from GHTK.)*

### Session 2026-12-11 (refund on the VNPay sandbox)

- Q: The VNPay sandbox merchant portal cannot refund; how is FR-08-072 shown in
  the demo? → A: The design stays as it is: no VNPay refund API and no fake
  refund button. On the sandbox the Manager records a demo refund code such as
  `DEMO-0001` with "Xác nhận đã hoàn tiền"; in production the code comes from the
  VNPay merchant portal (Thinh, 2026-12-11).

### Session 2026-12-11 (live GHTK shipments) — approved by Tech Lead Phan Sơn, 2026-12-11

Evidence (GHTK staging, shop S23174273, 2026-12-11): GHTK support answered that
on staging the shop creates a token and posts orders by API (the web form stays
blocked until the account is verified). With a token holding the order
permissions, `POST /services/shipment/order/?ver=1.5` created orders,
`GET /services/shipment/v2/{label}` and `.../v2/partner_id:{id}` read them, and
`POST /services/shipment/cancel/{label}` cancelled them; every test order was
cancelled (status -1). A second create with the same partner id returned 422
`ORDER_ID_EXIST` with the existing label; a missing ward returned 422 code
30311; the first cancel answered `success:false` although the order was
cancelled, so a cancel is confirmed only by reading the status; a 38-character
partner id was accepted; tags 2 and 10 were accepted and the fee kept its
carriage part (insurance 0.5% of a declared value from 1,000,000 VND).

- Q: Does V1 create real GHTK orders? → A: Yes, behind a switch (Thinh,
  2026-12-11). With live shipments on, a GHTK branch order gets a real GHTK
  order (FR-08-079 to FR-08-086); with them off, the simulated partner portal
  of Session 2026-11-20 works as before. *(Superseded, Session 2026-12-12: with
  them off, packing a GHTK order is refused; there is no simulated path.)* This lifts the deferral of FR-08-025
  to FR-08-030 in Session 2026-11-25 for live mode. A production deployment runs
  with live shipments on, so FR-08-031 still holds there.
- Q: When is the GHTK order created? → A: When Staff record "Đã chuẩn bị xong"
  (Thinh, 2026-12-11), not right after payment: GHTK only comes for a packed
  parcel, and a switch to pickup while the shop is still preparing needs no
  GHTK cancel. This amends FR-08-025.
- Q: What happens to the simulated portal in live mode? → A: It still lists the
  retail GHTK shipments, read-only; their steps come from GHTK (FR-08-085).
  *(Superseded, Session 2026-12-12 & 2026-12-13: the simulated portal no longer lists retail shipments and was permanently retired in `V237`/`V238`.)*
- Q: How does the platform learn the GHTK status? → A: GHTK's webhook, plus a
  periodic status job for a missed webhook and for local runs that GHTK cannot
  reach (FR-08-083, FR-08-084).
- Q: Where does GHTK pick up? → A: One pickup address for every branch, the one
  already used for the fee quote (Thinh, 2026-12-11). Known limit: an order of
  another branch shows that address as its pickup point.
- Q: A parcel GHTK returns to the shop (refused at the door, unreachable)? → A:
  Cause `CARRIER_RETURNED` with the goods-only refund; the shipping fee is not
  refunded because GHTK carried the parcel (Thinh, 2026-12-11). GHTK has no
  "inspection failed" status, so a live GHTK shipment never gets the full refund
  of `INSPECTION_FAILED`; that result stays with shop delivery and the simulated
  portal (since Session 2026-12-12: with shop delivery only).
- Q: Which GHTK order tags? → A: Tag 2 (Giá trị cao/Đặc biệt) and tag 10 (Cho
  xem hàng). The tag 11 named in Session 2026-12-09 is not in GHTK's list; "cho
  xem hàng" is tag 10 (api.ghtk.vn, read 2026-12-11).

### Session 2026-12-14 (switch to pickup found by ST_RO_10)

- Q: Can Staff hand over a packed delivery order the Member switched to pickup? →
  A: Yes, at once (Thinh, 2026-12-14). The 2026-12-14 run refused "Giao cho
  khách" with 409 because the counter looked only for a "Đã chuẩn bị xong"
  record, which a switched order never has. The order's own readiness now
  allows the handover (FR-08-068); preparing it again stays refused.
- Q: What does the Member see when GHTK has not shown the cancel yet? → A: "Đã gửi
  yêu cầu huỷ tới GHTK nhưng GHTK chưa xác nhận. Đơn sẽ tự chuyển sang nhận tại
  cửa hàng khi GHTK huỷ xong; bạn cũng có thể thử lại sau ít phút." with
  `RETAIL_SWITCH_PENDING` (Thinh, 2026-12-14). GHTK's status lagged behind the
  cancel, so a parcel GHTK had not picked up was refused as "GHTK đã lấy hàng"
  (FR-08-081).
- Q: What happens to that cancel afterwards? → A: The switch is finished by
  GHTK (Thinh, 2026-12-14, review). The cancel already went to GHTK, so the
  server keeps the Member's request (history action `SWITCH_REQUESTED`) and
  answers 409 `RETAIL_SWITCH_PENDING` without undoing it. When the webhook or
  the status job then reads -1 for that GHTK order, the shipment ends in
  `SWITCHED_TO_PICKUP` and the order is ready for pickup with its fee refund,
  as if the switch had gone through; it never goes back to `PREPARING`. A
  status that already shows GHTK has the parcel refuses the switch before any
  cancel is sent.
- Q: The status job marked the GHTK order failed and GHTK showed it only later;
  can the Member still switch? → A: Yes (Thinh, 2026-12-14, review). Without a
  label the server looks the order up by our partner order id, so that order
  is cancelled like any other instead of being left alive at GHTK.
- Q: The shop-delivery zone changed between the screen and "Đặt hàng"; what
  does checkout answer? → A: `RETAIL_DELIVERY_METHOD_CHANGED` in both
  directions (Thinh, 2026-12-14, review). A shop-delivery window sent for an
  address now outside the zone means the same as a GHTK quote id sent for one
  inside it; a missing GHTK quote without a window keeps "Chưa có phí giao hàng
  GHTK cho địa chỉ này".
- Q: Can an old open shipment drop off the Staff page? → A: No (Thinh,
  2026-12-14, review). The page reads every page of each open state; only the
  finished states (`DELIVERED`, `RETURNED`) keep the newest 50 for history.
- Q: What does a repeated "Đã hoàn tiền" return? → A: 200 with the stored
  refund unchanged, as FR-08-072 says; the contract no longer lists
  `RETAIL_REFUND_STATE_INVALID` for it (Thinh, 2026-12-14, review).

### Session 2026-12-19 (GHTK status on both sides, refund list order)

- Q: In what order does the Manager see pending refunds? → A: Newest first
  (Thinh, 2026-12-19, staging demo). A refund that GHTK's return just created
  sat at the bottom of an oldest-first list; "Đã hoàn tiền" stays newest first
  by refund time.
- Q: GHTK changed its status but the order status did not move (for example
  9 "Không giao được hàng" keeps `HANDED_TO_CARRIER`); what do Staff and the
  Member see? → A: GHTK's latest status with its time on both sides (Thinh,
  2026-12-19). The Staff card line under the parcel says "GHTK báo: <status>"
  instead of "GHTK đang giao hàng.", and 7, 8, 9, 10 show as a warning with
  what happens next. The Member card adds "Trạng thái GHTK: ..." in plain
  words (5 and 6 both read "Đã giao hàng"; no reconciliation terms); a code
  the shop does not know is left out. `MemberDeliveryFacts` carries
  `ghtkStatusCode` and `ghtkStatusAt`.
- Q: Must Staff press "Làm mới" to see GHTK's update? → A: No (Thinh,
  2026-12-19). The Staff orders page and the Member orders page read their
  list again every 30 seconds while the tab is visible, and right away when
  the tab is shown or the window regains focus; paused while an action is
  being saved. The shown list stays while it reads.

### Session 2026-12-19 (proof photos on shop delivery) — approved by Tech Lead Phan Sơn, 2026-12-19

Decisions agreed with Phan Sơn and relayed by Thinh on 2026-12-19; the upload
moment and the photos on other failures were decided by Thinh the same day
(FR-08-088 to FR-08-094, data-model.md "Proof photos", T132).

- Q: What proves a shop delivery step? → A: Photos the Staff already took,
  chosen from the device (Thinh, 2026-12-19). No in-app camera, no GPS, no text
  burned into the image. GHTK and pickup orders take no photos; GHTK keeps its
  own proof.
- Q: How many photos per step? → A: "Giao thành công" needs 1 to 3; "Đồng kiểm
  không đạt" needs 2 to 3 (the parcel label and the fault); "Giao không thành
  công" takes 0 to 3, never required (Thinh, 2026-12-19). No other step takes
  photos. *(Amended 2026-12-20 by Thinh after trying it: a first or second
  "Giao không thành công" takes no photo, its reason is enough; only the third,
  which sends the goods back to the shop (FR-08-063), needs 1 to 3. So photos
  are taken only when the order is delivered or goes back to the shop; see
  FR-08-088.)*
- Q: What should Staff photograph for a failed inspection? → A: A hint per
  reason: `WRONG_ITEM` the label and the wrong item; `WRONG_SIZE` the label and
  the size tag; `DAMAGED` the label and the damage. The hint guides; the server
  checks only the count.
- Q: When is a photo uploaded? → A: Right after Staff choose it (Thinh,
  2026-12-19). The browser shrinks it to about 1600 px on the long edge, sends
  it at once and shows its progress; a failed one can be sent again or removed.
  The confirm button waits until the required photos are uploaded and none is
  still uploading. A photo chosen and then dropped is never attached and the
  catalogue cleanup deletes it after 24 hours.
- Q: Where are the photos stored? → A: Through FE-02 `SharedMediaFacade`
  (`upload`, `attachOwned`, `open`); `productmanagement` is not changed. The
  photos are attached in the same transaction as the step, so the step and its
  photos are saved together or not at all.
- Q: What text goes on a photo? → A: An overlay drawn by the screen, not written
  into the file: "<order code> · Giao vào <time> · Nhân viên <name>", all three
  from the server. *(Amended 2026-12-20, accepted by Phan Sơn: "Giao vào" is
  replaced by the name of the step, "Giao thành công lúc", "Đồng kiểm không đạt
  lúc" or "Giao không thành công lúc", so a failed attempt does not read as a
  delivery; see FR-08-093.)* The time is when the step was recorded, not when the photo
  was taken.
- Q: Who may view the photos? → A: Active Staff of the branch, a Manager
  delegated to the branch, and the Member who placed the order. Anyone else gets
  404, as for the order itself.

### Session 2026-12-20 (order journey for the Member) — approved by Tech Lead Phan Sơn, 2026-12-20

Asked by Thinh after trying T132 next to a delivery app; Phan Sơn's approval
relayed by Thinh on 2026-12-20 (FR-08-095, data-model.md "Pickup ready time",
T133).

- Q: Which orders show the journey? → A: Every retail order: store pickup, GHTK
  and shop delivery, paid or not (Thinh, 2026-12-20).
- Q: Where is it shown? → A: In the order details of "Đơn mua", as "Hành trình
  đơn hàng", newest step first, each with its time; the newest step is
  highlighted. The "Giao hàng thành công" step of a shop delivery with photos
  opens them ("Xem ảnh giao hàng", FR-08-092).
- Q: What is a step built from? → A: Only what is already recorded: the order
  and payment times, the shipment status history (shop delivery and GHTK), the
  switch to pickup, the pickup ready and pickup times, the cancellation and the
  refunds. GHTK steps are the moves GHTK made on the shipment (FR-08-082): a new
  GHTK code that keeps the same step adds no line, and the step time is when the
  application learned it. No GHTK history table is added.
- Q: What was missing? → A: When a pickup order became ready at the counter: the
  Staff evidence belongs to `fulfilment`, which `readyringsales` cannot read.
  V241 adds `retail_orders.pickup_ready_at`, filled from the evidence for
  existing orders.
- Q: What does the Member not see? → A: Like FR-08-075, no Staff account, Staff
  name or internal note, and no GHTK reason code. The shipper's name and phone
  stay in the delivery lines only.

### Session 2026-12-21 (branch inner-city fee) — approved by Tech Lead Phan Sơn, 2026-12-21

Asked by Thinh; Phan Sơn's approval relayed by Thinh on 2026-12-21 (FR-08-096,
amends FR-08-056; data-model.md "Branch inner-city fee", T134).

- Q: Who sets the inner-city delivery fee? → A: The Manager of each branch, on
  the "Vùng giao nội thành" screen beside the wards, saved with them. Each
  branch has its own fee; a branch that never set one keeps the system default
  (30,000 VND, `retail.shop-delivery.fee`).
- Q: Which amounts are allowed? → A: 0 VND or more in steps of 1,000 VND, with
  no upper limit (Thinh, 2026-12-21, replacing a first 200,000 VND maximum the
  same day). 0 is free inner-city delivery; a switch to pickup then has no fee
  to refund.
- Q: What happens to orders already placed? → A: Nothing: the fee is frozen on
  the order at acceptance (FR-08-056). A Member who previewed the old fee and
  places the order after the change is sent back to review it
  (`RETAIL_DELIVERY_FEE_CHANGED`), so nobody pays a fee they did not see.
- Q: Do custom orders (FE-004) follow it? → A: No. Custom orders keep the system
  default; `custommanufacturing` is not changed.

### Session 2026-12-21 ("Mua ngay" buys the chosen quantity) — approved by Tech Lead Phan Sơn, 2026-12-21

Asked by Thinh after a trial: with 3 of a size in the cart, "Mua ngay" 1 on the
product page opened checkout with 4. Phan Sơn's approval and the FE-02 owners'
agreement to change the button were relayed by Thinh on 2026-12-21 (FR-08-097,
T135).

- Q: How many does "Mua ngay" check out? → A: Exactly the quantity chosen on the
  product page, whatever the cart already holds of that size at that branch.
- Q: Is the size added to the cart? → A: Only when the cart does not hold it
  yet (the checkout needs a cart line). A size already in the cart is not added
  again.
- Q: What happens to the cart line after the order is placed? → A: The bought
  quantity is taken off it; a line with nothing left is removed (3 in the cart,
  "Mua ngay" 1 leaves 2; 1 in the cart, "Mua ngay" 3 removes it). Ticking lines
  in the cart and checking out works as before: the whole line is bought and
  removed.

### Session 2026-12-22 (no departure before the appointment) — approved by Tech Lead Phan Sơn, 2026-12-22

Asked by Thinh after a trial: an appointment for the evening of 24/12 was
started and delivered on 22/12, because FR-08-063 did not tie "Bắt đầu giao" to
the appointment. The custom-order shop delivery (FE-04, Đạt, 86c9bbd9) already
waits for the appointment; the retail one now does the same (FR-08-063, T136).

- Q: When may the shipper press "Bắt đầu giao" or "Giao thành công"? → A: From
  the appointment date, and on that date from the start of its slot (Vietnam
  time: `MORNING` 8:00, `AFTERNOON` 12:00, `EVENING` 17:00). Earlier, the
  server refuses with `RETAIL_BEFORE_APPOINTMENT` and the Staff card shows the
  button disabled with the reason.
- Q: The customer wants the goods earlier? → A: The shipper records a customer
  reschedule to that date and slot first (FR-08-062, it counts towards the two
  allowed), then departs.
- Q: The appointment has passed? → A: The shipper may still depart and deliver;
  a missed appointment is not refused (a shop-caused change of FR-08-062 records
  why).

### Session 2026-12-13 (Retirement of simulated `CARRIER` role, `/carrier*` portal & legacy `GHTK` custom orders — Migrations `V237`, `V238`)

- Following FE-008 migration to live GHTK API & webhook integration (`FR-08-079..086`) and FE-004 migration to `PICKUP` + inner-city `SHOP_DELIVERY`, the `CARRIER` account role, `CustomShipmentCarrierPort`, `/api/v1/carrier/shipments`, and browser routes `/carrier`, `/carrier/orders`, `/carrier/stats` are permanently removed across backend, DB (`V237__remove_carrier_role.sql`), frontend, and OpenAPI contracts. In `V238__remove_legacy_ghtk_custom_orders.sql`, any remaining legacy `GHTK` custom-order / `READY_FOR_CARRIER` / `HANDED_TO_CARRIER` records and UI/backend compatibility paths are also deleted.

### Session 2026-12-12 (retail GHTK orders leave the simulated partner portal)

- Q: Do retail GHTK orders still use the simulated partner portal? → A: No
  (Thinh, 2026-12-12). The deployments now carry the GHTK configuration of
  FR-08-086, so FE-08 no longer uses the simulated path. Every GHTK branch
  order is created at GHTK when Staff record "Đã chuẩn bị xong"; its steps and
  its return come only from GHTK (webhook and status job, FR-08-082 to
  FR-08-084). *(Superseded 2026-12-13, `V237`/`V238`: the `CARRIER` role and
  `/carrier/orders`, `/carrier/stats`, `CustomShipmentCarrierPort` portal paths
  were permanently removed, and legacy `GHTK` custom-order records/paths were
  deleted.)*
- Q: What if live shipments are off or GHTK is not configured? → A: "Đã chuẩn
  bị xong" on a GHTK order is refused with 503
  `RETAIL_INTEGRATION_UNAVAILABLE`, nothing is sent and the order stays
  `PREPARING`. The switch `GHTK_SHIPMENT_ENABLED` still stops only new
  creations: an order whose creation is `UNKNOWN` is still looked up and
  adopted, and created orders keep following GHTK.
- Q: What becomes of FR-08-070 and the 409 `RETAIL_CARRIER_LIVE`? → A: The
  portal's "Hoàn về shop" and "Đồng kiểm không đạt" go away for retail
  orders: a GHTK return arrives as GHTK's status with `CARRIER_RETURNED`
  (FR-08-082), and `INSPECTION_FAILED` stays with shop delivery
  (FR-08-065). The 409 is no longer needed because no retail shipment reaches
  the portal. Shipments moved by the portal earlier keep their history; no
  migration.

## User Scenarios & Testing

### User Story 1 - Prepare a retail purchase (Priority: P1)

As a Member, I want to select configured products and manage my own cart so
that I can prepare a purchase without creating a reservation or order too
early.

**Why this priority**: Cart preparation is the entry point for every retail
purchase and must protect ownership, catalogue eligibility, and quantity
integrity before checkout.

**Independent Test**: An authenticated Member can add a valid configured
variant, change its quantity, remove it, and see the resulting own-cart state
without any order, payment, or stock-sale effect.

**Acceptance Scenarios**:

1. **Given** a published product with an eligible configured variant, **When**
   the Member submits a positive integer quantity, **Then** the item appears in
   the Member's own cart with its current indicative price.
2. **Given** the Member edits or removes a cart line, **When** the submission is
   valid and current, **Then** only that Member's cart is updated and no order
   or payment is created.
3. **Given** an unpublished product, unsupported variant, invalid quantity, or
   another Member's cart, **When** the request is submitted, **Then** the
   system rejects it without exposing protected data or creating a purchase
   effect.
4. **Given** a stale cart value or concurrent cart edit, **When** the Member
   submits the change, **Then** the system reports the conflict and shows
   current values for review instead of claiming false success.

---

### User Story 2 - Checkout and pay for a retail order (Priority: P1)

As a Member, I want to tick the cart lines I want to buy now, review a
complete grouped quote for those lines, and pay its full amount so that the
system creates exactly the branch orders and purchase terms that I accepted,
while the lines I did not tick stay in my cart.

**Why this priority**: Verified payment is the business gate for completing a
retail sale and for allowing fulfilment to begin.

**Independent Test**: A Member with a valid cart can review products grouped by
branch, choose fulfilment for each branch order, complete a matching VNPay
payment, and see the accepted branch orders become paid without partial orders
or duplicate payment effects.

**Acceptance Scenarios**:

1. **Given** a non-empty own cart containing one or more branch groups and at
   least one ticked line, **When** the Member opens checkout, **Then** the
   system revalidates every ticked line and
   shows current variants, quantities, prices, branch groups, fulfilment
   choices, applicable benefits, each branch order's separate shipping fee when
   GHTK is selected, and the combined payable total.
2. **Given** every ticked cart line, requested benefit, fulfilment choice,
   recipient data, and shipping quote is valid, **When** the Member accepts the
   complete quote, **Then** the system creates one complete branch order for
   each branch group of ticked lines, removes only those lines from the cart, holds the exact selected quantities and benefits, snapshots each
   applicable shipping fee, and creates the payment attempt with the original
   deadlines.
3. **Given** any ticked line is invalid, unavailable, or changed, **When**
   checkout is submitted, **Then** the system rejects the complete checkout and
   creates no partial branch order or partial hold.
3a. **Given** a cart with lines from two branches, **When** the Member ticks
   only the lines of one branch and completes checkout, **Then** exactly one
   branch order is created for that branch and the other branch's lines remain
   in the cart with their quantities. **Given** no line is ticked, **When** the
   Member tries to continue, **Then** checkout is not started.
4. **Given** a valid grouped payment attempt whose amount includes the sum of
   every branch order subtotal and its applicable GHTK shipping fee, **When**
   VNPay returns matching verified evidence for the full amount and currency,
   **Then** the system marks the grouped payment and every branch order as
   accepted exactly once.
5. **Given** a valid grouped checkout has an approved payable total of zero,
   **When** the Member accepts the complete quote, **Then** the system records
   one idempotent zero-total acceptance without initiating VNPay and makes the
   branch orders available for fulfilment exactly once.
5. **Given** a browser redirect, invalid signature, mismatched amount, late
   result, or duplicate provider event, **When** payment processing occurs,
   **Then** the system does not falsely mark the order as paid or repeat sale
   effects.
6. **Given** the same checkout command is retried unchanged, **When** the
   request is received again, **Then** the system returns the existing result
   without creating another branch order, hold, or payment attempt.

---

### User Story 3 - Review and choose order fulfilment (Priority: P1)

As a Member, I want to choose pickup or GHTK delivery during checkout and view
the resulting shipment progress so that I know how the order will be completed
and where the carrier currently reports it.

**Why this priority**: Fulfilment choice connects the paid retail sale to the
shop's preparation and handover process.

**Independent Test**: A Member can select fulfilment before payment, provide
valid GHTK recipient data when needed, and later view the returned carrier
status and estimated delivery information for the own order.

**Acceptance Scenarios**:

1. **Given** a Member has a valid cart, **When** the Member chooses pickup,
   **Then** the system excludes GHTK shipping fees and keeps the accepted order
   branch, product terms, and payment terms unchanged.
2. **Given** the Member chooses GHTK, **When** valid recipient name, phone,
   address, and optional note are submitted, **Then** the system requests a
   shipping quote and shows the resulting fee before payment acceptance.
3. **Given** GHTK does not support the recipient address or cannot provide a
   valid quote, **When** the Member submits checkout, **Then** the system blocks
   the GHTK option and provides safe correction or pickup guidance.
4. **Given** the Member has accepted checkout, **When** the Member needs a
   different fulfilment choice before payment, **Then** the system requires the
   Member to cancel the unpaid checkout and create a new checkout with a fresh
   quote; it does not modify the accepted checkout, order state, or payment
   quote.
5. **Given** a paid GHTK order has a provider tracking identifier, **When** the
   Member views the order, **Then** the system displays the mapped carrier
   status, last update time, and estimated delivery information when supplied,
   without presenting the estimate as a guarantee.
6. *(Session 2026-12-09)* **Given** the Member chooses "Giao hàng" and the
   selected address is in one of the branch's inner-city wards, **When** the
   quote is shown, **Then** that branch order shows "Shop giao nội thành" with a
   30,000 VND fee and asks for a delivery window ("Bất kỳ lúc nào" or "Giờ hành
   chính"), and GHTK is not called for it.
7. *(Session 2026-12-09)* **Given** the address is out of zone, **When** the
   quote is shown, **Then** the branch order shows "Giao qua GHTK" with the GHTK
   fee and no delivery window; **Given** that branch order's goods value is over
   20,000,000 VND, **Then** delivery is not offered for it and the Member must
   choose store pickup.
8. *(Session 2026-12-09)* **Given** any branch order uses delivery, **When** the
   Member reviews payment methods, **Then** only VNPay is offered.

---

### User Story 4 - Process and complete a retail order (Priority: P1)

**Owner decision (2026-10-30):** A Staff member assigned to the order's
location may mark a pickup order prepared at that location. Cross-location
Staff access is not permitted. For pickup, the customer shows their order
information to Staff, who checks it in person and records handover; no
additional QR scanner or second-account verification is required by FE-08.

As an authorized Staff member or delegated Manager, I want to process a paid
retail order and record the actual handover so that responsibility and order
milestones are auditable.

**Why this priority**: The shop must be able to complete pickup and physical
carrier handoff while the system creates and tracks the paid GHTK shipment
without unauthorized branch access or invalid state transitions.

**Independent Test**: An authorized shop actor can open an eligible paid order
within scope, prepare it, and record either a Staff-confirmed customer pickup or
the physical GHTK handoff after a successful provider shipment creation.

**Acceptance Scenarios**:

1. **Given** a paid order is within the actor's assigned branch/action scope,
   **When** the actor opens the retail order list, **Then** the system shows
   only orders the actor is permitted to process.
2. **Given** a paid order has a valid fulfilment choice, **When** the actor
   records preparation, **Then** the system advances the order to the valid
   preparation milestone and prevents later Member fulfilment edits.
3. **Given** a prepared pickup order and the customer shows the order to Staff,
   **When** an authorized Staff member confirms the actual handover, **Then**
   the system records pickup once with the Staff actor and time.
4. **Given** a paid order has GHTK fulfilment selected, **When** the system
   creates the shipment, **Then** it stores the provider tracking identifiers
   exactly once and makes the order eligible for preparation.
5. **Given** a prepared GHTK order with a valid provider tracking identifier,
   **When** the actor physically hands it to GHTK, **Then** the system records
   carrier custody once and starts the delivery-data retention clock.
6. **Given** an unpaid, wrong-branch, wrong-method, stale, duplicate, provider
   failure, or already-terminal order, **When** the actor or integration submits
   an operation, **Then** the system rejects or retries it safely without
   skipping milestones or repeating settlement.

---

### User Story 6 - Pay cash at the branch counter for a pickup order (Priority: P1)

As a Member collecting my order at the shop, I want to pay in cash when I pick
it up, so that I can buy even when the amount is below the VNPay minimum or I
prefer not to pay online. As Staff, I want to confirm the cash I received so
the order is completed and the money is recorded.

**Why this priority**: VNPay cannot take amounts under 5,000 VND, so without a
counter method some discounted pickup orders cannot be paid at all.

**Independent Test**: A Member checks out pickup-only lines with cash, the
goods are held, Staff of that branch confirms the exact amount when the Member
collects, and the order becomes paid and picked up; an uncollected order is
cancelled after 3 days.

**Acceptance Scenarios**:

1. **Given** every ticked branch order is store pickup, **When** the Member
   reviews checkout, **Then** both VNPay and cash at the counter are offered;
   **Given** any branch order uses GHTK, **Then** only VNPay is offered.
2. **Given** a 100,000 VND ring and a 98% voucher with pickup, **When** the
   Member chooses cash, **Then** the full 98,000 VND discount applies and
   2,000 VND is due at the counter; **When** the Member switches to VNPay,
   **Then** a new preview limits the discount so that 5,000 VND is paid.
3. **Given** the Member accepts a cash checkout, **When** acceptance succeeds,
   **Then** each branch order is `AWAITING_COUNTER_PAYMENT`, its goods and
   benefits are held until the 3-day pickup deadline, no VNPay attempt is
   created, and the order shows the amount to pay at each branch.
4. **Given** an `AWAITING_COUNTER_PAYMENT` order, **When** Staff of that branch
   confirms the exact payable amount with the amount received and change,
   **Then** the order becomes paid once, its held quantity is sold, its benefit
   share is settled, its earned points are granted, and Staff can record the
   handover; a repeated confirmation changes nothing.
5. **Given** Staff of another branch, an amount that differs from the payable
   amount, or an order that is already paid, cancelled, or expired, **When**
   confirmation is submitted, **Then** it is rejected and audited without a
   payment effect.
6. **Given** a cash branch order not confirmed within 3 days, or cancelled by
   the Member before confirmation, **When** the deadline passes or the Member
   cancels, **Then** the order is cancelled, its goods and point share are
   released, its lines return to the cart, and the voucher is returned only
   once every branch order carrying a share of the voucher discount ended
   unpaid. Other branch orders of the checkout are not affected.
7. **Given** a Manager with permitted branches, **When** the Manager opens the
   daily cash view, **Then** confirmed retail cash per branch and Vietnam
   calendar day is shown with each collection's order, amount, Staff and time.

---

### User Story 5 - View retail order history and details (Priority: P2)

**Owner decision (2026-10-30):** Display the latest catalogue product name,
SKU and size where available. The purchased variant, quantity and financial
amounts remain the immutable facts of the order. When current catalogue data
cannot be read, keep showing the saved order facts and leave those display
fields empty.

As a Member, I want to review my order history and order details so that I can
understand what I purchased and the current fulfilment milestone.

**Why this priority**: Order visibility supports customer self-service after
checkout without allowing access to another Member's data.

**Independent Test**: A Member can list and open only the Member's own orders,
including frozen items, amounts, payment state, and fulfilment evidence.

**Acceptance Scenarios**:

1. **Given** an authenticated Member requests order history, **When** the
   request is authorized, **Then** the system returns only that Member's
   permitted orders.
2. **Given** the Member opens an own-order reference, **When** the order exists,
   **Then** the system displays immutable purchase snapshots and current
   payment/fulfilment states.
3. **Given** the reference belongs to another Member or does not exist, **When**
   the request is submitted, **Then** the system does not reveal protected
   order information.

---

### User Story 7 - Inner-city delivery by the shop (Priority: P1, Session 2026-12-09)

As a Member living in the branch's inner city, I want the shop's own staff to
bring my ring at a time we agreed, let me check it before I sign, and show me who
is coming and when. As Staff, I want to take a packed order, agree the
appointment with the customer, and record each attempt so that the shop knows
what happened and what the customer owes or is owed.

**Why this priority**: The committee asked who delivers valuable rings, when,
where and how the handover is checked; inner-city delivery by the shop answers
that for most customers.

**Independent Test**: A Member with an inner-city address pays an order with
"Shop giao nội thành"; Staff pack it, one Staff takes it, schedules it, sets out
and records a successful, inspected delivery; the Member sees the shipper,
appointment and result in "Đơn của tôi".

**Acceptance Scenarios**:

1. **Given** a Manager of the branch opens "Vùng giao nội thành", **When** the
   page loads, **Then** it lists every `WARD` of the branch's province with the
   current inner-city wards ticked; **When** the Manager saves a ward of another
   province, a `COMMUNE` or a `SPECIAL_ZONE`, **Then** the server refuses it.
2. **Given** a paid `SHOP_DELIVERY` order packed by Staff, **When** a Staff
   member of the branch presses "Nhận giao", **Then** that Staff member becomes
   the Staff in charge once, and the Member sees that Staff member's name and
   phone until the order ends; a second Staff pressing at the same time gets a
   conflict.
3. **Given** the shipper has called the customer, **When** the shipper records a
   date within 3 days and a slot inside the order's delivery window, **Then** the
   appointment is saved and shown to the Member; a slot outside the window (for
   example 18:00 for "Giờ hành chính", or a Saturday) is refused.
4. **Given** a scheduled order that has not set out, **When** the customer asks
   for another slot, **Then** the shipper records a reschedule that is not an
   attempt; **When** it is the customer's third request, **Then** it is recorded
   as a failed attempt instead.
5. **Given** the shipper set out, **When** the customer inspects and signs,
   **Then** the shipper records "Giao thành công" with the inspection confirmed,
   the order becomes delivered and completed, and no return is offered.
6. **Given** the shipper set out, **When** the customer is absent, postpones, or
   does not answer three calls that day, **Then** the shipper records a failed
   attempt with that reason and the Member sees "Đang giao lần n/3" and the reason.
7. **Given** two failed attempts, **When** the shipper agrees a new appointment,
   **Then** the third attempt is scheduled without any extra fee.
8. **Given** the shop cannot keep an appointment, **When** the shipper records a
   shop-caused change, **Then** no attempt or reschedule is counted.
9. **Given** another Staff of the same branch delivers instead of the Staff in
   charge, **When** that Staff records the departure or result, **Then** it is
   accepted and stored with that Staff as actor, while the Member still sees the
   Staff in charge; **Given** a Manager or Staff of another branch, **Then** the
   server refuses it.

---

### User Story 8 - Failed delivery, switching to pickup, cancellation and refund (Priority: P1, Session 2026-12-09)

As a Member, I want to switch a delivery to store pickup, and to get my money
back when an order cannot be completed, and to see how much is refunded and when.
As a Manager, I want a list of refunds to make so that I can refund them in the
VNPay merchant portal and record the refund code.

**Why this priority**: Without it, a paid order that cannot be delivered or
collected stays open forever and the customer's money is not tracked.

**Independent Test**: A delivery order fails three times and is cancelled with a
goods-only refund request; a Manager marks it refunded with a code and the Member
sees the code; an uncollected pickup order is cancelled after 3 days the same way.

**Acceptance Scenarios**:

1. **Given** a third failed attempt, **When** it is recorded, **Then** the
   branch order is cancelled, a refund request for the goods value paid (without
   delivery fees) is created once, and the parcel waits for "Đã nhận lại hàng".
2. **Given** the inspection on delivery fails, **When** the shipper or the GHTK
   partner records it, **Then** the order is cancelled and the refund request is
   for the full amount paid for that branch order, including every delivery fee.
3. **Given** the GHTK partner records a return to the shop for another reason,
   **When** it is recorded, **Then** it is handled like three failed attempts.
4. **Given** an inner-city order not yet set out, or a GHTK order not yet
   collected by the courier, **When** the Member presses "Chuyển sang nhận tại
   cửa hàng", **Then** the order becomes a pickup order held 3 days at the
   branch; the delivery fee is refunded only when no attempt was made.
5. **Given** a paid pickup order ready for pickup, **When** 72 hours pass without
   handover, **Then** the system cancels it, returns its goods to stock and
   creates a refund request for the goods value paid.
6. **Given** a pending refund request of a delegated branch, **When** the Manager
   enters the VNPay refund transaction code and confirms, **Then** the request
   becomes "Đã hoàn tiền" once with the code, Manager and time, and the Member
   sees it; Staff, another branch's Manager, an empty code or a second
   confirmation are refused or change nothing.
7. **Given** a returned parcel, **When** Staff of the branch press "Đã nhận lại
   hàng", **Then** its quantities return to the branch's sellable stock once.

### Edge Cases

- The cart is empty, contains too many lines, or requests a quantity outside
  the permitted integer range.
- A product is unpublished, a variant is disabled, or available quantity
  changes between browsing and checkout.
- A promotion or loyalty request is no longer eligible or its policy is
  incomplete at checkout.
- Two Members compete for the last available quantity or benefit quota.
- The Member double-submits checkout, payment, fulfilment selection, or a
  retry after an uncertain response.
- Payment expires, fails, arrives late, has a mismatched amount/currency, or
  produces a duplicate/out-of-order provider event.
- The processing branch becomes inactive after an order is accepted.
- The Member submits incomplete GHTK recipient data or GHTK does not support
  the destination.
- GHTK fee quotation, shipment creation, status retrieval, or webhook delivery
  times out or returns an invalid response.
- A GHTK fee request fails or times out; the cart and current recipient draft
  remain available, no payment attempt is created, and the Member may retry or
  explicitly select pickup for the affected branch.
- A GHTK quote expires or changes before payment; the system shows the new fee
  and grouped total and requires explicit reconfirmation before payment.
- Approved GHTK Partner access is absent or the production integration is
  disabled; GHTK selection is unavailable with contact-Staff guidance while
  store pickup remains available.
- GHTK is unavailable for only one branch in a grouped checkout; that branch
  requires an explicit pickup selection and grouped-total reconfirmation while
  unaffected branches retain their eligible fulfilment choices.
- A shipment creation response is lost after GHTK has already accepted the
  partner order identifier.
- The same GHTK webhook is delivered more than once or arrives out of order.
- GHTK reports delivery delay, delivery failure, cancellation, or return; the
  system displays the mapped status but does not invent a refund or return
  resolution workflow.
- A Staff/Manager actor attempts a cross-branch operation or a transition
  that does not match the current state.
- Delivery recipient data reaches its retention deadline while an order's
  minimized handoff evidence must remain available.
- *(Session 2026-12-09)* A Manager removes a ward from the inner-city list while
  an accepted order to that ward exists: the accepted order keeps its frozen
  `SHOP_DELIVERY` method; only new quotes use the new list.
- Two Staff press "Nhận giao" on the same order at once: one becomes the shipper,
  the other gets a conflict.
- The Member presses "Chuyển sang nhận tại cửa hàng" while the shipper is
  recording the departure: whichever is committed first wins; the other is
  refused as stale.
- A refund request is marked refunded twice, or with an empty code: the second
  attempt changes nothing; an empty code is refused.
- A pickup order's 72-hour deadline passes while Staff are handing it over: the
  first committed action wins; a handover after the cancellation is refused.
- The branch's inner-city list is empty: every delivery of that branch goes to
  GHTK (or is pickup only above 20,000,000 VND).

## Requirements

### Functional Requirements

- **FR-08-001**: The system MUST allow only an authenticated, **email-verified** active Member (`emailVerified == true`; server returns `403 EMAIL_NOT_VERIFIED` otherwise) to create or modify a retail cart, request checkout shipping/benefit quotes, place a grouped retail checkout, initiate VNPay payment, or cancel an unpaid retail checkout/order. On the frontend, retail cart/checkout/order pages remain viewable for unverified Members, while initiating any purchase, cart-mutation, or cancellation action is blocked with a clear notification requiring email verification.
- **FR-08-002**: The system MUST accept only published, eligible, configured
  product variants, MUST limit a cart to at most 50 lines, and MUST accept an
  integer quantity from 1 through 99 per variant across all lines, subject to
  current logical availability.
- **FR-08-003**: The system MUST keep cart values indicative until checkout and
  MUST not create an order, payment, hold, or sold-quantity deduction from a
  cart edit alone.
- **FR-08-004**: The system MUST revalidate every ticked cart line, processing branch,
  current price, quantity, promotion, loyalty eligibility, fulfilment choice,
  recipient data, delivery coverage, and shipping quote before accepting
  checkout.
- **FR-08-005**: The system MUST group the ticked cart lines by their recorded
  processing branch and create either one complete branch order for every group
  together with the complete hold/benefit bundle, or no accepted branch orders
  and no partial bundle.
- **FR-08-005a**: The Member MUST be able to tick or untick each sellable cart
  line, all lines of one branch, or all lines, with every sellable line ticked
  by default. Benefit preview, shipping quote, and checkout requests MUST carry
  the ticked cart line identifiers; the server MUST reject an empty, duplicated,
  or unknown selection, and a request without a selection keeps the earlier
  whole-cart behaviour. *(Session 2026-11-25: the cart opens with no line ticked and
  "Mua lại" ticks only the lines it added back, so the automatic voucher applies only
  to ticked lines; the earlier "every sellable line ticked by default" is withdrawn.)* Accepting checkout MUST remove only the purchased lines
  from the cart; unticked lines MUST keep their quantities.
- **FR-08-006**: The system MUST freeze the accepted product/variant identity,
  quantity, branch, fulfilment method, recipient snapshot when applicable,
  currency, price, shipping fee, discount, payable amount, and applicable policy
  evidence for the order.
- **FR-08-007**: The system MUST allow at most one approved voucher and only
  the configured loyalty benefit combination; it MUST not silently invent,
  remove, or round a requested benefit.
- **FR-08-008**: The system MUST use a 10-minute payment-link deadline and a
  10-minute unpaid VNPay checkout-hold deadline (Session 2026-11-22); when no valid full payment
  is confirmed within that hold deadline, it MUST expire the hold and release
  the held quantities and benefits, while routing any later payment evidence to
  manual operational review. A checkout for which VNPay was never opened expires at
  that deadline; a checkout whose VNPay payment was opened is released at or after
  the deadline once the signed IPN or status query shows that no successful payment
  exists, and a result that cannot be confirmed stays in manual review without
  releasing or settling (FR-08-038; Session 2026-11-25).
- **FR-08-009**: The system MUST require one verified full payment matching the
  grouped checkout target, combined amount, and currency before marking the
  grouped payment and all branch orders complete, except that an approved
  zero-total grouped checkout MUST complete through one idempotent internal
  acceptance without initiating VNPay.
- **FR-08-010**: The system MUST reject browser-only success, invalid provider
  evidence, mismatched payment data, late payment, and duplicate payment
  effects without falsely completing the sale.
- **FR-08-011**: The system MUST make unchanged checkout and payment retries
  idempotent and MUST reject conflicting reuse of an existing command key.
- **FR-08-012**: The system MUST allow the order-owning Member to choose pickup
  or GHTK fulfilment independently for each branch order before accepting
  checkout; after acceptance, the chosen fulfilment method is immutable.
  *(Session 2026-12-09: the choice is pickup or delivery, and the delivery
  method, `SHOP_DELIVERY` or `GHTK`, follows the address (FR-08-053). The only
  later change allowed is the Member's switch to pickup of FR-08-068.)*
- **FR-08-013**: The system MUST validate GHTK recipient name, phone, address,
  and optional note before requesting a shipping quote; the validated recipient
  draft MUST remain only in the current checkout session until checkout
  acceptance, and the system MUST persist an order-specific immutable recipient
  snapshot only when the Member accepts the complete grouped checkout. Recipient
  name MUST contain 1–100 Unicode characters,
  domestic mobile phone MUST use 10 digits beginning with `0` or the equivalent
  `+84` form, address MUST contain 10–500 Unicode characters, and the optional
  note MUST contain at most 500 characters after trimming leading/trailing
  whitespace. The recipient is chosen from the Member's saved addresses: the
  default saved address is preselected when checkout opens and the Member may
  change it to any other saved address before acceptance.
- **FR-08-014**: The system MUST freeze the fulfilment method, recipient
  snapshot, and shipping fee after checkout acceptance. A Member needing a
  different fulfilment choice for an unpaid checkout MUST cancel it and create a
  new checkout with a fresh quote; no fulfilment change may reprice or change an
  accepted or paid order.
- **FR-08-015**: The system MUST restrict Staff and Manager order operations by
  current account status, assigned branch, delegated action, and current order
  state.
- **FR-08-016**: The system MUST require verified payment, valid preparation,
  and the correct current state before recording pickup or carrier handoff.
- **FR-08-017**: Pickup is recorded by Staff of the order's branch when the customer
  gives the order code (Session 2026-11-25, owner decision; this replaces the earlier
  requirement to verify the signed-in owning Member at the counter).
- **FR-08-018**: The system MUST record carrier, provider tracking identifier,
  operational actor, and actual handoff time for a completed GHTK handoff.
- **FR-08-019**: The system MUST expose mapped GHTK shipment statuses and
  provider-supplied estimated delivery information when available, while not
  treating an estimate as a delivery guarantee or creating a refund/return
  resolution workflow. *(Session 2026-12-09: failed deliveries, GHTK returns and
  uncollected pickups now cancel the order with a manual refund request,
  FR-08-069 to FR-08-074; returns after sign-off stay out of scope.)*
- **FR-08-020**: The system MUST allow a Member to view only the Member's own
  retail order history and details, including frozen item and payment facts.
- **FR-08-021**: The system MUST record safe audit evidence for accepted,
  rejected, duplicate, stale, and failed retail-order attempts without storing
  raw credentials, payment secrets, or unnecessary personal data.
- **FR-08-022**: The system MUST send only approved workflow notifications and
  MUST not treat email delivery as a business decision or payment proof.
  *(Session 2026-12-09: FE-08 sends no email or SMS; the customer follows
  "Đơn của tôi".)*
- **FR-08-023**: The system MUST delete or irreversibly obscure GHTK recipient,
  contact, address, and optional note data 30 days after the original actual
  handoff while preserving minimized order, payment, and custody evidence.
- **FR-08-024**: The system MUST request and snapshot the GHTK delivery fee and
  any explicitly approved mandatory surcharge separately for each branch order
  before payment when GHTK fulfilment is selected, MUST display those fees as
  separate checkout line items, MUST exclude unapproved optional components
  such as insurance fees, and MUST include the sum of accepted charges in the
  Member's single VNPay payable amount.
> **Session 2026-11-25 (V1 scope):** FR-08-025 to FR-08-034 (creating the GHTK
> shipment by API, retrying creation, webhook and status-API tracking, provider estimated
> delivery) and the provider part of FR-08-018 and FR-08-019 are deferred beyond V1. V1
> creates the shipment record inside the platform with an internal tracking number
> (`mockTrackingNumber`); the courier steps are recorded by the GHTK partner account
> (role `CARRIER`) in the simulated portal of Session 2026-11-20; GHTK is called only
> for the delivery fee (FR-08-024).
> **Session 2026-12-11 (approved):** with live shipments on, FR-08-079 to FR-08-086
> apply instead; FR-08-025 is amended to create the GHTK order at "Đã chuẩn bị xong".

- **FR-08-025**: After verified full payment, the system MUST create the GHTK
  shipment once using the accepted partner order identifier and MUST persist the
  returned provider label/tracking identifiers without creating COD collection.
- **FR-08-026**: A GHTK shipment-creation timeout or ambiguous response MUST be
  retryable and MUST not create a duplicate provider shipment or change the
  already accepted payment result.
- **FR-08-027**: The system MUST accept GHTK webhook updates idempotently,
  acknowledge successfully received valid updates, and retain safe normalized
  status evidence without storing raw provider secrets or payloads.
- **FR-08-028**: The system MUST use the GHTK status-retrieval API as a fallback
  when webhook delivery is missing, stale, or requires reconciliation.
- **FR-08-029**: The system MUST map provider status codes to a controlled
  customer-facing status vocabulary and MUST preserve the provider code for
  authorized operational diagnosis.
- **FR-08-030**: Customer-facing tracking MUST expose only the Member's own
  permitted order status, last update time, and estimated delivery information;
  it MUST not expose provider credentials, raw callback data, or unnecessary
  recipient PII.
- **FR-08-031**: When approved GHTK Partner access is unavailable or the
  production GHTK integration is disabled, the system MUST display safe
  contact-Staff guidance, MUST prevent GHTK selection, MUST continue to offer
  store pickup, and MUST NOT substitute mock responses or an unapproved manual
  carrier workflow.
- **FR-08-032**: When GHTK is unavailable for only one branch in a grouped
  checkout, the system MUST require the Member to select pickup for that branch,
  MUST preserve eligible fulfilment choices for unaffected branches, MUST
  recalculate and require confirmation of the complete grouped total, and MUST
  NOT silently change fulfilment or remove items.
- **FR-08-033**: When an accepted GHTK quote expires or changes before payment
  initiation, the system MUST obtain a new quote, MUST display the fee
  difference and recalculated grouped total, and MUST require the Member to
  confirm the complete checkout again before creating a payment attempt; it
  MUST NOT silently change the payable amount or redirect to VNPay.
- **FR-08-034**: When a GHTK fee request fails or times out, the system MUST
  preserve the Member's cart and recipient draft within the current checkout
  session, MUST create no payment attempt, and MUST allow the Member to retry
  the quote or explicitly change only the affected branch to pickup.
- **FR-08-035**: FE-08 MUST request promotion and loyalty benefit previews
  through `loyaltypromotion::facade` using trusted server-priced checkout facts;
  it MUST NOT trust browser-supplied prices, discounts, point values, or payable
  totals. Its accepted selection MUST use the FE-06 canonical `choice`,
  `voucherCode`, and `requestedPoints` fields, and shipping fees MUST be
  excluded from the discount and point-earning base. A cart, selected-benefit,
  fulfilment, or shipping-quote/fee change MUST invalidate the prior
  preview/acceptance and require the Member to accept the recalculated complete
  total again. The recalculation runs automatically; pressing "Place order"
  while the latest recalculated total is displayed is that acceptance.
- **FR-08-036**: When the Member accepts a grouped checkout, FE-08 MUST call
  `reserveAcceptedTransaction` in the same source transaction that creates all
  branch orders, inventory holds, immutable price snapshots, and benefit holds;
  failure of any required operation MUST roll back the complete acceptance.
- **FR-08-037**: After verified full payment or approved zero-total acceptance,
  FE-08 MUST settle reserved benefits exactly once, using the same source
  reference and idempotent outcome version for retries. *(Session 2026-12-12,
  FE-06 D-016: every checkout is accepted with one FE-06 part per branch order;
  a branch order's earned points are granted when it is delivered or picked up
  (FR-08-074), not at payment. A cash branch order still earns when its cash is
  collected. Checkouts accepted before this change earned at payment and keep
  those points.)*
- **FR-08-038**: After authoritative unpaid payment failure or expiry, FE-08
  MUST release held benefits, mark pending point earning ineligible, release
  inventory holds, and restore the source cart. Ambiguous, late, or conflicting
  payment evidence MUST remain unresolved for reconciliation and MUST NOT
  automatically release, consume, grant, or extend benefits. A
  `PAYMENT_INITIATED` checkout still unpaid five minutes after its hold
  deadline without a verified success counts as an authoritative unpaid
  expiry (Session 2026-11-29); payment evidence arriving afterwards goes to
  reconciliation and the Member contacts the shop.
- **FR-08-039**: The order-owning Member MUST be able to cancel an accepted
  unpaid checkout ("Hủy đơn") while it is `ACCEPTED_UNPAID`, and also while a
  VNPay checkout is `PAYMENT_INITIATED` because the Member opened VNPay without
  paying (Session 2026-11-18). The system MUST immediately release its
  inventory and held benefits, restore the cart, and record the cancellation
  once; a repeated cancel returns the same result. The grouped checkout MUST
  move from `ACCEPTED_UNPAID` to `PAYMENT_INITIATED` only when the server has
  persisted the VNPay initiation attempt and its `paymentInitiatedAt` time. A
  VNPay payment that still arrives after the cancellation MUST NOT settle the
  order; it goes to the Manager reconciliation queue (`LATE_OR_INVALID_STATE`).
  A paid checkout, and a counter-cash branch order whose payment Staff already
  confirmed, cannot be self-cancelled.
- **FR-08-040**: For every GHTK branch quote, the system MUST calculate the
  estimated chargeable weight as 50 grams multiplied by the total ordered-ring
  quantity in that branch. The 50 grams include packaging, the calculation MUST
  be performed server-side, and the resulting branch weight MUST be included in
  the quote and accepted shipment snapshot. V1 MUST NOT request or accept a
  per-product, per-variant, or Staff-entered weight override.

#### Counter cash payment (decision 2026-11-12)

- **FR-08-041**: The checkout MUST offer the payment methods `VNPAY` and
  `CASH_AT_COUNTER`. `CASH_AT_COUNTER` MUST be offered only when every branch
  order of the checkout uses store pickup; a checkout with any GHTK branch
  order MUST use `VNPAY`. The method is part of the benefit preview and the
  accepted checkout; changing it invalidates the preview and requires the
  Member to review and accept again. GHTK cash-on-delivery and direct bank
  transfer are not offered. *(Session 2026-12-09: "any GHTK branch order" reads
  "any delivery branch order", `SHOP_DELIVERY` or `GHTK`; delivery is prepaid.)*
- **FR-08-042**: The 5,000 VND VNPay minimum MUST apply only to `VNPAY`: FE-08
  sends the minimum to FE-06 for a VNPay checkout and no minimum for a cash
  checkout. A cash checkout may have any payable amount of 1 VND or more; a
  zero-total checkout keeps the internal acceptance of FR-08-037. The system
  MUST NOT raise an amount, waive a remainder, or silently change a benefit.
- **FR-08-043**: Accepting a cash checkout MUST use the same atomic acceptance
  as FR-08-005/FR-08-036 (holds, benefit reservation, immutable snapshots) but
  MUST NOT create a VNPay attempt. Each branch order MUST enter
  `AWAITING_COUNTER_PAYMENT` with a pickup deadline 72 hours after
  acceptance, and its holds and reserved benefits MUST last until that
  deadline instead of the 10-minute payment hold. `AWAITING_COUNTER_PAYMENT`
  is the business name of a checkout in `ACCEPTED_UNPAID` with payment method
  `CASH_AT_COUNTER` and a `counterPaymentDeadline`; it never moves to
  `PAYMENT_INITIATED`, and expiry/cancellation reuse the unpaid release flow.
- **FR-08-044**: The checkout discount MUST be allocated to branch orders from
  the FE-06 eligible lines, so each branch order has its own discount, points
  share, and payable cash amount; no branch order may become negative. For a
  cash checkout FE-08 MUST accept it with one FE-06 settlement part per branch
  order (`partRef` = branch order id, its quote lines) and MUST use the shares
  FE-06 returns as each branch order's discount.
- **FR-08-045**: Only authenticated Staff assigned to the order's branch MAY
  confirm a counter cash collection; a Manager MAY NOT, because the counter
  handover stays with Staff (Thinh, 2026-11-25, T089).
  The confirmation MUST be for the exact payable amount of that branch order
  in one collection (no partial payment) and MUST record the amount collected,
  actor, branch, order, and time (no cash-received or change entry, Session 2026-11-20). In one transaction it MUST
  mark the branch order paid, convert its held quantity to a sale, settle its
  benefit share, and grant its earned points. Staff do not record the handover separately: payment, preparation and handover
  are recorded in the same transaction (`/counter-cash-handovers`, Session
  2026-11-20). A repeated
  confirmation MUST be a no-op; a second confirmation of the same order MUST
  never record a second collection.
- **FR-08-046**: Before Staff confirmation the Member MAY cancel a cash branch
  order. At the pickup deadline an unconfirmed cash branch order MUST be
  cancelled automatically. Both MUST release its holds and its points share,
  restore its lines to the cart, and release its FE-06 part
  (`RETAIL_BRANCH_CANCELLED_BEFORE_PAYMENT` or `RETAIL_BRANCH_UNPAID_EXPIRY`);
  FE-06 returns the voucher once every branch order carrying a voucher share
  ended unpaid. Staff confirmation sends `RETAIL_BRANCH_PAID` for that branch
  order only. Other branch orders stay as they are; the checkout becomes paid
  when its last branch order is decided and at least one was paid, cancelled
  when all were cancelled, else expired. Confirmation after cancellation or
  expiry MUST be rejected.
- **FR-08-047**: A Manager MUST be able to view, read-only and only for
  permitted branches, the confirmed retail cash per branch and Vietnam
  calendar day (count and total applied amount) and the collections behind
  it. Each collection MUST be stored with branch, local business date, amount,
  change, actor, and order so that a future branch cash book shared with
  workshop can include it without migration of meaning.
- **FR-08-048**: A Manager MUST be able to view, read-only and only for
  permitted branches, retail checkouts whose VNPay result needs manual
  reconciliation (late evidence or an unresolved status query). The view MUST
  NOT settle, refund, or release anything automatically.
- **FR-08-049**: A cash-confirmed branch order MUST be exposed to FE-10 as a
  verified retail payment whose payment time is the Staff confirmation time
  and whose revenue is its product value after the allocated discount. An
  unconfirmed, cancelled, or expired cash order MUST NOT be exposed as paid.
- **FR-08-050**: The Member order page MUST group the Member's branch orders
  into the tabs All, Awaiting payment, To ship, Shipping, Awaiting store pickup,
  Delivered, and Cancelled (seven tabs, Session 2026-11-18), each with its count, and MUST offer per card only
  the actions valid in that state: pay or cancel an unpaid VNPay checkout,
  cancel an unconfirmed cash order, and buy again a delivered or picked-up order, or a
  cancelled one, by adding its lines back to the cart (Session 2026-11-25). Paying an unpaid VNPay checkout pays all branch
  orders accepted together in it. *(Session 2026-12-09: the tabs stay; a
  `SHOP_DELIVERY` order is in To ship until a shipper takes it and in Shipping
  afterwards, a cancelled paid order shows its refund status in Cancelled, and
  the card offers "Chuyển sang nhận tại cửa hàng" when FR-08-068 allows it.)*
- **FR-08-051**: The Staff retail order page MUST show, only for the actor's
  branches, the six tabs Đơn hàng cần chuẩn bị, Chờ ĐVVC lấy hàng, Đã bàn giao ĐVVC, Chờ
  thu tiền mặt, Chờ khách nhận and Hoàn thành (Session 2026-11-20) with counts, a search by order code or
  recipient, and a summary of today's confirmed cash, holds expiring within 24
  hours, and open tasks. The former pickup-desk and shipment addresses MUST
  open the corresponding tab. The page MUST sit in the operations workspace
  (sidebar navigation, link back to the Staff/Manager home) and be listed on
  the Staff home. *(Session 2026-12-09 adds the tabs Chờ nhận giao (packed
  `SHOP_DELIVERY` orders without a shipper), Đơn tôi giao (the actor's own
  active deliveries) and Chờ nhận lại hàng (cancelled parcels on their way back),
  FR-08-077.)*
- **FR-08-052**: Every branch order MUST show the same display code to Member
  and Staff: "ML" + order date (yyMMdd, Vietnam time) + the first eight
  characters of the order id (e.g. ML26111213B6C582). The code is derived, not
  stored, and is searchable on both pages. Clicking an order card MUST expand
  its details in place (Member: code, time, branch, fulfilment, payment and
  amount breakdown; Staff: code, time, payment or cash record, recipient
  contact and shipment history).

#### Delivery policy (decision 2026-12-09)

Delivery zone, fee and payment

- **FR-08-053**: A branch order's fulfilment method MUST be `PICKUP`,
  `SHOP_DELIVERY` or `GHTK`. The Member chooses pickup or delivery; for delivery
  the server MUST derive the method from the selected saved address: `SHOP_DELIVERY`
  when the address's province is the branch's province and its commune code is
  in the branch's inner-city list, otherwise `GHTK`. The browser MUST NOT choose
  between `SHOP_DELIVERY` and `GHTK`, and the server MUST re-derive the method
  at acceptance. The method is frozen at acceptance (FR-08-014); a later change of
  the inner-city list does not change an accepted order.
- **FR-08-054**: Only a commune of type `WARD` in the branch's province of the
  active administrative directory MAY be an inner-city ward. A Manager delegated
  to the branch MUST be able to view the branch's province, the list of every
  `WARD` of that province as suggestions (searchable by name), and the current
  inner-city wards, and MUST be able to save a new set; the server MUST refuse a
  `COMMUNE`, a `SPECIAL_ZONE`, a ward of another province or an unknown code, and
  MUST reject a stale save (version). Staff, Members and Managers of other
  branches MUST NOT change the list.
- **FR-08-055**: Each branch's province MUST be configured by the system (seeded
  per branch), not by the Manager. A branch without a province or without any
  inner-city ward MUST send every delivery to GHTK.
- **FR-08-056** *(amended 2026-12-21 by FR-08-096: the fee is the branch's own,
  30,000 VND being the default)*: The `SHOP_DELIVERY` fee MUST be 30,000 VND per branch order,
  configured server-side, frozen at acceptance and covering all three attempts.
  There MUST be no free-shipping threshold. The fee MUST be shown as the branch
  order's shipping line, included in the VNPay payable amount and excluded from
  the discount and point-earning base like the GHTK fee (FR-08-035). GHTK MUST NOT
  be called for a `SHOP_DELIVERY` branch order. `GHTK` keeps the quoted fee of
  FR-08-024.
- **FR-08-057**: A branch order whose goods value (sum of list unit price ×
  quantity, before any discount) is over 20,000,000 VND MUST NOT use `GHTK`; when
  its address is out of zone the checkout MUST show that only store pickup is
  available for that branch and MUST refuse acceptance with delivery.
  20,000,000 VND exactly is allowed. `SHOP_DELIVERY` has no value limit.
- **FR-08-058**: For `SHOP_DELIVERY` the Member MUST choose a delivery window at
  checkout: `ANY_TIME` ("Bất kỳ lúc nào", 8:00–20:00 every day) or
  `OFFICE_HOURS` ("Giờ hành chính", 8:00–17:00 Monday to Friday), default
  `ANY_TIME`. The window is frozen at acceptance. `GHTK` and `PICKUP` have no
  window. A delivery branch order MUST be paid by VNPay (FR-08-041).

Inner-city delivery by the shop

- **FR-08-059**: A `SHOP_DELIVERY` shipment MUST follow: `PREPARING` (Đang chuẩn
  bị hàng) → `AWAITING_SHIPPER` (Chờ nhận giao, packed) → `SCHEDULING` (Chờ hẹn
  giao, shipper assigned) → `SCHEDULED` (Đã hẹn giao) → `OUT_FOR_DELIVERY` (Đang
  giao) → `DELIVERED` (Đã giao). A counted failure moves it back to `SCHEDULING`
  after the first and second failure, and to `RETURNING` (Chờ nhận lại hàng)
  after the third. A failed
  inspection also moves it to `RETURNING`; Staff confirmation moves `RETURNING` to
  `RETURNED`. A switch to pickup ends it in `SWITCHED_TO_PICKUP`. `DELIVERED`,
  `RETURNED` and `SWITCHED_TO_PICKUP` are terminal. Every other move MUST be
  refused, and every move MUST check the shipment version.
- **FR-08-060**: An active Staff member assigned to the branch MAY press "Nhận
  giao" on an `AWAITING_SHIPPER` shipment and become the Staff in charge
  ("shipper") once; the server MUST store that account and a snapshot of their
  display name and phone, which the Member sees and which MUST NOT change
  afterwards, and MUST refuse when the Staff account has no phone number. A
  Manager MUST NOT become a shipper. Any active Staff of the branch MAY record
  the appointment, reschedule, departure and result of FR-08-061 to FR-08-065
  (in practice another Staff may deliver instead of the one in charge); each
  record stores its actual actor. There is no take-over action (Thinh,
  2026-12-09).
- **FR-08-061**: The shipper MUST record each appointment after calling the
  customer: a date from today to today + 3 days (Vietnam time) and a slot
  `MORNING` (8:00–12:00), `AFTERNOON` (12:00–17:00) or `EVENING` (17:00–20:00)
  that lies inside the delivery window; `OFFICE_HOURS` allows only `MORNING` and
  `AFTERNOON` on Monday to Friday. Recording moves `SCHEDULING` to `SCHEDULED`.
- **FR-08-062**: Before departure the shipper MAY record a new appointment in
  `SCHEDULED` as either a customer reschedule or a shop-caused change. A
  customer reschedule does not count as an attempt; at most two per order are
  allowed, and a third customer request MUST be recorded as a failed attempt
  (`CUSTOMER_RESCHEDULED_TOO_OFTEN`) instead. A shop-caused change (shipper
  unavailable, shop missed the appointment) MUST never count as an attempt or a
  reschedule and MUST record its reason.
- **FR-08-063**: The shipper presses "Bắt đầu giao" to move `SCHEDULED` to
  `OUT_FOR_DELIVERY`, which starts attempt *n* (n = counted failures + 1, at most
  3). "Bắt đầu giao" and "Giao thành công" MUST be refused
  (`RETAIL_BEFORE_APPOINTMENT`) before the appointment date and, on that date,
  before the start of its slot (Vietnam time); a customer who wants the goods
  earlier is a customer reschedule first (FR-08-062), and a passed appointment
  stays deliverable (Session 2026-12-22). A failed attempt MUST be recorded with one reason: `NO_ANSWER` (three
  unanswered calls in one day, allowed in `SCHEDULING`, `SCHEDULED` or
  `OUT_FOR_DELIVERY`), `CUSTOMER_POSTPONED` (after departure) or
  `CUSTOMER_ABSENT` (on arrival), plus the reschedule failure of FR-08-062. Each
  counted failure MUST store the attempt number, reason, optional note, shipper
  and time.
- **FR-08-064**: "Giao thành công" MUST require the shipper to confirm that the
  customer inspected the goods with the shipper (đồng kiểm) and signed. When the
  receiver is not the recipient on the order, the shipper MUST check that the
  receiver gives the correct order code (FR-08-052) and MUST enter the
  receiver's name. It MUST
  move the shipment to `DELIVERED`, set the branch order delivered and completed
  with the delivery time (received time, Session 2026-11-20), and record
  the shipper. No return or exchange MAY be requested afterwards.
  *Change approved 2026-12-12 (requested by thinh, Tech Lead: Phan Sơn):* the
  details of a delivered or cancelled `SHOP_DELIVERY` order on the Member card
  keep "Người giao: <name> · <phone>" (FR-08-075 shows the delivery lines only
  while the order is on its way). Also: the
  Staff screen offers no substitute receiver; "Giao thành công" always records
  the recipient on the order (`receivedByRecipient = true`). The server still
  accepts and checks a substitute receiver, so the rule can come back without a
  backend change.
- **FR-08-065**: "Đồng kiểm không đạt" (wrong item, size or condition, the shop's
  fault) MUST cancel the branch order, move the shipment to `RETURNING` and
  create a full refund request (FR-08-071).
- **FR-08-066**: No attempt MUST carry an extra fee: after the first or second
  counted failure the shipment returns to `SCHEDULING` and the next appointment
  is agreed as in FR-08-061. *(Thinh, 2026-12-09: the earlier third-attempt fee
  of 30,000 VND, its separate VNPay payment and the `AWAITING_SURCHARGE` state
  are withdrawn.)*
- **FR-08-067**: The third counted failure MUST cancel the branch order, move the
  shipment to `RETURNING` and create a goods-only refund request (FR-08-071).

Switching to pickup, pickup hold, GHTK returns

- **FR-08-068**: The order-owning Member MAY switch a paid delivery branch order to
  store pickup ("Chuyển sang nhận tại cửa hàng") while a `SHOP_DELIVERY` shipment is
  `PREPARING`, `AWAITING_SHIPPER`, `SCHEDULING` or `SCHEDULED`,
  or a `GHTK` shipment is `PREPARING` or `READY_FOR_CARRIER`. The switch MUST end the
  shipment in `SWITCHED_TO_PICKUP` and make the branch order a pickup order:
  ready for pickup at once when the parcel was already packed (Staff then hand
  it over without preparing it again, Session 2026-12-14), otherwise after
  Staff finish preparing it. A refund request for the delivery fee MUST be
  created only when no attempt was started (for `GHTK`: always, since the
  courier never collected it). The fulfilment method stays recorded as the original one with
  the switch time, so that reports keep the history. A switch on any other state
  MUST be refused.
- **FR-08-069**: Every paid pickup branch order (VNPay or zero-total at checkout,
  or switched by FR-08-068) MUST get a pickup deadline 72 hours after it becomes
  ready for pickup, shown to the Member and Staff. A scheduled job MUST cancel a
  branch order still not handed over at the deadline, return its quantities to
  the branch's sellable stock at once, and create a goods-only refund request.
  Cash pickup orders keep FR-08-043/FR-08-046. Orders that were ready for pickup
  before this rule is released get no deadline.
- **FR-08-070** *(amended Session 2026-12-12)*: A GHTK return MUST come from
  GHTK's own status (FR-08-082): the shipment moves to `RETURNING`, the branch
  order is cancelled with `CARRIER_RETURNED` (the customer could not be reached
  or refused) and a goods-only refund request is created. The simulated partner
  portal MUST NOT record any step or result of a retail shipment;
  `INSPECTION_FAILED` with its full refund is recorded only on shop delivery
  (FR-08-065). V1 does not model GHTK's own retries.

Refunds, stock and benefits

- **FR-08-071**: A paid branch order cancelled by FR-08-065, FR-08-067, FR-08-069
  or FR-08-070, or switched by FR-08-068, MUST create exactly one refund request
  per cause with the amount below, computed server-side from the frozen amounts;
  a request whose amount is 0 MUST NOT be created.

  | Cause | Refund amount |
  | --- | --- |
  | Third failed attempt; GHTK return (`CARRIER_RETURNED`) | goods paid = branch payable − shipping fee |
  | Inspection failed (shop's fault) | full branch payable (goods and shipping fee) |
  | Pickup not collected in 72 hours | goods paid = branch payable − shipping fee |
  | Switched to pickup | shipping fee, only when no attempt started |

  A refund request starts `PENDING` ("Chờ hoàn tiền") and carries the branch
  order, cause, amount, original VNPay transaction reference, branch and time.
- **FR-08-072**: Only a Manager delegated to the branch MAY mark a `PENDING`
  refund request `REFUNDED` ("Đã hoàn tiền"), after refunding it in the VNPay
  merchant portal, by entering the VNPay refund transaction code (1–64 visible
  characters) and confirming. The server MUST store the code, Manager and time,
  MUST make a repeated confirmation a no-op, and MUST NOT call any VNPay refund
  API or change the amount. Staff, Members and Managers of other branches MUST be
  refused. *(Session 2026-12-11: on the VNPay sandbox, which has no portal refund,
  the Manager records a demo code such as `DEMO-0001`. Session 2026-12-19: the
  pending list is newest first.)*
- **FR-08-073**: Staff of the branch MUST confirm "Đã nhận lại hàng" for a
  `RETURNING` shipment; the confirmation moves it to `RETURNED` and returns its
  quantities to the branch's sellable stock exactly once.
- **FR-08-074**: When a paid branch order is delivered or picked up, FE-08 MUST
  report `RETAIL_BRANCH_COMPLETED` for it to FE-06, which grants its earned
  points once. When a paid branch order is cancelled (FR-08-065, FR-08-067,
  FR-08-069, FR-08-070), FE-08 MUST report `RETAIL_BRANCH_CANCELLED_AFTER_PAYMENT`,
  which gives back the points used by that branch order and gives back the
  voucher when it is still valid and every branch order carrying its share has
  ended unpaid or cancelled. Earned points are never taken back: a branch order
  earns only once it is handed over, so a cancelled one has earned nothing.
  Both outcomes are sent after the handover or cancellation has committed, in a
  separate transaction. The branch order keeps `benefit_earn_state` or
  `benefit_restoration_state` `PENDING` until FE-06 accepts (`DONE`), and a job
  retries pending ones, so FE-06 never blocks the handover, cancellation or
  refund. For a checkout accepted before parts existed, a handover sends nothing
  (`NOT_NEEDED`: it earned at payment); a cancellation sends
  `RETAIL_CANCELLED_AFTER_PAYMENT` for the whole checkout only when it has one
  branch order, otherwise it stays `PENDING`. *(Session 2026-12-12, FE-06
  T144/D-016; replaces "takes back the points earned".)*

Visibility, audit and pages

- **FR-08-075**: The Member order card MUST show, for its own branch orders only:
  the delivery method and fee; for `SHOP_DELIVERY` the delivery window, the
  shipper's name and phone once assigned, the current appointment (date and
  slot), "Đang giao lần n/3", each counted failure with reason and time, and the
  reschedules used; the pickup deadline for pickup orders; and for a cancelled
  paid order the cause, the refund amount and status, and the refund transaction
  code once refunded. It MUST NOT show internal notes, other Members' data or the
  Staff account id.
- **FR-08-076**: Every delivery action (take, appointment, reschedule, shop
  change, departure, success, failure, inspection failure, switch, return,
  received back, refund) MUST be stored in the shipment or refund history with
  actor, time, previous and new state and reason; a stale or repeated command
  MUST NOT create a second effect.
- **FR-08-077**: The Staff retail page MUST add the tabs Chờ nhận giao, Đơn tôi
  giao and Chờ nhận lại hàng (FR-08-051) with counts, and each card MUST offer
  only the actions valid for the actor and state. *(Session 2026-12-10: Đơn tôi
  giao also shows the section "Đồng nghiệp đang giao" with the branch's other
  active shop deliveries; its count is the actor's own deliveries only.)*
- **FR-08-078**: The Manager MUST have two pages, limited to delegated branches:
  "Vùng giao nội thành" (`/manager/retail-delivery-zones`, FR-08-054) and "Hoàn
  tiền bán lẻ" (`/manager/retail-refunds`, list of pending and refunded requests
  with FR-08-072). A cancelled paid branch order MUST be exposed to FE-10 as
  cancelled with its refund amount so that revenue excludes it (FR-08-049).

Live GHTK shipments (Session 2026-12-11, approved by Tech Lead Phan Sơn)

- **FR-08-079**: With live shipments on, "Đã chuẩn bị xong" on a `PREPARING`
  GHTK shipment MUST create one GHTK order with: partner order id
  `<branch order id>-<round>` (round 1, raised only by FR-08-081); one product
  line "Nhẫn Mland" with the ring count as quantity and 0.05 kg each (FR-08-040);
  declared value = goods value (FR-08-057); recipient name, phone, address,
  ward, province and district when stored, hamlet "Khác"; the configured pickup
  name, address, ward, district, province and phone; `pick_money=0`,
  `is_freeship=1`, `transport=road`, `pick_option=cod`, tags 2 and 10. On
  success the shipment MUST store the GHTK label, status code and time, GHTK's
  fee and estimated pick and delivery text, and move to `READY_FOR_CARRIER`. The
  fee the Member paid never changes.
- **FR-08-080**: A GHTK refusal (for example 422 code 30311, missing ward) MUST
  keep the shipment `PREPARING` with creation state `FAILED` and show GHTK's
  message to Staff, who may press "Đã chuẩn bị xong" again. A timeout, network
  error or 5xx MUST keep it `PREPARING` with creation state `UNKNOWN`; the next
  press or the status job MUST first read the order by partner id and adopt it
  when it exists. `ORDER_ID_EXIST` for the same partner id MUST adopt the label
  it returns. A retry never uses a new partner id and never touches the payment
  (FR-08-026). While `PREPARING` the Member may still switch to pickup.
- **FR-08-081**: When the Member switches a live `READY_FOR_CARRIER` shipment to
  pickup (FR-08-068), the server MUST cancel the GHTK order and then read its
  status, again a few times a short while apart while GHTK still shows a status
  before pickup (1, 2, 7, 8, 12) or none; only status -1 lets the switch go on.
  Otherwise it MUST refuse with `RETAIL_SWITCH_PENDING` when the status is
  still one before pickup or unreadable ("Đã gửi yêu cầu huỷ tới GHTK nhưng GHTK
  chưa xác nhận. Đơn sẽ tự chuyển sang nhận tại cửa hàng khi GHTK huỷ xong; bạn
  cũng có thể thử lại sau ít phút.", Session 2026-12-14; the request is kept and GHTK's
  -1 finishes the switch), with `RETAIL_SWITCH_NOT_ALLOWED` when GHTK already
  has the parcel (read before any cancel is sent), or with `RETAIL_INTEGRATION_UNAVAILABLE`
  when GHTK cannot be reached. A GHTK
  cancellation the shop did not ask for (no pending Member switch), before pickup, MUST move the shipment
  back to `PREPARING` (action `GHTK_CANCELLED`), raise the round, and show Staff
  "GHTK đã huỷ đơn" so they press "Đã chuẩn bị xong" again.
- **FR-08-082**: The webhook and the status job MUST apply GHTK's status with
  this mapping and never move a shipment backward (a jump applies the moves in
  between in order):

  | GHTK status | Platform |
  | --- | --- |
  | 1, 2, 7, 8, 12 | stays `READY_FOR_CARRIER` |
  | 3, 4, 9, 10 | `HANDED_TO_CARRIER` |
  | 5, 6 | `DELIVERED` |
  | 11, 20, 21 | `RETURNING`; the paid branch order is cancelled with `CARRIER_RETURNED` and the goods-only refund is requested in the same transaction (FR-08-071) |
  | -1 | FR-08-081 |
  | 13 and any other code | stored for Staff and Manager, no move |
  | 45, 49, 123, 127, 128, 410 | ignored (GHTK marks them informational) |

  `RETURNED` and the stock return still need Staff "Đã nhận lại hàng"
  (FR-08-073). Every applied move MUST write a history entry with actor "GHTK"
  and the GHTK status and reason codes.
- **FR-08-083**: The webhook `POST /api/v1/integrations/ghtk/shipment-updates?hash=<secret>`
  MUST answer 401 and store nothing when the secret is missing or wrong. With
  the right secret it MUST answer 200, find the shipment by label (or partner
  id), ignore an unknown one, and MUST NOT trust the status in the body: it
  reads the current status from GHTK and applies FR-08-082. When GHTK cannot be
  reached the shipment is left to the job. No raw payload is stored or logged.
- **FR-08-084**: A status job MUST run every 5 minutes (configurable), also on the
  local profile, for live shipments that are `READY_FOR_CARRIER` or
  `HANDED_TO_CARRIER` or whose creation state is `UNKNOWN`, at most 100 per run,
  least recently read first; a GHTK error leaves the shipment for the next run.
- **FR-08-085** *(amended Session 2026-12-13, Migration `V237`)*: The simulated partner portal has been permanently removed across backend, database, frontend, and OpenAPI (only real GHTK API/Webhook shipments exist for GHTK orders). The Staff card MUST
  show the GHTK label, GHTK status, last update and any creation error. The
  Member card MUST show the GHTK label as tracking number and GHTK's estimated
  delivery (FR-08-030), and since Session 2026-12-19 GHTK's latest status in
  plain words with its time. Whether a shipment is live is fixed when it is created
  at GHTK; the switch only decides new creations.
- **FR-08-086**: Live shipments MUST be configured on the server only:
  `GHTK_SHIPMENT_ENABLED` (default off), `GHTK_WEBHOOK_SECRET`,
  `GHTK_PICKUP_NAME`, `GHTK_PICKUP_TEL`, `GHTK_SHIPMENT_SYNC_DELAY_MS` (default
  300000), reusing `GHTK_BASE_URL`, `GHTK_TOKEN`, `GHTK_CLIENT_SOURCE` and
  `GHTK_PICKUP_ADDRESS/PROVINCE/DISTRICT/WARD`. When live shipments are on but
  a required value is missing, "Đã chuẩn bị xong" MUST be refused with
  `RETAIL_INTEGRATION_UNAVAILABLE` and nothing is sent. Since Session
  2026-12-12 the same refusal applies when live shipments are off: no simulated
  path remains for retail GHTK orders.
- **FR-08-087** (approved 2026-12-12, Tech Lead: Phan Sơn): An
  inner-city ward MUST count only under the administrative directory version it
  was saved with. When the active directory changes (for example to the
  post-1/7/2025 wards), wards saved under an earlier version MUST NOT make an
  address inner city, so those deliveries go to GHTK until the Manager saves the
  list again. The Manager page MUST show only wards of the active version as
  selected, say how many wards were chosen from an earlier directory, and say
  when the branch's province code is not in the active directory. FE-08 reads
  the directory only through the account-management facade and adds no
  old-to-new ward mapping.

#### Proof photos on shop delivery (Session 2026-12-19, approved 2026-12-19 — Tech Lead: Phan Sơn)

- **FR-08-088** *(amended 2026-12-20, Thinh)*: On a `SHOP_DELIVERY` shipment,
  the Staff step MUST carry proof photos as follows: `DELIVERED` ("Giao thành
  công") 1 to 3; `INSPECTION_FAILED` ("Đồng kiểm không đạt") 2 to 3; the `FAIL`
  ("Giao không thành công", any reason of FR-08-063 or FR-08-062) that is the
  third counted failure and sends the goods back (`RETURNING`) 1 to 3. A first
  or second `FAIL` and every other action MUST carry none. *(Was: every `FAIL`
  0 to 3.)* The server
  MUST check the count and refuse the step without any change:
  `RETAIL_PROOF_PHOTOS_REQUIRED` when too few, `RETAIL_PROOF_PHOTOS_NOT_ALLOWED`
  when photos come with another action or with a `GHTK` shipment, and 400 for
  more than 3 or a repeated photo id. `GHTK` and `PICKUP` orders take no proof
  photos.
- **FR-08-089**: Staff MUST choose existing JPEG, PNG or WebP images from the
  device; there is no in-app camera, no location and no text written into the
  image in V1. The browser MUST shrink each image to at most 1600 px on its long
  edge before sending and MUST send it as soon as it is chosen, showing progress,
  and letting Staff send a failed one again or remove any photo. The confirm
  button MUST stay disabled while a photo is uploading or failed or the count of
  FR-08-088 is not met. The upload endpoint MUST accept only an active Staff of
  the branch, on a `SHOP_DELIVERY` shipment in `SCHEDULING`, `SCHEDULED` or
  `OUT_FOR_DELIVERY`, at most 5,000,000 bytes after shrinking, with an
  `Idempotency-Key` UUID; it stores the image through FE-02
  `SharedMediaFacade.upload` and attaches nothing. An image not attached within
  24 hours is deleted by the catalogue cleanup.
- **FR-08-090**: The step of FR-08-088 MUST attach its photos in its own
  transaction, after the shipment move and before commit: each photo through
  `SharedMediaFacade.attachOwned` (owner `readyringsales`, record
  `retail-shipment:<shipment id>`), which requires an image the same Staff
  uploaded and that is ready, and one row per photo linked to the history entry
  of the step, with its position, the Staff account and a snapshot of the
  Staff's display name. Any failure MUST roll back the whole step
  (`RETAIL_PROOF_PHOTO_INVALID` for an unknown, expired, foreign or already used
  photo). A photo MUST belong to one step only. A stale or repeated command
  attaches nothing (FR-08-076).
- **FR-08-091**: The photo picker MUST show a hint for the step: "Giao thành
  công" the ring or parcel handed to the customer; "Đồng kiểm không đạt" by
  reason, `WRONG_ITEM` the parcel label and the wrong item, `WRONG_SIZE` the
  parcel label and the size tag, `DAMAGED` the parcel label and the damage;
  the third "Giao không thành công" says the order goes back to the shop and
  asks for the delivery place or the parcel (amended 2026-12-20). The hint
  guides only; the server checks the count.
- **FR-08-092**: The proof photos of a branch order MUST be visible only to an
  active Staff of the branch, a Manager delegated to the branch, and the Member
  who placed the order: in the Staff shipment history under their step, and in
  the details of the Member's order card. Anyone else MUST get 404 for both the
  list and the image, without revealing that the order or the photo exists. The
  image MUST be served only by the application with the caller's credentials and
  `Cache-Control: private, no-store`, never by a public link.
- **FR-08-093** *(amended 2026-12-20, accepted by Tech Lead Phan Sơn)*: Every
  shown photo MUST carry an overlay "<order code> · <step> lúc <HH:mm
  dd/MM/yyyy> · Nhân viên <name>", where <step> names the step that took the
  photo: "Giao thành công" (`DELIVERED`), "Đồng kiểm không đạt"
  (`INSPECTION_FAILED`) or "Giao không thành công" (`FAIL`). It is built from
  server fields: the order code (FR-08-052), the step's action, the time the
  step was recorded (Vietnam time) and the Staff name snapshot. When the Staff
  has no name, the snapshot is `#<account id>`, so the overlay reads "Nhân viên
  #12". The overlay is drawn by the screen; the stored file is not changed.
  *(Was "<order code> · Giao vào <time> · Nhân viên <name>" for every photo.
  That wording made the photos of a failed attempt look like a delivery.)*
- **FR-08-094**: Proof photos MUST be kept with the order; V1 has no deletion or
  obscuring of them (retention period not decided, like FR-08-023 and T052). No
  image bytes, photo link or file name MAY be written to logs.
- **FR-08-095** *(Session 2026-12-20, approved by Tech Lead Phan Sơn)*: The
  Member's own branch order (list and detail) MUST carry its journey: a list of
  steps, newest first, each with a `kind`, the time `at` and, when it applies,
  the failure or inspection reason or cancellation cause, the attempt n of 3,
  the appointment date and slot, or the refund amount. The steps are:
  `ORDERED` (the checkout time), `PAID`, `PAYMENT_EXPIRED` and
  `PAYMENT_CANCELLED` (an unpaid order that ended); for a delivery order, one
  step per shipment history row: the new status (`PREPARING`,
  `READY_FOR_CARRIER`, `HANDED_TO_CARRIER`, `IN_TRANSIT`, `AWAITING_SHIPPER`,
  `SCHEDULING`, `SCHEDULED`, `OUT_FOR_DELIVERY`, `DELIVERED`, `RETURNING`,
  `RETURNED`), or what the row says more precisely (`RESCHEDULED`,
  `DELIVERY_FAILED`, `INSPECTION_FAILED`, `CARRIER_CANCELLED`); then
  `SWITCHED_TO_PICKUP`, `READY_FOR_PICKUP` (only once Staff marked it ready, or a
  packed parcel was switched, at `pickup_ready_at`), `PICKED_UP`, `CANCELLED`,
  `REFUND_REQUESTED` and `REFUNDED`. A step without a time is left out. Steps at
  the same time keep their recorded order. No step MAY carry a Staff account,
  Staff name, internal note or GHTK reason code. The order details MUST show the
  journey under "Hành trình đơn hàng"; an unknown `kind` from a newer server is
  not shown.
- **FR-08-096** *(Session 2026-12-21, approved by Tech Lead Phan Sơn)*: Each
  branch MUST have its own `SHOP_DELIVERY` fee, set by a Manager assigned to the
  branch on "Vùng giao nội thành" and saved with its wards (same version check as
  FR-08-054). The fee MUST be 0 VND or more in steps of 1,000 VND, with no upper
  limit; any other amount MUST be refused (`RETAIL_ZONE_FEE_INVALID`) before anything is changed.
  A branch without its own fee MUST use the system default (30,000 VND). The
  shipping quote, the checkout preview and acceptance MUST use the branch's
  current fee; acceptance MUST refuse a quote whose shop-delivery fee differs
  from it (`RETAIL_DELIVERY_FEE_CHANGED`). Placed orders keep their fee.
  Custom orders (FE-004) keep the system default.
- **FR-08-097** *(Session 2026-12-21, approved by Tech Lead Phan Sơn)*: "Mua ngay"
  MUST check out exactly the quantity the Member chose on the product page. It
  MUST send that quantity as `buyNowQuantity` (1 to 99) with exactly one cart
  line id to the shipping quote, the preview and acceptance; the server MUST
  price, check stock, quote and order that quantity instead of the cart line's,
  and refuse `buyNowQuantity` with no line or more than one line. Acceptance
  MUST accept a buy-now quote whose quantity differs from the cart line, as long
  as the line is still in the cart and the request carries the quoted quantity.
  The product page MUST add the size to the cart only when the cart does not
  hold it. After acceptance the bought quantity MUST be taken off the cart line,
  and a line with nothing left removed; other lines stay.

### Logical Data Ownership

| Logical record | Required evidence |
| --- | --- |
| Member cart | Owner, variant identity, quantity, indicative terms, last edit time, and safe edit outcome. |
| Retail order | One branch-specific order containing the Member, processing branch, lifecycle state, checkout key, immutable amount/benefit snapshots, and deadlines. |
| Order item | Product/variant identity, options, quantity, unit price, and line amount frozen at checkout. |
| Grouped checkout payment | Grouped checkout and branch-order targets, combined amount, currency, provider reference when supplied, verified outcome, timestamps, and duplicate/rejection decision. |
| Fulfilment information | Pickup or GHTK method, recipient data while required, preparation state, carrier reference, actor, and handoff time. |
| GHTK shipment | Mland partner order identifier, provider label/tracking identifiers, creation outcome, normalized status, last update time, estimated delivery information, and safe provider correlation. |
| Carrier status event | Provider identifier, status code, action time, normalized outcome, duplicate/replay decision, and processing result without raw callback payload. |
| Audit evidence | Actor, action, scope, outcome, safe correlation reference, and timestamp without raw sensitive payloads. |
| Branch delivery zone (2026-12-09) | Branch, province code, set of inner-city `WARD` commune codes with directory version, version, last Manager and time. |
| Shop delivery (2026-12-09) | Delivery window, shipper account and name/phone snapshot, current appointment (date, slot), counted failures, customer reschedules used, history of every delivery action. |
| Live GHTK shipment (2026-12-11) | Live or simulated mode, partner order id and round, creation state and safe error, GHTK label, last GHTK status and reason code with time, last read time, GHTK fee, estimated pick and delivery text. |
| Retail refund request (2026-12-09) | Branch order, cause, amount, original VNPay reference, state `PENDING`/`REFUNDED`, VNPay refund transaction code, Manager and time. |

## State Model

The grouped checkout has one payment outcome, while each branch order exposes
its own fulfilment and carrier facts separately.

```text
Checkout accepted
        ↓
ACCEPTED_UNPAID ── Member cancels ──> Hold released / cart restored
        ├── payment expires/fails ──> Hold released
        └── VNPay initiation persisted ──> PAYMENT_INITIATED
                                              ↓ verified full payment
Paid / fulfilment selected
        ├── Pickup selected ──> Preparing ──> Ready for pickup ──> Picked up
        └── GHTK selected ──> Creating shipment ──> Shipment created
                                      └─> Preparing ──> Handed to carrier
                                                     └─> Carrier status updates
```

Counter cash (store pickup only, each branch order separately):

```text
Checkout accepted with CASH_AT_COUNTER
        ↓
AWAITING_COUNTER_PAYMENT (held up to 72 hours)
        ├── Staff confirms exact cash ──> Paid + Picked up
        ├── Member cancels ──> Cancelled, hold released, lines back in cart
        └── pickup deadline passes ──> Expired, hold released, lines back in cart
```

Inner-city delivery by the shop (Session 2026-12-09, FR-08-059):

```text
PREPARING ──Staff packed──> AWAITING_SHIPPER ──Staff "Nhận giao"──> SCHEDULING
SCHEDULING ──shipper records appointment──> SCHEDULED
SCHEDULED ──customer reschedule (≤2) / shop change──> SCHEDULED (new slot)
SCHEDULED ──"Bắt đầu giao"──> OUT_FOR_DELIVERY
OUT_FOR_DELIVERY ──inspected + signed──> DELIVERED (order completed)
counted failure (NO_ANSWER, CUSTOMER_POSTPONED, CUSTOMER_ABSENT, 3rd reschedule)
        failure 1 or 2 ──> SCHEDULING (no extra fee)
        failure 3 ──> RETURNING (order cancelled, goods-only refund request)
OUT_FOR_DELIVERY ──inspection failed──> RETURNING (order cancelled, full refund request)
RETURNING ──Staff "Đã nhận lại hàng"──> RETURNED (stock returned)
PREPARING/AWAITING_SHIPPER/SCHEDULING/SCHEDULED
        ──Member switches to pickup──> SWITCHED_TO_PICKUP (order becomes pickup)
```

GHTK (GHTK's own status since Session 2026-12-12, FR-08-082) adds
`HANDED_TO_CARRIER ──GHTK return──> RETURNING ──Staff "Đã nhận lại hàng"──>
RETURNED`, and `PREPARING` or `READY_FOR_CARRIER ──Member switches──>
SWITCHED_TO_PICKUP`.

Paid pickup (VNPay, zero-total or switched): ready for pickup ── 72 hours without
handover ──> cancelled, stock returned, goods-only refund request.

Refund request: `PENDING ──Manager enters VNPay refund code──> REFUNDED`.

Terminal pickup and carrier-handoff outcomes are not reversed by a repeated
request. Carrier status updates are separate from the Mland fulfilment state.
*(Session 2026-12-09: a failed delivery, a GHTK return and an uncollected pickup
now cancel the order and create a refund request as above; a return after the
customer signed is still not modelled.)* Payment confirmation must not be
inferred from a browser redirect.

## Error, retry, and authorization behavior

- Every protected operation rechecks the current Member ownership or shop
  authority at submission time.
- Stale values, duplicate commands, and concurrent state changes produce safe
  conflict results and do not create a second business effect.
- A failed or ambiguous provider response preserves known payment/order facts;
  it does not authorize a second sale or silently extend an expired deadline.
- A failed or ambiguous GHTK shipment-creation response preserves the paid
  order and schedules safe retry using the same partner order identifier.
- A GHTK webhook is acknowledged only after its required fields are validated;
  duplicate or late events do not move a shipment backwards or repeat a
  business effect.
- If a webhook is missing or stale, a controlled status-retrieval operation may
  reconcile the shipment using the stored provider identifier.
- A valid provider callback is accepted only when its signature/evidence,
  target, amount, currency, and current order state match.
- Errors expose safe business guidance and correlation information only; raw
  provider payloads, secrets, tokens, and unnecessary personal data are not
  returned or logged.

## External boundaries

- **Payment gateway**: Initiates the full retail payment and provides evidence
  that the system verifies before applying the paid state.
- **Workflow mail sender**: Delivers approved payment and order-status messages
  after the relevant business result is committed.
- **GHTK fee API**: Calculates delivery fee and delivery coverage from the
  configured pickup location, recipient destination, weight, value, and
  selected service before payment.
- **GHTK order API**: Creates the shipment after verified payment and returns
  provider label/tracking identifiers. The Mland partner order identifier is
  reused on safe retries.
- **GHTK status API**: Returns the current provider status, last update, and
  estimated delivery information when supplied.
- **GHTK webhook**: Sends shipment-status changes to an Mland HTTPS endpoint;
  the receiver validates, normalizes, deduplicates, and acknowledges events.
- **GHTK physical handoff**: Receives the prepared package outside the system;
  Staff records actual custody after a provider shipment exists.
- **GHTK order API, target values once a partner account exists (Session
  2026-12-09)**: declared value = goods value of FR-08-057, tag 2 (high value)
  and tag 11 (đồng kiểm), `transport=road`, no `xteam`, no COD (`pick_money=0`).
  Session 2026-12-11: GHTK's list has no tag 11; "Cho xem hàng" is tag
  10. Called when live shipments are on (FR-08-079).
- **VNPay merchant portal**: refunds are made there by a Manager, outside the
  system; FE-08 only records the refund transaction code (FR-08-072).
- **Administrative directory (FE-01)**: provinces and communes with their type
  (`WARD`, `COMMUNE`, `SPECIAL_ZONE`) used for inner-city wards (FR-08-054).
- **Product, promotion, and loyalty owners**: Provide current eligibility and
  approved terms through their owning business boundaries.

## Non-functional and security requirements

- The system MUST enforce server-side authorization for every cart, order,
  payment, fulfilment, and staff-operation request.
- The system MUST preserve the separation between Member-owned data and
  assigned-branch operational data.
- The system MUST not expose raw payment credentials, provider secrets, raw
  signed callbacks, or unnecessary delivery PII.
- The system MUST preserve accepted order snapshots when catalogue prices,
  product publication, promotion policy, or Member profile data changes later.
- The React client MUST provide explicit loading, empty, validation, pending,
  success, failure, stale-session, and retry states for applicable FE-08
  requests without presenting client state as authorization or payment proof.
- Payment, hold release, order settlement, and fulfilment transitions MUST be
  safe to retry without duplicating terminal business effects.
- GHTK credentials MUST remain server-side, and frontend clients MUST NOT call
  GHTK directly.
- Provider fee, creation, status, and webhook interactions MUST have safe
  timeout, retry, idempotency, and correlation behavior.

## Non-goals

- Guest retail checkout.
- Product catalogue maintenance or available-to-sell quantity administration.
- Creation or administration of vouchers, promotions, or loyalty policies.
- SPX or Viettel Post integration.
- Automated refunds through a VNPay refund API; refunds are made by hand in the
  VNPay merchant portal and only recorded (Session 2026-12-09). Returns or
  exchanges after the customer inspected and signed for the goods.
- Email or SMS notices for delivery; the customer follows "Đơn của tôi".
- Modelling GHTK's own redelivery attempts.
- Accounting, reconciliation, warehouse management, stock transfer, or ERP.
- Executive revenue dashboards and reports owned by FE-10.
- GHTK cash-on-delivery and direct bank transfer for retail orders.
- Counting the cash drawer and closing the branch cash book; FE-08 V1 records
  each cash collection so a future branch cash book shared with workshop
  (003.3 FR-036) can include it.

## Success Criteria

### Measurable Outcomes

- **SC-08-001**: 100% of checkout attempts containing an invalid or unavailable
  line create no partial accepted order or partial quantity hold.
- **SC-08-002**: 100% of completed grouped checkouts have exactly one matching
  verified full-payment evidence record, or exactly one approved zero-total
  acceptance record, before their branch orders are marked paid.
- **SC-08-003**: Repeating an unchanged checkout, payment callback, pickup
  confirmation, or carrier handoff request creates zero additional terminal
  business effects.
- **SC-08-004**: An authenticated Member can complete the normal cart and
  checkout review journey in under 3 minutes, excluding time spent on the
  external payment provider.
- **SC-08-005**: 100% of protected order-history and order-detail requests
  return only data owned by the requesting Member.
- **SC-08-006**: 100% of recorded pickups and carrier handoffs contain the
  required actor, time, state, and verification evidence.
- **SC-08-007**: Eligible GHTK recipient/contact/address data is deleted or
  irreversibly obscured within the approved 30-day post-handoff boundary while
  minimized custody evidence remains available.
- **SC-08-008**: 100% of GHTK orders include an accepted shipping-fee snapshot
  in the paid checkout total before shipment creation.
- **SC-08-009**: Duplicate, delayed, and out-of-order GHTK webhook events do
  not create duplicate shipment records or regress the customer-facing status.
- **SC-08-010**: For a valid GHTK shipment, the Member can view the latest
  normalized carrier status and provider-supplied estimated delivery
  information without receiving provider credentials or raw callback data.
- **SC-08-011** (2026-12-09): 100% of accepted delivery branch orders have the
  method the server derived from the inner-city list at acceptance, and none
  over 20,000,000 VND goods value uses `GHTK`.
- **SC-08-012**: 100% of `SHOP_DELIVERY` orders have at most three counted
  attempts, each with actor, time and reason, and no extra fee for any attempt.
- **SC-08-013**: 100% of paid branch orders cancelled by a failed delivery, a
  GHTK return or an uncollected pickup have exactly one refund request per cause
  with the amount of FR-08-071, and every `REFUNDED` request has a refund code,
  Manager and time.

## Assumptions and unresolved implementation gates

- An unpaid VNPay checkout hold expires automatically after 10 minutes;
  held quantities and benefits are released, and late payment evidence is sent
  to manual operational review. The payment link remains valid for at most 10
  minutes, subject to the earlier hold expiry.
- FE-02 supplies valid published product variants, approved prices, and logical
  availability. FE-06 owns promotion and loyalty policy and state and exposes
  the approved `loyaltypromotion::facade`; FE-08 owns trusted retail facts and
  source lifecycle arbitration for preview, atomic reserve, paid or zero-total
  settlement and grant, and authoritative unpaid payment-failure or expiry
  release.
- Exact physical role-code mapping and Manager delegation rules remain an
  approved identity/authorization decision.
- Exact payment-provider event fields, provider reference uniqueness, and
  recovery behavior require a feature plan and contract review.
- Automatic GHTK fee calculation, shipment creation, webhook/status
  synchronization and Member tracking are approved V1 FE-08 scope. Until
  approved production credentials and provider access are available, feature
  development and automated tests use a mock provider contract; mock responses
  do not constitute a production carrier operation.
- The customer pays the quoted GHTK delivery fee and explicitly approved
  mandatory surcharges through the Mland checkout; optional insurance fees are
  not automatically charged. The shipment uses prepaid delivery with no COD
  collection. Provider settlement and shop-side carrier invoicing remain
  outside this feature.
- The approved GHTK fee quote is based on an authoritative pickup location,
  recipient destination, estimated chargeable weight, declared value, and
  selected service. For FE-08 V1, each ordered ring contributes a fixed 50
  grams including packaging; the branch parcel weight is the sum of its ring
  quantities multiplied by 50 grams. Staff does not override this value during
  fulfilment, and FE-02 need not provide product-specific weights or dimensions.
- If the provider fee changes between quote and shipment creation, the system
  does not silently reprice the already paid order; it records an operational
  exception for Staff follow-up.
- GHTK API creation, fee calculation, status retrieval, and webhook access are
  server-to-server boundaries; their exact authentication, payload, timeout,
  retry, and status-mapping contract must be approved before implementation.
- This approved FE-08 V1 decision supersedes the current manual-only GHTK rule
  for retail orders. Report 3 and the API/background-job inventories must be
  synchronized before implementation so that no active baseline continues to
  require contradictory manual-only behavior. Until approved GHTK Partner
  access is available, the contract is exercised through a mock provider for
  development and automated testing only.
- Counter cash (FR-08-041–FR-08-049) uses the FE-06 settlement parts (006
  D-011, delivered 2026-11-13): a cash checkout may have several store-pickup
  branch orders, each paid, cancelled, or expired with its own part. Cash
  checkouts accepted before parts existed stay one unit and keep the earlier
  single-branch rule.
- The 72-hour cash pickup hold replaces the 10-minute payment hold only for
  `AWAITING_COUNTER_PAYMENT` branch orders; VNPay checkouts keep the 10-minute
  hold and the 10-minute payment link.
- Cart and recipient validation limits in this specification follow the current
  Report 3 rules. Retention behavior and typed error codes must remain aligned
  with the final contract before implementation.
- Delivery redesign (Session 2026-12-09) open items:
  - FE-06 outcome for a retail branch order cancelled after payment (FR-08-074):
    delivered by FE-06 on 2026-12-12 (T144, D-016) and connected by FE-08 (T109).
  - Decided 2026-12-09: the Member always sees the Staff in charge (any Staff of
    the branch may record the steps); handover to another person who gives the
    order code; no third-attempt fee.
  - Customer reschedules are counted per order (two in total), not per attempt.
  - Report 3 (UC and business rules for delivery), the route-access matrix and
    FE-10 revenue (cancelled paid orders) must be synchronized.
  - The administrative directory in use (`VN-2026-V1`) still lists pre-merger
    provinces; the inner-city rule uses whatever province the branch is seeded
    with.

# Route masking synchronization (2026-11-20)

The browser route allowlists are: `/member/cart`, `/member/checkout`, and `/member/orders` = `MEMBER`; `/staff/retail-orders`, `/staff/retail-shipments`, and `/staff/retail-pickups` = `STAFF`, `MANAGER` (C2, 2026-11-26; counter cash and handover stay Staff only); `/manager/retail-payment-reconciliations`, `/manager/retail-delivery-zones` and `/manager/retail-refunds` (Session 2026-12-09) = `MANAGER`. (`/carrier*` removed in `V237`, 2026-12-13.) A signed-in role outside a route's allowlist is replaced to `/404` before that screen requests data. `ADMIN` has no implicit Staff/Manager route. This does not alter FE-008's server-side order ownership, branch, payment, or fulfilment authorization.
