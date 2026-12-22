# Data Model: FE-007 Notification Management

> **R-INV model under review:** Register `INTERNAL_ACCOUNT_INVITATION` with invitation ID/version, source event reference, approved recipient snapshot and safe delivery metadata. Its `credential_reference` contains only the opaque invitation ID/version and `credential_expires_at` copies FE-001's creation-based `expiresAt`; it is never blank waiting for SMTP. Persist a static rendition with a URL sentinel, never an expanded message. Do not persist setup secret, raw URL, Firebase custom token or manual-content response. FE-001 owns secret digest, created/expiry timestamps and safe delivery status; FE-007 owns two technical attempts, `FAILED` and `UNKNOWN_OUTCOME` evidence. Use an append-only migration in T038 after approval; no production migration has been applied by this document. See [FE-001 R-INV](../001-account-management/design/revision-2026-11-24.md).

**Date created**: 2026-11-06
**Date updated**: 2026-12-21
**Author**: Phan Sơn
**Last updated by**: Hồ Hoàng Quốc

**Feature**: [spec.md](spec.md) | **Plan**: [plan.md](plan.md)

## 1. Overview & Ownership

Feature FE-007 (`notificationmanagement`) owns all transactional email persistence, template definitions, immutable versions, notification requests, rendered outputs, delivery attempts, operational failures, audit records, and minimized tombstones.

Feature FE-007 **does not own**:
- Booking records, pricing, or ticket generation (owned by `workshopbooking`).
- Retail orders or inventory state (owned by `readyringsales`).
- User authentication, password reset, or email verification (owned by Firebase Auth & `accountmanagement`).
- Credential generation, rotation, or revocation (owned by source features).

## 2. Entity Relational Diagram

```mermaid
erDiagram
    NOTIFICATION_TEMPLATE_DEFINITION ||--o{ NOTIFICATION_TEMPLATE_VERSION : has
    NOTIFICATION_TEMPLATE_VERSION ||--o{ NOTIFICATION_REQUEST : pinned_by
    NOTIFICATION_REQUEST ||--o| NOTIFICATION_RENDITION : rendered_as
    NOTIFICATION_REQUEST ||--o{ NOTIFICATION_DELIVERY_ATTEMPT : attempted_by
    NOTIFICATION_REQUEST ||--o{ NOTIFICATION_OPERATIONAL_AUDIT : audited_by
    NOTIFICATION_REQUEST ||--o| NOTIFICATION_REQUEST : original_reference
    NOTIFICATION_OPERATIONAL_FAILURE }|--|| NOTIFICATION_TEMPLATE_DEFINITION : references
```

---

## 3. Entity Definitions

### 3.1. `notification_template_definition` (Template Definition)
Canonical registry of email types registered by business features.

| Column | Type | Nullable | Default | Description / Constraints |
|---|---|---|---|---|
| `id` | BIGINT AUTO_INCREMENT | NO | PK | Surrogate identifier |
| `code` | VARCHAR(64) | NO | | Unique template code (e.g. `BOOKING_CONFIRMED`, `RETAIL_ORDER_CONFIRMED`, `AUTH_EMAIL_VERIFICATION`) |
| `name` | VARCHAR(128) | NO | | Human-readable name for dashboard |
| `description` | VARCHAR(255) | YES | | Purpose and context of the template |
| `owning_module` | VARCHAR(64) | NO | | Owning module identifier (`workshopbooking`, `readyringsales`, `firebase_auth`) |
| `lifecycle_status` | VARCHAR(32) | NO | `'DRAFT'` | Enum: `EXTERNAL`, `DRAFT`, `ELIGIBLE`, `ACTIVE`, `DEACTIVATED`, `ARCHIVED` |
| `allowed_placeholders` | TEXT (JSON) | NO | | JSON Array of allowed placeholder strings (e.g. `["customerName", "bookingCode", "depositAmount"]`) |
| `highest_version_number` | INT | NO | `0` | (2026-12-21, FR-039) Highest version number ever assigned for this definition, including deleted drafts. The next draft uses `GREATEST(highest_version_number, MAX(version_number)) + 1` and stores it here, so a deleted number is never reused. Backfilled from existing versions by the append-only migration. |
| `created_at` | DATETIME(6) | NO | CURRENT_TIMESTAMP(6) | Creation timestamp |
| `updated_at` | DATETIME(6) | NO | CURRENT_TIMESTAMP(6) | Last update timestamp |

**Indexes & Constraints**:
- `uq_ntd_code`: `UNIQUE(code)`

---

### 3.2. `notification_template_version` (Template Version)
Immutable draft, active, or historical presentation revision for one template definition.

| Column | Type | Nullable | Default | Description / Constraints |
|---|---|---|---|---|
| `id` | BIGINT AUTO_INCREMENT | NO | PK | Surrogate identifier |
| `template_definition_id` | BIGINT | NO | FK | References `notification_template_definition(id)` |
| `version_number` | INT | NO | | Incrementing integer revision per template definition |
| `subject_template` | VARCHAR(255) | NO | | Email subject line with `{{placeholder}}` syntax |
| `html_template` | MEDIUMTEXT | NO | | HTML body with `{{placeholder}}` syntax |
| `plain_text_template` | MEDIUMTEXT | NO | | Plain text body fallback with `{{placeholder}}` syntax |
| `status` | VARCHAR(32) | NO | `'DRAFT'` | Enum: `DRAFT`, `ACTIVE`, `DEACTIVATED`, `ARCHIVED` |
| `created_by` | VARCHAR(64) | NO | | Account ID of author |
| `activated_by` | VARCHAR(64) | YES | | Account ID of activating Admin/Manager |
| `activated_at` | DATETIME(6) | YES | | Timestamp when activated |
| `created_at` | DATETIME(6) | NO | CURRENT_TIMESTAMP(6) | Version creation timestamp |
| `updated_at` | DATETIME(6) | NO | CURRENT_TIMESTAMP(6) | Last update timestamp |

**Indexes & Constraints**:
- `fk_ntv_definition`: `FOREIGN KEY (template_definition_id) REFERENCES notification_template_definition(id)`
- `uq_ntv_def_version`: `UNIQUE(template_definition_id, version_number)`
- **Invariant**: Exactly zero or one row with `status = 'ACTIVE'` per `template_definition_id` at any time.

---

### 3.3. `notification_request` (Notification Request)
Durable, idempotent record of one requested business email, pinning template version, recipient, and business snapshot.

| Column | Type | Nullable | Default | Description / Constraints |
|---|---|---|---|---|
| `id` | BIGINT AUTO_INCREMENT | NO | PK | Surrogate identifier |
| `business_event_reference` | VARCHAR(128) | NO | | Source business event ID (e.g. `BOOKING-20261106-001`, `ORDER-10023`) |
| `template_code` | VARCHAR(64) | NO | | Code of template used |
| `template_version_id` | BIGINT | NO | FK | Pinned version, references `notification_template_version(id)` |
| `recipient_role` | VARCHAR(32) | NO | `'CUSTOMER'` | Fixed role: `CUSTOMER` (V1) |
| `recipient_address_fingerprint` | VARCHAR(64) | NO | | SHA-256 hex hash of trimmed, lowercased recipient email |
| `recipient_address_masked` | VARCHAR(128) | NO | | Masked email for safe support display (e.g., `a***b@domain.com`) |
| `recipient_snapshot` | TEXT | NO | | JSON payload with full recipient details (subject to 90-day retention scrub) |
| `business_data_snapshot` | MEDIUMTEXT | NO | | Frozen JSON key-value map matching template placeholders |
| `artifact_reference` | VARCHAR(255) | YES | | Safe non-credential reference to ticket/QR artifact or deep link |
| `credential_reference` | VARCHAR(255) | YES | | Reference or short-lived credential token (scrubbed on expiry/revocation) |
| `credential_expires_at` | DATETIME(6) | YES | | Expiration timestamp of the credential reference if applicable |
| `delivery_state` | VARCHAR(32) | NO | `'PENDING'` | State: `PENDING`, `PROCESSING`, `RETRY_SCHEDULED`, `SENT`, `FAILED`, `UNKNOWN_OUTCOME`, `CANCELLED` |
| `attempt_count` | INT | NO | 0 | Number of completed SMTP attempts (max 3) |
| `next_attempt_at` | DATETIME(6) | YES | | Earliest time for next delivery attempt |
| `processing_started_at` | DATETIME(6) | YES | | Timestamp worker picked up this request |
| `smtp_invocation_started_at`| DATETIME(6) | YES | | Timestamp immediately before `JavaMailSender.send()` is called |
| `terminal_at` | DATETIME(6) | YES | | Timestamp when request reached terminal state (`SENT`, `FAILED`, `CANCELLED`) |
| `original_request_id` | BIGINT | YES | FK | `NULL` only for an original request. Every resend/redelivery references the root/original request, even when the operator selected a derived request. |
| `original_idempotency_scope` | TINYINT | YES | Generated stored | `1` when `original_request_id IS NULL`; otherwise `NULL`. Internal DB-only discriminator for original-request uniqueness. |
| `created_at` | DATETIME(6) | NO | CURRENT_TIMESTAMP(6) | Request creation timestamp |
| `updated_at` | DATETIME(6) | NO | CURRENT_TIMESTAMP(6) | State modification timestamp |

**Indexes & Constraints**:
- `fk_nr_version`: `FOREIGN KEY (template_version_id) REFERENCES notification_template_version(id)`
- `fk_nr_original`: `FOREIGN KEY (original_request_id) REFERENCES notification_request(id)`
- `uq_nr_original_idempotency`: `UNIQUE(business_event_reference, template_code, recipient_role, recipient_address_fingerprint, original_idempotency_scope)`. It permits only one original request for the business identity because originals carry scope `1`; derived requests carry `NULL` and are intentionally not limited by this constraint.
- `idx_nr_worker_poll`: `INDEX(delivery_state, next_attempt_at, id)` (Used by 30s poll-based worker query).
- `idx_nr_retention`: `INDEX(terminal_at, delivery_state)` (Used by 90-day retention scrub job).

**Original and derived request invariant**:
- The business identity is `(business_event_reference, template_code, recipient_role, recipient_address_fingerprint)`.
- An original request has `original_request_id IS NULL` and is the sole record for that business identity with `original_idempotency_scope = 1`.
- A resend or redelivery is a derived request. It may share the root's business identity and there may be multiple derived requests for one root.
- `original_request_id` on every derived request points directly to the root/original request; it never points to an intermediate derived request.

**Migration compatibility**: The corrective Flyway migration is append-only. Before replacing the existing unique key, it must preserve audit/history and normalize any existing derived chain to its root. If historical duplicate originals exist for one business identity, the migration must retain the earliest request as the canonical root and link later duplicates to it before adding `uq_nr_original_idempotency`; it must not delete delivery or audit records.

---

### 3.4. `notification_rendition` (Rendered Content)
The rendered subject, HTML, and plain text produced during first delivery attempt. Frozen and reused on retry/resend.

| Column | Type | Nullable | Default | Description / Constraints |
|---|---|---|---|---|
| `id` | BIGINT AUTO_INCREMENT | NO | PK | Surrogate identifier |
| `notification_request_id` | BIGINT | NO | FK | References `notification_request(id)` |
| `rendered_subject` | VARCHAR(255) | NO | | Concrete subject string |
| `rendered_html` | MEDIUMTEXT | NO | | Concrete HTML body |
| `rendered_plain_text` | MEDIUMTEXT | NO | | Concrete plain text body |
| `rendered_at` | DATETIME(6) | NO | CURRENT_TIMESTAMP(6) | Rendition generation timestamp |

**Indexes & Constraints**:
- `uq_nrd_request`: `UNIQUE(notification_request_id)`
- `fk_nrd_request`: `FOREIGN KEY (notification_request_id) REFERENCES notification_request(id)`

---

### 3.5. `notification_delivery_attempt` (Delivery Attempt Log)
Records each physical SMTP invocation attempt for diagnostics and audit.

| Column | Type | Nullable | Default | Description / Constraints |
|---|---|---|---|---|
| `id` | BIGINT AUTO_INCREMENT | NO | PK | Surrogate identifier |
| `notification_request_id` | BIGINT | NO | FK | References `notification_request(id)` |
| `attempt_number` | INT | NO | | 1, 2, or 3 |
| `started_at` | DATETIME(6) | NO | | Timestamp when invocation began |
| `completed_at` | DATETIME(6) | NO | | Timestamp when response/error was caught |
| `outcome_category` | VARCHAR(32) | NO | | `SUCCESS`, `NETWORK_TEMPORARY`, `REJECTED_PERMANENT`, `TIMEOUT`, `UNKNOWN` |
| `provider_message_id` | VARCHAR(128) | YES | | Message-ID returned by SMTP server (if accepted) |
| `safe_error_summary` | VARCHAR(512) | YES | | Sanitized error code/summary (PII and secrets redacted) |

**Indexes & Constraints**:
- `fk_nda_request`: `FOREIGN KEY (notification_request_id) REFERENCES notification_request(id)`
- `idx_nda_request_attempt`: `INDEX(notification_request_id, attempt_number)`

---

### 3.6. `notification_operational_failure` (Operational Failure Record)
Persisted when an enqueue attempt cannot create a valid `notification_request` (e.g. inactive template, invalid recipient, missing required placeholder) without rolling back the business transaction.

| Column | Type | Nullable | Default | Description / Constraints |
|---|---|---|---|---|
| `id` | BIGINT AUTO_INCREMENT | NO | PK | Surrogate identifier |
| `business_event_reference` | VARCHAR(128) | NO | | Business event reference from source feature |
| `template_code` | VARCHAR(64) | NO | | Template code requested |
| `recipient_fingerprint` | VARCHAR(64) | YES | | SHA-256 hash of recipient email if provided |
| `failure_code` | VARCHAR(64) | NO | | `TEMPLATE_INACTIVE`, `TEMPLATE_NOT_FOUND`, `REQUIRED_PLACEHOLDER_MISSING`, `INVALID_RECIPIENT` |
| `safe_reason` | VARCHAR(512) | NO | | Diagnostic description without PII |
| `created_at` | DATETIME(6) | NO | CURRENT_TIMESTAMP(6) | Enqueue attempt timestamp |

**Indexes & Constraints**:
- `idx_nof_event`: `INDEX(business_event_reference, template_code)`

---

### 3.7. `notification_operational_audit` (Operational Audit Record)
Audits manual operator actions (resend, cancellation, redelivery, or unknown outcome override).

| Column | Type | Nullable | Default | Description / Constraints |
|---|---|---|---|---|
| `id` | BIGINT AUTO_INCREMENT | NO | PK | Surrogate identifier |
| `notification_request_id` | BIGINT | NO | FK | References `notification_request(id)` |
| `actor_account_id` | VARCHAR(64) | NO | | Account ID of Admin/Manager performing action |
| `actor_role` | VARCHAR(32) | NO | | `ADMIN` or `MANAGER` |
| `action_type` | VARCHAR(64) | NO | | `RESEND`, `CANCEL`, `REDELIVER_REFRESHED_CREDENTIAL`, `OVERRIDE_UNKNOWN_OUTCOME` |
| `reason` | VARCHAR(512) | NO | | Mandatory operational justification provided by operator |
| `previous_state` | VARCHAR(32) | NO | | Request state prior to action |
| `new_state` | VARCHAR(32) | NO | | Request state resulting from action |
| `duplicate_risk_accepted` | BOOLEAN | NO | FALSE | True only if Admin explicitly accepted duplicate send risk |
| `created_at` | DATETIME(6) | NO | CURRENT_TIMESTAMP(6) | Audit timestamp |

**Indexes & Constraints**:
- `fk_noa_request`: `FOREIGN KEY (notification_request_id) REFERENCES notification_request(id)`
- `idx_noa_actor`: `INDEX(actor_account_id, created_at)`

---

### 3.8. `notification_tombstone` (Minimized Retained Record)
Created when a notification request exceeds the 90-day retention threshold; original sensitive payload/rendition is deleted, leaving minimal metadata for 12 months.

| Column | Type | Nullable | Default | Description / Constraints |
|---|---|---|---|---|
| `id` | BIGINT AUTO_INCREMENT | NO | PK | Surrogate identifier |
| `original_request_id` | BIGINT | NO | | Former `notification_request(id)` |
| `business_event_reference` | VARCHAR(128) | NO | | Business event reference |
| `template_code` | VARCHAR(64) | NO | | Template code |
| `terminal_state` | VARCHAR(32) | NO | | `SENT`, `FAILED`, `CANCELLED` |
| `attempt_count` | INT | NO | | Total attempts performed |
| `request_created_at` | DATETIME(6) | NO | | Original request creation timestamp |
| `request_terminal_at`| DATETIME(6) | NO | | Original request completion timestamp |
| `scrubbed_at` | DATETIME(6) | NO | CURRENT_TIMESTAMP(6) | Timestamp when sensitive payload was scrubbed |

**Indexes & Constraints**:
- `uq_nt_orig_req`: `UNIQUE(original_request_id)`
- `idx_nt_scrubbed`: `INDEX(scrubbed_at)`

### 3.9. `notification_template_audit` (Template Audit Record, 2026-12-21)
Actor record for template-maintenance actions FR-039–FR-041. Separate from `notification_operational_audit`, whose `notification_request_id` is mandatory. No FK to `notification_template_version`, so the record survives a deleted draft.

| Column | Type | Nullable | Default | Description / Constraints |
|---|---|---|---|---|
| `id` | BIGINT AUTO_INCREMENT | NO | PK | Surrogate identifier |
| `template_definition_id` | BIGINT | NO | | FK `notification_template_definition(id)` |
| `template_code` | VARCHAR(64) | NO | | Template code at action time |
| `version_number` | INT | NO | | Deleted draft, test-sent version, or new restored draft |
| `source_version_number` | INT | YES | | `1` for `DEFAULT_RESTORED`; otherwise NULL |
| `action_type` | VARCHAR(32) | NO | | `DRAFT_DELETED`, `TEST_SENT`, `DEFAULT_RESTORED` |
| `outcome` | VARCHAR(32) | NO | | `SUCCEEDED` for delete/restore; `SENT` or `FAILED` for test send |
| `actor_account_id` | VARCHAR(64) | NO | | Signed-in Account ID |
| `actor_role` | VARCHAR(32) | NO | | `ADMIN` or `MANAGER` |
| `recipient_masked` | VARCHAR(255) | YES | | Test send only; masked login email (never the full address) |
| `created_at` | DATETIME(6) | NO | CURRENT_TIMESTAMP(6) | Action time; drives the FR-040 rolling 60-minute rate window |

No rendered content, sample data, provider error text or unmasked address is stored. Retention follows FR-026 (12 months); automatic purge is not implemented by this revision, same as `notification_operational_audit`.

**Indexes & Constraints**:
- `fk_nta_definition`: `FOREIGN KEY (template_definition_id) REFERENCES notification_template_definition(id)`
- `idx_nta_actor_action`: `INDEX(actor_account_id, action_type, created_at)` (rate-limit count)
- `idx_nta_definition`: `INDEX(template_definition_id, created_at)`

---

## 4. State Machines

### 4.1. Delivery Request State Machine

```mermaid
stateDiagram-v2
    [*] --> PENDING : Transaction Commit
    PENDING --> PROCESSING : Worker Pickup (30s poll)
    PENDING --> CANCELLED : Operator Cancel (with reason)
    
    PROCESSING --> SENT : SMTP Accepted (250 OK)
    PROCESSING --> RETRY_SCHEDULED : Network/Temporary Error (attempt < 3)
    PROCESSING --> FAILED : Permanent Error / Rejected / attempt == 3
    PROCESSING --> UNKNOWN_OUTCOME : Timeout / Crash / Lost ACK
    
    RETRY_SCHEDULED --> PROCESSING : Next Attempt Scheduled Time Reached (1m, 5m)
    RETRY_SCHEDULED --> CANCELLED : Operator Cancel (with reason)
    
    UNKNOWN_OUTCOME --> PENDING : Admin Override (Duplicate risk accepted)
    
    SENT --> [*] : Terminal (90-day retention)
    FAILED --> [*] : Terminal (90-day retention)
    CANCELLED --> [*] : Terminal (90-day retention)
```

### 4.2. Template Version State Machine

```mermaid
stateDiagram-v2
    [*] --> DRAFT : Create Revision
    DRAFT --> DRAFT : Update Content
    DRAFT --> ACTIVE : Activate (Deactivates prior active version)
    DRAFT --> [*] : Delete (FR-039: never activated, unreferenced)
    ACTIVE --> DEACTIVATED : Replaced by new active version
    DEACTIVATED --> ARCHIVED : Explicit Archive
```

