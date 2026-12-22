package edu.fpt.sep490_g22.ppswbs_backend.features.workshopoperations.dto;

import jakarta.validation.constraints.Max;
import jakarta.validation.constraints.Min;
import jakarta.validation.constraints.NotNull;

/** Contract schema {@code BookingSettings} (003.2 FR-075): request and response of the settings routes. */
public record BookingSettingsDto(
        @NotNull @Min(0) @Max(120) Integer lateBookingLimitMinutes,
        @NotNull @Min(1) @Max(365) Integer furthestBookingDays,
        @NotNull @Min(5000) @Max(10_000_000) Long depositPerTicketVnd,
        @NotNull @Min(0) Long version) {
}
