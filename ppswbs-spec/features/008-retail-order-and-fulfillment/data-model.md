# Data Model: Retail Order and Fulfillment

This document defines logical ownership for FE-08. It does not authorize a
database migration. Physical table names, indexes, locking clauses, and
Flyway ordering must be confirmed in the implementation tasks against the
current database baseline.

## Ownership split

| Logical record | Owner | Main consumers |
| --- | --- | --- |
| Fixed ready-ring shipping rule | `readyringsales` | GHTK quotation and fulfilment |
| Member cart and cart line | `readyringsales` | Member checkout; each line records its selected processing branch |
| Grouped checkout | `readyringsales` | Member payment and branch-order grouping |
| Retail order and order item snapshot | `readyringsales` | payment, fulfilment, Member order view |
| Checkout hold | `readyringsales` plus owning promotion/loyalty facades | expiry/release worker |
| Payment attempt and verified evidence | `payments` | `readyringsales` through payment event/facade |
| Fulfilment selection and recipient snapshot | `readyringsales` until accepted, then fulfilment projection | Member and Staff operations |
| GHTK shipment | `fulfilment` | status reconciliation and handoff |
| Carrier status event | `fulfilment` | normalized current-status projection |
| Preparation and handoff evidence | `fulfilment` | Staff/Manager and Member order projection |
| Notification intent | owning business module/shared notification capability | mail worker |

## Logical records

### ReadyRingShippingRule

- Fixed chargeable weight: 50 grams per ordered ring, including packaging
- Branch parcel weight: total ordered-ring quantity in that branch multiplied
  by 50 grams
- No Member, Staff, product, or variant override in V1

The rule is owned by FE-08 and is applied server-side when requesting a GHTK
quote or creating its accepted shipment snapshot. It replaces an FE-02
product-shipping-profile dependency for V1.

### RetailCart and CartLine

- Member owner
- Product/variant reference
- Positive integer quantity
- Processing branch selected when the line was added
- Indicative price display data
- Last edit/version timestamp

Cart edits never create a retail order, payment attempt, sold quantity, or
benefit redemption. One cart contains at most 50 lines, and total quantity for
one variant across all lines is an integer from 1 through 99 subject to current
logical availability.

### GroupedCheckout

- Grouped checkout identifier and immutable checkout command key
- Member owner
- Branch-order membership and combined subtotal/shipping/payable totals
- One payment state and one payment deadline
- Payment lifecycle state: `ACCEPTED_UNPAID`, `PAYMENT_INITIATED`, `PAID`,
  `FAILED`, `EXPIRED`, `CANCELLED`, or `EXCEPTION`, with
  `paymentInitiatedAt` recorded when the server initiates VNPay
- Stored VNPay link `payment_url` and `payment_url_expires_at` (V188,
  Session 2026-11-18): the link lives until the hold deadline and is reused,
  so one checkout has one VNPay transaction
- Complete grouped quote and benefit snapshot

The grouped checkout is the Member-facing payment unit. It must not replace
branch-specific order ownership or fulfilment state.

Benefit selection stored with an accepted checkout uses the FE-06 canonical
shape: `choice` (`NONE`, `AUTO`, or `VOUCHER`), `voucherCode` only for
`VOUCHER`, and non-negative `requestedPoints`. API monetary and point values
are decimal strings; quantities remain bounded integers.

### RetailOrder

- Mland order identifier and immutable checkout command key
- Member and processing branch references
- Lifecycle/payment state and fulfilment state kept separately
- Frozen currency, subtotal, discount, shipping charge, and payable amount
- Checkout accepted time, payment-link deadline, and hold deadline
- Paid time and `completed_at` (V189, Session 2026-11-20): when the Member
  received the order, set by the counter handover or the GHTK delivery;
  existing orders were backfilled from pickup evidence and shipment history
- Accepted product/variant and benefit snapshots
- Safe audit/correlation references

One complete branch order is accepted for each branch group with its item
snapshots and holds. The grouped checkout is accepted atomically: it creates
all branch orders and their complete hold bundle or none. A paid branch order
remains paid if GHTK creation is pending or failing.

### OrderItem

- Retail order reference
- Product/variant identity snapshot
- Configuration/option snapshot where applicable
- Quantity, unit price, line amount
- Server-calculated branch chargeable-weight snapshot used for the accepted
  quote (50 grams per ordered ring, including packaging)

Later catalogue changes must not alter the order snapshot.

### CheckoutHold

- Retail order reference
- Held quantity/benefit references
- Created and expires-at timestamps
- Released/converted outcome and reason

Since T124 (FE-02 FR-053, 2026-11-12) each held quantity belongs to one
(grouped checkout, size, branch) and is guarded per size x branch: a hold or
sale at one branch never reduces what another branch can sell. A legacy
size-level hold without a branch is counted at every branch of its size.

The unpaid VNPay hold is 10 minutes (Session 2026-11-22); a counter cash checkout is held for
72 hours (FR-08-043). A payment link is valid for at most 10
minutes. An authoritative unpaid payment failure or expiry releases held
quantities and benefits and restores the source cart; late or ambiguous payment
evidence is recorded for manual review and does not reopen the hold automatically.

### FulfilmentSelection

- Retail order reference
- Method: `PICKUP` or `GHTK`
- Recipient name, phone, address and optional note while retention applies
- Pickup location snapshot when applicable
- Accepted server-issued GHTK quote identifier, components and total
- Branch-specific shipping fee shown in the grouped checkout
- Quote timestamp and provider correlation

Recipient validation uses name 1–100 Unicode characters, a domestic mobile
number in 10-digit `0` form or equivalent `+84` form, address 10–500 Unicode
characters, and an optional note of at most 500 characters after trimming.

The snapshot becomes immutable after checkout acceptance. Recipient data is
deleted or irreversibly obscured 30 days after actual GHTK handoff, while
minimized custody/order evidence remains.

Before checkout acceptance, a quote request uses the current cart/branch and
recipient input but creates no order, hold or payment attempt. The React client
keeps a failed-request recipient draft only in current in-memory checkout state;
FE-08 does not persist it in browser storage. A successful quote projection has
an immutable identifier, branch, expiry and fee components. The client submits
the identifier, not a trusted fee. Acceptance revalidates the quote against its
Member, branch, cart version and recipient input; expiry or fee change requires
a new quote and explicit grouped-total reconfirmation.

### GhtkShipment

- Retail order and fulfilment references
- Mland partner order identifier
- Provider `label_id` and tracking identifier
- Creation state: `PENDING`, `CREATED`, `FAILED`, `RECONCILIATION_REQUIRED`
- Provider correlation and safe failure code
- Normalized current status and last status time
- Fulfilment status `PREPARING` → `READY_FOR_CARRIER` (packed, waiting for
  the courier) → `HANDED_TO_CARRIER` → `DELIVERED`; `IN_TRANSIT` is kept only
  for shipments moved before Session 2026-11-18. A version number guards
  concurrent Staff and courier updates
- Provider estimated delivery date when supplied
- Created/updated timestamps

The partner order identifier is immutable and is reused for safe create retry.
Provider credentials and raw provider payloads are not persisted.

### CarrierStatusEvent

- Shipment reference
- Provider event identity or safe deduplication fingerprint
- Provider status code and normalized customer-facing status
- Provider action time and received time
- Reason code projection, if safe and needed
- Duplicate/stale/accepted processing outcome

Out-of-order events do not regress the current normalized status. The Member
view exposes the latest normalized status, last update time, and estimated
delivery date when available, not the raw provider event history.

### FulfilmentEvidence

- Retail order/shipment reference
- Preparation or pickup/handoff milestone
- Authorized actor and branch scope
- Actual handoff time and carrier reference
- Safe verification/correlation evidence

Pickup and carrier handoff are idempotent terminal business effects.

## State model and invariants

```text
Checkout accepted
        |
ACCEPTED_UNPAID -- Member cancels --> Hold released / cart restored
        |
        +-- authoritative payment failure/10-minute expiry --> Hold released / cart restored
        +-- server persists VNPay initiation --> PAYMENT_INITIATED
                                                | verified full payment
Paid / fulfilment selected
        +-- Pickup --> Preparing --> Ready for pickup --> Picked up
        +-- GHTK --> Creating shipment --> Shipment created
                                      --> Preparing --> Ready for carrier
                                      --> Handed to carrier --> Delivered
```

1. One accepted grouped checkout creates exactly one complete branch order per
   recorded branch group and one complete hold bundle, or none.
2. One grouped checkout has exactly one accepted payment outcome; that outcome
   applies to all of its branch orders.
3. One Mland partner order identifier maps to at most one GHTK shipment.
4. A shipment-create retry never changes the branch order's payment state or
   uses a new partner identifier.
5. A valid duplicate webhook is a no-op after the first accepted event.
6. A customer-facing order read is restricted to the owning Member; Staff and
   Manager reads are restricted by branch and delegated action scope.
7. Provider delivery failure, cancellation, or return status does not create an
   automatic refund, cancellation, or return workflow.
8. Production without approved GHTK access exposes pickup only for the affected
   branch; it never substitutes a mock or manual carrier workflow.
9. Quote failure for one branch does not silently change fulfilment, remove cart
   lines, or invalidate eligible choices for another branch.
10. Checkout acceptance reserves FE-06 benefits through `loyaltypromotion::facade` in
    the same transaction as all branch orders and source holds; either every
    source and benefit record commits or all roll back.
11. Verified full payment or approved zero-total acceptance settles benefits
    before granting earned points. An authoritative unpaid payment failure or
    expiry releases HELD benefits, marks pending earn ineligible, and restores
    the source cart. Duplicate outcomes are no-ops;
    ambiguous or conflicting outcomes remain unresolved and never release,
    consume, grant, or extend a benefit automatically.
12. The recipient draft and a shipping quote exist only for the current
    checkout session before acceptance. An immutable fulfilment/recipient
    snapshot is persisted only with accepted branch orders.
13. A Member cancellation is allowed while the grouped checkout is
    `ACCEPTED_UNPAID` and, for VNPay, also in `PAYMENT_INITIATED` until the
    hold deadline (Session 2026-11-18). The server transition to
    `PAYMENT_INITIATED` records `paymentInitiatedAt`. Cancellation releases the
    complete hold bundle and restores the source cart; a payment that still
    arrives afterwards goes to the Manager reconciliation queue.
14. Only Staff records packing (`PREPARING` → `READY_FOR_CARRIER`). The GHTK
    partner (role `CARRIER`, Session 2026-11-20) records only "Đã lấy hàng"
    (`READY_FOR_CARRIER` → `HANDED_TO_CARRIER`) and "Giao thành công"
    (`HANDED_TO_CARRIER` → `DELIVERED`); `DELIVERED` completes the branch order
    and sets `completed_at`.


## Delivery redesign (Session 2026-12-09) — proposed schema and API

Status: **proposed** for spec FR-08-053 to FR-08-078. Column names, endpoint
paths and DTO fields below are drafts for the backend/frontend owners to confirm
when they implement; they are not yet a baseline. Migrations are append-only
(next free version after V216 on `develop`, checked at implementation time).

### Method and window on the branch order

- `retail_orders.fulfilment_method` keeps `PICKUP` and `GHTK` and adds
  `SHOP_DELIVERY` (string column, no enum change in the DB).
- New nullable columns on `retail_orders`: `delivery_window` (`ANY_TIME`,
  `OFFICE_HOURS`, only for `SHOP_DELIVERY`), `pickup_deadline` (FR-08-069),
  `switched_to_pickup_at` (FR-08-068), `cancellation_cause` (`DELIVERY_FAILED`,
  `CARRIER_RETURNED`, `INSPECTION_FAILED`, `PICKUP_NOT_COLLECTED`), `cancelled_at`,
  `benefit_restoration_state` (`NOT_NEEDED`, `PENDING`, `DONE`; FR-08-074).
- V234 (T109) adds `retail_orders.benefit_earn_state` (`NOT_NEEDED`, `PENDING`,
  `DONE`; FR-08-074): `PENDING` when a paid branch order is delivered or picked
  up, `DONE` once FE-06 granted its points, `NOT_NEEDED` when its checkout earned
  at payment (accepted before parts) or has no FE-06 benefit.
- `RetailCheckoutQuoteBranch` stores the derived method and the window so that
  acceptance re-derives and compares (FR-08-053).

### BranchDeliveryZone (owner: `readyringsales`)

- `retail_branch_delivery_zones`: `location_id` (PK, = `workshop_locations.id`,
  no FK as in V109), `province_code`, `version`, `updated_by_account_id`,
  `updated_at`. Seeded per branch (FR-08-055).
- `retail_inner_city_wards`: `location_id`, `commune_code`, `directory_version`,
  PK (`location_id`, `commune_code`). Saving replaces the set in one transaction
  guarded by the zone `version`. Every code must be an `administrative_communes`
  row of the active directory with `type = 'WARD'` and the zone's
  `province_code` (FR-08-054).

### Shop delivery on `retail_shipments`

- `RetailShipmentStatus` adds `AWAITING_SHIPPER`, `SCHEDULING`, `SCHEDULED`,
  `OUT_FOR_DELIVERY`, `RETURNING`, `RETURNED`,
  `SWITCHED_TO_PICKUP`; the allowed moves depend on `fulfilment_method`
  (FR-08-059, FR-08-070).
- New nullable columns: `shipper_account_id`, `shipper_name`, `shipper_phone`,
  `appointment_date`, `appointment_slot` (`MORNING`, `AFTERNOON`, `EVENING`),
  `receiver_name` (substitute receiver, Session 2026-12-10); counters
  `failed_attempts` (int, not null, default 0) and `customer_reschedules` (int,
  not null, default 0). As built in V229: the three shipper fields are all null
  or all set; a slot needs a date; `failed_attempts` 0–3 and
  `customer_reschedules` 0–2; a GHTK shipment carries none of these facts.
- `retail_shipment_status_history` adds nullable `previous_status`, `action`,
  `reason` (failure/shop-change reason or cause), `attempt_number` (1–3),
  `appointment_date`, `appointment_slot`.

### Live GHTK on `retail_shipments` (Session 2026-12-11, approved, V231)

- New columns: `carrier_mode` (`SIMULATED`, `GHTK`; not null, default
  `SIMULATED`, set to `GHTK` at the first live creation), `ghtk_partner_order_id`
  (varchar 64, unique), `ghtk_creation_round` (int, not null, default 1),
  `ghtk_creation_state` (`CREATED`, `FAILED`, `UNKNOWN`), `ghtk_creation_error`
  (varchar 255, GHTK's message only), `ghtk_label` (varchar 64, unique),
  `ghtk_status_code` (int), `ghtk_reason_code` (varchar 16), `ghtk_status_at`,
  `ghtk_synced_at` (datetime 6), `ghtk_fee` (decimal 19,2),
  `ghtk_estimated_pick`, `ghtk_estimated_delivery` (varchar 64, GHTK's text).
- Checks: `carrier_mode = 'GHTK'` only for `fulfilment_method = 'GHTK'`; a label
  needs creation state `CREATED`; a shop delivery carries none of these.
- Index `(carrier_mode, status, ghtk_synced_at)` for the status job.
- History: actions `GHTK_CREATED`, `GHTK_STATUS`, `GHTK_CANCELLED`, actor label
  "GHTK"; `reason` holds the GHTK status and reason codes.
- `mock_tracking_number` stays; the views show `ghtk_label` instead when present.
- Endpoints: `POST /api/v1/integrations/ghtk/shipment-updates` (GHTK webhook,
  form-encoded, secret in `hash`); Staff `PACKED` unchanged in shape; the
  carrier portal no longer holds retail shipments (Session 2026-12-12, so no
  409 `RETAIL_CARRIER_LIVE`); Staff
  and Member shipment views add the GHTK label, GHTK status text, last
  update, creation error (Staff only) and estimated delivery.

### RetailRefundRequest (FR-08-071, FR-08-072)

- `retail_refund_requests`: `id`, `branch_order_id`, `location_id`, `cause`
  (`DELIVERY_FAILED`, `CARRIER_RETURNED`, `INSPECTION_FAILED`,
  `PICKUP_NOT_COLLECTED`, `SWITCHED_TO_PICKUP`), `amount`, `currency`,
  `original_transaction_reference`, `state` (`PENDING`, `REFUNDED`),
  `refund_transaction_code`, `refunded_by_account_id`, `refunded_by_name`,
  `refunded_at`, `version`, `created_at`; UNIQUE (`branch_order_id`, `cause`).
- As built in V230 (T102): `amount > 0` (a request of 0 is never created); a
  `PENDING` row has no refund code, Manager or time, a `REFUNDED` row has all
  three and a code of 1–64 characters; index (`location_id`, `state`,
  `created_at`) for the Manager list. `refunded_by_name` is the Manager's
  display name at confirmation time (snapshot, like the shipper name of V229).
  `original_transaction_reference` is the VNPay transaction number of the
  checkout (`payment_proof_ref` without its `VNPAY-` prefix), shared by the
  branch orders paid together.
- The amount follows the cause (FR-08-071): `INSPECTION_FAILED` the branch
  payable; `SWITCHED_TO_PICKUP` the delivery fee; the other causes the goods
  paid, branch payable minus delivery fee, never below 0.
- On the VNPay sandbox the code is a demo code such as `DEMO-0001` (Session
  2026-12-11); no VNPay refund API is called.
- A branch order cancelled after payment keeps `payment_state = PAID` and gets
  `cancellation_cause`, `cancelled_at` and `benefit_restoration_state =
  PENDING` (V225 columns).

### Stock return (FR-08-069, FR-08-073)

Corrected 2026-12-11 (T104): a paid sale does not stay in the hold rows. Payment
settles the `retail_variant_holds` rows (`SETTLED`) and decrements
`catalogue_variants.remaining_unsold` and
`catalogue_variant_branch_stock.remaining_unsold` through FE-02
`CatalogueSalesFacade.recordAcceptedSale`, idempotent by command id. FE-02 has no
reverse, so a returned branch order needs a new FE-02 facade method that adds the
quantities back at that branch once per command id (added by Thinh with Khương
informed, 2026-12-10). The hold rows stay `SETTLED`.

### Proof photos (Session 2026-12-19, approved, V240)

Table `retail_shipment_proof_photos` (owner: `readyringsales`), FR-08-088 to
FR-08-094. The image itself stays in FE-02 media storage; this table records
which step it proves.

| Column | Type | Rule |
| --- | --- | --- |
| `id` | `VARCHAR(36)` | Primary key. |
| `shipment_id` | `VARCHAR(36)` | Not null, FK `retail_shipments(id)`. |
| `history_id` | `VARCHAR(36)` | Not null, FK `retail_shipment_status_history(id)`: the step it proves (`DELIVERED`, `INSPECTION_FAILED` or `FAIL`). |
| `media_id` | `CHAR(36)` | Not null, unique: the FE-02 media object. No FK, the table belongs to FE-02. |
| `position` | `TINYINT` | Not null, check 1 to 3; unique with `history_id`. |
| `recorded_by_account_id` | `BIGINT` | Not null: the Staff who uploaded and recorded it. |
| `recorded_by_name` | `VARCHAR(400)` | Not null: the Staff's display name at the step (snapshot, as the shipper name of V229). |
| `created_at` | `DATETIME(6)` | Not null. |

- Index (`shipment_id`, `history_id`, `position`) for the list of one shipment.
- FE-02 reference: owner module `readyringsales`, owner record
  `retail-shipment:<shipment id>`; `SharedMediaFacade.open` reads an image only
  while that reference is active. The facade's `release` is not used in V1
  (FR-08-094).
- The count per step (FR-08-088) is checked by the service; the table guarantees
  at most 3 per step and one step per image.
- The caption (FR-08-093) is not stored: order code from the branch order, time
  from the history entry's `created_at`, name from `recorded_by_name`.
- Upgrade: a new table only, no change to existing rows; steps recorded before
  V240 have no photos and need none.

### Pickup ready time (Session 2026-12-20, approved, V241)

FR-08-095: the Member's order journey shows when a pickup order became ready at
the counter. The Staff "prepared" evidence (`retail_pickup_evidence`, V59)
belongs to `fulfilment`, which `readyringsales` cannot read without a module
cycle, so the branch order keeps its own time.

- `retail_orders.pickup_ready_at DATETIME(6) NULL`: set once, when Staff mark the
  pickup order ready (`markPrepared`, the same instant as the FR-08-069 deadline
  start) or when a packed parcel is switched to pickup (FR-08-068, the switch
  time). A later call never moves it.
- Upgrade: existing orders with `pickup_ready_confirmed` take the `PREPARED`
  evidence time, else the switch time; others stay null and show no ready step.
- The journey itself is not stored: it is read from the order, the checkout, the
  shipment status history and the refund requests (FR-08-095).

### Branch inner-city fee (Session 2026-12-21, approved, V243, V244)

FR-08-096: each branch's own `SHOP_DELIVERY` fee, set by its Manager beside the
inner-city wards.

- `retail_branch_delivery_zones.shop_delivery_fee BIGINT NULL`, CHECK 0 or more and
  a multiple of 1,000 (V244 dropped the first 200,000 maximum of V243). NULL means the system default
  (`retail.shop-delivery.fee`, 30,000 VND). Saved in the same request and
  version check as the wards.
- The fee stays frozen on each quote branch and branch order as before;
  acceptance compares the quote's fee with the branch's current fee.
- Custom orders read the system default through `RetailDeliveryZoneLookupPort`,
  unchanged.
- Upgrade: a nullable column only; every branch keeps 30,000 VND until its
  Manager saves a fee.

### Proposed endpoints

| Actor | Method and path | Purpose |
| --- | --- | --- |
| Member | `POST /api/v1/ready-ring-shipping-quotes` (changed) | Response per branch adds `method` (`SHOP_DELIVERY`, `GHTK`, `PICKUP_ONLY`) and `reason` (`GOODS_VALUE_OVER_GHTK_LIMIT`, `GHTK_UNAVAILABLE`). |
| Member | `POST /api/v1/ready-ring-orders` (changed) | `BranchOrderCheckoutInput.method` accepts `PICKUP` or `DELIVERY` (legacy `GHTK` read as `DELIVERY`) plus `deliveryWindow`. |
| Member | `POST /api/v1/ready-ring-orders/{orderId}/pickup-switches` | FR-08-068. |
| Member | `GET /api/v1/members/me/ready-ring-orders[/{orderId}]` (changed) | Adds `delivery` (FR-08-075, Session 2026-12-10), null for pickup: `method`, `fee`, `deliveryWindow`, `shipperName`, `shipperPhone`, `appointmentDate`, `appointmentSlot`, `attempt` (n of "Đang giao lần n/3"), `failures[]` (`attempt`, `reason`, `at`) and `customerReschedules`. No Staff account id, no notes. Adds `afterSale` (T102), null when nothing happened after payment: `cancellationCause`, `cancelledAt`, `switchedToPickupAt`, `pickupDeadline` and `refunds[]` (`cause`, `amount`, `state`, `refundTransactionCode`, `refundedAt`); never the Manager who refunded. |
| Staff | `GET /api/v1/staff/retail-shipments[/{id}]` (changed) | Adds `fulfilmentMethod` and `shopDelivery` (null for GHTK): `deliveryWindow`, `shipperName`, `shipperPhone`, `takenByMe`, `appointmentDate`, `appointmentSlot`, `failedAttempts`, `customerReschedules`, `receiverName`. Detail history entries add `previousStatus`, `action`, `reason`, `attemptNumber`, `appointmentDate`, `appointmentSlot` (Session 2026-12-10). |
| Staff | `POST /api/v1/staff/retail-shipments/{id}/transitions` (changed) | Actions `PACKED`, `TAKE`, `SCHEDULE`, `RESCHEDULE_CUSTOMER`, `RESCHEDULE_SHOP`, `DEPART`, `DELIVERED`, `FAIL` (Slice B) and `INSPECTION_FAILED`, `RECEIVED_BACK` (Slice C), with `expectedVersion`, `date`, `slot`, `reason`, `note`, `inspectionConfirmed`, `receivedByRecipient`, `receiverName`, `orderCode`. A GHTK packing may still send `nextStatus`. |
| Staff | `POST /api/v1/staff/retail-shipments/{id}/proof-photos` (Session 2026-12-19) | FR-08-089: multipart `file`, header `Idempotency-Key` (UUID); 201 `{ mediaId, contentType, byteCount }`. Active Staff of the branch, shop delivery in `SCHEDULING`, `SCHEDULED` or `OUT_FOR_DELIVERY`. 400 `RETAIL_PROOF_PHOTO_INVALID`, 413 `RETAIL_PROOF_PHOTO_TOO_LARGE`, 409 `RETAIL_SHIPMENT_STEP_REFUSED` or `RETAIL_PROOF_PHOTO_IDEMPOTENCY_CONFLICT`, 503 `RETAIL_PROOF_PHOTO_STORAGE_UNAVAILABLE`. |
| Staff | `POST /api/v1/staff/retail-shipments/{id}/transitions` (Session 2026-12-19) | Adds `proofPhotoIds` (UUIDs, at most 3, no repeats) with the counts of FR-08-088; 409 `RETAIL_PROOF_PHOTOS_REQUIRED`, `RETAIL_PROOF_PHOTOS_NOT_ALLOWED`, `RETAIL_PROOF_PHOTO_INVALID`. |
| Staff, Manager | `GET /api/v1/staff/retail-shipments/{id}/proof-photos`, `GET .../proof-photos/{photoId}/content` (Session 2026-12-19) | FR-08-092: the photos of the shipment (`id`, `historyId`, `action`, `reason`, `position`, `orderCode`, `recordedAt`, `recordedByName`) and the image bytes; Staff or Manager of the branch, 404 otherwise. Staff detail history entries add `proofPhotoCount`. |
| Member | `GET /api/v1/members/me/ready-ring-orders/{orderId}/proof-photos`, `GET .../proof-photos/{photoId}/content` (Session 2026-12-19) | FR-08-092: the same list and bytes for the Member who placed the order, 404 otherwise. `MemberDeliveryFacts` adds `proofPhotoCount`. |
| Carrier | `POST /api/v1/carrier/shipments/{id}/transitions` (changed) | Adds `CARRIER_RETURNED`, `INSPECTION_FAILED`. |
| Manager | `GET`/`PUT /api/v1/manager/retail-delivery-zones/{locationId}` | FR-08-054: province, suggested wards, selected wards, version. |
| Manager | `GET /api/v1/manager/retail-refunds`, `POST /api/v1/manager/retail-refunds/{id}/refunded` | FR-08-072. List by `state` (default `PENDING`, newest first; `REFUNDED` newest first), optional `locationId`, `page`, `size` ≤ 50, with `pendingCount` and `refundedCount`. Body `{ refundTransactionCode }`; 409 `RETAIL_REFUND_CODE_INVALID` for a code that is not 1–64 visible characters. |
