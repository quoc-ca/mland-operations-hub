package edu.fpt.sep490_g22.ppswbs_backend.features.personalization.service;

import java.util.Objects;

/** Typed refusal of the personalization module, mapped to the shared {@code ErrorResponse} by the controller advice. */
public class PersonalizationException extends RuntimeException {

    private final PersonalizationErrorCode code;

    public PersonalizationException(PersonalizationErrorCode code) {
        super(Objects.requireNonNull(code, "code").safeMessage());
        this.code = code;
    }

    public PersonalizationErrorCode code() {
        return code;
    }
}
