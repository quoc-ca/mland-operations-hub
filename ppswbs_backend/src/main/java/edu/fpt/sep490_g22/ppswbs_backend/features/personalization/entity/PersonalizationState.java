package edu.fpt.sep490_g22.ppswbs_backend.features.personalization.entity;

/**
 * Member personalization state. {@code NOT_ANSWERED} is never stored: it is the absence of a
 * settings row. Only {@code ON} allows view recording and personal recommendations (FR-020c).
 */
public enum PersonalizationState {
    NOT_ANSWERED,
    ON,
    OFF
}
