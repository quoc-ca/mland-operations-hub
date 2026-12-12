package edu.fpt.sep490_g22.ppswbs_backend.features.custommanufacturing.domain;

import jakarta.persistence.*;
import lombok.*;

import java.time.Instant;
import java.util.UUID;

@Entity
@Table(name = "custom_order_refund_requests", uniqueConstraints = {
        @UniqueConstraint(name = "uk_co_refund_order_cause", columnNames = {"custom_order_id", "cause"})
})
@Getter
@Setter
@NoArgsConstructor
@AllArgsConstructor
@Builder
public class CustomOrderRefundRequest {

    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;

    @Column(name = "refund_reference", nullable = false, unique = true, length = 64)
    private String refundReference;

    @Column(name = "custom_order_id", nullable = false, length = 36)
    private String customOrderId;

    @Column(name = "custom_order_reference", nullable = false, length = 64)
    private String customOrderReference;

    @Column(name = "location_id")
    private Long locationId;

    @Column(name = "cause", nullable = false, length = 32)
    private String cause; // INSPECTION_FAILED | SWITCHED_TO_PICKUP

    @Column(name = "refund_amount_vnd", nullable = false)
    private Long refundAmountVnd;

    @Column(name = "vnpay_transaction_no", length = 64)
    private String vnpayTransactionNo;

    @Column(name = "status", nullable = false, length = 16)
    @Builder.Default
    private String status = "PENDING"; // PENDING | REFUNDED

    @Column(name = "refund_tx_code", length = 64)
    private String refundTxCode;

    @Column(name = "refunded_by_account_id")
    private Long refundedByAccountId;

    @Column(name = "refunded_at")
    private Instant refundedAt;

    @Column(name = "created_at", nullable = false, updatable = false)
    private Instant createdAt;

    @PrePersist
    protected void onCreate() {
        if (this.createdAt == null) {
            this.createdAt = Instant.now();
        }
        if (this.refundReference == null) {
            this.refundReference = "CORF-" + UUID.randomUUID().toString().substring(0, 8).toUpperCase();
        }
        if (this.status == null) {
            this.status = "PENDING";
        }
    }
}
