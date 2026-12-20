package edu.fpt.sep490_g22.ppswbs_backend.features.readyringsales.dto;

import java.time.Instant;
import java.time.LocalDate;
import java.util.List;

/**
 * Delivery facts of the Member's own branch order (FR-08-075, Session 2026-12-10): the method and fee, and for a shop
 * delivery the window, the Staff in charge, the current appointment, the attempt n of "Lần giao n/3", each counted
 * failure and the customer reschedules used; a live GHTK order adds its GHTK label as tracking number and GHTK's
 * estimated delivery (FR-08-085), and GHTK's latest status code with its time so the Member sees what GHTK reports
 * (Session 2026-12-19). It never carries a Staff account id or an internal note.
 */
public record MemberDeliveryFacts(
    String method,
    String fee,
    String deliveryWindow,
    String shipperName,
    String shipperPhone,
    LocalDate appointmentDate,
    String appointmentSlot,
    Integer attempt,
    List<Failure> failures,
    int customerReschedules,
    String trackingNumber,
    String estimatedDelivery,
    Integer ghtkStatusCode,
    Instant ghtkStatusAt,
    /** Session 2026-12-19 (FR-08-092): proof photos of this shop delivery; 0 for GHTK. */
    int proofPhotoCount
) {
    /** Facts without proof photos (before Session 2026-12-19). */
    public MemberDeliveryFacts(String method, String fee, String deliveryWindow, String shipperName, String shipperPhone,
                               LocalDate appointmentDate, String appointmentSlot, Integer attempt, List<Failure> failures,
                               int customerReschedules, String trackingNumber, String estimatedDelivery,
                               Integer ghtkStatusCode, Instant ghtkStatusAt) {
        this(method, fee, deliveryWindow, shipperName, shipperPhone, appointmentDate, appointmentSlot, attempt, failures,
            customerReschedules, trackingNumber, estimatedDelivery, ghtkStatusCode, ghtkStatusAt, 0);
    }

    /** Facts without live GHTK tracking (before Session 2026-12-11). */
    public MemberDeliveryFacts(String method, String fee, String deliveryWindow, String shipperName, String shipperPhone,
                               LocalDate appointmentDate, String appointmentSlot, Integer attempt, List<Failure> failures,
                               int customerReschedules) {
        this(method, fee, deliveryWindow, shipperName, shipperPhone, appointmentDate, appointmentSlot, attempt, failures,
            customerReschedules, null, null, null, null);
    }

    /** A counted failed attempt: its number, reason code and time. */
    public record Failure(int attempt, String reason, Instant at) { }
}
