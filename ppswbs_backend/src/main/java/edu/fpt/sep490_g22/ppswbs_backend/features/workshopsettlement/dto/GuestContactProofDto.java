package edu.fpt.sep490_g22.ppswbs_backend.features.workshopsettlement.dto;

import jakarta.validation.constraints.AssertTrue;
import edu.fpt.sep490_g22.ppswbs_backend.common.ContactEmail;

public record GuestContactProofDto(@ContactEmail String contactEmail, String contactPhone) {
    @AssertTrue(message = "exactly one contact proof is required")
    public boolean hasExactlyOneContactProof() {
        return (contactEmail != null && !contactEmail.isBlank()) ^ (contactPhone != null && !contactPhone.isBlank());
    }
}
