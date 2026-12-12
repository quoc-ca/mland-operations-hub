package edu.fpt.sep490_g22.ppswbs_backend.features.custommanufacturing.domain;

import jakarta.persistence.*;
import lombok.*;

import java.time.Instant;
import java.time.LocalDate;

@Entity
@Table(name = "custom_order_shipments")
@Getter
@Setter
@NoArgsConstructor
@AllArgsConstructor
@Builder
public class CustomOrderShipment {

    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;

    @Column(name = "custom_order_id", nullable = false, length = 36)
    private String customOrderId;

    @Column(name = "custom_order_reference", nullable = false, length = 64)
    private String customOrderReference;

    @Column(name = "tracking_number", nullable = false, unique = true, length = 64)
    private String trackingNumber;

    @Column(name = "carrier_service", nullable = false, length = 32)
    @Builder.Default
    private String carrierService = "SHOP_DELIVERY";

    @Column(name = "pickup_location_id")
    private Long pickupLocationId;

    @Column(name = "delivery_window", length = 16)
    private String deliveryWindow;

    @Column(name = "shipping_address", nullable = false, length = 500)
    private String shippingAddress;

    @Column(name = "recipient_name", length = 128)
    private String recipientName;

    @Column(name = "recipient_phone", length = 32)
    private String recipientPhone;

    @Column(name = "shipping_fee_vnd", nullable = false)
    @Builder.Default
    private Long shippingFeeVnd = 0L;

    @Column(name = "status", nullable = false, length = 32)
    @Builder.Default
    private String status = "PREPARING";

    @Version
    @Column(name = "version", nullable = false)
    @Builder.Default
    private Integer version = 1;

    @Column(name = "ready_at")
    private Instant readyAt;

    @Column(name = "shipper_account_id")
    private Long shipperAccountId;

    @Column(name = "shipper_name", length = 120)
    private String shipperName;

    @Column(name = "shipper_phone", length = 32)
    private String shipperPhone;

    @Column(name = "appointment_date")
    private LocalDate appointmentDate;

    @Column(name = "appointment_slot", length = 16)
    private String appointmentSlot;

    @Column(name = "failed_attempts", nullable = false)
    @Builder.Default
    private Integer failedAttempts = 0;

    @Column(name = "customer_reschedules", nullable = false)
    @Builder.Default
    private Integer customerReschedules = 0;

    @Column(name = "last_failure_reason", length = 64)
    private String lastFailureReason;

    @Column(name = "last_failure_note", length = 500)
    private String lastFailureNote;

    @Column(name = "inspection_passed")
    private Boolean inspectionPassed;

    @Column(name = "receiver_name", length = 120)
    private String receiverName;

    @Column(name = "picked_up_at")
    private Instant pickedUpAt;

    @Column(name = "delivered_at")
    private Instant deliveredAt;

    @Column(name = "switched_to_pickup_at")
    private Instant switchedToPickupAt;

    @Column(name = "returned_at")
    private Instant returnedAt;

    @Column(name = "created_at", nullable = false, updatable = false)
    private Instant createdAt;

    @Column(name = "updated_at", nullable = false)
    private Instant updatedAt;

    @PrePersist
    protected void onCreate() {
        Instant now = Instant.now();
        if (this.createdAt == null) {
            this.createdAt = now;
        }
        this.updatedAt = now;
        if (this.status == null) {
            this.status = "PREPARING";
        }
        if (this.version == null) {
            this.version = 1;
        }
    }

    @PreUpdate
    protected void onUpdate() {
        this.updatedAt = Instant.now();
    }
}
