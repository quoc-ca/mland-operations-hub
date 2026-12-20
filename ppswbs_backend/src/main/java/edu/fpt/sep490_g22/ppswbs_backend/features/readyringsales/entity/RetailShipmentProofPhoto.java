package edu.fpt.sep490_g22.ppswbs_backend.features.readyringsales.entity;

import jakarta.persistence.Column;
import jakarta.persistence.Entity;
import jakarta.persistence.Id;
import jakarta.persistence.PrePersist;
import jakarta.persistence.Table;
import lombok.AccessLevel;
import lombok.Getter;
import lombok.NoArgsConstructor;

import java.time.Instant;
import java.util.UUID;

/**
 * One proof photo of a shop delivery step (V240; FR-08-088 to FR-08-094). The image stays in FE-02 media storage under
 * the owner record {@code retail-shipment:<shipment id>}; this row says which step it proves and who recorded it.
 * The shipment and history are kept as ids: the history row is flushed before the photo rows are written.
 */
@Entity
@Table(name = "retail_shipment_proof_photos")
@Getter
@NoArgsConstructor(access = AccessLevel.PROTECTED)
public class RetailShipmentProofPhoto {

    @Id @Column(length = 36) private String id;
    @Column(name = "shipment_id", nullable = false, length = 36) private String shipmentId;
    @Column(name = "history_id", nullable = false, length = 36) private String historyId;
    @Column(name = "media_id", nullable = false, length = 36) private String mediaId;
    @Column(nullable = false) private int position;
    @Column(name = "recorded_by_account_id", nullable = false) private Long recordedByAccountId;
    /** The Staff's display name at the step (snapshot), shown in the overlay (FR-08-093). */
    @Column(name = "recorded_by_name", nullable = false, length = 400) private String recordedByName;
    @Column(name = "created_at", nullable = false) private Instant createdAt;

    public RetailShipmentProofPhoto(String shipmentId, String historyId, UUID mediaId, int position,
                                    Long recordedByAccountId, String recordedByName, Instant createdAt) {
        if (position < 1 || position > 3) throw new IllegalArgumentException("A step has at most 3 proof photos");
        this.shipmentId = shipmentId;
        this.historyId = historyId;
        this.mediaId = mediaId.toString();
        this.position = position;
        this.recordedByAccountId = recordedByAccountId;
        this.recordedByName = recordedByName;
        this.createdAt = createdAt;
    }

    @PrePersist void assignId() { if (id == null) id = UUID.randomUUID().toString(); }

    public UUID mediaUuid() {
        return UUID.fromString(mediaId);
    }
}
