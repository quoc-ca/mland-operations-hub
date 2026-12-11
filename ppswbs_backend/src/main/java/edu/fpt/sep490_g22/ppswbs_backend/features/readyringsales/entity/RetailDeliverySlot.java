package edu.fpt.sep490_g22.ppswbs_backend.features.readyringsales.entity;

import java.time.LocalTime;

/** Appointment slot of a shop delivery (FR-08-061), Vietnam time. */
public enum RetailDeliverySlot {
    MORNING(LocalTime.of(8, 0), LocalTime.of(12, 0)),
    AFTERNOON(LocalTime.of(12, 0), LocalTime.of(17, 0)),
    EVENING(LocalTime.of(17, 0), LocalTime.of(20, 0));

    private final LocalTime start;
    private final LocalTime end;

    RetailDeliverySlot(LocalTime start, LocalTime end) {
        this.start = start;
        this.end = end;
    }

    public LocalTime start() { return start; }

    public LocalTime end() { return end; }
}
