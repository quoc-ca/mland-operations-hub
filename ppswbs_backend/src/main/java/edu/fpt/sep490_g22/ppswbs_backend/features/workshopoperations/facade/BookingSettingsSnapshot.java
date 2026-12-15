package edu.fpt.sep490_g22.ppswbs_backend.features.workshopoperations.facade;

/** 003.2 FR-075: the current booking window and deposit values. */
public record BookingSettingsSnapshot(int lateBookingLimitMinutes, int furthestBookingDays,
                                      long depositPerTicketVnd) {
}
