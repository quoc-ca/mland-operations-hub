package edu.fpt.sep490_g22.ppswbs_backend.features.custommanufacturing.domain;

import jakarta.persistence.*;
import lombok.*;

import java.time.Instant;

@Entity
@Table(name = "custom_order_shipping_quotes")
@Getter
@Setter
@NoArgsConstructor
@AllArgsConstructor
@Builder
public class CustomOrderShippingQuote {

    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;

    @Column(name = "custom_order_id", nullable = false, length = 36)
    private String customOrderId;

    @Column(name = "fulfilment_method", nullable = false, length = 24)
    @Builder.Default
    private String fulfilmentMethod = "SHOP_DELIVERY";

    @Column(name = "delivery_window", length = 16)
    private String deliveryWindow;

    @Column(name = "pickup_location_id")
    private Long pickupLocationId;

    @Column(name = "member_address_id")
    private Long memberAddressId;

    @Column(name = "shipping_fee_vnd", nullable = false)
    private Long shippingFeeVnd;

    @Column(name = "carrier_code", nullable = false, length = 16)
    @Builder.Default
    private String carrierCode = "SHOP_DELIVERY";

    @Column(name = "weight_grams", nullable = false)
    @Builder.Default
    private Integer weightGrams = 50;

    @Column(name = "declared_value_vnd", nullable = false)
    private Long declaredValueVnd;

    @Column(name = "delivery_available", nullable = false)
    @Builder.Default
    private Boolean deliveryAvailable = true;

    @Column(name = "address_snapshot_json", columnDefinition = "TEXT")
    private String addressSnapshotJson;

    @Column(name = "address_digest", nullable = false, length = 64, columnDefinition = "CHAR(64)")
    private String addressDigest;

    @Column(name = "created_at", nullable = false, updatable = false)
    private Instant createdAt;

    @Column(name = "expires_at", nullable = false)
    private Instant expiresAt;

    @PrePersist
    protected void onCreate() {
        if (this.createdAt == null) {
            this.createdAt = Instant.now();
        }
        if (this.carrierCode == null) {
            this.carrierCode = "SHOP_DELIVERY";
        }
        if (this.weightGrams == null) {
            this.weightGrams = 50;
        }
        if (this.deliveryAvailable == null) {
            this.deliveryAvailable = true;
        }
    }
}
