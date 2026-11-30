package edu.fpt.sep490_g22.ppswbs_backend.features.readyringsales.service;

public class RetailAccessDeniedException extends RuntimeException {

    private final String code;

    public RetailAccessDeniedException(String message) {
        this("FORBIDDEN", message);
    }

    public RetailAccessDeniedException(String code, String message) {
        super(message);
        this.code = code != null && !code.isBlank() ? code : "FORBIDDEN";
    }

    public String code() {
        return code;
    }
}
