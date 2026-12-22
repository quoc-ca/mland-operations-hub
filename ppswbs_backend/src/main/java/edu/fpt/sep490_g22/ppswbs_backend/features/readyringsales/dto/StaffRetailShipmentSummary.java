package edu.fpt.sep490_g22.ppswbs_backend.features.readyringsales.dto;

import edu.fpt.sep490_g22.ppswbs_backend.features.readyringsales.entity.RetailShipmentStatus;

import jakarta.validation.constraints.Max;
import jakarta.validation.constraints.Min;
import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.Size;

import java.time.Instant;
import java.util.List;

/** Staff/Manager list projection for the FE-08 mock-shipment slice. */
public record StaffRetailShipmentSummary(
    String id,
    String branchOrderId,
    String branchOrderIdentifier,
    Long locationId,
    String mockTrackingNumber,
    RetailShipmentStatus status,
    int version,
    String recipientName,
    String provinceName,
    String districtName,
    String wardName,
    Instant createdAt,
    Instant updatedAt,
    String orderCode,
    String payableAmount,
    int itemQuantity,
    String fulfilmentMethod,
    ShopDeliveryFacts shopDelivery,
    GhtkShipmentFacts ghtk
) {
    /** Summary without live GHTK facts (before Session 2026-12-11). */
    public StaffRetailShipmentSummary(String id, String branchOrderId, String branchOrderIdentifier, Long locationId,
                                      String mockTrackingNumber, RetailShipmentStatus status, int version,
                                      String recipientName, String provinceName, String districtName, String wardName,
                                      Instant createdAt, Instant updatedAt, String orderCode, String payableAmount,
                                      int itemQuantity, String fulfilmentMethod, ShopDeliveryFacts shopDelivery) {
        this(id, branchOrderId, branchOrderIdentifier, locationId, mockTrackingNumber, status, version, recipientName,
            provinceName, districtName, wardName, createdAt, updatedAt, orderCode, payableAmount, itemQuantity,
            fulfilmentMethod, shopDelivery, null);
    }

    /** Summary of a GHTK shipment (before shop delivery, Session 2026-12-09). */
    public StaffRetailShipmentSummary(String id, String branchOrderId, String branchOrderIdentifier, Long locationId,
                                      String mockTrackingNumber, RetailShipmentStatus status, int version,
                                      String recipientName, String provinceName, String districtName, String wardName,
                                      Instant createdAt, Instant updatedAt, String orderCode, String payableAmount,
                                      int itemQuantity) {
        this(id, branchOrderId, branchOrderIdentifier, locationId, mockTrackingNumber, status, version, recipientName,
            provinceName, districtName, wardName, createdAt, updatedAt, orderCode, payableAmount, itemQuantity, "GHTK", null);
    }

    /** Summary without the order display facts (code, amount, item count). */
    public StaffRetailShipmentSummary(String id, String branchOrderId, String branchOrderIdentifier, Long locationId,
                                      String mockTrackingNumber, RetailShipmentStatus status, int version,
                                      String recipientName, String provinceName, String districtName, String wardName,
                                      Instant createdAt, Instant updatedAt) {
        this(id, branchOrderId, branchOrderIdentifier, locationId, mockTrackingNumber, status, version, recipientName,
            provinceName, districtName, wardName, createdAt, updatedAt,
            edu.fpt.sep490_g22.ppswbs_backend.features.readyringsales.service.RetailOrderCodes.of(branchOrderId, null),
            null, 0);
    }
    /** Bound query parameters for the staff list endpoint. */
    public record ListQuery(
        @Min(0) int page,
        @Min(1) @Max(50) int size,
        RetailShipmentStatus status,
        Long locationId
    ) {
        public ListQuery(int page, int size, RetailShipmentStatus status, Long locationId) {
            this.page = Math.max(page, 0);
            this.size = size < 1 ? 20 : Math.min(size, 50);
            this.status = status;
            this.locationId = locationId;
        }
    }

    /** Page envelope for the staff list endpoint. */
    public record Page(
        List<StaffRetailShipmentSummary> items,
        int page,
        int size,
        long totalElements,
        int totalPages
    ) { }

    /**
     * A Staff-recorded step. GHTK: {@code nextStatus} (packing only). Shop delivery (Session 2026-12-09):
     * {@code action} PACKED, TAKE, SCHEDULE, RESCHEDULE_CUSTOMER, RESCHEDULE_SHOP, DEPART, DELIVERED or FAIL with the
     * facts that step needs; PACKED also packs a GHTK shipment. DELIVERED, INSPECTION_FAILED and FAIL of a shop delivery
     * carry {@code proofPhotoIds} (Session 2026-12-19).
     */
    public record TransitionRequest(
        RetailShipmentStatus nextStatus,
        @NotNull Integer expectedVersion,
        @Size(max = 512) String note,
        @Size(max = 32) String action,
        java.time.LocalDate date,
        @Size(max = 16) String slot,
        @Size(max = 64) String reason,
        Boolean inspectionConfirmed,
        Boolean receivedByRecipient,
        @Size(max = 255) String receiverName,
        @Size(max = 64) String orderCode,
        /** Session 2026-12-19 (FR-08-088): media ids of the step's proof photos, at most 3. */
        @Size(max = 3) java.util.List<java.util.UUID> proofPhotoIds
    ) {
        public TransitionRequest(RetailShipmentStatus nextStatus, Integer expectedVersion, String note) {
            this(nextStatus, expectedVersion, note, null, null, null, null, null, null, null, null, null);
        }

        /** A step without proof photos (before Session 2026-12-19). */
        public TransitionRequest(RetailShipmentStatus nextStatus, Integer expectedVersion, String note, String action,
                                 java.time.LocalDate date, String slot, String reason, Boolean inspectionConfirmed,
                                 Boolean receivedByRecipient, String receiverName, String orderCode) {
            this(nextStatus, expectedVersion, note, action, date, slot, reason, inspectionConfirmed, receivedByRecipient,
                receiverName, orderCode, null);
        }

        /** A step is either a GHTK {@code nextStatus} or an {@code action}; neither is a 400. */
        @jakarta.validation.constraints.AssertTrue(message = "nextStatus or action is required")
        @com.fasterxml.jackson.annotation.JsonIgnore
        public boolean isStepGiven() {
            return nextStatus != null || (action != null && !action.isBlank());
        }
    }
}
