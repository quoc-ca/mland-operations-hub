## 3. Database Design

{{r4-db width=100% align=center}}

A foreign key marked "(logical)" is checked by the application, not by a database constraint.

### Table descriptions

::: {.docx-table width="100%" columns="6%,26%,34%,34%" repeat-header="false"}

|No.|Feature|Table|Description|
|---|---|---|---|
|1|Account Management|accounts|Every system account linked to Firebase Authentication, with its role and status.|
|2|Account Management|account_profiles|The full name and phone number of an account.|
|3|Account Management|account_location_assignments|The branches where Staff and Manager accounts work.|
|4|Account Management|member_addresses|The shipping addresses of a Member.|
|5|Product Management|catalogue_categories|Product categories used to group ready rings.|
|6|Product Management|catalogue_products|Ready-ring products and their publish state.|
|7|Product Management|catalogue_variants|The ring-size variants of a product with SKU, applied price and total stock.|
|8|Product Management|catalogue_variant_branch_stock|The stock of each variant at each branch.|
|9|Product Management|catalogue_price_proposals|Price proposals for a variant and the Manager decision.|
|10|Workshop Booking|booking_groups|A booking group with its buyer, status, payment mode and hold expiry.|
|11|Workshop Booking|group_payment_attempts|The VNPay payment attempts of a booking group.|
|12|Workshop Booking|booking_group_lines|The package lines of a booking group.|
|13|Workshop Booking|booking_group_line_sessions|The sessions chosen for a booking line and their capacity hold.|
|14|Workshop Booking|ticket_bookings|One ticket (one participant) in a booking group.|
|15|Workshop Operations|workshop_locations|The branches where workshops run and ready rings are sold.|
|16|Workshop Operations|workshop_sessions|Workshop sessions with date, capacity and lifecycle state.|
|17|Workshop Operations|workshop_packages|Workshop packages with price, participant rules and lifecycle state.|
|18|Workshop Operations|workshop_addons|The fixed add-ons sold for a package at a branch.|
|19|Workshop Operations|session_staff_assignments|Staff assigned to a session.|
|20|Workshop Settlement and Changes|settlement_final_bills|The folio of a ticket with remaining amount, handover and debt state.|
|21|Workshop Settlement and Changes|settlement_charges|Accepted add-on charges posted to a folio.|
|22|Workshop Settlement and Changes|settlement_folio_collections|Payments collected on a folio by VNPay, cash or bank transfer.|
|23|Workshop Settlement and Changes|settlement_ticket_cancellations|Ticket cancellations and their benefit outcome.|
|24|Workshop Settlement and Changes|settlement_ticket_changes|Session changes applied to a ticket.|
|25|Workshop Settlement and Changes|settlement_refund_requests|Refund requests and their approval, transfer and confirmation steps.|
|26|Design Request and Custom Order|design_requests|Custom design requests submitted by Members and their review status.|
|27|Design Request and Custom Order|custom_orders|Custom ring orders created from an accepted design request.|
|28|Design Request and Custom Order|custom_order_quotes|The quotes of a custom order and the Manager approval.|
|29|Loyalty and Promotion|loyalty_wallet|The point balance and held points of a Member.|
|30|Loyalty and Promotion|loyalty_point_ledger|Every point movement (earn, hold, consume, release, reverse) of a wallet.|
|31|Loyalty and Promotion|promotion_program|Voucher and automatic-discount programs.|
|32|Loyalty and Promotion|promotion_member_program|Vouchers saved by a Member and their usage counts.|
|33|Notification Management|notification_request|Email notification requests and their delivery state.|
|34|Retail Order and Fulfillment|retail_carts|The shopping cart of a Member.|
|35|Retail Order and Fulfillment|retail_cart_lines|The variants, branch and quantity in a cart.|
|36|Retail Order and Fulfillment|retail_grouped_checkouts|One Member payment that covers one or more branch orders.|
|37|Retail Order and Fulfillment|retail_orders|A retail order fulfilled by one branch.|
|38|Retail Order and Fulfillment|retail_order_items|The frozen variant, quantity and price of an order line.|
|39|Retail Order and Fulfillment|retail_shipments|The shipment of a delivery order, by branch Staff or GHTK.|
|40|Review Management|reviews|Customer reviews of a workshop or product.|
|41|Consultation Chat|consultation_conversations|Member consultation conversations.|
|42|Workshop Ring Design Configuration|ring_designs|The versions of the ring designs saved by Members.|

:::

### 3.1 accounts

::: {.docx-table width="100%" columns="22%,22%,26%,30%" repeat-header="false"}

|Column|Type|Constraints|Notes|
|---|---|---|---|
|id|BIGINT UNSIGNED|PRIMARY KEY, AUTO_INCREMENT|Auto-increment|
|firebase_uid|VARCHAR(128)|NOT NULL, UNIQUE|User identifier in Firebase Authentication|
|login_email|VARCHAR(320)|||
|email_verified_at|DATETIME(6)|||
|role|ENUM('MEMBER','STAFF','MANAGER','ADMIN')|NOT NULL, DEFAULT MEMBER||
|status|ENUM('ACTIVE','PENDING_SETUP','SUSPENDED')|NOT NULL, DEFAULT ACTIVE||
|resume_status|ENUM('ACTIVE','PENDING_SETUP')||Status restored when a suspension ends|
|revocation_pending|TINYINT(1)|NOT NULL, DEFAULT 0||
|version|BIGINT|NOT NULL, DEFAULT 0|Optimistic lock version|
|session_revocation_confirmed_at|DATETIME(6)|||
|created_at|DATETIME(6)|NOT NULL, DEFAULT CURRENT_TIMESTAMP(6)||
|updated_at|DATETIME(6)|NOT NULL, DEFAULT CURRENT_TIMESTAMP(6)||

:::

### 3.2 account_profiles

::: {.docx-table width="100%" columns="22%,22%,26%,30%" repeat-header="false"}

|Column|Type|Constraints|Notes|
|---|---|---|---|
|account_id|BIGINT UNSIGNED|PRIMARY KEY, FK to accounts(id)||
|full_name|VARCHAR(400)|||
|phone|VARCHAR(30)|||
|updated_at|DATETIME(6)|NOT NULL, DEFAULT CURRENT_TIMESTAMP(6)||

:::

### 3.3 account_location_assignments

::: {.docx-table width="100%" columns="22%,22%,26%,30%" repeat-header="false"}

|Column|Type|Constraints|Notes|
|---|---|---|---|
|id|BIGINT UNSIGNED|PRIMARY KEY, AUTO_INCREMENT|Auto-increment|
|account_id|BIGINT UNSIGNED|NOT NULL, FK to accounts(id)||
|location_id|BIGINT UNSIGNED|NOT NULL, FK to workshop_locations(id) (logical)||
|assigned_at|DATETIME(6)|NOT NULL, DEFAULT CURRENT_TIMESTAMP(6)||
|active|TINYINT(1)|NOT NULL, DEFAULT 1||

:::

### 3.4 member_addresses

::: {.docx-table width="100%" columns="22%,22%,26%,30%" repeat-header="false"}

|Column|Type|Constraints|Notes|
|---|---|---|---|
|id|BIGINT UNSIGNED|PRIMARY KEY, AUTO_INCREMENT|Auto-increment|
|account_id|BIGINT UNSIGNED|NOT NULL, FK to accounts(id)||
|recipient_name|VARCHAR(255)|NOT NULL||
|phone_number|VARCHAR(15)|NOT NULL||
|province_code|VARCHAR(64)|NOT NULL||
|province_name|VARCHAR(128)|NOT NULL||
|commune_code|VARCHAR(64)|NOT NULL||
|commune_name|VARCHAR(128)|NOT NULL||
|commune_type|VARCHAR(32)|NOT NULL||
|detail_address|VARCHAR(255)|NOT NULL||
|directory_version|VARCHAR(64)|NOT NULL||
|address_type|VARCHAR(16)|NOT NULL, DEFAULT HOME||
|is_default|TINYINT(1)|NOT NULL, DEFAULT 0||
|version|BIGINT|NOT NULL, DEFAULT 0|Optimistic lock version|
|created_at|DATETIME(6)|NOT NULL, DEFAULT CURRENT_TIMESTAMP(6)||
|updated_at|DATETIME(6)|NOT NULL, DEFAULT CURRENT_TIMESTAMP(6)||

:::

### 3.5 catalogue_categories

::: {.docx-table width="100%" columns="22%,22%,26%,30%" repeat-header="false"}

|Column|Type|Constraints|Notes|
|---|---|---|---|
|id|BIGINT|PRIMARY KEY, AUTO_INCREMENT|Auto-increment|
|name|VARCHAR(200)|NOT NULL||
|name_key|VARBINARY(1600)|NOT NULL, UNIQUE||
|description|TEXT|||
|active|TINYINT(1)|NOT NULL||
|version|BIGINT|NOT NULL, DEFAULT 0|Optimistic lock version|
|created_at|DATETIME(6)|NOT NULL||
|updated_at|DATETIME(6)|NOT NULL||

:::

### 3.6 catalogue_products

::: {.docx-table width="100%" columns="22%,22%,26%,30%" repeat-header="false"}

|Column|Type|Constraints|Notes|
|---|---|---|---|
|id|BIGINT|PRIMARY KEY, AUTO_INCREMENT|Auto-increment|
|name|VARCHAR(200)|NOT NULL||
|description|TEXT|NOT NULL||
|category_id|BIGINT|NOT NULL, FK to catalogue_categories(id)||
|published|TINYINT(1)|NOT NULL||
|first_published_at|DATETIME(6)|||
|deleted_at|DATETIME(6)|||
|deleted_by|VARCHAR(128)|||
|content_version|BIGINT|NOT NULL, DEFAULT 0||
|version|BIGINT|NOT NULL, DEFAULT 0|Optimistic lock version|
|created_at|DATETIME(6)|NOT NULL||
|updated_at|DATETIME(6)|NOT NULL||

:::

### 3.7 catalogue_variants

::: {.docx-table width="100%" columns="22%,22%,26%,30%" repeat-header="false"}

|Column|Type|Constraints|Notes|
|---|---|---|---|
|id|BIGINT|PRIMARY KEY, AUTO_INCREMENT|Auto-increment|
|product_id|BIGINT|NOT NULL, FK to catalogue_products(id)||
|ring_size|SMALLINT|NOT NULL||
|sku|VARCHAR(25)|NOT NULL, UNIQUE||
|remaining_unsold|DECIMAL(19,0)|NOT NULL||
|sale_enabled|TINYINT(1)|NOT NULL||
|applied_price|DECIMAL(19,0)|||
|applied_proposal_id|BIGINT|FK to catalogue_price_proposals(id)||
|applied_sequence|BIGINT|NOT NULL, DEFAULT 0||
|pending_proposal_id|BIGINT|FK to catalogue_price_proposals(id)||
|version|BIGINT|NOT NULL, DEFAULT 0|Optimistic lock version|

:::

### 3.8 catalogue_variant_branch_stock

::: {.docx-table width="100%" columns="22%,22%,26%,30%" repeat-header="false"}

|Column|Type|Constraints|Notes|
|---|---|---|---|
|id|BIGINT|PRIMARY KEY, AUTO_INCREMENT|Auto-increment|
|variant_id|BIGINT|NOT NULL, FK to catalogue_variants(id)||
|location_id|BIGINT|NOT NULL, FK to workshop_locations(id) (logical)||
|remaining_unsold|DECIMAL(19,0)|NOT NULL||
|sale_enabled|TINYINT(1)|NOT NULL, DEFAULT 1||
|version|BIGINT|NOT NULL, DEFAULT 0|Optimistic lock version|
|created_at|DATETIME(6)|NOT NULL, DEFAULT CURRENT_TIMESTAMP(6)||
|updated_at|DATETIME(6)|NOT NULL, DEFAULT CURRENT_TIMESTAMP(6)||

:::

### 3.9 catalogue_price_proposals

::: {.docx-table width="100%" columns="22%,22%,26%,30%" repeat-header="false"}

|Column|Type|Constraints|Notes|
|---|---|---|---|
|id|BIGINT|PRIMARY KEY, AUTO_INCREMENT|Auto-increment|
|variant_id|BIGINT|NOT NULL, FK to catalogue_variants(id)||
|review_id|BIGINT|FK to catalogue_product_reviews(id)||
|revision|BIGINT|NOT NULL||
|version|BIGINT|NOT NULL, DEFAULT 0|Optimistic lock version|
|state|VARCHAR(20)|NOT NULL||
|effective|TINYINT(1)|NOT NULL||
|proposed_amount|DECIMAL(19,0)|NOT NULL||
|approved_amount|DECIMAL(19,0)|||
|currency|CHAR(3)|NOT NULL||
|base_applied_sequence|BIGINT|NOT NULL||
|terms_digest|VARCHAR(64)|NOT NULL||
|submitted_by|VARCHAR(128)|||
|submitted_at|DATETIME(6)|||
|decided_by|VARCHAR(128)|||
|decided_at|DATETIME(6)|||
|reason|VARCHAR(2000)|||
|supersedes_id|BIGINT|FK to catalogue_price_proposals(id)||
|submitter_branches|JSON|||

:::

### 3.10 booking_groups

::: {.docx-table width="100%" columns="22%,22%,26%,30%" repeat-header="false"}

|Column|Type|Constraints|Notes|
|---|---|---|---|
|id|BIGINT UNSIGNED|PRIMARY KEY, AUTO_INCREMENT|Auto-increment|
|group_code|VARCHAR(32)|NOT NULL, UNIQUE||
|buyer_member_account_id|BIGINT UNSIGNED|FK to accounts(id) (logical)||
|contact_email|VARCHAR(254)|NOT NULL||
|contact_phone|VARCHAR(32)|NOT NULL||
|group_status|ENUM('PENDING_PAYMENT','CONFIRMED','EXPIRED','CANCELLED')|NOT NULL, DEFAULT PENDING_PAYMENT||
|payment_mode|ENUM('VNPAY','INTERNAL_FREE','INTERNAL_DEFERRED')|NOT NULL||
|group_collection_vnd|BIGINT|NOT NULL||
|hold_expires_at|DATETIME(6)|||
|payment_deadline_at|DATETIME(6)|||
|voucher_use_reference|VARCHAR(128)|||
|loyalty_policy_revision|BIGINT|||
|confirmed_at|DATETIME(6)|||
|version|BIGINT|NOT NULL, DEFAULT 0|Optimistic lock version|
|created_at|DATETIME(6)|NOT NULL, DEFAULT CURRENT_TIMESTAMP(6)||
|updated_at|DATETIME(6)|NOT NULL, DEFAULT CURRENT_TIMESTAMP(6)||

:::

### 3.11 group_payment_attempts

::: {.docx-table width="100%" columns="22%,22%,26%,30%" repeat-header="false"}

|Column|Type|Constraints|Notes|
|---|---|---|---|
|id|BIGINT UNSIGNED|PRIMARY KEY, AUTO_INCREMENT|Auto-increment|
|group_id|BIGINT UNSIGNED|NOT NULL, FK to booking_groups(id)||
|attempt_reference|VARCHAR(64)|NOT NULL, UNIQUE||
|merchant_reference|VARCHAR(64)|NOT NULL, UNIQUE||
|amount_vnd|BIGINT|NOT NULL||
|provider_create_date|VARCHAR(14)|||
|payment_url_snapshot|VARCHAR(2048)|||
|attempt_status|ENUM('PENDING','SUCCESS','FAILED','EXPIRED')|NOT NULL, DEFAULT PENDING||
|expires_at|DATETIME(6)|NOT NULL||
|created_at|DATETIME(6)|NOT NULL, DEFAULT CURRENT_TIMESTAMP(6)||
|updated_at|DATETIME(6)|NOT NULL, DEFAULT CURRENT_TIMESTAMP(6)||

:::

### 3.12 booking_group_lines

::: {.docx-table width="100%" columns="22%,22%,26%,30%" repeat-header="false"}

|Column|Type|Constraints|Notes|
|---|---|---|---|
|id|BIGINT UNSIGNED|PRIMARY KEY, AUTO_INCREMENT|Auto-increment|
|group_id|BIGINT UNSIGNED|NOT NULL, FK to booking_groups(id)||
|line_index|INT|NOT NULL||
|line_reference|VARCHAR(48)|NOT NULL, UNIQUE||
|package_id|BIGINT UNSIGNED|NOT NULL, FK to workshop_packages(id) (logical)||
|package_name_snapshot|VARCHAR(255)|NOT NULL||
|price_per_participant_vnd|BIGINT|NOT NULL||
|ticket_count|INT|NOT NULL||
|created_at|DATETIME(6)|NOT NULL, DEFAULT CURRENT_TIMESTAMP(6)||

:::

### 3.13 booking_group_line_sessions

::: {.docx-table width="100%" columns="22%,22%,26%,30%" repeat-header="false"}

|Column|Type|Constraints|Notes|
|---|---|---|---|
|id|BIGINT UNSIGNED|PRIMARY KEY, AUTO_INCREMENT|Auto-increment|
|line_id|BIGINT UNSIGNED|NOT NULL, FK to booking_group_lines(id)||
|ordinal|INT|NOT NULL||
|session_reference|VARCHAR(36)|NOT NULL, FK to workshop_sessions(reference) (logical)||
|location_reference|BIGINT UNSIGNED|FK to workshop_locations(id) (logical)||
|scheduled_start|DATETIME(6)|||
|hold_reference|VARCHAR(36)|||
|hold_status|ENUM('RESERVED','COMMITTED','RELEASED')|NOT NULL, DEFAULT RESERVED||

:::

### 3.14 ticket_bookings

::: {.docx-table width="100%" columns="22%,22%,26%,30%" repeat-header="false"}

|Column|Type|Constraints|Notes|
|---|---|---|---|
|id|BIGINT UNSIGNED|PRIMARY KEY, AUTO_INCREMENT|Auto-increment|
|ticket_code|VARCHAR(40)|NOT NULL, UNIQUE||
|group_id|BIGINT UNSIGNED|NOT NULL, FK to booking_groups(id)||
|line_index|INT|NOT NULL||
|participant_ordinal|INT|NOT NULL||
|package_id|BIGINT UNSIGNED|NOT NULL, FK to workshop_packages(id) (logical)||
|package_name_snapshot|VARCHAR(255)|NOT NULL||
|operations_ticket_reference|VARCHAR(36)|UNIQUE||
|qr_reference|VARCHAR(128)|UNIQUE||
|ticket_status|ENUM('PENDING_PAYMENT','CONFIRMED','EXPIRED','CANCELLED','COMPLETED','NO_SHOW')|NOT NULL, DEFAULT PENDING_PAYMENT||
|financial_status|ENUM('UNPAID','DEPOSIT_PAID','FULLY_PAID','REFUND_PENDING','REFUNDED')|NOT NULL, DEFAULT UNPAID||
|confirmed_at|DATETIME(6)|||
|customer_changes_used|INT|NOT NULL, DEFAULT 0||
|version|BIGINT|NOT NULL, DEFAULT 0|Optimistic lock version|
|created_at|DATETIME(6)|NOT NULL, DEFAULT CURRENT_TIMESTAMP(6)||
|updated_at|DATETIME(6)|NOT NULL, DEFAULT CURRENT_TIMESTAMP(6)||

:::

### 3.15 workshop_locations

::: {.docx-table width="100%" columns="22%,22%,26%,30%" repeat-header="false"}

|Column|Type|Constraints|Notes|
|---|---|---|---|
|id|BIGINT UNSIGNED|PRIMARY KEY, AUTO_INCREMENT|Auto-increment|
|code|VARCHAR(64)|NOT NULL, UNIQUE||
|display_name|VARCHAR(255)|NOT NULL||
|address_snapshot|VARCHAR(1000)|NOT NULL||
|active|TINYINT(1)|NOT NULL, DEFAULT 1||
|created_at|DATETIME(6)|NOT NULL, DEFAULT CURRENT_TIMESTAMP(6)||
|updated_at|DATETIME(6)|NOT NULL, DEFAULT CURRENT_TIMESTAMP(6)||

:::

### 3.16 workshop_sessions

::: {.docx-table width="100%" columns="22%,22%,26%,30%" repeat-header="false"}

|Column|Type|Constraints|Notes|
|---|---|---|---|
|id|BIGINT UNSIGNED|PRIMARY KEY, AUTO_INCREMENT|Auto-increment|
|reference|VARCHAR(36)|NOT NULL, UNIQUE||
|location_id|BIGINT UNSIGNED|NOT NULL, FK to workshop_locations(id)||
|slot_id|BIGINT UNSIGNED|NOT NULL, FK to workshop_slots(id)||
|workshop_date|DATE|NOT NULL||
|scheduled_start_at|DATETIME(6)|NOT NULL||
|scheduled_end_at|DATETIME(6)|NOT NULL||
|check_in_opens_at|DATETIME(6)|NOT NULL||
|check_in_opening_source|ENUM('DEFAULT','MANAGER_SET')|NOT NULL, DEFAULT DEFAULT||
|capacity|INT|NOT NULL||
|state|ENUM('DRAFT','PUBLISHED','SALES_PAUSED','IN_PROGRESS','ATTENDANCE_FINALIZED','CANCELLATION_REQUESTED','CANCELLED')|NOT NULL, DEFAULT DRAFT||
|version|BIGINT|NOT NULL, DEFAULT 0|Optimistic lock version|
|cancellation_handoff_reference|VARCHAR(128)|||
|created_at|DATETIME(6)|NOT NULL, DEFAULT CURRENT_TIMESTAMP(6)||
|updated_at|DATETIME(6)|NOT NULL, DEFAULT CURRENT_TIMESTAMP(6)||
|attendance_finalized_at|DATETIME(6)|||
|reschedule_quota_override|INT|||
|reschedule_quota_used|INT|NOT NULL, DEFAULT 0||

:::

### 3.17 workshop_packages

::: {.docx-table width="100%" columns="22%,22%,26%,30%" repeat-header="false"}

|Column|Type|Constraints|Notes|
|---|---|---|---|
|id|BIGINT|PRIMARY KEY, AUTO_INCREMENT|Auto-increment|
|name|LONGTEXT|NOT NULL||
|description|LONGTEXT|NOT NULL||
|public_price|BIGINT|NOT NULL||
|min_participants|INT|NOT NULL||
|max_participants|INT|NOT NULL||
|required_session_count|INT|NOT NULL||
|same_location_required|TINYINT(1)|NOT NULL||
|minimum_same_day_slot_gap|INT|NOT NULL||
|state|VARCHAR(16)|NOT NULL||
|created_at|DATETIME(6)|NOT NULL||
|updated_at|DATETIME(6)|NOT NULL||
|required_foundry_working_days_between_sessions|INT|NOT NULL, DEFAULT 0||

:::

### 3.18 workshop_addons

::: {.docx-table width="100%" columns="22%,22%,26%,30%" repeat-header="false"}

|Column|Type|Constraints|Notes|
|---|---|---|---|
|id|BIGINT|PRIMARY KEY, AUTO_INCREMENT|Auto-increment|
|reference|VARCHAR(36)|NOT NULL, UNIQUE||
|package_id|BIGINT|NOT NULL, FK to workshop_packages(id)||
|location_id|BIGINT UNSIGNED|NOT NULL, FK to workshop_locations(id)||
|description|VARCHAR(200)|NOT NULL||
|price_vnd|BIGINT|NOT NULL||
|state|VARCHAR(16)|NOT NULL||
|created_at|DATETIME(6)|NOT NULL||
|updated_at|DATETIME(6)|NOT NULL||

:::

### 3.19 session_staff_assignments

::: {.docx-table width="100%" columns="22%,22%,26%,30%" repeat-header="false"}

|Column|Type|Constraints|Notes|
|---|---|---|---|
|id|BIGINT UNSIGNED|PRIMARY KEY, AUTO_INCREMENT|Auto-increment|
|session_id|BIGINT UNSIGNED|NOT NULL, FK to workshop_sessions(id)||
|account_id|BIGINT UNSIGNED|NOT NULL, FK to accounts(id) (logical)||
|assigned_by_id|BIGINT UNSIGNED|NOT NULL, FK to accounts(id) (logical)||
|active|TINYINT(1)|NOT NULL, DEFAULT 1||
|assigned_at|DATETIME(6)|NOT NULL, DEFAULT CURRENT_TIMESTAMP(6)||
|revoked_at|DATETIME(6)|||

:::

### 3.20 settlement_final_bills

::: {.docx-table width="100%" columns="22%,22%,26%,30%" repeat-header="false"}

|Column|Type|Constraints|Notes|
|---|---|---|---|
|id|BIGINT|PRIMARY KEY, AUTO_INCREMENT|Auto-increment|
|bill_reference|VARCHAR(128)|NOT NULL, UNIQUE||
|booking_reference|VARCHAR(128)|NOT NULL, UNIQUE, FK to ticket_bookings(ticket_code) (logical)||
|group_reference|VARCHAR(128)|FK to booking_groups(group_code) (logical)||
|post_promotion_amount_vnd|BIGINT|NOT NULL||
|accepted_deposit_amount_vnd|BIGINT|NOT NULL||
|remaining_amount_vnd|BIGINT|NOT NULL||
|currency_code|VARCHAR(3)|NOT NULL||
|lifecycle_status|VARCHAR(24)|NOT NULL||
|frozen_at|TIMESTAMP(6)|NOT NULL||
|loyalty_processed_at|TIMESTAMP(6)|||
|created_at|TIMESTAMP(6)|NOT NULL||
|handover_approved_by_account_id|BIGINT|FK to accounts(id) (logical)||
|handover_reason|VARCHAR(1000)|||
|handover_approved_at|DATETIME(6)|||
|debt_amount_vnd|BIGINT|||
|debt_reason|VARCHAR(1000)|||
|debt_recorded_by_account_id|BIGINT|FK to accounts(id) (logical)||
|debt_recorded_at|DATETIME(6)|||
|debt_closed_by_account_id|BIGINT|FK to accounts(id) (logical)||
|debt_closed_at|DATETIME(6)|||

:::

### 3.21 settlement_charges

::: {.docx-table width="100%" columns="22%,22%,26%,30%" repeat-header="false"}

|Column|Type|Constraints|Notes|
|---|---|---|---|
|id|BIGINT|PRIMARY KEY, AUTO_INCREMENT|Auto-increment|
|charge_reference|VARCHAR(128)|NOT NULL, UNIQUE||
|bill_reference|VARCHAR(128)|NOT NULL, FK to settlement_final_bills(bill_reference)||
|source_category|VARCHAR(32)|NOT NULL||
|amount_vnd|BIGINT|NOT NULL||
|currency_code|VARCHAR(3)|NOT NULL||
|lifecycle_status|VARCHAR(24)|NOT NULL||
|reason_reference|VARCHAR(255)|||
|created_at|TIMESTAMP(6)|NOT NULL||
|description|VARCHAR(200)|||
|consent_reference|VARCHAR(64)|UNIQUE||
|consent_recorded_by|BIGINT|||
|consent_recorded_at|TIMESTAMP(6)|||

:::

### 3.22 settlement_folio_collections

::: {.docx-table width="100%" columns="22%,22%,26%,30%" repeat-header="false"}

|Column|Type|Constraints|Notes|
|---|---|---|---|
|id|BIGINT|PRIMARY KEY, AUTO_INCREMENT|Auto-increment|
|collection_reference|VARCHAR(128)|NOT NULL, UNIQUE||
|bill_reference|VARCHAR(128)|NOT NULL, FK to settlement_final_bills(bill_reference) (logical)||
|booking_reference|VARCHAR(128)|NOT NULL||
|method|ENUM('VNPAY','CASH','BANK_TRANSFER')|NOT NULL||
|amount_vnd|BIGINT|NOT NULL||
|cash_received_vnd|BIGINT|||
|cash_change_vnd|BIGINT|||
|excess_vnd|BIGINT|NOT NULL, DEFAULT 0||
|status|ENUM('PENDING_VERIFICATION','CONFIRMED','FAILED','VOIDED')|NOT NULL, DEFAULT PENDING_VERIFICATION||
|external_reference|VARCHAR(128)|||
|payer_label|VARCHAR(200)|||
|branch_id|BIGINT|FK to workshop_locations(id) (logical)||
|cash_business_day|DATE|||
|recorded_by_account_id|BIGINT|FK to accounts(id) (logical)||
|confirmed_by_account_id|BIGINT|FK to accounts(id) (logical)||
|confirmed_at|DATETIME(6)|||
|currency_code|VARCHAR(3)|NOT NULL, DEFAULT VND||
|created_at|DATETIME(6)|NOT NULL, DEFAULT CURRENT_TIMESTAMP(6)||
|updated_at|DATETIME(6)|NOT NULL, DEFAULT CURRENT_TIMESTAMP(6)||
|payment_url_snapshot|VARCHAR(2048)|||
|payment_expires_at|DATETIME(6)|||
|provider_create_date|VARCHAR(14)|||

:::

### 3.23 settlement_ticket_cancellations

::: {.docx-table width="100%" columns="22%,22%,26%,30%" repeat-header="false"}

|Column|Type|Constraints|Notes|
|---|---|---|---|
|id|BIGINT|PRIMARY KEY, AUTO_INCREMENT|Auto-increment|
|cancellation_reference|VARCHAR(64)|NOT NULL, UNIQUE||
|group_request_reference|VARCHAR(64)|NOT NULL||
|ticket_code|VARCHAR(64)|NOT NULL, UNIQUE, FK to ticket_bookings(ticket_code) (logical)||
|group_code|VARCHAR(64)|NOT NULL||
|requester_account_id|BIGINT|FK to accounts(id) (logical)||
|requester_role|VARCHAR(32)|NOT NULL||
|channel|VARCHAR(32)|NOT NULL||
|buyer_proof|VARCHAR(128)|||
|reason|VARCHAR(1000)|NOT NULL||
|requested_at|DATETIME(6)|NOT NULL||
|first_session_start|DATETIME(6)|NOT NULL||
|benefit_outcome|VARCHAR(32)|NOT NULL||
|points_returned|BIGINT|NOT NULL, DEFAULT 0||
|voucher_restored|TINYINT(1)|NOT NULL, DEFAULT 0||
|created_at|DATETIME(6)|NOT NULL||

:::

### 3.24 settlement_ticket_changes

::: {.docx-table width="100%" columns="22%,22%,26%,30%" repeat-header="false"}

|Column|Type|Constraints|Notes|
|---|---|---|---|
|id|BIGINT|PRIMARY KEY, AUTO_INCREMENT|Auto-increment|
|change_reference|VARCHAR(64)|NOT NULL, UNIQUE||
|idempotency_key|VARCHAR(128)|NOT NULL||
|ticket_code|VARCHAR(64)|NOT NULL, FK to ticket_bookings(ticket_code) (logical)||
|group_code|VARCHAR(64)|NOT NULL||
|change_type|VARCHAR(32)|NOT NULL||
|from_session_references|VARCHAR(512)|||
|to_session_references|VARCHAR(512)|||
|counted|TINYINT(1)|NOT NULL, DEFAULT 1||
|price_increase_amount_vnd|BIGINT|NOT NULL, DEFAULT 0||
|buyer_confirmed_increase|TINYINT(1)|NOT NULL, DEFAULT 0||
|applied|TINYINT(1)|NOT NULL, DEFAULT 1||
|requester_account_id|BIGINT|FK to accounts(id) (logical)||
|requester_role|VARCHAR(32)|||
|channel|VARCHAR(32)|||
|buyer_proof|VARCHAR(128)|||
|reason|VARCHAR(1000)|||
|balance_due_snapshot|BIGINT|NOT NULL, DEFAULT 0||
|created_at|DATETIME(6)|NOT NULL||

:::

### 3.25 settlement_refund_requests

::: {.docx-table width="100%" columns="22%,22%,26%,30%" repeat-header="false"}

|Column|Type|Constraints|Notes|
|---|---|---|---|
|id|BIGINT|PRIMARY KEY, AUTO_INCREMENT|Auto-increment|
|request_reference|VARCHAR(128)|NOT NULL, UNIQUE||
|booking_reference|VARCHAR(128)|NOT NULL||
|group_reference|VARCHAR(128)|FK to booking_groups(group_code) (logical)||
|reason|ENUM('MLAND_CANCELLATION','LATE_PAYMENT_NOT_RECONFIRMED','OVERCHARGE_AFTER_FINALIZED','EXCESS_OR_DUPLICATE_MONEY')|NOT NULL||
|source_reference|VARCHAR(128)|NOT NULL||
|amount_vnd|BIGINT|NOT NULL||
|currency_code|VARCHAR(3)|NOT NULL, DEFAULT VND||
|status|ENUM('PENDING_ACCOUNT','PENDING_APPROVAL','PENDING_TRANSFER','PENDING_RECONCILIATION','REFUNDED','CLOSED_UNREACHABLE')|NOT NULL, DEFAULT PENDING_ACCOUNT||
|recipient_bank_code|VARCHAR(32)|||
|recipient_account_encrypted|VARCHAR(512)|||
|recipient_account_masked|VARCHAR(16)|||
|recipient_holder_name|VARCHAR(200)|||
|account_entry_channel|ENUM('LINK','COUNTER')|||
|account_entered_by_account_id|BIGINT|FK to accounts(id) (logical)||
|account_entered_at|DATETIME(6)|||
|approved_by_account_id|BIGINT|FK to accounts(id) (logical)||
|approved_at|DATETIME(6)|||
|approval_reason|VARCHAR(1000)|||
|transferred_by_account_id|BIGINT|FK to accounts(id) (logical)||
|transferred_at|DATETIME(6)|||
|bank_transfer_reference|VARCHAR(128)|||
|transfer_proof_reference|VARCHAR(255)|||
|confirmed_by_account_id|BIGINT|FK to accounts(id) (logical)||
|confirmed_at|DATETIME(6)|||
|closed_by_account_id|BIGINT|FK to accounts(id) (logical)||
|closed_at|DATETIME(6)|||
|closure_reason|VARCHAR(1000)|||
|reopened_at|DATETIME(6)|||
|reminder_day3_at|DATETIME(6)|||
|reminder_day7_at|DATETIME(6)|||
|version|BIGINT|NOT NULL, DEFAULT 0|Optimistic lock version|
|created_at|DATETIME(6)|NOT NULL, DEFAULT CURRENT_TIMESTAMP(6)||
|updated_at|DATETIME(6)|NOT NULL, DEFAULT CURRENT_TIMESTAMP(6)||

:::

### 3.26 design_requests

::: {.docx-table width="100%" columns="22%,22%,26%,30%" repeat-header="false"}

|Column|Type|Constraints|Notes|
|---|---|---|---|
|id|VARCHAR(36)|PRIMARY KEY||
|request_reference|VARCHAR(64)|NOT NULL, UNIQUE||
|owner_account_id|BIGINT|FK to accounts(id) (logical)||
|guest_proof_hash|VARCHAR(128)|||
|ownership_type|VARCHAR(16)|NOT NULL, DEFAULT MEMBER||
|description|VARCHAR(4000)|||
|catalogue_reference|VARCHAR(128)|||
|request_version|INT|NOT NULL, DEFAULT 1||
|idempotency_key|VARCHAR(128)|NOT NULL|Prevents duplicate requests|
|request_status|VARCHAR(32)|NOT NULL, DEFAULT ACTIVE||
|analysis_status|VARCHAR(32)|NOT NULL, DEFAULT PENDING||
|review_status|VARCHAR(32)|NOT NULL, DEFAULT NEED_REVIEW||
|estimated_value|BIGINT|||
|next_action|VARCHAR(64)|NOT NULL||
|safe_failure_code|VARCHAR(64)|||
|created_at|TIMESTAMP|NOT NULL, DEFAULT CURRENT_TIMESTAMP||
|updated_at|TIMESTAMP|NOT NULL, DEFAULT CURRENT_TIMESTAMP||
|guest_session_id|VARCHAR(128)|||
|tracking_token|VARCHAR(256)|||
|tracking_token_hash|VARCHAR(128)|||
|tracking_token_expires_at|TIMESTAMP|||
|decision_explanation|VARCHAR(2000)|||
|design_reference|VARCHAR(64)|||
|design_version|INT|||
|quote_reference|VARCHAR(64)|||

:::

### 3.27 custom_orders

::: {.docx-table width="100%" columns="22%,22%,26%,30%" repeat-header="false"}

|Column|Type|Constraints|Notes|
|---|---|---|---|
|id|VARCHAR(36)|PRIMARY KEY||
|custom_order_reference|VARCHAR(64)|NOT NULL, UNIQUE||
|member_account_id|BIGINT|NOT NULL, FK to accounts(id) (logical)||
|design_request_id|VARCHAR(36)|NOT NULL, FK to design_requests(id) (logical)||
|status|VARCHAR(32)|NOT NULL, DEFAULT QUOTE_PENDING||
|production_status|VARCHAR(32)|||
|fulfilment_status|VARCHAR(32)|||
|shipping_address|VARCHAR(500)|||
|created_at|TIMESTAMP|NOT NULL, DEFAULT CURRENT_TIMESTAMP||
|updated_at|TIMESTAMP|NOT NULL, DEFAULT CURRENT_TIMESTAMP||

:::

### 3.28 custom_order_quotes

::: {.docx-table width="100%" columns="22%,22%,26%,30%" repeat-header="false"}

|Column|Type|Constraints|Notes|
|---|---|---|---|
|id|VARCHAR(36)|PRIMARY KEY||
|custom_order_id|VARCHAR(36)|NOT NULL, FK to custom_orders(id) (logical)||
|quote_reference|VARCHAR(64)|NOT NULL, UNIQUE||
|quote_generation|INT|NOT NULL, DEFAULT 1||
|total_amount|BIGINT|NOT NULL||
|currency|VARCHAR(3)|NOT NULL, DEFAULT VND||
|expires_at|TIMESTAMP|NOT NULL||
|status|VARCHAR(32)|NOT NULL, DEFAULT QUOTE_PENDING||
|approved_by_manager|TINYINT(1)|NOT NULL, DEFAULT 0||
|manager_account_id|BIGINT|FK to accounts(id) (logical)||
|manager_reason|VARCHAR(2000)|||
|payment_status|VARCHAR(32)|NOT NULL, DEFAULT UNPAID||
|payment_mode|VARCHAR(32)|NOT NULL, DEFAULT FULL_CUSTOM_ORDER_PAYMENT||
|created_at|TIMESTAMP|NOT NULL, DEFAULT CURRENT_TIMESTAMP||
|updated_at|TIMESTAMP|NOT NULL, DEFAULT CURRENT_TIMESTAMP||

:::

### 3.29 loyalty_wallet

::: {.docx-table width="100%" columns="22%,22%,26%,30%" repeat-header="false"}

|Column|Type|Constraints|Notes|
|---|---|---|---|
|member_id|BIGINT|PRIMARY KEY, FK to accounts(id) (logical)||
|balance_points|DECIMAL(19,0)|NOT NULL||
|held_points|DECIMAL(19,0)|NOT NULL||
|version|BIGINT|NOT NULL, DEFAULT 0|Optimistic lock version|

:::

### 3.30 loyalty_point_ledger

::: {.docx-table width="100%" columns="22%,22%,26%,30%" repeat-header="false"}

|Column|Type|Constraints|Notes|
|---|---|---|---|
|id|BIGINT|PRIMARY KEY, AUTO_INCREMENT|Auto-increment|
|member_id|BIGINT|NOT NULL, FK to loyalty_wallet(member_id) (logical)||
|accepted_benefit_id|BIGINT|NOT NULL, FK to loyalty_accepted_benefit(id)||
|part_seq|INT|NOT NULL, DEFAULT 0||
|entry_kind|VARCHAR(10)|NOT NULL||
|delta_balance|DECIMAL(19,0)|NOT NULL||
|delta_held|DECIMAL(19,0)|NOT NULL||
|balance_after|DECIMAL(19,0)|NOT NULL||
|held_after|DECIMAL(19,0)|NOT NULL||
|occurred_at|DATETIME(6)|NOT NULL||
|original_debit_id|BIGINT|FK to loyalty_point_ledger(id)||

:::

### 3.31 promotion_program

::: {.docx-table width="100%" columns="22%,22%,26%,30%" repeat-header="false"}

|Column|Type|Constraints|Notes|
|---|---|---|---|
|id|BIGINT|PRIMARY KEY, AUTO_INCREMENT|Auto-increment|
|kind|VARCHAR(20)|NOT NULL||
|scope|VARCHAR(20)|NOT NULL||
|code_original|VARCHAR(128)|||
|code_key|VARCHAR(128)|UNIQUE||
|status|VARCHAR(10)|NOT NULL||
|distribution|VARCHAR(16)|||
|current_revision_id|BIGINT|FK to promotion_revision(id)||
|total_limit|BIGINT|||
|member_limit|BIGINT|||
|held_count|BIGINT|||
|consumed_count|BIGINT|||
|claimed_count|BIGINT|||
|created_at|DATETIME(6)|NOT NULL||
|created_by|BIGINT|NOT NULL||
|config_version|BIGINT|NOT NULL, DEFAULT 0||
|version|BIGINT|NOT NULL, DEFAULT 0|Optimistic lock version|

:::

### 3.32 promotion_member_program

::: {.docx-table width="100%" columns="22%,22%,26%,30%" repeat-header="false"}

|Column|Type|Constraints|Notes|
|---|---|---|---|
|id|BIGINT|PRIMARY KEY, AUTO_INCREMENT|Auto-increment|
|program_id|BIGINT|NOT NULL, FK to promotion_program(id)||
|member_id|BIGINT|NOT NULL, FK to accounts(id) (logical)||
|saved_at|DATETIME(6)|||
|held_count|BIGINT|NOT NULL, DEFAULT 0||
|consumed_count|BIGINT|NOT NULL, DEFAULT 0||
|version|BIGINT|NOT NULL, DEFAULT 0|Optimistic lock version|

:::

### 3.33 notification_request

::: {.docx-table width="100%" columns="22%,22%,26%,30%" repeat-header="false"}

|Column|Type|Constraints|Notes|
|---|---|---|---|
|id|BIGINT|PRIMARY KEY, AUTO_INCREMENT|Auto-increment|
|business_event_reference|VARCHAR(128)|NOT NULL||
|template_code|VARCHAR(64)|NOT NULL, FK to notification_template_definition(code) (logical)||
|template_version_id|BIGINT|NOT NULL, FK to notification_template_version(id) (logical)|Template version used for the email|
|recipient_role|VARCHAR(32)|NOT NULL, DEFAULT CUSTOMER||
|recipient_address_fingerprint|VARCHAR(64)|NOT NULL||
|recipient_address_masked|VARCHAR(128)|NOT NULL||
|recipient_snapshot|TEXT|NOT NULL||
|business_data_snapshot|MEDIUMTEXT|NOT NULL||
|artifact_reference|VARCHAR(255)|||
|credential_reference|VARCHAR(255)|||
|credential_expires_at|DATETIME(6)|||
|delivery_state|VARCHAR(32)|NOT NULL, DEFAULT PENDING||
|attempt_count|INT|NOT NULL, DEFAULT 0||
|next_attempt_at|DATETIME(6)|||
|processing_started_at|DATETIME(6)|||
|smtp_invocation_started_at|DATETIME(6)|||
|terminal_at|DATETIME(6)|||
|original_request_id|BIGINT|FK to notification_request(id)||
|created_at|DATETIME(6)|NOT NULL, DEFAULT CURRENT_TIMESTAMP(6)||
|updated_at|DATETIME(6)|NOT NULL, DEFAULT CURRENT_TIMESTAMP(6)||
|original_idempotency_scope|TINYINT|||

:::

### 3.34 retail_carts

::: {.docx-table width="100%" columns="22%,22%,26%,30%" repeat-header="false"}

|Column|Type|Constraints|Notes|
|---|---|---|---|
|id|VARCHAR(36)|PRIMARY KEY||
|member_account_id|BIGINT UNSIGNED|NOT NULL, UNIQUE, FK to accounts(id)||
|version|BIGINT|NOT NULL, DEFAULT 0|Optimistic lock version|
|created_at|DATETIME(6)|NOT NULL, DEFAULT CURRENT_TIMESTAMP(6)||
|updated_at|DATETIME(6)|NOT NULL, DEFAULT CURRENT_TIMESTAMP(6)||

:::

### 3.35 retail_cart_lines

::: {.docx-table width="100%" columns="22%,22%,26%,30%" repeat-header="false"}

|Column|Type|Constraints|Notes|
|---|---|---|---|
|id|VARCHAR(36)|PRIMARY KEY||
|cart_id|VARCHAR(36)|NOT NULL, FK to retail_carts(id)||
|variant_id|BIGINT UNSIGNED|NOT NULL, FK to catalogue_variants(id) (logical)||
|location_id|BIGINT UNSIGNED|NOT NULL, FK to workshop_locations(id) (logical)||
|quantity|INT|NOT NULL||
|created_at|DATETIME(6)|NOT NULL, DEFAULT CURRENT_TIMESTAMP(6)||
|updated_at|DATETIME(6)|NOT NULL, DEFAULT CURRENT_TIMESTAMP(6)||

:::

### 3.36 retail_grouped_checkouts

::: {.docx-table width="100%" columns="22%,22%,26%,30%" repeat-header="false"}

|Column|Type|Constraints|Notes|
|---|---|---|---|
|id|VARCHAR(36)|PRIMARY KEY||
|member_account_id|BIGINT UNSIGNED|NOT NULL, FK to accounts(id)||
|idempotency_key|VARCHAR(128)|NOT NULL|Prevents duplicate requests|
|cart_version|BIGINT|NOT NULL||
|currency|VARCHAR(3)|NOT NULL||
|merchandise_subtotal|DECIMAL(19,2)|NOT NULL||
|shipping_charge|DECIMAL(19,2)|NOT NULL||
|discount_amount|DECIMAL(19,2)|NOT NULL||
|payable_amount|DECIMAL(19,2)|NOT NULL||
|payment_state|VARCHAR(32)|NOT NULL||
|payment_initiated_at|DATETIME(6)|||
|payment_url|VARCHAR(2048)|||
|payment_url_expires_at|DATETIME(6)|||
|version|BIGINT|NOT NULL, DEFAULT 0|Optimistic lock version|
|created_at|DATETIME(6)|NOT NULL, DEFAULT CURRENT_TIMESTAMP(6)||
|updated_at|DATETIME(6)|NOT NULL, DEFAULT CURRENT_TIMESTAMP(6)||
|cancellation_unrestored_quantity|INT|||
|payment_proof_ref|VARCHAR(128)|||
|payment_method|VARCHAR(24)|NOT NULL, DEFAULT VNPAY||
|counter_payment_deadline|DATETIME(6)|||

:::

### 3.37 retail_orders

::: {.docx-table width="100%" columns="22%,22%,26%,30%" repeat-header="false"}

|Column|Type|Constraints|Notes|
|---|---|---|---|
|id|VARCHAR(36)|PRIMARY KEY||
|grouped_checkout_id|VARCHAR(36)|NOT NULL, FK to retail_grouped_checkouts(id)||
|location_id|BIGINT UNSIGNED|NOT NULL, FK to workshop_locations(id) (logical)||
|fulfilment_method|VARCHAR(16)|NOT NULL||
|payment_state|VARCHAR(32)|NOT NULL||
|paid_at|DATETIME(6)|||
|completed_at|DATETIME(6)|||
|fulfilment_state|VARCHAR(32)|NOT NULL||
|subtotal|DECIMAL(19,2)|NOT NULL||
|shipping_charge|DECIMAL(19,2)|NOT NULL||
|payable_amount|DECIMAL(19,2)|NOT NULL||
|recipient_name|VARCHAR(255)|||
|recipient_phone|VARCHAR(32)|||
|recipient_address|VARCHAR(512)|||
|recipient_province|VARCHAR(128)|||
|recipient_district|VARCHAR(128)|||
|recipient_ward|VARCHAR(128)|||
|created_at|DATETIME(6)|NOT NULL, DEFAULT CURRENT_TIMESTAMP(6)||
|pickup_ready_confirmed|TINYINT(1)|NOT NULL, DEFAULT 0||

:::

### 3.38 retail_order_items

::: {.docx-table width="100%" columns="22%,22%,26%,30%" repeat-header="false"}

|Column|Type|Constraints|Notes|
|---|---|---|---|
|id|VARCHAR(36)|PRIMARY KEY||
|retail_order_id|VARCHAR(36)|NOT NULL, FK to retail_orders(id)||
|variant_id|BIGINT UNSIGNED|NOT NULL, FK to catalogue_variants(id) (logical)||
|quantity|INT|NOT NULL||
|unit_price|DECIMAL(19,2)|NOT NULL||
|line_total|DECIMAL(19,2)|NOT NULL||

:::

### 3.39 retail_shipments

::: {.docx-table width="100%" columns="22%,22%,26%,30%" repeat-header="false"}

|Column|Type|Constraints|Notes|
|---|---|---|---|
|id|VARCHAR(36)|PRIMARY KEY||
|grouped_checkout_id|VARCHAR(36)|NOT NULL, FK to retail_grouped_checkouts(id)||
|branch_order_id|VARCHAR(36)|NOT NULL, UNIQUE, FK to retail_orders(id)||
|branch_order_identifier|VARCHAR(36)|NOT NULL||
|location_id|BIGINT|NOT NULL, FK to workshop_locations(id) (logical)||
|fulfilment_method|VARCHAR(16)|NOT NULL||
|mock_tracking_number|VARCHAR(32)|NOT NULL, UNIQUE|Internal tracking number|
|status|VARCHAR(32)|NOT NULL||
|recipient_name|VARCHAR(255)|||
|recipient_phone|VARCHAR(32)|||
|recipient_address|VARCHAR(512)|||
|province_name|VARCHAR(128)|||
|district_name|VARCHAR(128)|||
|ward_name|VARCHAR(128)|||
|created_at|DATETIME(6)|NOT NULL||
|updated_at|DATETIME(6)|NOT NULL||
|version|INT|NOT NULL, DEFAULT 0|Optimistic lock version|

:::

### 3.40 reviews

::: {.docx-table width="100%" columns="22%,22%,26%,30%" repeat-header="false"}

|Column|Type|Constraints|Notes|
|---|---|---|---|
|id|VARCHAR(36)|PRIMARY KEY||
|source_type|VARCHAR(32)|NOT NULL||
|source_reference|VARCHAR(128)|NOT NULL||
|target_type|VARCHAR(32)|NOT NULL||
|target_reference|VARCHAR(128)|NOT NULL||
|owner_type|VARCHAR(16)|NOT NULL||
|owner_reference|VARCHAR(128)|NOT NULL||
|masked_display_name|VARCHAR(128)|NOT NULL||
|rating|INT|NOT NULL||
|body_text|TEXT|||
|status|VARCHAR(16)|NOT NULL, DEFAULT PUBLIC||
|version|BIGINT|NOT NULL, DEFAULT 0|Optimistic lock version|
|created_at|DATETIME(6)|NOT NULL, DEFAULT CURRENT_TIMESTAMP(6)||
|updated_at|DATETIME(6)|NOT NULL, DEFAULT CURRENT_TIMESTAMP(6)||
|package_id|BIGINT|FK to workshop_packages(id) (logical)||
|package_name|VARCHAR(255)|||
|image_urls|TEXT|||

:::

### 3.41 consultation_conversations

::: {.docx-table width="100%" columns="22%,22%,26%,30%" repeat-header="false"}

|Column|Type|Constraints|Notes|
|---|---|---|---|
|id|BIGINT|PRIMARY KEY, AUTO_INCREMENT|Auto-increment|
|conversation_reference|VARCHAR(64)|NOT NULL, UNIQUE||
|member_user_id|BIGINT|NOT NULL, FK to accounts(id) (logical)||
|context_type|VARCHAR(32)|||
|context_reference|VARCHAR(64)|||
|context_version|INT|||
|context_snapshot|JSON|||
|assigned_location_id|BIGINT|FK to workshop_locations(id) (logical)||
|claimed_by_user_id|BIGINT|FK to accounts(id) (logical)||
|status|VARCHAR(16)|NOT NULL, DEFAULT OPEN||
|aggregate_version|BIGINT|NOT NULL, DEFAULT 1||
|created_at|TIMESTAMP(6)|NOT NULL, DEFAULT CURRENT_TIMESTAMP(6)||
|updated_at|TIMESTAMP(6)|NOT NULL, DEFAULT CURRENT_TIMESTAMP(6)||
|closed_at|TIMESTAMP(6)|||
|member_hidden_at|TIMESTAMP(6)|||
|member_hidden_by_user_id|BIGINT|FK to accounts(id) (logical)||

:::

### 3.42 ring_designs

::: {.docx-table width="100%" columns="22%,22%,26%,30%" repeat-header="false"}

|Column|Type|Constraints|Notes|
|---|---|---|---|
|id|BIGINT UNSIGNED|PRIMARY KEY, AUTO_INCREMENT|Auto-increment|
|design_reference|VARCHAR(64)|NOT NULL||
|design_version|INT|NOT NULL, DEFAULT 1||
|design_name|VARCHAR(255)|||
|design_type|VARCHAR(30)|NOT NULL, DEFAULT configured_design||
|owner_type|VARCHAR(30)|NOT NULL||
|owner_reference|VARCHAR(128)|NOT NULL||
|package_reference|VARCHAR(128)||Empty when no package is selected|
|source_model_reference|VARCHAR(128)|||
|source_design_id|BIGINT UNSIGNED|FK to ring_designs(id)||
|material_reference|VARCHAR(64)|FK to ring_materials(material_code) (logical)||
|shape_reference|VARCHAR(64)|FK to ring_shapes(shape_code) (logical)||
|ring_size|VARCHAR(30)|||
|component_snapshot|JSON|||
|estimated_price|DECIMAL(15,2)|||
|currency|VARCHAR(3)|||
|difficulty_score|DECIMAL(18,4)|||
|rules_version|VARCHAR(64)|||
|policy_version_id|BIGINT UNSIGNED|FK to ring_difficulty_policy_versions(id)|Policy used for the saved evaluation|
|difficulty_level|VARCHAR(32)|||
|recommendation_code|VARCHAR(64)|||
|recommended_package_reference|VARCHAR(128)|||
|material_disclosure|VARCHAR(500)|||
|evaluated_at|DATETIME(6)|||
|status|ENUM('DRAFT','SAVED','VALIDATED','ARCHIVED')|NOT NULL, DEFAULT DRAFT||
|booking_reference|VARCHAR(128)|||
|created_at|DATETIME(6)|NOT NULL, DEFAULT CURRENT_TIMESTAMP(6)||
|updated_at|DATETIME(6)|NOT NULL, DEFAULT CURRENT_TIMESTAMP(6)||

:::
