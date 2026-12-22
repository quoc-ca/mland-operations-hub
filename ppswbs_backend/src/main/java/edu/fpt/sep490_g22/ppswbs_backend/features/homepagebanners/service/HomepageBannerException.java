package edu.fpt.sep490_g22.ppswbs_backend.features.homepagebanners.service;

import java.util.List;

public class HomepageBannerException extends RuntimeException {

    private final HomepageBannerErrorCode code;
    private final List<String> details;

    public HomepageBannerException(HomepageBannerErrorCode code, String message) {
        this(code, message, List.of());
    }

    public HomepageBannerException(HomepageBannerErrorCode code, String message, List<String> details) {
        super(message == null || message.isBlank() ? code.defaultMessage() : message);
        this.code = code;
        this.details = details == null ? List.of() : List.copyOf(details);
    }

    public HomepageBannerErrorCode code() {
        return code;
    }

    public List<String> details() {
        return details;
    }
}
