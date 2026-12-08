package edu.fpt.sep490_g22.ppswbs_backend.features.workshopoperations.service;

/** 003.2 FR-075: the settings changed since the caller read them; nothing was written. */
public class WorkshopBookingSettingsConflictException extends RuntimeException {
    public WorkshopBookingSettingsConflictException() {
        super("The booking settings were changed by someone else. Read them again.");
    }
}
