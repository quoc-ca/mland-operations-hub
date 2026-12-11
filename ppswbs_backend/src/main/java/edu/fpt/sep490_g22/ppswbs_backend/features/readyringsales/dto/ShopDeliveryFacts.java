package edu.fpt.sep490_g22.ppswbs_backend.features.readyringsales.dto;

import java.time.LocalDate;

/**
 * Shop delivery facts of a shipment for the Staff of the branch (Session 2026-12-09, FR-08-060 to FR-08-064).
 * Null on a GHTK shipment. {@code takenByMe} tells the calling Staff whether they are the Staff in charge;
 * the Staff account id itself is not exposed.
 */
public record ShopDeliveryFacts(
    String deliveryWindow,
    String shipperName,
    String shipperPhone,
    boolean takenByMe,
    LocalDate appointmentDate,
    String appointmentSlot,
    int failedAttempts,
    int customerReschedules,
    String receiverName
) { }
