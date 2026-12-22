package edu.fpt.sep490_g22.ppswbs_backend.features.workshopsettlement.dto;

import jakarta.validation.constraints.*;

/** Requests and responses of the folio collections and the cash day close (003.3 FR-031..FR-036). */
public final class FolioCollectionDtos {

    private FolioCollectionDtos() {
    }

    public record CollectionResponse(
            String collectionReference,
            String method,
            long amountVnd,
            long excessOwedVnd,
            String status,
            long balanceDueVnd,
            long pendingVerificationVnd,
            String folioStatus) {
    }

    public record ManagerReasonRequest(@NotBlank @Size(max = 1000) String reason) {
    }



}
