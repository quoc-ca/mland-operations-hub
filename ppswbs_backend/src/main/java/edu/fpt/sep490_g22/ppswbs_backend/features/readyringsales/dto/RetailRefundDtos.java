package edu.fpt.sep490_g22.ppswbs_backend.features.readyringsales.dto;

import java.time.Instant;
import java.util.List;

/** Manager "Hoàn tiền bán lẻ" (FR-08-072, FR-08-078, Session 2026-12-10). */
public final class RetailRefundDtos {
    private RetailRefundDtos() { }

    public record RefundView(String id, String branchOrderId, String orderCode, Long locationId, String cause,
                             String amount, String currency, String originalTransactionReference, String state,
                             String refundTransactionCode, String refundedByName, Instant refundedAt,
                             Instant createdAt, int version) { }

    /** One state's page and the counts of both tabs. */
    public record RefundPage(List<RefundView> items, int page, int size, long totalElements, int totalPages,
                             long pendingCount, long refundedCount) { }

    /** The VNPay refund transaction code, 1 to 64 visible characters without spaces. */
    public record MarkRefundedRequest(String refundTransactionCode) { }
}
