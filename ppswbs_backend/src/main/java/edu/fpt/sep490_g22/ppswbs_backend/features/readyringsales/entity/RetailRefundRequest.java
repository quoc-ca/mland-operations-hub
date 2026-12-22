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
import jakarta.persistence.Version;
import lombok.AccessLevel;
import lombok.Getter;
import lombok.NoArgsConstructor;

import java.math.BigDecimal;
import java.time.Instant;
import java.util.UUID;

/**
 * One refund of a paid branch order for one cause (V230; FR-08-071, FR-08-072). The Manager refunds it by hand in the
 * VNPay merchant portal and records the refund transaction code; the amount never changes.
 */
@Entity
@Table(name = "retail_refund_requests")
@Getter
@NoArgsConstructor(access = AccessLevel.PROTECTED)
public class RetailRefundRequest {
    private static final String VNPAY_PROOF_PREFIX = "VNPAY-";

    @Id @Column(length = 36) private String id;
    @ManyToOne(fetch = FetchType.LAZY, optional = false) @JoinColumn(name = "branch_order_id", nullable = false) private RetailOrder branchOrder;
    @Column(name = "location_id", nullable = false) private Long locationId;
    @Enumerated(EnumType.STRING) @Column(nullable = false, length = 32) private RetailRefundCause cause;
    @Column(nullable = false, precision = 19, scale = 2) private BigDecimal amount;
    @Column(nullable = false, length = 3) private String currency = "VND";
    /** The VNPay transaction number of the original payment, shared by the branch orders paid together. */
    @Column(name = "original_transaction_reference", length = 128) private String originalTransactionReference;
    @Enumerated(EnumType.STRING) @Column(nullable = false, length = 16) private RetailRefundState state = RetailRefundState.PENDING;
    @Column(name = "refund_transaction_code", length = 64) private String refundTransactionCode;
    @Column(name = "refunded_by_account_id") private Long refundedByAccountId;
    @Column(name = "refunded_by_name", length = 400) private String refundedByName;
    @Column(name = "refunded_at") private Instant refundedAt;
    @Version private int version;
    @Column(name = "created_at", nullable = false) private Instant createdAt;

    public RetailRefundRequest(RetailOrder order, RetailRefundCause cause, Instant at) {
        BigDecimal value = cause.amountOf(order);
        if (value.signum() <= 0) throw new IllegalArgumentException("A refund request of 0 is never created");
        this.branchOrder = order;
        this.locationId = order.getLocationId();
        this.cause = cause;
        this.amount = value;
        String proof = order.getGroupedCheckout().getPaymentProofRef();
        this.originalTransactionReference = proof != null && proof.startsWith(VNPAY_PROOF_PREFIX)
            ? proof.substring(VNPAY_PROOF_PREFIX.length()) : proof;
        this.createdAt = at;
    }

    @PrePersist void assignId() { if (id == null) id = UUID.randomUUID().toString(); }

    /** "Đã hoàn tiền" with the VNPay refund code, the Manager and the time; false (no change) when already refunded. */
    public boolean markRefunded(String code, Long managerId, String managerName, Instant at) {
        if (state == RetailRefundState.REFUNDED) return false;
        this.state = RetailRefundState.REFUNDED;
        this.refundTransactionCode = code;
        this.refundedByAccountId = managerId;
        this.refundedByName = managerName;
        this.refundedAt = at;
        return true;
    }
}
