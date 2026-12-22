package edu.fpt.sep490_g22.ppswbs_backend.features.readyringsales.service;

import java.math.BigDecimal;
import java.time.Instant;
import java.util.Optional;

/**
 * GHTK order API for live shipments (Session 2026-12-11, contracts/ghtk-integration.md). Reading and cancelling throw
 * {@link RetailIntegrationUnavailableException} when GHTK cannot be reached; creating reports every outcome instead,
 * because an unclear answer must not lose the partner order id (FR-08-080).
 */
public interface GhtkShipmentGateway {

    /** FR-08-079. {@code district} may be null; GHTK accepts the two-level address. */
    record CreateRequest(String partnerOrderId, int ringCount, BigDecimal declaredValue, String recipientName,
                         String recipientPhone, String address, String ward, String district, String province) { }

    sealed interface CreateOutcome permits Created, AlreadyExists, Refused, Unknown { }

    record Created(String label, BigDecimal fee, String estimatedPick, String estimatedDelivery, Integer statusCode)
        implements CreateOutcome { }

    /** 422 ORDER_ID_EXIST for this partner order id: GHTK already has it under this label. */
    record AlreadyExists(String label) implements CreateOutcome { }

    /** GHTK answered and refused (for example a missing ward); nothing exists at GHTK. */
    record Refused(String message) implements CreateOutcome { }

    /** Timeout, network error, 5xx or an unreadable answer: the order may or may not exist. */
    record Unknown(String detail) implements CreateOutcome { }

    /** An order read back from GHTK; fee and dates fill in an order adopted after an unknown creation. */
    record Status(String label, String partnerOrderId, int statusCode, Instant modifiedAt, BigDecimal fee,
                  String estimatedPick, String estimatedDelivery) {
        public Status(String label, String partnerOrderId, int statusCode, Instant modifiedAt) {
            this(label, partnerOrderId, statusCode, modifiedAt, null, null, null);
        }
    }

    CreateOutcome create(CreateRequest request);

    Optional<Status> findByLabel(String label);

    Optional<Status> findByPartnerOrderId(String partnerOrderId);

    /** Asks GHTK to cancel; GHTK's answer is not reliable, so the caller reads the status afterwards. */
    void cancel(String label);
}
