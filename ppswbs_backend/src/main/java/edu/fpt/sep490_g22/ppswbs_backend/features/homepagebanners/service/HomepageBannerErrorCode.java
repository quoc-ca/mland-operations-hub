package edu.fpt.sep490_g22.ppswbs_backend.features.homepagebanners.service;

import org.springframework.http.HttpStatus;

public enum HomepageBannerErrorCode {

    BANNER_ACCESS_DENIED(HttpStatus.FORBIDDEN, "Manager authorization is required for Banner Studio."),
    BANNER_DRAFT_LOCKED_BY_OTHER(HttpStatus.CONFLICT, "The banner draft is currently locked by another Manager."),
    BANNER_VERSION_CONFLICT(HttpStatus.CONFLICT, "The banner workspace changed. Reload and try again."),
    BANNER_VALIDATION_FAILED(HttpStatus.UNPROCESSABLE_ENTITY, "Banner validation failed."),
    BANNER_PUBLISH_SLIDE_COUNT_INVALID(HttpStatus.UNPROCESSABLE_ENTITY, "Published banner sets must contain 1 to 5 active slides."),
    BANNER_CTA_TARGET_UNAVAILABLE(HttpStatus.UNPROCESSABLE_ENTITY, "One or more CTA targets are invalid or unpublished."),
    BANNER_MEDIA_INVALID(HttpStatus.BAD_REQUEST, "The uploaded image is invalid or exceeds size limits."),
    BANNER_MEDIA_NOT_FOUND(HttpStatus.NOT_FOUND, "The requested banner media was not found.");

    private final HttpStatus status;
    private final String defaultMessage;

    HomepageBannerErrorCode(HttpStatus status, String defaultMessage) {
        this.status = status;
        this.defaultMessage = defaultMessage;
    }

    public HttpStatus status() {
        return status;
    }

    public String defaultMessage() {
        return defaultMessage;
    }
}
