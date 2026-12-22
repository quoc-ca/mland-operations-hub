package edu.fpt.sep490_g22.ppswbs_backend.features.workshopsettlement.service;

import java.util.UUID;

/** One rule for the correlation reference a caller may send: kept if 1-128 characters after trimming, else replaced. */
final class CorrelationReferences {

    /** The size of the correlation_reference columns. */
    static final int MAX_LENGTH = 128;

    private CorrelationReferences() {
    }

    static String normalize(String supplied) {
        if (supplied != null) {
            String trimmed = supplied.trim();
            if (!trimmed.isEmpty() && trimmed.length() <= MAX_LENGTH) {
                return trimmed;
            }
        }
        return "CORR-" + UUID.randomUUID();
    }
}
