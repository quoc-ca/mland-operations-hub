# Feature-004 Data Model — Design Request and Human Review

Date created: 2026-11-20
Date updated: 2026-12-12
Author: Ngô Tiến Đạt
Last updated by: Ngô Tiến Đạt

## Ownership boundary

Feature-004 owns independent design requests, image-quality evidence, human decisions
and audit. It does not own Guest proof, daily quota, booking, payment, configured
design, catalogue or AI data.

## Logical aggregates

### `design_requests`

- Opaque public `request_reference`.
- `ownership_type`: `MEMBER`.
- Member owner reference. A protected Guest attempt never creates a request row.
- Optional description, maximum configured length (`4000`).
- `review_status`: `NEED_REVIEW`, `CLARIFICATION_REQUIRED`, `QUOTE_PENDING` (internal Staff→Manager awaiting decision; projected to Member as `PROCESSING` / `"Đang xử lý"`), `ACCEPTED` (only after Manager approves quote), `REJECTED` (terminal Staff rejection).
- `estimated_value`: `BIGINT NULL` (advisory formula estimate propagated from Feature-012 `ring_designs.estimated_price` when a 3D model is attached; `NULL` when text/image-only).
- `difficulty_score`: `DECIMAL(18,4) NULL` (propagated from Feature-012 when attached).
- Monotonic `request_version` and timestamps.
- No booking, location, package, payment, ticket or AI fields.

### `design_request_images`

- Parent request and opaque image reference (`IMG-...`).
- Maximum five **active** rows per request (`[PROPOSED 2026-12-10]` during `CLARIFICATION_REQUIRED`, Members may remove prior images and add new ones up to 5 active images; removed images are hard-deleted from DB and deleted `afterCommit` from storage).
- Validated MIME/signature, size, dimensions and checksum.
- `quality_status`: `PROCESSING`, `PASS`, `TOO_BLURRY`, `QUALITY_CHECK_FAILED`.
- Safe quality reason/score projection and deletion outcome audit.
- `storage_path` (`VARCHAR(512) NOT NULL`, from `V191`): Cloudinary `public_id` (`ppswbs/design-requests/<uuid>`) or local-disk UUID key.
- `[PROPOSED 2026-12-10 — V225]` Persistent storage metadata:
  - `storage_provider` (`VARCHAR(32) NOT NULL DEFAULT 'LOCAL_DISK'`): `CLOUDINARY` | `LOCAL_DISK` (routes read/delete deterministically; legacy pre-V225 rows default to `LOCAL_DISK`).
  - `provider_asset_id` (`VARCHAR(128) NULL`): Cloudinary `asset_id` for provider traceability (matching `002`/`003.3`).
  - `provider_version` (`VARCHAR(64) NULL`): Cloudinary asset version for signed authenticated URL generation.
  - `provider_format` (`VARCHAR(32) NULL`): Cloudinary asset format (e.g. `jpg`, `png`, `webp`).

### `design_review_decisions`

- Request/version reference.
- Reviewer account reference and role `STAFF` (for 3 review options) or `MANAGER` (for quote approval/rejection audit).
- `decision`: `ACCEPTED`, `REJECTED`, or `CLARIFICATION_REQUIRED`.
- Mandatory bounded explanation (`<= 2000` chars) for `REJECTED` and `CLARIFICATION_REQUIRED`, optional on `ACCEPTED`, timestamp and optimistic version.

### `design_request_idempotency_records`

- Scoped command key, actor/proof scope, request fingerprint, response reference,
  status and expiry.
- Changed payload with the same key is a conflict.

### `design_request_audit_events`

Append-only events for submission, image quality result, decision, token use, quota
rejection, conflict and deletion. Raw images, raw tokens and unnecessary PII are excluded.

## Invariants

1. A request contains at least a description or one image and no more than five **active** images (`[PROPOSED 2026-12-10]` during `CLARIFICATION_REQUIRED`, Members may remove prior images—hard-deleted on commit—and attach new ones up to 5 active images; enforced under `If-Match-Version` and a DB row lock on `design_requests`).
2. `TOO_BLURRY` or unavailable quality status cannot be submitted (both on initial submission and on clarification revision, alongside `ImageRateLimiter` and `consentVersion` checks `[PROPOSED 2026-12-10]`).
3. New requests start at `NEED_REVIEW`.
4. Only `STAFF` executes the 3 review options (`ACCEPTED`+quote atomically → `QUOTE_PENDING`, `REJECTED`, or `CLARIFICATION_REQUIRED`); only `MANAGER` approves or rejects a pending quote (no self-approval bypass).
5. Manager quote rejection (`REJECTED_BY_MANAGER` + mandatory reason) preserves historical audit records and returns `design_requests.review_status` to `NEED_REVIEW` so Staff may choose any of the 3 options again; `ACCEPTED` is set **only** when Manager approves.
6. Admin has technical oversight only and no business decision authority.
7. Every persisted request has an active Member owner.
8. Idempotent retries cannot create duplicates.
9. Review history, Manager rejection reasons, and audit records are append-only and not hard-deleted (`[PROPOSED 2026-12-10]` reference images explicitly removed by the owning Member during `CLARIFICATION_REQUIRED` are hard-deleted from `design_request_images` and storage `afterCommit`).
10. While `review_status` is in `{NEED_REVIEW, QUOTE_PENDING}` (including after internal Manager rejections), Member API projections mask internal `quoted_amount`, `quote_reference`, and `manager_reason` and expose only `PROCESSING` (`"Đang xử lý"`).
11. No entity or foreign key references Workshop Booking, Payment or Feature-012 internals.

## Custom-order intake additions (V190 Schema Baseline)

The request aggregate is also the intake boundary for a Member custom order. The
physical model defines `custom_design_reference_snapshots`, `custom_design_request_revisions`,
`custom_orders`, `custom_order_quotes`, `custom_order_payment_context`, and
`custom_order_idempotency_records`:

### `custom_design_reference_snapshots`
- `snapshot_reference`, `design_reference`, `design_version`.
- `design_snapshot_json`: Immutable JSON serialization captured from Feature-012 facade, preserving `estimatedPrice` and `difficultyScore` formula metadata.
- Created when a request references a persisted Feature-012 ring design.

### `custom_design_request_revisions`
- `revision_reference`, `request_id`, `revision_number`.
- `description`, `design_reference`, `design_version`, `created_at`.
- Created when Member submits a revision in response to `CLARIFICATION_REQUIRED`.

### `custom_orders`
- Created **only upon Manager quote approval** (eliminating pre-approval zombie/orphan order rows).
- `custom_order_reference` (`CO-xxxx`), `request_reference` (`design_request_id` unique 1-1 link).
- `quote_reference`, `quote_generation`.
- `status`: `FULL_PAYMENT_PENDING`, `PAID`, `IN_PRODUCTION`, `READY_FOR_FULFILMENT`, `READY_FOR_CARRIER` (legacy GHTK), `READY_FOR_PICKUP`, `DELIVERING`, `CLOSED`, `CANCELLED` (retains compatibility tolerance for pre-V211 `QUOTE_PENDING` rows).
- `production_status`, `fulfilment_status`, `fulfilment_method` (`SHOP_DELIVERY`, `PICKUP`, legacy `GHTK`), `delivery_window` (`ANY_TIME`, `OFFICE_HOURS`, or `NULL`), `pickup_location_id` (branch holding pickup / serving inner-city zone), `switched_to_pickup_at`, `payment_deadline_at`, `closed_at`, `cancelled_at`, `cancellation_reason`.
- Immutable recipient/pickup snapshot (frozen upon verified payment from selected payment context): `shipping_address`, `recipient_name`, `recipient_phone`, `province_name`, `district_name`, `ward_name`, `shipping_fee_vnd` (`30000` for `SHOP_DELIVERY`, `0` for `PICKUP`).

### `custom_order_quotes`
- `quote_reference`, `design_request_id` (`NOT NULL`, owns pre-approval draft/pending quotes), `custom_order_id` (`NULL` until Manager approves and creates `CustomOrder`), `quote_generation` (`1, 2, ...` monotonically increments whenever Staff submits a new proposal after Manager `REJECTED_BY_MANAGER`).
- `quoted_amount` (`BIGINT NOT NULL`, `> 0`), `currency` (`VND`), `quote_validity_hours` (`INT NOT NULL`, `24` to `72` hours proposed by Staff).
- `status`: `QUOTE_PENDING`, `QUOTE_READY`, `REJECTED_BY_MANAGER`, `PAID`, `CANCELLED`.
- `quote_expires_at` (`DATETIME(6) NULL` while `QUOTE_PENDING`; computed as `approved_at + quote_validity_hours` ONLY upon Manager approval), `approved_by_account_id`, `approved_at`, `manager_reason` (`VARCHAR(2000)`, mandatory when Manager rejects).

### `custom_order_payment_context`
- `payment_reference`, `custom_order_reference`, `quote_reference`, `quoted_amount_vnd`, `shipping_fee_vnd`, `amount` (`quoted_amount_vnd + shipping_fee_vnd`).
- `shipping_quote_id`, `address_snapshot_json` (frozen `MemberAddressSnapshot` at payment attempt initiation).
- `payment_owner_kind`: `CUSTOM_ORDER_FULL_PAYMENT`.
- `status`: `INITIATED`, `VERIFIED`, `FAILED`, `EXPIRED`.
- `expires_at`: Payment attempt expiration, capped at $\min(\text{now} + 10\text{m}, \text{quote\_expires\_at})$.

### `custom_order_shipments` (`SHOP_DELIVERY`, `PICKUP` & Legacy GHTK Compatibility)
- `id`: BIGINT AUTO_INCREMENT primary key (legacy GHTK orders exposed as `CUST_SHIP_{id}`).
- `custom_order_id`: Reference to `custom_orders(id)`.
- `custom_order_reference`: Human-readable reference (e.g. `CO-xxxx`).
- `tracking_number`: Unique tracking/shipment identifier (`SHOP-...` / `PICK-...` / legacy `S...`).
- `carrier_service`: `SHOP_DELIVERY`, `PICKUP`, or legacy `GHTK`.
- `status`: `PREPARING`, `AWAITING_SHIPPER`, `SCHEDULING`, `SCHEDULED`, `OUT_FOR_DELIVERY`, `DELIVERED`, `RETURNING`, `RETURNED`, `SWITCHED_TO_PICKUP`, `READY_FOR_PICKUP`, `PICKED_UP` (plus legacy GHTK `READY_FOR_CARRIER`, `HANDED_TO_CARRIER`).
- Shipper & appointment metadata (`SHOP_DELIVERY`): `pickup_location_id`, `delivery_window`, `shipper_account_id`, `shipper_name`, `shipper_phone`, `appointment_date`, `appointment_slot` (`MORNING`/`AFTERNOON`/`EVENING`), `failed_attempts` (`0..3`), `customer_reschedules` (`0..2`), `last_failure_reason`, `last_failure_note`, `inspection_passed`, `receiver_name`, `switched_to_pickup_at`, `returned_at`.
- Pickup hold rule (`2026-12-12`): `PICKUP` and `SWITCHED_TO_PICKUP` orders have no 72h expiry (`pickup_deadline = NULL`), hold indefinitely, and emit no refund if uncollected.

### `custom_order_refund_requests` (Manual VNPay Refund Queue — `2026-12-12`)
- `id`, `refund_reference` (`CORF-...`), `custom_order_id`, `custom_order_reference`, `location_id`, `cause` (`INSPECTION_FAILED` | `SWITCHED_TO_PICKUP`), `refund_amount_vnd` (`quotedAmount + 30000` for `INSPECTION_FAILED`; `30000` for `SWITCHED_TO_PICKUP` before attempt 1; never created for 3rd delivery failure or uncollected pickup), `vnpay_transaction_no`, `status` (`PENDING` | `REFUNDED`), `refund_tx_code`, `refunded_by_account_id`, `refunded_at`, `created_at`.

### `custom_order_shipment_status_history` (Append-Only Audit Trail)
- `id`, `shipment_id`, `status`, `actor_account_id`, `actor_role`, `note`, `occurred_at`.
- Pre-V206 `custom_orders` in `READY_FOR_FULFILMENT` or `CLOSED` without a `custom_order_shipments` row are backfilled by Flyway migration alongside initial history rows.

- A reference snapshot is immutable and created from a Feature-012 `DRAFT` or
  `VALIDATED` version through a public facade, preserving `estimatedPrice` & `difficultyScore`.
- `CLARIFICATION_REQUIRED` creates a new revision and returns the request to
  `NEED_REVIEW`; the previous decision remains audit history.
- Only when `MANAGER` approves a quote does the request transition to `ACCEPTED` and the order transition to `FULL_PAYMENT_PENDING` (locking further Staff/Manager review loops, with no cart line and no store pickup/counter-cash option). The order is payable only via VNPay as one complete amount (`quoted_amount + shipping_fee_vnd`).
- `quote_expires_at = approved_at + quote_validity_hours` (24 to 72 hours). When `now >= quote_expires_at` without payment (checked both by scheduled job and lazily), or when the Member explicitly cancels, both quote and order transition to terminal `CANCELLED` (no `request-new-quote`).
- The payment attempt window is capped at 10 minutes; expiring an attempt leaves the order in `FULL_PAYMENT_PENDING` and allows re-selecting a shipping address, recomputing shipping fee, and re-initiating payment while `now < quote_expires_at`.
- Feature-004 does not own retail checkout or workshop settlement; Custom
  Manufacturing owns production, dedicated fulfillment (`custom_order_shipments` & `custom_order_shipment_status_history`),
  and courier handoff via `CarrierFacade`.
