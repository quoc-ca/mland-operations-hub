package edu.fpt.sep490_g22.ppswbs_backend.features.workshopoperations.service;

public class WorkshopForbiddenException extends RuntimeException {
    /** Stable machine-readable reason (for example NOT_ASSIGNED), so a client need not read the English message. */
    private final String reason;

    public WorkshopForbiddenException(String message) {
        this(message, null);
    }

    public WorkshopForbiddenException(String message, String reason) {
        super(message);
        this.reason = reason;
    }

    public String getReason() {
        return reason;
    }
}
