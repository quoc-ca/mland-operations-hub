package edu.fpt.sep490_g22.ppswbs_backend.features.workshopbooking.dto;

/** {@code RecipientCheckResult} (003.1 FR-041d): {@code NONE}, {@code CURRENT_RECIPIENT} or {@code BUYER}; never an email. */
public record RecipientCheckResult(String match) {
}
