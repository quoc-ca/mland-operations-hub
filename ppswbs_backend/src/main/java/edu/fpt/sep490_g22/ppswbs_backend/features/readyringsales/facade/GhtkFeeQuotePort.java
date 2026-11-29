package edu.fpt.sep490_g22.ppswbs_backend.features.readyringsales.facade;

/**
 * Stateless unidirectional port for querying GHTK shipping fees from outside {@code readyringsales}
 * without mutating any {@code retail_*} tables.
 */
public interface GhtkFeeQuotePort {

    FeeQuoteResult calculateFee(FeeQuoteInput input);

    record FeeQuoteInput(
            String address,
            String province,
            String district,
            String ward,
            int weightGrams,
            long declaredValueVnd
    ) {
    }

    record FeeQuoteResult(
            boolean deliveryAvailable,
            long shippingFeeVnd,
            String message
    ) {
    }
}
