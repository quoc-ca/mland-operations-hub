package edu.fpt.sep490_g22.ppswbs_backend.features.readyringsales.entity;

import jakarta.persistence.Column;
import jakarta.persistence.Entity;
import jakarta.persistence.EnumType;
import jakarta.persistence.Enumerated;
import jakarta.persistence.FetchType;
import jakarta.persistence.Id;
import jakarta.persistence.JoinColumn;
import jakarta.persistence.ManyToOne;
import jakarta.persistence.PrePersist;
import jakarta.persistence.Table;
import lombok.Getter;
import lombok.NoArgsConstructor;
import org.hibernate.annotations.CreationTimestamp;

import java.time.Instant;
import java.time.LocalDate;
import java.util.UUID;

@Entity
@Table(name = "retail_shipment_status_history")
@Getter
@NoArgsConstructor
public class RetailShipmentStatusHistory {

    @Id
    @Column(length = 36)
    private String id;

    @ManyToOne(fetch = FetchType.LAZY, optional = false)
    @JoinColumn(name = "shipment_id", nullable = false)
    private RetailShipment shipment;

    @Enumerated(EnumType.STRING)
    @Column(nullable = false, length = 32)
    private RetailShipmentStatus status;

    @Column(name = "actor_id")
    private Long actorId;

    @Column(name = "actor_label", nullable = false, length = 128)
    private String actorLabel;

    @Column(length = 512)
    private String note;

    @CreationTimestamp
    @Column(name = "created_at", nullable = false, updatable = false)
    private Instant createdAt;

    /** FR-08-076 (V229): the state before this move; null on the creation entry and on rows written before V229. */
    @Enumerated(EnumType.STRING)
    @Column(name = "previous_status", length = 32)
    private RetailShipmentStatus previousStatus;

    /** The Staff action that made the move (TAKE, SCHEDULE, FAIL, ...); null for GHTK moves. */
    @Column(length = 32)
    private String action;

    /** Failure reason or shop-change reason of a shop delivery. */
    @Column(length = 64)
    private String reason;

    /** Attempt n of a departure or a counted failure (1 to 3). */
    @Column(name = "attempt_number")
    private Integer attemptNumber;

    @Column(name = "appointment_date")
    private LocalDate appointmentDate;

    @Enumerated(EnumType.STRING)
    @Column(name = "appointment_slot", length = 16)
    private RetailDeliverySlot appointmentSlot;

    public RetailShipmentStatusHistory(RetailShipment shipment, RetailShipmentStatus status,
                                       Long actorId, String actorLabel, String note) {
        this.shipment = shipment;
        this.status = status;
        this.actorId = actorId;
        this.actorLabel = actorLabel;
        this.note = note;
    }

    /** A shop delivery move with its full audit facts (FR-08-076). */
    RetailShipmentStatusHistory(RetailShipment shipment, RetailShipmentStatus previousStatus, RetailShipmentStatus status,
                                String action, Long actorId, String actorLabel, String reason, String note,
                                Integer attemptNumber, LocalDate appointmentDate, RetailDeliverySlot appointmentSlot) {
        this(shipment, status, actorId, actorLabel, note);
        this.previousStatus = previousStatus;
        this.action = action;
        this.reason = reason;
        this.attemptNumber = attemptNumber;
        this.appointmentDate = appointmentDate;
        this.appointmentSlot = appointmentSlot;
    }

    @PrePersist
    void assignId() {
        if (id == null) {
            id = UUID.randomUUID().toString();
        }
    }
}
