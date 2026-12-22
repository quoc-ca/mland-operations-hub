package edu.fpt.sep490_g22.ppswbs_backend.features.readyringsales.dto;

import edu.fpt.sep490_g22.ppswbs_backend.features.readyringsales.entity.RetailShipmentStatus;

import java.time.Instant;
import java.util.List;

/**
 * Staff/Manager view of a fictional GHTK shipment (FE-08 mock-shipment slice).
 *
 * <p>Carries only display-safe facts. It never exposes the JPA entity, the grouped-checkout
 * internal FK, or any recipient PII beyond what Staff already need to hand a parcel to GHTK.
 * Recipient fields are included because Staff physically pack and hand over the parcel and must
 * be able to confirm the address on the box matches the order; they are not returned to Members.
 */
public record StaffRetailShipmentView(
    String id,
    String branchOrderId,
    String branchOrderIdentifier,
    Long locationId,
    String fulfilmentMethod,
    String mockTrackingNumber,
    RetailShipmentStatus status,
    int version,
    String recipientName,
    String recipientPhone,
    String recipientAddress,
    String provinceName,
    String districtName,
    String wardName,
    Instant createdAt,
    Instant updatedAt,
    List<HistoryEntry> history,
    String orderCode,
    ShopDeliveryFacts shopDelivery,
    GhtkShipmentFacts ghtk
) {
    /** The same view with another history (the screen shows staff names instead of stored labels). */
    public StaffRetailShipmentView withHistory(List<HistoryEntry> entries) {
        return new StaffRetailShipmentView(id, branchOrderId, branchOrderIdentifier, locationId, fulfilmentMethod,
            mockTrackingNumber, status, version, recipientName, recipientPhone, recipientAddress, provinceName,
            districtName, wardName, createdAt, updatedAt, entries, orderCode, shopDelivery, ghtk);
    }

    /** View without live GHTK facts (before Session 2026-12-11). */
    public StaffRetailShipmentView(String id, String branchOrderId, String branchOrderIdentifier, Long locationId,
                                   String fulfilmentMethod, String mockTrackingNumber, RetailShipmentStatus status,
                                   int version, String recipientName, String recipientPhone, String recipientAddress,
                                   String provinceName, String districtName, String wardName, Instant createdAt,
                                   Instant updatedAt, List<HistoryEntry> history, String orderCode,
                                   ShopDeliveryFacts shopDelivery) {
        this(id, branchOrderId, branchOrderIdentifier, locationId, fulfilmentMethod, mockTrackingNumber, status, version,
            recipientName, recipientPhone, recipientAddress, provinceName, districtName, wardName, createdAt, updatedAt,
            history, orderCode, shopDelivery, null);
    }

    /** View of a GHTK shipment (before shop delivery, Session 2026-12-09). */
    public StaffRetailShipmentView(String id, String branchOrderId, String branchOrderIdentifier, Long locationId,
                                   String fulfilmentMethod, String mockTrackingNumber, RetailShipmentStatus status,
                                   int version, String recipientName, String recipientPhone, String recipientAddress,
                                   String provinceName, String districtName, String wardName, Instant createdAt,
                                   Instant updatedAt, List<HistoryEntry> history, String orderCode) {
        this(id, branchOrderId, branchOrderIdentifier, locationId, fulfilmentMethod, mockTrackingNumber, status, version,
            recipientName, recipientPhone, recipientAddress, provinceName, districtName, wardName, createdAt, updatedAt,
            history, orderCode, null);
    }

    /** View without the order display code. */
    public StaffRetailShipmentView(String id, String branchOrderId, String branchOrderIdentifier, Long locationId,
                                   String fulfilmentMethod, String mockTrackingNumber, RetailShipmentStatus status,
                                   int version, String recipientName, String recipientPhone, String recipientAddress,
                                   String provinceName, String districtName, String wardName, Instant createdAt,
                                   Instant updatedAt, List<HistoryEntry> history) {
        this(id, branchOrderId, branchOrderIdentifier, locationId, fulfilmentMethod, mockTrackingNumber, status, version,
            recipientName, recipientPhone, recipientAddress, provinceName, districtName, wardName, createdAt, updatedAt,
            history, edu.fpt.sep490_g22.ppswbs_backend.features.readyringsales.service.RetailOrderCodes.of(branchOrderId, null));
    }
    /** One move. FR-08-076: previous state, action, reason, attempt and appointment are set on shop delivery moves. */
    public record HistoryEntry(
        RetailShipmentStatus status,
        Long actorId,
        String actorLabel,
        String note,
        Instant createdAt,
        RetailShipmentStatus previousStatus,
        String action,
        String reason,
        Integer attemptNumber,
        java.time.LocalDate appointmentDate,
        String appointmentSlot,
        /** Session 2026-12-19: the history entry id, matched by ProofPhoto.historyId. */
        String id,
        /** Session 2026-12-19 (FR-08-092): proof photos of this step; 0 when none. */
        int proofPhotoCount
    ) {
        public HistoryEntry(RetailShipmentStatus status, Long actorId, String actorLabel, String note, Instant createdAt) {
            this(status, actorId, actorLabel, note, createdAt, null, null, null, null, null, null, null, 0);
        }

        public HistoryEntry withProofPhotoCount(int count) {
            return new HistoryEntry(status, actorId, actorLabel, note, createdAt, previousStatus, action, reason,
                attemptNumber, appointmentDate, appointmentSlot, id, count);
        }
    }
}
