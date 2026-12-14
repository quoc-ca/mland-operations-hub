package edu.fpt.sep490_g22.ppswbs_backend.features.homepagebanners.controller;

import edu.fpt.sep490_g22.ppswbs_backend.features.homepagebanners.dto.PublicBannerDtos;
import edu.fpt.sep490_g22.ppswbs_backend.features.homepagebanners.service.HomepageBannerErrorCode;
import edu.fpt.sep490_g22.ppswbs_backend.features.homepagebanners.service.HomepageBannerException;
import jakarta.servlet.http.HttpServletRequest;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.http.converter.HttpMessageNotReadableException;
import org.springframework.web.bind.MethodArgumentNotValidException;
import org.springframework.web.bind.MissingRequestHeaderException;
import org.springframework.web.bind.annotation.ExceptionHandler;
import org.springframework.web.bind.annotation.RestControllerAdvice;
import org.springframework.web.method.annotation.MethodArgumentTypeMismatchException;
import org.springframework.web.multipart.MaxUploadSizeExceededException;

import java.util.List;
import java.util.UUID;

@RestControllerAdvice(basePackageClasses = {
        BannerManagementController.class,
        PublicHomepageBannerController.class
})
public class HomepageBannerExceptionHandler {

    @ExceptionHandler(HomepageBannerException.class)
    public ResponseEntity<PublicBannerDtos.ApiErrorResponse> handleBannerException(
            HomepageBannerException ex, HttpServletRequest request) {
        return ResponseEntity.status(ex.code().status()).body(new PublicBannerDtos.ApiErrorResponse(
                ex.code().name(),
                ex.getMessage(),
                correlationId(request),
                ex.details()
        ));
    }

    @ExceptionHandler(MethodArgumentNotValidException.class)
    public ResponseEntity<PublicBannerDtos.ApiErrorResponse> handleValidation(
            MethodArgumentNotValidException ex, HttpServletRequest request) {
        List<String> details = ex.getBindingResult().getFieldErrors().stream()
                .map(err -> err.getField() + ": " + err.getDefaultMessage())
                .toList();
        return ResponseEntity.status(HttpStatus.BAD_REQUEST).body(new PublicBannerDtos.ApiErrorResponse(
                HomepageBannerErrorCode.BANNER_VALIDATION_FAILED.name(),
                "Invalid banner request payload.",
                correlationId(request),
                details
        ));
    }

    @ExceptionHandler({
            MissingRequestHeaderException.class,
            MethodArgumentTypeMismatchException.class,
            HttpMessageNotReadableException.class
    })
    public ResponseEntity<PublicBannerDtos.ApiErrorResponse> handleBadRequest(
            Exception ex, HttpServletRequest request) {
        return ResponseEntity.status(HttpStatus.BAD_REQUEST).body(new PublicBannerDtos.ApiErrorResponse(
                HomepageBannerErrorCode.BANNER_VALIDATION_FAILED.name(),
                "Malformed or missing request parameters.",
                correlationId(request),
                List.of()
        ));
    }

    @ExceptionHandler(MaxUploadSizeExceededException.class)
    public ResponseEntity<PublicBannerDtos.ApiErrorResponse> handleMaxUpload(
            MaxUploadSizeExceededException ex, HttpServletRequest request) {
        return ResponseEntity.status(HttpStatus.BAD_REQUEST).body(new PublicBannerDtos.ApiErrorResponse(
                HomepageBannerErrorCode.BANNER_MEDIA_INVALID.name(),
                "Uploaded image exceeds maximum allowed size.",
                correlationId(request),
                List.of()
        ));
    }

    private static String correlationId(HttpServletRequest request) {
        String header = request.getHeader("X-Correlation-Id");
        return (header != null && !header.isBlank()) ? header.trim() : UUID.randomUUID().toString();
    }
}
