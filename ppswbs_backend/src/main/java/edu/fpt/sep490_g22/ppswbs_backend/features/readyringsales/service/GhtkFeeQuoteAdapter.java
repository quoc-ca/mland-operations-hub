package edu.fpt.sep490_g22.ppswbs_backend.features.readyringsales.service;

import edu.fpt.sep490_g22.ppswbs_backend.features.readyringsales.facade.GhtkFeeQuotePort;
import lombok.RequiredArgsConstructor;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Propagation;
import org.springframework.transaction.annotation.Transactional;

import java.math.BigDecimal;
import java.math.RoundingMode;

/**
 * Stateless GHTK fee quote adapter wrapping {@link GhtkFeeTransport} and {@link GhtkQuoteProperties}.
 * Runs outside any database transaction and fails closed when GHTK is disabled, misconfigured,
 * or unavailable, without mutating {@code retail_*} tables.
 */
@Service
@RequiredArgsConstructor
public class GhtkFeeQuoteAdapter implements GhtkFeeQuotePort {

    private static final int DEFAULT_CUSTOM_RING_GRAMS = 50;

    private final GhtkQuoteProperties properties;
    private final GhtkFeeTransport ghtk;

    @Override
    @Transactional(propagation = Propagation.NOT_SUPPORTED)
    public FeeQuoteResult calculateFee(FeeQuoteInput input) {
        if (input == null || !hasText(input.address()) || !hasText(input.province()) || !hasText(input.ward())) {
            throw new RetailConflictException("GHTK shipping quote requires a complete recipient address");
        }
        if (input.declaredValueVnd() < 0) {
            throw new RetailConflictException("Declared value must be non-negative");
        }
        if (!properties.isEnabled() || !properties.hasRequiredConfiguration()) {
            throw new RetailIntegrationUnavailableException("GHTK fee quote is not configured");
        }

        int weight = input.weightGrams() > 0 ? input.weightGrams() : DEFAULT_CUSTOM_RING_GRAMS;
        BigDecimal declaredValue = BigDecimal.valueOf(input.declaredValueVnd());

        GhtkFeeTransport.FeeResponse response = ghtk.quote(new GhtkFeeTransport.FeeRequest(
                properties.getPickupAddress(),
                properties.getPickupProvince(),
                properties.getPickupDistrict(),
                properties.getPickupWard(),
                input.address().trim(),
                input.province().trim(),
                hasText(input.district()) ? input.district().trim() : null,
                input.ward().trim(),
                weight,
                declaredValue
        ));

        // Retry once without district for post-2025 two-level addresses
        if (response.success() && !response.deliveryAvailable() && hasText(input.district())) {
            response = ghtk.quote(new GhtkFeeTransport.FeeRequest(
                    properties.getPickupAddress(),
                    properties.getPickupProvince(),
                    properties.getPickupDistrict(),
                    properties.getPickupWard(),
                    input.address().trim(),
                    input.province().trim(),
                    null,
                    input.ward().trim(),
                    weight,
                    declaredValue
            ));
        }

        if (!response.success()) {
            throw new RetailIntegrationUnavailableException(
                    hasText(response.message()) ? response.message() : "GHTK fee quote failed");
        }
        if (!response.deliveryAvailable()) {
            return new FeeQuoteResult(false, 0L,
                    hasText(response.message()) ? response.message()
                            : "GHTK does not currently support delivery to this address");
        }
        if (response.charge() == null || response.charge().signum() < 0) {
            throw new RetailIntegrationUnavailableException("GHTK returned an invalid shipping fee");
        }
        long feeVnd = response.charge().setScale(0, RoundingMode.HALF_UP).longValueExact();
        return new FeeQuoteResult(true, feeVnd, "OK");
    }

    private static boolean hasText(String value) {
        return value != null && !value.isBlank();
    }
}
