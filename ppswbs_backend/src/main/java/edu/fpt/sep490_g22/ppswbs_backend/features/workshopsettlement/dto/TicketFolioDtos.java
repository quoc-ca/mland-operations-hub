package edu.fpt.sep490_g22.ppswbs_backend.features.workshopsettlement.dto;

import jakarta.validation.constraints.Email;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.Size;

import java.util.List;

public final class TicketFolioDtos {

    private TicketFolioDtos() {}

    public record TicketFolioDto(
            String ticketCode,
            String status,
            String totalAmount,
            String paidAmount,
            String pendingAmount,
            String balanceDue,
            List<CollectionDto> collections,
            List<ChargeDto> charges,
            TicketRemedyDtos.VoucherRestorationDto voucherRestoration,
            boolean sessionStarted,
            boolean checkedIn,
            java.time.Instant handoverApprovedAt
    ) {
        public TicketFolioDto(String ticketCode, String status, String totalAmount, String paidAmount,
                              String pendingAmount, String balanceDue, List<CollectionDto> collections,
                              List<ChargeDto> charges, TicketRemedyDtos.VoucherRestorationDto voucherRestoration,
                              boolean sessionStarted) {
            this(ticketCode, status, totalAmount, paidAmount, pendingAmount, balanceDue, collections, charges,
                    voucherRestoration, sessionStarted, true, null);
        }

        public TicketFolioDto(String ticketCode, String status, String totalAmount, String paidAmount,
                              String pendingAmount, String balanceDue, List<CollectionDto> collections,
                              List<ChargeDto> charges, TicketRemedyDtos.VoucherRestorationDto voucherRestoration) {
            this(ticketCode, status, totalAmount, paidAmount, pendingAmount, balanceDue, collections, charges,
                    voucherRestoration, true);
        }

        public TicketFolioDto(String ticketCode, String status, String totalAmount, String paidAmount,
                              String pendingAmount, String balanceDue, List<CollectionDto> collections,
                              List<ChargeDto> charges) {
            this(ticketCode, status, totalAmount, paidAmount, pendingAmount, balanceDue, collections, charges, null);
        }
    }

    /**
     * One collection of a ticket folio. {@code paymentUrl} and {@code paymentExpiresAt} are set only for a VNPAY
     * part that is still pending and whose checkout has not expired (T108); the merchant reference behind the
     * URL is created by the server. {@code cashReversed} marks a CASH collection
     * reversed before the cash close was removed (2026-12-09); no new reversal is recorded.
     */
    public record CollectionDto(
            String collectionId,
            String method,
            String amount,
            String status,
            String changeReturned,
            String paymentUrl,
            String paymentExpiresAt,
            boolean cashReversed,
            /** T243: cash kept above the applied amount when the last odd balance under 5,000 was rounded up. */
            String roundingKept
    ) {
        public CollectionDto(String collectionId, String method, String amount, String status, String changeReturned) {
            this(collectionId, method, amount, status, changeReturned, null, null, false, null);
        }

        public CollectionDto(String collectionId, String method, String amount, String status, String changeReturned,
                             String paymentUrl, String paymentExpiresAt, boolean cashReversed) {
            this(collectionId, method, amount, status, changeReturned, paymentUrl, paymentExpiresAt, cashReversed, null);
        }
    }

    public record ChargeDto(
            String chargeReference,
            String description,
            String amount,
            String status
    ) {}

    /** The roster asks for many tickets at once; each answer is only the folio lifecycle, never an amount. */
    public record FolioStatusRequest(
            @jakarta.validation.constraints.NotEmpty @Size(max = 200) List<@NotBlank String> ticketCodes
    ) {}

    /** Folio lifecycle per ticket code (OPEN, FINALIZED, CLOSED); a ticket with no folio or out of scope is absent. */
    public record FolioStatusResponse(java.util.Map<String, String> statuses) {}

    public record GuestFolioLookupRequest(
            @Email @Size(max = 254) String contactEmail,
            @Size(max = 32) String contactPhone
    ) {
        public boolean hasOneProof() {
            boolean hasEmail = contactEmail != null && !contactEmail.isBlank();
            boolean hasPhone = contactPhone != null && !contactPhone.isBlank();
            return (hasEmail && !hasPhone) || (!hasEmail && hasPhone);
        }
    }

    /**
     * {@code customerTransactionReference} is the cash receipt;
     * it is ignored for VNPAY, whose merchant reference only the server creates (T108).
     */
    public record TicketCollectionRequest(
            @NotBlank String method,
            String amount,
            Long amountVnd,
            String cashReceived,
            Long cashReceivedVnd,
            String customerTransactionReference,
            String payerLabel,
            Long branchId
    ) {}

    public record CatalogueAddOnOptionDto(
            String catalogueAddOnReference,
            String name,
            String price
    ) {
        public CatalogueAddOnOptionDto(String ref, String desc, long amount) {
            this(ref, desc, String.valueOf(amount));
        }
    }
}

