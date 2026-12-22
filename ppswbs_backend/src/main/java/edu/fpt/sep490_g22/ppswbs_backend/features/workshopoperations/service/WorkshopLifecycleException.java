package edu.fpt.sep490_g22.ppswbs_backend.features.workshopoperations.service;

public class WorkshopLifecycleException extends RuntimeException {
    /** Stable machine-readable reason (for example TOO_EARLY), so a client need not read the English message. */
    private final String reason;

    public WorkshopLifecycleException(String message) {
        this(message, null);
    }

    public WorkshopLifecycleException(String message, String reason) {
        super(message);
        this.reason = reason;
    }

    public String getReason() {
        return reason;
    }
}
