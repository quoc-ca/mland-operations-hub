package edu.fpt.sep490_g22.ppswbs_backend.features.custommanufacturing.domain;

import jakarta.persistence.*;
import lombok.*;

import java.time.Instant;

@Entity
@Table(name = "custom_orders")
@Getter
@Setter
@NoArgsConstructor
@AllArgsConstructor
@Builder
public class CustomOrder {

    @Id
    @Column(name = "id", nullable = false, length = 36)
    private String id;

    @Column(name = "custom_order_reference", nullable = false, unique = true, length = 64)
    private String customOrderReference;

    @Column(name = "member_account_id", nullable = false)
    private Long memberAccountId;

    @Column(name = "design_request_id", nullable = false, length = 36)
    private String designRequestId;

    @Column(name = "status", nullable = false, length = 32)
    @Builder.Default
    private String status = "FULL_PAYMENT_PENDING";

    @Column(name = "production_status", length = 32)
    private String productionStatus;

    @Column(name = "fulfilment_status", length = 32)
    private String fulfilmentStatus;

    @Column(name = "fulfilment_method", length = 24)
    private String fulfilmentMethod;

    @Column(name = "delivery_window", length = 16)
    private String deliveryWindow;

    @Column(name = "pickup_location_id")
    private Long pickupLocationId;

    @Column(name = "switched_to_pickup_at")
    private Instant switchedToPickupAt;

    @Column(name = "shipping_address", length = 500)
    private String shippingAddress;

    @Column(name = "recipient_name", length = 120)
    private String recipientName;

    @Column(name = "recipient_phone", length = 32)
    private String recipientPhone;

    @Column(name = "province_name", length = 120)
    private String provinceName;

    @Column(name = "district_name", length = 120)
    private String districtName;

    @Column(name = "ward_name", length = 120)
    private String wardName;

    @Column(name = "shipping_fee_vnd")
    private Long shippingFeeVnd;

    @Column(name = "cancelled_at")
    private Instant cancelledAt;

    @Column(name = "cancellation_reason", length = 64)
    private String cancellationReason;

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
        if (this.customOrderReference == null) {
            this.customOrderReference = "CO-" + (this.id != null ? this.id.substring(0, Math.min(8, this.id.length())).toUpperCase() : "REQ");
        }
    }

    @PreUpdate
    protected void onUpdate() {
        this.updatedAt = Instant.now();
    }
}
