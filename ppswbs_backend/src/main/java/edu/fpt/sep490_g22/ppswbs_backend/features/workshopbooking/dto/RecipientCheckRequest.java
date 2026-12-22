package edu.fpt.sep490_g22.ppswbs_backend.features.workshopbooking.dto;

import edu.fpt.sep490_g22.ppswbs_backend.common.ContactEmail;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.Size;

/** {@code RecipientCheckRequest} (003.1 FR-041d): a Guest adds exactly one stored contact value. */
public record RecipientCheckRequest(
        @NotBlank @ContactEmail @Size(max = 254) String recipientEmail,
        @ContactEmail @Size(max = 254) String contactEmail,
        @Size(min = 7, max = 32) String contactPhone
) {
}
