package edu.fpt.sep490_g22.ppswbs_backend.features.readyringsales.service;

import com.fasterxml.jackson.databind.ObjectMapper;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.condition.EnabledIfEnvironmentVariable;

import java.io.IOException;
import java.math.BigDecimal;
import java.nio.charset.StandardCharsets;
import java.nio.file.Files;
import java.nio.file.Path;
import java.util.HashMap;
import java.util.Map;
import java.util.UUID;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assumptions.assumeThat;

/**
 * T122: the real gateway against GHTK staging, run by hand only ({@code GHTK_STAGING_SMOKE=true}) with the GHTK_*
 * values of {@code .env}. It refuses any base URL that is not staging, creates one test order, reads it by label and by
 * partner id, checks the repeated partner id, and always cancels it. The token is never printed.
 */
@EnabledIfEnvironmentVariable(named = "GHTK_STAGING_SMOKE", matches = "true")
class GhtkStagingSmokeTest {

    @Test
    void createsReadsAndCancelsATestOrderOnStaging() throws Exception {
        Map<String, String> env = dotEnv();
        var connection = new GhtkQuoteProperties();
        // The order account when set (GHTK_SHIPMENT_*), as the application does; else the quote account.
        boolean own = hasText(env.get("GHTK_SHIPMENT_BASE_URL")) && hasText(env.get("GHTK_SHIPMENT_TOKEN"));
        connection.setBaseUrl(env.get(own ? "GHTK_SHIPMENT_BASE_URL" : "GHTK_BASE_URL"));
        connection.setToken(env.get(own ? "GHTK_SHIPMENT_TOKEN" : "GHTK_TOKEN"));
        connection.setClientSource(env.get(own ? "GHTK_SHIPMENT_CLIENT_SOURCE" : "GHTK_CLIENT_SOURCE"));
        connection.setPickupAddress(env.getOrDefault("GHTK_PICKUP_ADDRESS", "83 Mã Mây"));
        connection.setPickupProvince(env.getOrDefault("GHTK_PICKUP_PROVINCE", "Hà Nội"));
        connection.setPickupDistrict(env.get("GHTK_PICKUP_DISTRICT"));
        connection.setPickupWard(env.getOrDefault("GHTK_PICKUP_WARD", "Phường Hàng Buồm"));
        connection.setTimeoutSeconds(10);
        assumeThat(connection.getBaseUrl()).as("staging only").contains("staging");
        var shipment = new GhtkShipmentProperties();
        shipment.setPickupName(env.getOrDefault("GHTK_PICKUP_NAME", "Mland test"));
        shipment.setPickupTel(env.getOrDefault("GHTK_PICKUP_TEL", "0911222333"));
        var gateway = new RestClientGhtkShipmentGateway(connection, shipment, new ObjectMapper());
        String partnerId = UUID.randomUUID() + "-1";
        var request = new GhtkShipmentGateway.CreateRequest(partnerId, 1, BigDecimal.valueOf(500_000), "Khách Test",
            "0911222334", "12 Lý Thường Kiệt", "Phường Cửa Nam", null, "Hà Nội");

        var outcome = gateway.create(request);
        assertThat(outcome).as("create").isInstanceOf(GhtkShipmentGateway.Created.class);
        String label = ((GhtkShipmentGateway.Created) outcome).label();
        try {
            var byLabel = gateway.findByLabel(label).orElseThrow();
            assertThat(byLabel.partnerOrderId()).isEqualTo(partnerId);
            assertThat(byLabel.statusCode()).isIn(1, 2, 12);
            assertThat(gateway.findByPartnerOrderId(partnerId).orElseThrow().label()).isEqualTo(label);
            assertThat(gateway.create(request)).isEqualTo(new GhtkShipmentGateway.AlreadyExists(label));
            System.out.println("GHTK staging smoke: created " + label + " status " + byLabel.statusCode());
        } finally {
            gateway.cancel(label);
        }
        int status = Integer.MIN_VALUE;
        for (int attempt = 0; attempt < 5 && status != -1; attempt++) {
            if (attempt > 0) Thread.sleep(1_000);
            status = gateway.findByLabel(label).orElseThrow().statusCode();
        }
        assertThat(status).as("cancelled").isEqualTo(-1);
        System.out.println("GHTK staging smoke: cancelled " + label);
    }

    private static Map<String, String> dotEnv() throws IOException {
        Map<String, String> values = new HashMap<>();
        for (String line : Files.readAllLines(Path.of(".env"), StandardCharsets.UTF_8)) {
            int at = line.indexOf('=');
            if (line.isBlank() || line.strip().startsWith("#") || at < 0) continue;
            String value = line.substring(at + 1).strip();
            if (value.length() >= 2 && (value.startsWith("\"") && value.endsWith("\"") || value.startsWith("'") && value.endsWith("'"))) {
                value = value.substring(1, value.length() - 1);
            }
            if (!value.isEmpty()) values.put(line.substring(0, at).strip(), value);
        }
        return values;
    }

    private static boolean hasText(String value) {
        return value != null && !value.isBlank();
    }
}
