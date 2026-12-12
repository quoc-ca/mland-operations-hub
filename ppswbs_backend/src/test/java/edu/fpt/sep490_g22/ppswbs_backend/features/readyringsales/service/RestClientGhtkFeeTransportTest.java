package edu.fpt.sep490_g22.ppswbs_backend.features.readyringsales.service;

import com.fasterxml.jackson.databind.ObjectMapper;
import com.sun.net.httpserver.HttpServer;
import org.junit.jupiter.api.Test;

import java.math.BigDecimal;
import java.net.InetSocketAddress;
import java.net.URLDecoder;
import java.nio.charset.StandardCharsets;
import java.util.concurrent.atomic.AtomicReference;

import static org.assertj.core.api.Assertions.assertThat;

class RestClientGhtkFeeTransportTest {
    @Test
    void sendsUnicodeAddressOnceEncodedAndReadsTotalFeeWithoutCreatingShipment() throws Exception {
        HttpServer server = HttpServer.create(new InetSocketAddress("127.0.0.1", 0), 0);
        AtomicReference<String> path = new AtomicReference<>();
        AtomicReference<String> query = new AtomicReference<>();
        server.createContext("/services/shipment/fee", exchange -> {
            path.set(exchange.getRequestURI().getPath());
            query.set(URLDecoder.decode(exchange.getRequestURI().getRawQuery(), StandardCharsets.UTF_8));
            byte[] body = "{\"success\":true,\"fee\":{\"fee\":30450,\"delivery\":true}}".getBytes(StandardCharsets.UTF_8);
            exchange.getResponseHeaders().add("Content-Type", "application/json");
            exchange.sendResponseHeaders(200, body.length);
            try (var out = exchange.getResponseBody()) { out.write(body); }
        });
        server.start();
        try {
            var properties = new GhtkQuoteProperties();
            properties.setBaseUrl("http://127.0.0.1:" + server.getAddress().getPort());
            properties.setToken("test-only");
            var transport = new RestClientGhtkFeeTransport(properties, new ObjectMapper());
            var result = transport.quote(new GhtkFeeTransport.FeeRequest("83 Mã Mây", "Hà Nội", "Hoàn Kiếm", "Hoàn Kiếm",
                "Số 3 Đồi Xuân", "Hà Nội", "Thạch Thất", "Hạ Bằng", 50, BigDecimal.valueOf(1250000)));
            assertThat(path.get()).isEqualTo("/services/shipment/fee");
            assertThat(query.get()).contains("pick_address=83 Mã Mây", "address=Số 3 Đồi Xuân", "weight=50");
            assertThat(result.success()).isTrue();
            assertThat(result.deliveryAvailable()).isTrue();
            assertThat(result.charge()).isEqualByComparingTo("30450");
        } finally {
            server.stop(0);
        }
    }

    @Test
    void ignoresTheRetiredDeliveryFlagWhenGhtkReturnsAFee() throws Exception {
        // GHTK support (2026-12-10): "delivery" is no longer used; staging answers false with a real fee.
        HttpServer server = HttpServer.create(new InetSocketAddress("127.0.0.1", 0), 0);
        server.createContext("/services/shipment/fee", exchange -> {
            byte[] body = "{\"success\":true,\"fee\":{\"name\":\"local1\",\"fee\":20250,\"insurance_fee\":6250,\"delivery\":false}}"
                .getBytes(StandardCharsets.UTF_8);
            exchange.getResponseHeaders().add("Content-Type", "application/json");
            exchange.sendResponseHeaders(200, body.length);
            try (var out = exchange.getResponseBody()) { out.write(body); }
        });
        server.start();
        try {
            var properties = new GhtkQuoteProperties();
            properties.setBaseUrl("http://127.0.0.1:" + server.getAddress().getPort());
            properties.setToken("test-only");
            var result = new RestClientGhtkFeeTransport(properties, new ObjectMapper()).quote(new GhtkFeeTransport.FeeRequest(
                "83 Mã Mây", "Hà Nội", null, "Phường Hoàn Kiếm", "12 Lê Lợi", "Hà Nội", null, "Phường Cửa Nam", 50,
                BigDecimal.valueOf(1250000)));
            assertThat(result.success()).isTrue();
            assertThat(result.deliveryAvailable()).isTrue();
            assertThat(result.charge()).isEqualByComparingTo("20250");
        } finally {
            server.stop(0);
        }
    }

    @Test
    void stillRefusesWhenGhtkCannotCalculateTheFee() throws Exception {
        HttpServer server = HttpServer.create(new InetSocketAddress("127.0.0.1", 0), 0);
        server.createContext("/services/shipment/fee", exchange -> {
            byte[] body = "{\"success\":false,\"fee\":null,\"message\":\"\"}".getBytes(StandardCharsets.UTF_8);
            exchange.getResponseHeaders().add("Content-Type", "application/json");
            exchange.sendResponseHeaders(200, body.length);
            try (var out = exchange.getResponseBody()) { out.write(body); }
        });
        server.start();
        try {
            var properties = new GhtkQuoteProperties();
            properties.setBaseUrl("http://127.0.0.1:" + server.getAddress().getPort());
            properties.setToken("test-only");
            var result = new RestClientGhtkFeeTransport(properties, new ObjectMapper()).quote(new GhtkFeeTransport.FeeRequest(
                "83 Mã Mây", "Hà Nội", null, "Phường Hoàn Kiếm", "12 Lê Lợi", "Tỉnh XYZ", null, "Phường Bến Thành", 50,
                BigDecimal.valueOf(1250000)));
            assertThat(result.success()).isFalse();
            assertThat(result.deliveryAvailable()).isFalse();
            assertThat(result.charge()).isNull();
        } finally {
            server.stop(0);
        }
    }

    /** T058: a connection failure is reported without the request URL, whose query carries the recipient address. */
    @Test
    void anUnreachableGhtkIsReportedWithoutTheRecipientAddress() throws Exception {
        int closedPort;
        try (var socket = new java.net.ServerSocket(0)) { closedPort = socket.getLocalPort(); }
        var properties = new GhtkQuoteProperties();
        properties.setBaseUrl("http://127.0.0.1:" + closedPort);
        properties.setToken("test-only");
        properties.setTimeoutSeconds(2);
        var transport = new RestClientGhtkFeeTransport(properties, new ObjectMapper());

        org.assertj.core.api.Assertions.assertThatThrownBy(() -> transport.quote(new GhtkFeeTransport.FeeRequest(
                "83 Mã Mây", "Hà Nội", null, "Phường Hoàn Kiếm", "12 Lê Lợi", "Hồ Chí Minh", null, "Phường Bến Thành", 50,
                BigDecimal.valueOf(1250000))))
            .isInstanceOf(RetailIntegrationUnavailableException.class)
            .satisfies(error -> assertThat(error.getMessage()).doesNotContain("L%C3%AA", "Lê Lợi", "address="));
    }
}
