package edu.fpt.sep490_g22.ppswbs_backend.features.workshopsettlement.dto;

import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.Pattern;
import jakarta.validation.constraints.Size;

import java.time.Instant;
import java.util.List;

public final class TicketRemedyDtos {

    private TicketRemedyDtos() {}

    public enum TicketRemedyAnswer {
        ACCEPT_REPLACEMENT,
        REFUND
    }

    public record TicketRemedyAnswerRequestDto(
            @NotNull(message = "ANSWER_REQUIRED")
            TicketRemedyAnswer answer,

            // 003.1 issues the reference (a UUID today); it validates and consumes it, so only the length is checked
            // here, as for ticket cancellation and change.
            @Size(max = 128, message = "BUYER_VERIFICATION_REFERENCE_INVALID")
            String buyerVerificationReference,

            /** Required for ACCEPT_REPLACEMENT: the one offered session the buyer picks (T112, FR-043). */
            @Pattern(regexp = "^[0-9a-fA-F]{8}-[0-9a-fA-F]{4}-[0-9a-fA-F]{4}-[0-9a-fA-F]{4}-[0-9a-fA-F]{12}$", message = "REPLACEMENT_SESSION_REFERENCE_INVALID")
            String replacementSessionReference
    ) {
        public TicketRemedyAnswerRequestDto(TicketRemedyAnswer answer, String buyerVerificationReference) {
            this(answer, buyerVerificationReference, null);
        }
    }

    /** One session of a Mland offer; {@code selectable} is true while it can still be chosen (24 h rule, free seat). */
    public record OfferedSessionDto(
            String sessionReference,
            Instant startAt,
            Instant endAt,
            boolean selectable,
            Long locationReference,
            String locationName
    ) {}

    public record TicketRemedyAnswerResponseDto(
            String remedyReference,
            String ticketCode,
            String groupCode,
            TicketRemedyAnswer answer,
            String outcome,
            Instant answeredAt,
            String refundRequestReference,
            long pointsReturned,
            boolean voucherRestored,
            String selectedReplacementSessionReference,
            VoucherRestorationDto voucherRestoration
    ) {
        public TicketRemedyAnswerResponseDto(String remedyReference, String ticketCode, String groupCode,
                                             TicketRemedyAnswer answer, String outcome, Instant answeredAt,
                                             String refundRequestReference, long pointsReturned,
                                             boolean voucherRestored, String selectedReplacementSessionReference) {
            this(remedyReference, ticketCode, groupCode, answer, outcome, answeredAt, refundRequestReference,
                    pointsReturned, voucherRestored, selectedReplacementSessionReference, null);
        }
        public TicketRemedyAnswerResponseDto(String remedyReference, String ticketCode, String groupCode,
                                             TicketRemedyAnswer answer, String outcome, Instant answeredAt,
                                             String refundRequestReference, long pointsReturned,
                                             boolean voucherRestored) {
            this(remedyReference, ticketCode, groupCode, answer, outcome, answeredAt, refundRequestReference,
                    pointsReturned, voucherRestored, null, null);
        }
    }

    /**
     * What the group voucher did when a Mland-cancelled ticket was refunded or closed (T155, FR-042/FR-043):
     * RESTORED -> {restored:true, reason:null}; EXPIRED -> {false, "EXPIRED"}; ALREADY_RESTORED -> {false, null}.
     * Null when nothing was triggered (a ticket moved to a replacement session, or no loyalty benefit).
     */
    public record VoucherRestorationDto(boolean restored, String reason) {
        public static VoucherRestorationDto of(String outcome) {
            if (outcome == null) {
                return null;
            }
            return switch (outcome) {
                case "RESTORED" -> new VoucherRestorationDto(true, null);
                case "EXPIRED" -> new VoucherRestorationDto(false, "EXPIRED");
                default -> new VoucherRestorationDto(false, null);
            };
        }
    }

    /** Where the refund of an offer answered REFUND stands; NOT_REQUIRED when nothing had been collected. */
    public enum RemedyRefundState {
        IN_PROGRESS,
        REFUNDED,
        NOT_REQUIRED
    }

    /** The current Mland offer of a ticket with every offered session (T112, FR-043). */
    public record TicketRemedyOfferDto(
            String remedyReference,
            String ticketCode,
            String groupCode,
            String cancelledSessionReference,
            String outcome,
            Instant answerDeadlineAt,
            List<OfferedSessionDto> offeredSessions,
            String selectedReplacementSessionReference,
            VoucherRestorationDto voucherRestoration,
            /** Null unless the outcome is REFUND. */
            RemedyRefundState refundState
    ) {
        public TicketRemedyOfferDto(String remedyReference, String ticketCode, String groupCode,
                                    String cancelledSessionReference, String outcome, Instant answerDeadlineAt,
                                    List<OfferedSessionDto> offeredSessions, String selectedReplacementSessionReference) {
            this(remedyReference, ticketCode, groupCode, cancelledSessionReference, outcome, answerDeadlineAt,
                    offeredSessions, selectedReplacementSessionReference, null, null);
        }

        public TicketRemedyOfferDto {
            offeredSessions = offeredSessions == null ? List.of() : List.copyOf(offeredSessions);
        }
    }
}
