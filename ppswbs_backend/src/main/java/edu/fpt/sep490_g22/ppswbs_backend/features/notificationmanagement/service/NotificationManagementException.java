package edu.fpt.sep490_g22.ppswbs_backend.features.notificationmanagement.service;

import lombok.Getter;
import org.springframework.http.HttpStatus;

@Getter
public class NotificationManagementException extends RuntimeException {

    private final String code;
    private final HttpStatus status;

    public NotificationManagementException(String code, String message, HttpStatus status) {
        super(message);
        this.code = code;
        this.status = status;
    }

    public static NotificationManagementException badRequest(String code, String message) {
        return new NotificationManagementException(code, message, HttpStatus.BAD_REQUEST);
    }

    public static NotificationManagementException unauthorized(String code, String message) {
        return new NotificationManagementException(code, message, HttpStatus.UNAUTHORIZED);
    }

    public static NotificationManagementException forbidden(String code, String message) {
        return new NotificationManagementException(code, message, HttpStatus.FORBIDDEN);
    }

    public static NotificationManagementException notFound(String code, String message) {
        return new NotificationManagementException(code, message, HttpStatus.NOT_FOUND);
    }

    public static NotificationManagementException conflict(String code, String message) {
        return new NotificationManagementException(code, message, HttpStatus.CONFLICT);
    }

    public static NotificationManagementException unprocessable(String code, String message) {
        return new NotificationManagementException(code, message, HttpStatus.UNPROCESSABLE_ENTITY);
    }

    public static NotificationManagementException gone(String code, String message) {
        return new NotificationManagementException(code, message, HttpStatus.GONE);
    }

    public static NotificationManagementException tooManyRequests(String code, String message) {
        return new NotificationManagementException(code, message, HttpStatus.TOO_MANY_REQUESTS);
    }

    public static NotificationManagementException badGateway(String code, String message) {
        return new NotificationManagementException(code, message, HttpStatus.BAD_GATEWAY);
    }

    public static NotificationManagementException serviceUnavailable(String code, String message) {
        return new NotificationManagementException(code, message, HttpStatus.SERVICE_UNAVAILABLE);
    }
}

