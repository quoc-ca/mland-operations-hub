package edu.fpt.sep490_g22.ppswbs_backend.features.readyringsales.service;

import lombok.Getter;
import lombok.Setter;
import org.springframework.boot.context.properties.ConfigurationProperties;
import org.springframework.stereotype.Component;

/**
 * Live GHTK shipments (Session 2026-12-11, FR-08-086). The pickup address is the one of {@link GhtkQuoteProperties};
 * this adds the switch, the webhook secret, the pickup name and phone. Orders may use their own GHTK account (base URL,
 * token, client source), for example staging orders next to production fee quotes; that account is used only when both
 * its base URL and token are set, otherwise every call goes to the quote account so a token never meets another host.
 */
@Getter
@Setter
@Component
@ConfigurationProperties(prefix = "ghtk.shipment")
public class GhtkShipmentProperties {
    /** Decides only new creations; a shipment already created at GHTK stays live (FR-08-085). */
    private boolean enabled;
    private String baseUrl;
    private String token;
    private String clientSource;
    private String webhookSecret;
    private String pickupName;
    private String pickupTel;
    private long syncDelayMs = 300_000;
    /**
     * Creating or cancelling an order waits longer than a quote or a status read: GHTK staging took more than 5 seconds
     * to create one on 2026-12-11, which left the creation unknown until the job found it.
     */
    private int createTimeoutSeconds = 15;
    /**
     * FR-08-081: GHTK may still show the old status right after a cancel (ST_RO_10, 2026-12-14), so a switch reads the
     * status up to this many times, waiting between reads, before it answers.
     */
    private int switchCancelReads = 4;
    private long switchCancelWaitMs = 1_000;

    /** Orders have their own GHTK account: base URL and token both set. */
    boolean hasOwnAccount() {
        return hasText(baseUrl) && hasText(token);
    }

    String effectiveBaseUrl(GhtkQuoteProperties quote) {
        return hasOwnAccount() ? baseUrl : quote.getBaseUrl();
    }

    String effectiveToken(GhtkQuoteProperties quote) {
        return hasOwnAccount() ? token : quote.getToken();
    }

    String effectiveClientSource(GhtkQuoteProperties quote) {
        return hasOwnAccount() ? clientSource : quote.getClientSource();
    }

    /** GHTK can be asked about orders: an account with base URL and token. */
    boolean canRead(GhtkQuoteProperties quote) {
        return hasText(effectiveBaseUrl(quote)) && hasText(effectiveToken(quote));
    }

    /** Everything a GHTK order needs is configured (FR-08-086); the pickup district stays optional. */
    boolean canCreate(GhtkQuoteProperties quote) {
        return canRead(quote) && hasText(quote.getPickupAddress()) && hasText(quote.getPickupProvince())
            && hasText(quote.getPickupWard()) && hasText(pickupName) && hasText(pickupTel);
    }

    private static boolean hasText(String value) {
        return value != null && !value.isBlank();
    }
}
