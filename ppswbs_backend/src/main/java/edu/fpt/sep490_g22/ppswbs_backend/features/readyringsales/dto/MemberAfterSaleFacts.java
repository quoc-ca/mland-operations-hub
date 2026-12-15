package edu.fpt.sep490_g22.ppswbs_backend.features.readyringsales.dto;

import java.time.Instant;
import java.util.List;

/**
 * What happened to the Member's own branch order after payment (FR-08-068, FR-08-069, FR-08-075; Session 2026-12-10):
 * the cancellation cause and time, the switch to pickup, the pickup deadline ("Nhận hàng trước …") and each refund with
 * its state and, once refunded, the VNPay refund code. It never carries the Manager who refunded.
 */
public record MemberAfterSaleFacts(
    String cancellationCause,
    Instant cancelledAt,
    Instant switchedToPickupAt,
    Instant pickupDeadline,
    List<Refund> refunds
) {
    /** One refund line: "Hoàn tiền: <amount> · Chờ hoàn tiền" or "… · Đã hoàn tiền · Mã GD <code>". */
    public record Refund(String cause, String amount, String state, String refundTransactionCode, Instant refundedAt) { }
}
