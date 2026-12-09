-- 003.1 FR/data-model fix: group_payment_attempts.attempt_status was created in V113 without the
-- INITIATED value, even though data-model.md and workshop-booking.openapi.yaml both define the enum as
-- INITIATED, PENDING, SUCCESS, FAILED, EXPIRED, and PaymentAttemptStatus (Java) already has all five.
-- Several services (GroupConfirmationService, GroupPaymentFailureService, BookingGroupRecoveryService,
-- BookingGroupProjectionService, GroupPaymentQueryDrRecoveryScheduler) already treat INITIATED as a
-- possible value; without this column change, writing it would be rejected by MySQL strict mode.
ALTER TABLE group_payment_attempts
    MODIFY COLUMN attempt_status ENUM('INITIATED', 'PENDING', 'SUCCESS', 'FAILED', 'EXPIRED')
        NOT NULL DEFAULT 'PENDING';
