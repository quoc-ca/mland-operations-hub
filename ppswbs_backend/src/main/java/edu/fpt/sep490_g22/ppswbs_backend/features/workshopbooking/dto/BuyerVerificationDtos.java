package edu.fpt.sep490_g22.ppswbs_backend.features.workshopbooking.dto;

import edu.fpt.sep490_g22.ppswbs_backend.common.ContactEmail;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.Pattern;
import jakarta.validation.constraints.Size;

import java.time.Instant;

/** Request and response bodies of the buyer-verification routes (003.1 FR-041, decision 2026-11-13). */
public final class BuyerVerificationDtos {

    private BuyerVerificationDtos() {
    }

    /** Exactly one of contactEmail or contactPhone. */
    public record BuyerVerificationRequest(
            @ContactEmail @Size(max = 254) String contactEmail,
            @Size(min = 7, max = 32) String contactPhone
    ) {
    }

    /** {@code maskedEmail} (ho***@gmail.com) is present only in the answer to a Staff or Manager request. */
    @com.fasterxml.jackson.annotation.JsonInclude(com.fasterxml.jackson.annotation.JsonInclude.Include.NON_NULL)
    public record BuyerVerificationChallenge(String verificationId, Instant expiresAt, String maskedEmail) {
    }

    public record BuyerVerificationConfirmation(@NotBlank @Pattern(regexp = "^[0-9]{6}$") String otp) {
    }

    public record BuyerVerificationResult(String buyerVerificationReference, Instant expiresAt) {
    }
}
