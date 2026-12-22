-- The settlement services now keep a caller-supplied correlation reference of up to 128 characters (the width of the
-- settlement-side columns). The cancel-ticket and Mland-remedy-answer flows hand that value on to the booking and
-- operations modules, whose columns were VARCHAR(64): a 65-128 character value stored there failed with "Data too long"
-- (HTTP 500). Widen exactly the columns those flows write. Nullability is kept as it was.
-- Cancel ticket -> Booking.recordBookingServiceOutcome -> booking_audit_evidence.
-- Answer a Mland remedy offer -> Operations.replaceTicketSessions -> idempotency claim, replacement row, audit event
-- and, when seats are released, the release row.
ALTER TABLE booking_audit_evidence
    MODIFY COLUMN correlation_reference VARCHAR(128) NOT NULL;

ALTER TABLE facade_command_idempotency_records
    MODIFY COLUMN correlation_reference VARCHAR(128) NOT NULL;

ALTER TABLE operations_audit_events
    MODIFY COLUMN correlation_id VARCHAR(128) NOT NULL;

ALTER TABLE ticket_session_replacements
    MODIFY COLUMN correlation_reference VARCHAR(128) NULL;

ALTER TABLE ticket_entitlement_releases
    MODIFY COLUMN correlation_reference VARCHAR(128) NULL;
