package edu.fpt.sep490_g22.ppswbs_backend.features.personalization.service;

/**
 * Typed error codes of the personalization API (015 contracts/personalization-api.openapi.yaml). 401 codes come from
 * the shared identity filter of 001, not from this module.
 */
public enum PersonalizationErrorCode {

    /** 403: the caller is not an ACTIVE account with role MEMBER (FR-022, FR-024). */
    PERSONALIZATION_MEMBER_REQUIRED("Personalization is available to active Member accounts only."),

    /** 400: the request body or a parameter is invalid. */
    VALIDATION_FAILED("The request is invalid.");

    private final String safeMessage;

    PersonalizationErrorCode(String safeMessage) {
        this.safeMessage = safeMessage;
    }

    /** Fixed text without account, product or request data. */
    public String safeMessage() {
        return safeMessage;
    }
}
