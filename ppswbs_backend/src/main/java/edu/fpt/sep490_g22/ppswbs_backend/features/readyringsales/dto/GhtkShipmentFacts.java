package edu.fpt.sep490_g22.ppswbs_backend.features.readyringsales.dto;

import java.time.Instant;

/**
 * Live GHTK facts of a shipment for Staff and Manager (Session 2026-12-11, FR-08-085): the GHTK label, GHTK's last
 * status and reason codes with their time, when GHTK was last read, the creation state with GHTK's own refusal
 * message, and GHTK's estimated pick and delivery text. Null for a shipment that never went to GHTK.
 */
public record GhtkShipmentFacts(
    boolean live,
    String label,
    Integer statusCode,
    String reasonCode,
    Instant statusAt,
    Instant readAt,
    String creationState,
    String creationError,
    String estimatedPick,
    String estimatedDelivery
) { }
