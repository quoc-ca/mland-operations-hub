package edu.fpt.sep490_g22.ppswbs_backend.features.workshopbooking.service;

import org.springframework.http.HttpStatus;

/** A typed, safe business refusal with an explicit HTTP status and contract error code. */
public class WorkshopBookingProblemException extends RuntimeException {

    private final HttpStatus status;
    private final String code;
    private RateLimitDetails rateLimit;
    private Integer remainingAttempts;

    public WorkshopBookingProblemException(HttpStatus status, String code, String message) {
        super(message);
        this.status = status;
        this.code = code;
    }

    /** A limit refusal carrying its numbers (003.1 Clarifications 2026-12-01). */
    public static WorkshopBookingProblemException limited(HttpStatus status, String code, String message,
                                                          RateLimitDetails details) {
        WorkshopBookingProblemException ex = new WorkshopBookingProblemException(status, code, message);
        ex.rateLimit = details;
        return ex;
    }

    /** FR-041a (2026-12-01): a wrong OTP with the entries still allowed. */
    public WorkshopBookingProblemException withRemainingAttempts(Integer remaining) {
        this.remainingAttempts = remaining;
        return this;
    }

    public HttpStatus getStatus() {
        return status;
    }

    public String getCode() {
        return code;
    }

    public RateLimitDetails getRateLimit() {
        return rateLimit;
    }

    public Integer getRemainingAttempts() {
        return remainingAttempts;
    }
}
