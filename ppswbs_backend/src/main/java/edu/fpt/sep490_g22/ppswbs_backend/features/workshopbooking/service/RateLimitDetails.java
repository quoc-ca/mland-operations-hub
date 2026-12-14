package edu.fpt.sep490_g22.ppswbs_backend.features.workshopbooking.service;

/**
 * The numbers of a limit refusal (003.1 Clarifications 2026-12-01): how many of the action the window allows, the
 * window length and the seconds until the action is accepted again, all from the server configuration.
 */
public record RateLimitDetails(int limit, long windowSeconds, long retryAfterSeconds) {

    public RateLimitDetails {
        retryAfterSeconds = Math.max(1, retryAfterSeconds);
    }

    /** Seconds from {@code nowMillis} until {@code freeAtMillis}, rounded up. */
    public static long secondsUntil(long freeAtMillis, long nowMillis) {
        return Math.max(1, (freeAtMillis - nowMillis + 999) / 1000);
    }
}
