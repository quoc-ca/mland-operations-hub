package edu.fpt.sep490_g22.ppswbs_backend.features.workshopbooking.dto;

import jakarta.validation.constraints.Pattern;
import jakarta.validation.constraints.Size;

/** {@code RecipientCommandRequest}: body of resend and revoke (003.1 FR-041e, FR-041f); may be empty for a Member. */
public record RecipientCommandRequest(
        @Pattern(regexp = "^[0-9a-fA-F]{8}-[0-9a-fA-F]{4}-[0-9a-fA-F]{4}-[0-9a-fA-F]{4}-[0-9a-fA-F]{12}$") String buyerVerificationReference,
        @Size(min = 1, max = 500) String reason
) {
}
