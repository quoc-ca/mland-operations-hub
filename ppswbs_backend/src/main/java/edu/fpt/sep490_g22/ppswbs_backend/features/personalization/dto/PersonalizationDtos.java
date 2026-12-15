package edu.fpt.sep490_g22.ppswbs_backend.features.personalization.dto;

import edu.fpt.sep490_g22.ppswbs_backend.features.productmanagement.facade.PublicProductCard;
import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.Pattern;

import java.time.Instant;
import java.util.List;
import java.util.Objects;

/**
 * Request and response shapes of the personalization API (015 contracts/personalization-api.openapi.yaml, T009).
 * No member ID is ever accepted from the client. Product IDs are decimal strings, as in the public catalogue.
 */
public final class PersonalizationDtos {

    /** Public product ID pattern of the contract: 1 to 19 digits, no leading zero. */
    public static final String PRODUCT_ID_PATTERN = "^[1-9][0-9]{0,18}$";

    private PersonalizationDtos() {
    }

    /** Values of {@code PersonalizationState} in responses. */
    public enum SettingState {
        NOT_ANSWERED,
        ON,
        OFF
    }

    /** The only states a Member may choose ({@code UpdatePersonalizationSettingRequest.state}). */
    public enum RequestedState {
        ON,
        OFF
    }

    public enum ReasonCode {
        PURCHASED,
        IN_CART,
        VIEWED,
        BEST_SELLER,
        NEW_ARRIVAL
    }

    /** {@code changedAt} is null when the state is {@code NOT_ANSWERED}. */
    public record PersonalizationSetting(SettingState state, Instant changedAt) {
        public PersonalizationSetting {
            Objects.requireNonNull(state, "state");
        }
    }

    public record UpdatePersonalizationSettingRequest(@NotNull RequestedState state) {
    }

    /**
     * {@code productId} must match {@link #PRODUCT_ID_PATTERN}. A value that matches but is above the largest product
     * ID is not a validation error: it is an unknown product, ignored with 204 like any other (contract).
     */
    public record RecordProductViewRequest(@NotNull @Pattern(regexp = PRODUCT_ID_PATTERN) String productId) {
    }

    /**
     * IDs as strings (like every public ID); both empty when not ON. {@code categoryIds}: highest interest first;
     * {@code bestSellerProductIds}: best sellers of those categories, highest quantity first.
     */
    public record CategoryInterestList(List<String> categoryIds, List<String> bestSellerProductIds) {
        public CategoryInterestList {
            categoryIds = categoryIds == null ? List.of() : List.copyOf(categoryIds);
            bestSellerProductIds = bestSellerProductIds == null ? List.of() : List.copyOf(bestSellerProductIds);
        }
    }

    public record RecommendationList(boolean personalized, List<Recommendation> items) {
        public RecommendationList {
            items = items == null ? List.of() : List.copyOf(items);
        }
    }

    /** {@code product} has the shape of the public {@code PublicProduct}. */
    public record Recommendation(PublicProductCard product, RecommendationReason reason) {
        public Recommendation {
            Objects.requireNonNull(product, "product");
            Objects.requireNonNull(reason, "reason");
        }
    }

    /** Source fields are present for PURCHASED, IN_CART and VIEWED, null otherwise. */
    public record RecommendationReason(ReasonCode code, String sourceProductId, String sourceProductName) {
        public RecommendationReason {
            Objects.requireNonNull(code, "code");
        }
    }
}
