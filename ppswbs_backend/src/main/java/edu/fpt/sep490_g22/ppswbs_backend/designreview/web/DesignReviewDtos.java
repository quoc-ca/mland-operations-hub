package edu.fpt.sep490_g22.ppswbs_backend.designreview.web;

import com.fasterxml.jackson.annotation.JsonAlias;
import com.fasterxml.jackson.annotation.JsonProperty;
import edu.fpt.sep490_g22.ppswbs_backend.designreview.application.DesignAnalysisService.DesignRequestViewDto;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.Size;
import lombok.AllArgsConstructor;
import lombok.Builder;
import lombok.Data;
import lombok.NoArgsConstructor;

import java.util.List;

public class DesignReviewDtos {

    @Data
    @NoArgsConstructor
    @AllArgsConstructor
    public static class AiSupportRequest {
        @NotBlank(message = "Message must not be blank")
        @Size(min = 1, max = 2000, message = "Message length must be between 1 and 2000 characters")
        private String message;
    }

    @Data
    @Builder
    @NoArgsConstructor
    @AllArgsConstructor
    public static class AiQuotaDto {
        @JsonProperty("actor")
        private String actor;

        @JsonProperty("limit")
        private int limit;

        @JsonProperty("remaining")
        private int remaining;

        @JsonProperty("resetAt")
        private String resetAt;
    }

    @Data
    @Builder
    @NoArgsConstructor
    @AllArgsConstructor
    public static class AiSupportResponse {
        @JsonProperty("answer")
        private String answer;

        @JsonProperty("advisory")
        @Builder.Default
        private boolean advisory = true;

        @JsonProperty("scope")
        private String scope;

        @JsonProperty("correlationId")
        private String correlationId;

        @JsonProperty("quota")
        private AiQuotaDto quota;

        @JsonProperty("guestSessionToken")
        private String guestSessionToken;

        // Dual-compatibility getters
        @JsonProperty("message")
        public String getMessage() {
            return answer;
        }

        public void setMessage(String message) {
            this.answer = message;
        }

        @JsonProperty("providerCorrelationId")
        public String getProviderCorrelationId() {
            return correlationId;
        }

        public void setProviderCorrelationId(String providerCorrelationId) {
            this.correlationId = providerCorrelationId;
        }
    }

    @Data
    @Builder
    @NoArgsConstructor
    @AllArgsConstructor
    public static class ReviewQueueDto {
        @JsonProperty("items")
        private List<DesignRequestViewDto> items;
    }

    @Data
    @Builder
    @NoArgsConstructor
    @AllArgsConstructor
    public static class ImageProjectionDto {
        @JsonProperty("imageReference")
        private String imageReference;

        @JsonProperty("qualityStatus")
        private String qualityStatus;

        @JsonProperty("qualityReason")
        private String qualityReason;

        @JsonProperty("originalFilename")
        private String originalFilename;

        @JsonProperty("fileSizeBytes")
        private Long fileSizeBytes;
    }

    @Data
    @NoArgsConstructor
    @AllArgsConstructor
    public static class ReviewDecisionRequest {
        @NotBlank(message = "Decision must not be blank")
        private String decision;

        @JsonAlias({"designVersion", "requestVersion"})
        @JsonProperty("requestVersion")
        private Integer requestVersion;

        @JsonAlias({"reason", "explanation"})
        @JsonProperty("explanation")
        @Size(max = 2000, message = "Explanation length must be between 1 and 2000 characters")
        private String explanation;

        @JsonAlias({"totalAmount", "quotedAmount"})
        @JsonProperty("quotedAmount")
        private Long quotedAmount;

        @JsonProperty("quoteValidityHours")
        private Integer quoteValidityHours;

        public String getReason() {
            return explanation;
        }

        public void setReason(String reason) {
            this.explanation = reason;
        }

        public Integer getDesignVersion() {
            return requestVersion;
        }

        public void setDesignVersion(Integer designVersion) {
            this.requestVersion = designVersion;
        }
    }

    @Data
    @Builder
    @NoArgsConstructor
    @AllArgsConstructor
    public static class ErrorResponse {
        private String code;
        private String message;
        private Long retryAfterSeconds;
        private String correlationId;
        private AiQuotaDto quota;
        private String guestSessionToken;
    }

    @Data
    @NoArgsConstructor
    @AllArgsConstructor
    @Builder
    public static class CreateCustomDesignRequestDto {
        @Size(max = 4000, message = "Mô tả không được vượt quá 4000 ký tự")
        private String description;
        private String designReference;
        private Integer designVersion;
        private List<String> imageReferences;
    }

    @Data
    @NoArgsConstructor
    @AllArgsConstructor
    @Builder
    public static class CustomDesignRevisionDto {
        @Size(max = 4000, message = "Mô tả không được vượt quá 4000 ký tự")
        private String description;
        private String designReference;
        private Integer designVersion;
        private List<String> imageReferences;
        private List<String> removedImageReferences;
        private String consentVersion;
        private String clarificationResponse;
    }

    @Data
    @NoArgsConstructor
    @AllArgsConstructor
    @Builder
    public static class CustomDesignRevisionItemDto {
        private Integer revisionNumber;
        private String description;
        private String designReference;
        private Integer designVersion;
        private String clarificationResponse;
        private List<String> imageReferences;
        private java.time.Instant createdAt;
    }

    @Data
    @NoArgsConstructor
    @AllArgsConstructor
    @Builder
    public static class CustomDesignDecisionDto {
        @NotBlank(message = "Decision must not be blank")
        private String decision; // CLARIFICATION_REQUIRED, ACCEPTED, REJECTED
        @NotBlank(message = "Explanation must not be blank")
        @Size(min = 1, max = 2000, message = "Explanation must be between 1 and 2000 characters")
        private String explanation;
    }

    @Data
    @NoArgsConstructor
    @AllArgsConstructor
    @Builder
    public static class QuoteCommandDto {
        @NotBlank(message = "Total amount is required")
        private String totalAmount;
        @Builder.Default
        private String currency = "VND";
        @NotBlank(message = "Quote expiry is required")
        private String quoteExpiresAt;
        private String managerReason;
    }

    @Data
    @NoArgsConstructor
    @AllArgsConstructor
    @Builder
    public static class CustomDesignRequestProjectionDto {
        private String requestReference;
        private String status; // NEED_REVIEW, CLARIFICATION_REQUIRED, ACCEPTED, REJECTED
        private Integer version;
        private String explanation;
        private Object designSnapshot;
        private String quoteReference;
        private String description;
        private List<ImageProjectionDto> images;
        private String trackingLink;
        private String createdAt;
        private String updatedAt;
        private String customOrderReference;
    }

    @Data
    @NoArgsConstructor
    @AllArgsConstructor
    @Builder
    public static class QuoteProjectionDto {
        private String quoteReference;
        private String status; // QUOTE_READY, FULL_PAYMENT_PENDING, PAID, QUOTE_EXPIRED, PAYMENT_EXPIRED, CANCELLED
        private String expiresAt;
        private String totalAmount;
        @Builder.Default
        private String currency = "VND";
        @Builder.Default
        private String paymentMode = "FULL_CUSTOM_ORDER_PAYMENT";
        private Integer quoteGeneration;
        private Boolean approvedByManager;
        private String managerReason;
    }

    @Data
    @NoArgsConstructor
    @AllArgsConstructor
    @Builder
    public static class CustomOrderProjectionDto {
        private String customOrderReference;
        private String status; // FULL_PAYMENT_PENDING, PAID, IN_PRODUCTION, READY_FOR_FULFILMENT, READY_FOR_CARRIER, DELIVERING, CLOSED, CANCELLED
        private QuoteProjectionDto quote;
        private Object designSnapshot;
        private String nextAction;
        private String productionStatus;
        private String fulfilmentStatus;
        private String createdAt;
        private String updatedAt;

        // Customer and delivery fields
        private Long memberAccountId;
        private String customerName;
        private String customerEmail;
        private String shippingAddress;
        private String recipientName;
        private String recipientPhone;
        private String provinceName;
        private String districtName;
        private String wardName;
        private Long shippingFeeVnd;
        private String cancelledAt;
        private String cancellationReason;

        // Linking fields to DesignRequest (DR)
        private String designRequestId;
        private String designRequestReference;
        private String designOriginalDescription;
        private List<ImageProjectionDto> designImages;
        private String designRef;
        private String staffExplanation;
        private Long estimatedFormulaPrice;
        private java.math.BigDecimal difficultyScore;

        // Shipment & Delivery fields (Inner-City Shop Delivery / Store Pickup / Legacy GHTK)
        private String fulfilmentMethod; // SHOP_DELIVERY, PICKUP, GHTK
        private String deliveryWindow;   // ANY_TIME, OFFICE_HOURS
        private Long pickupLocationId;
        private String pickupLocationName;
        private String switchedToPickupAt;
        private String trackingNumber;
        private String shipmentStatus;
        private Integer shipmentVersion;
        private String carrierService;
        private String shipmentReadyAt;
        private String shipmentPickedUpAt;
        private String shipmentDeliveredAt;
        private String shipperName;
        private String shipperPhone;
        private String appointmentDate;
        private String appointmentSlot;
        private Integer failedAttempts;
        private Integer customerReschedules;
        private String lastFailureReason;
        private String lastFailureNote;
        private Boolean inspectionPassed;
        private String receiverName;
        private String shipmentReturnedAt;
        private CustomOrderRefundProjectionDto refundRequest;
    }

    @Data
    @NoArgsConstructor
    @AllArgsConstructor
    @Builder
    public static class CustomOrderShippingQuoteRequestDto {
        private Long addressId;
        private String fulfilmentMethod; // SHOP_DELIVERY (default) or PICKUP
        private String deliveryWindow;   // ANY_TIME (default) or OFFICE_HOURS
        private Long pickupLocationId;   // required when fulfilmentMethod == PICKUP
    }

    @Data
    @NoArgsConstructor
    @AllArgsConstructor
    @Builder
    public static class CustomOrderShippingQuoteProjectionDto {
        private Long shippingQuoteId;
        private Long addressId;
        private Long shippingFeeVnd;
        private String carrierCode;
        private String fulfilmentMethod;
        private String deliveryWindow;
        private Long pickupLocationId;
        private String pickupLocationName;
        private Boolean deliveryAvailable;
        private String message;
        private String expiresAt;
    }

    @Data
    @NoArgsConstructor
    @AllArgsConstructor
    @Builder
    public static class CustomOrderPaymentRequestDto {
        private Long addressId;
        private Long shippingQuoteId;
        private String fulfilmentMethod;
        private String deliveryWindow;
        private Long pickupLocationId;
    }

    @Data
    @NoArgsConstructor
    @AllArgsConstructor
    @Builder
    public static class CustomOrderBranchOptionDto {
        private Long locationId;
        private String code;
        private String name;
    }

    @Data
    @NoArgsConstructor
    @AllArgsConstructor
    @Builder
    public static class CustomOrderShipmentTransitionRequestDto {
        private String action; // PACKED, TAKE, SCHEDULE, RESCHEDULE_CUSTOMER, RESCHEDULE_SHOP, DEPART, DELIVERED, FAIL, INSPECTION_FAILED, RECEIVED_BACK, PICKED_UP
        private Integer expectedVersion;
        private String appointmentDate; // yyyy-MM-dd
        private String appointmentSlot; // MORNING, AFTERNOON, EVENING
        private String reason;
        private String note;
        private String receiverName;
        private String orderCode;
        private Boolean inspectionPassed;
        private Boolean signed;
    }

    @Data
    @NoArgsConstructor
    @AllArgsConstructor
    @Builder
    public static class CustomOrderRefundProjectionDto {
        private String refundReference;
        private String customOrderReference;
        private Long locationId;
        private String cause;
        private Long refundAmountVnd;
        private String vnpayTransactionNo;
        private String status;
        private String refundTxCode;
        private String refundedAt;
        private String createdAt;
    }

    @Data
    @NoArgsConstructor
    @AllArgsConstructor
    @Builder
    public static class ConfirmCustomOrderRefundRequestDto {
        private String refundTxCode;
    }

    @Data
    @NoArgsConstructor
    @AllArgsConstructor
    @Builder
    public static class PaymentAttemptProjectionDto {
        private String paymentAttemptReference;
        private String status; // INITIATED, PENDING, EXPIRED, PAID, FAILED
        private String paymentUrl;
    }

    @Data
    @NoArgsConstructor
    @AllArgsConstructor
    @Builder
    public static class CustomRequestListProjectionDto {
        private List<CustomDesignRequestProjectionDto> items;
    }

    @Data
    @NoArgsConstructor
    @AllArgsConstructor
    @Builder
    public static class CustomOrderListProjectionDto {
        private List<CustomOrderProjectionDto> items;
    }
}
