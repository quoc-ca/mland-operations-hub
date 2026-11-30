package edu.fpt.sep490_g22.ppswbs_backend.features.workshopbooking.service;

public class BookingRateLimitException extends RuntimeException {

    private final RateLimitDetails details;

    public BookingRateLimitException(String message) {
        this(message, null);
    }

    public BookingRateLimitException(String message, RateLimitDetails details) {
        super(message);
        this.details = details;
    }

    /** May be null for a refusal raised without numbers. */
    public RateLimitDetails getDetails() {
        return details;
    }
}
