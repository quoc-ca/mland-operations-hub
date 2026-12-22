package edu.fpt.sep490_g22.ppswbs_backend.features.readyringsales.service;

import com.fasterxml.jackson.databind.JsonNode;
import com.fasterxml.jackson.databind.ObjectMapper;
import com.sun.net.httpserver.HttpServer;
import org.junit.jupiter.api.AfterEach;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;

import java.io.IOException;
import java.math.BigDecimal;
import java.net.InetSocketAddress;
import java.nio.charset.StandardCharsets;
import java.util.ArrayList;
import java.util.List;
import java.util.Map;
import java.util.concurrent.ConcurrentHashMap;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;

/** T115: the GHTK order API as observed on staging on 2026-12-11, against a stub HTTP server. */
class RestClientGhtkShipmentGatewayTest {

    private final ObjectMapper mapper = new ObjectMapper();
    private final Map<String, int[]> codes = new ConcurrentHashMap<>();
    private final Map<String, String> bodies = new ConcurrentHashMap<>();
    private final Map<String, java.util.Deque<Object[]>> sequences = new ConcurrentHashMap<>();
    private final List<String> seen = new ArrayList<>();
    private final List<String> received = new ArrayList<>();
    private final Map<String, Long> delays = new ConcurrentHashMap<>();
    private HttpServer server;
    private RestClientGhtkShipmentGateway gateway;

    @BeforeEach
    void start() throws IOException {
        server = HttpServer.create(new InetSocketAddress("127.0.0.1", 0), 0);
        server.createContext("/", exchange -> {
            String key = exchange.getRequestMethod() + " " + exchange.getRequestURI().getRawPath();
            synchronized (seen) {
                seen.add(key + " token=" + exchange.getRequestHeaders().getFirst("Token")
                    + " source=" + exchange.getRequestHeaders().getFirst("X-Client-Source"));
                received.add(new String(exchange.getRequestBody().readAllBytes(), StandardCharsets.UTF_8));
            }
            if (delays.containsKey(key)) {
                try { Thread.sleep(delays.get(key)); } catch (InterruptedException interrupted) { Thread.currentThread().interrupt(); }
            }
            Object[] next = sequences.containsKey(key) && !sequences.get(key).isEmpty() ? sequences.get(key).poll() : null;
            int status = next != null ? (Integer) next[0] : codes.getOrDefault(key, new int[] {404})[0];
            byte[] out = (next != null ? (String) next[1] : bodies.getOrDefault(key, "")).getBytes(StandardCharsets.UTF_8);
            exchange.sendResponseHeaders(status, out.length == 0 ? -1 : out.length);
            if (out.length > 0) exchange.getResponseBody().write(out);
            exchange.close();
        });
        server.start();
        var quote = new GhtkQuoteProperties();
        quote.setBaseUrl("http://127.0.0.1:" + server.getAddress().getPort());
        quote.setToken("test-token");
        quote.setClientSource("S1");
        quote.setPickupAddress("83 Mã Mây");
        quote.setPickupProvince("Hà Nội");
        quote.setPickupWard("Phường Hàng Buồm");
        quote.setTimeoutSeconds(2);
        var shipment = new GhtkShipmentProperties();
        shipment.setPickupName("Mland");
        shipment.setPickupTel("0911222333");
        gateway = new RestClientGhtkShipmentGateway(quote, shipment, mapper);
    }

    @AfterEach
    void stop() {
        server.stop(0);
    }

    private void answer(String key, int code, String body) {
        codes.put(key, new int[] {code});
        bodies.put(key, body);
    }

    private static GhtkShipmentGateway.CreateRequest request() {
        return new GhtkShipmentGateway.CreateRequest("order-1-1", 2, BigDecimal.valueOf(1_200_000), "Khách", "0900000000",
            "12 Lý Thường Kiệt", "Phường Cửa Nam", null, "Hà Nội");
    }

    @Test
    void createsTheOrderWithTheApprovedFieldsAndReadsTheLabel() throws Exception {
        answer("POST /services/shipment/order/", 200, """
            {"success":true,"order":{"partner_id":"order-1-1","label":"S1.A1.100","fee":20000,"insurance_fee":10000,
             "estimated_pick_time":"Sáng 2026-12-11","estimated_deliver_time":"Chiều 2026-12-11","status_id":1}}""");

        var outcome = gateway.create(request());

        assertThat(outcome).isEqualTo(new GhtkShipmentGateway.Created("S1.A1.100", BigDecimal.valueOf(20000),
            "Sáng 2026-12-11", "Chiều 2026-12-11", 1));
        assertThat(seen.getFirst()).isEqualTo("POST /services/shipment/order/ token=test-token source=S1");
        JsonNode sent = mapper.readTree(received.getFirst());
        assertThat(sent.at("/products/0/name").asText()).isEqualTo("Nhẫn Mland");
        assertThat(sent.at("/products/0/weight").asDouble()).isEqualTo(0.05);
        assertThat(sent.at("/products/0/quantity").asInt()).isEqualTo(2);
        JsonNode order = sent.path("order");
        assertThat(order.path("id").asText()).isEqualTo("order-1-1");
        assertThat(order.path("pick_name").asText()).isEqualTo("Mland");
        assertThat(order.path("pick_ward").asText()).isEqualTo("Phường Hàng Buồm");
        assertThat(order.has("pick_district")).isFalse();
        assertThat(order.has("district")).isFalse();
        assertThat(order.path("hamlet").asText()).isEqualTo("Khác");
        assertThat(order.path("pick_money").asInt()).isZero();
        assertThat(order.path("is_freeship").asInt()).isEqualTo(1);
        assertThat(order.path("value").decimalValue()).isEqualByComparingTo("1200000");
        assertThat(order.path("transport").asText()).isEqualTo("road");
        assertThat(order.path("pick_option").asText()).isEqualTo("cod");
        assertThat(order.path("tags").toString()).isEqualTo("[2,10]");
    }

    /** VN-2026-V2 stored a few names with separate tone marks (NFD); GHTK only matches the composed (NFC) form. */
    @Test
    void namesAreSentInComposedUnicode() throws Exception {
        answer("POST /services/shipment/order/", 200, """
            {"success":true,"order":{"partner_id":"order-1-1","label":"S1.A1.100","fee":20000,"status_id":1}}""");
        String decomposed = java.text.Normalizer.normalize("Xã Đan Phượng", java.text.Normalizer.Form.NFD);
        var request = new GhtkShipmentGateway.CreateRequest("order-1-1", 1, BigDecimal.valueOf(500_000), "Khách", "0900000000",
            "12 Lý Thường Kiệt", decomposed, null, "Hà Nội");

        gateway.create(request);

        JsonNode order = mapper.readTree(received.getFirst()).path("order");
        assertThat(order.path("ward").asText()).isEqualTo("Xã Đan Phượng")
            .isEqualTo(java.text.Normalizer.normalize(decomposed, java.text.Normalizer.Form.NFC));
        assertThat(java.text.Normalizer.isNormalized(order.path("ward").asText(), java.text.Normalizer.Form.NFC)).isTrue();
    }

    @Test
    void aRepeatedPartnerIdAdoptsTheExistingOrder() {
        answer("POST /services/shipment/order/", 422, """
            {"success":false,"message":"Quý khách đã dùng mã order-1-1 cho 1 đơn hàng khác","error":{"code":"ORDER_ID_EXIST",
             "partner_id":"order-1-1","ghtk_label":"S1.A1.100","status":1}}""");
        assertThat(gateway.create(request())).isEqualTo(new GhtkShipmentGateway.AlreadyExists("S1.A1.100"));
    }

    @Test
    void anExistingOrderOfAnotherPartnerIdIsARefusalNotAnAdoption() {
        answer("POST /services/shipment/order/", 422, """
            {"success":false,"message":"Đã dùng mã","error":{"code":"ORDER_ID_EXIST","partner_id":"other-1","ghtk_label":"S1.A1.9"}}""");
        assertThat(gateway.create(request())).isEqualTo(new GhtkShipmentGateway.Refused("Đã dùng mã"));
    }

    /** Session 2026-11-14 rule on creation: GHTK rejects an old district next to a post-merger ward; retry two-level once. */
    @Test
    void anUnmatchedDistrictIsSentOnceMoreWithTheTwoLevelAddress() throws Exception {
        var request = new GhtkShipmentGateway.CreateRequest("order-1-1", 1, BigDecimal.valueOf(500_000), "Khách", "0900000000",
            "12 Lý Thường Kiệt", "Phường Cửa Nam", "Quận Hoàn Kiếm", "Hà Nội");
        sequences.put("POST /services/shipment/order/", new java.util.ArrayDeque<>(List.of(
            new Object[] {422, """
                {"success":false,"message":"Địa chỉ lấy hàng: quận/ huyện Quận Hoàn Kiếm không hợp lệ."}"""},
            new Object[] {200, """
                {"success":true,"order":{"partner_id":"order-1-1","label":"S1.A1.101","fee":10000,"status_id":1}}"""})));

        var outcome = gateway.create(request);

        assertThat(outcome).isInstanceOf(GhtkShipmentGateway.Created.class);
        assertThat(received).hasSize(2);
        assertThat(mapper.readTree(received.get(0)).at("/order/district").asText()).isEqualTo("Quận Hoàn Kiếm");
        assertThat(mapper.readTree(received.get(1)).path("order").has("district")).isFalse();
        assertThat(mapper.readTree(received.get(1)).path("order").has("pick_district")).isFalse();
    }

    @Test
    void anotherRefusalIsNotRetried() {
        var request = new GhtkShipmentGateway.CreateRequest("order-1-1", 1, BigDecimal.valueOf(500_000), "Khách", "0900000000",
            "12 Lý Thường Kiệt", "Phường Cửa Nam", "Quận Hoàn Kiếm", "Hà Nội");
        answer("POST /services/shipment/order/", 422, """
            {"success":false,"message":"Số điện thoại không hợp lệ"}""");
        assertThat(gateway.create(request)).isEqualTo(new GhtkShipmentGateway.Refused("Số điện thoại không hợp lệ"));
        assertThat(received).hasSize(1);
    }

    @Test
    void aRefusalKeepsGhtksMessage() {
        answer("POST /services/shipment/order/", 422, """
            {"success":false,"message":"Đơn hàng thiếu thông tin địa chỉ (Đường hoặc Phường).","error_code":"30311"}""");
        assertThat(gateway.create(request()))
            .isEqualTo(new GhtkShipmentGateway.Refused("Đơn hàng thiếu thông tin địa chỉ (Đường hoặc Phường)."));
    }

    @Test
    void aServerErrorOrAnUnreadableAnswerLeavesTheOutcomeUnknown() {
        answer("POST /services/shipment/order/", 502, "Bad gateway");
        assertThat(gateway.create(request())).isInstanceOf(GhtkShipmentGateway.Unknown.class);
        answer("POST /services/shipment/order/", 200, "<html>");
        assertThat(gateway.create(request())).isInstanceOf(GhtkShipmentGateway.Unknown.class);
    }

    @Test
    void noAnswerAtAllIsUnknown() {
        server.stop(0);
        assertThat(gateway.create(request())).isInstanceOf(GhtkShipmentGateway.Unknown.class);
    }

    @Test
    void aRefusedTokenIsUnavailableWithoutTheToken() {
        answer("POST /services/shipment/order/", 403, """
            {"success":false,"message":"Yêu cầu không được phép","error_code":"10106"}""");
        assertThatThrownBy(() -> gateway.create(request())).isInstanceOf(RetailIntegrationUnavailableException.class)
            .hasMessageNotContaining("test-token");
    }

    @Test
    void readsTheStatusByLabelOrPartnerIdInVietnamTime() {
        String order = """
            {"success":true,"order":{"label_id":"S1.A1.100","partner_id":"order-1-1","status":3,"modified":"2026-12-11 09:33:18"}}""";
        answer("GET /services/shipment/v2/S1.A1.100", 200, order);
        answer("GET /services/shipment/v2/partner_id:order-1-1", 200, order);

        var byLabel = gateway.findByLabel("S1.A1.100").orElseThrow();
        assertThat(byLabel.statusCode()).isEqualTo(3);
        assertThat(byLabel.modifiedAt()).hasToString("2026-12-11T02:33:18Z");
        assertThat(gateway.findByPartnerOrderId("order-1-1")).contains(byLabel);
    }

    /** An order adopted after an unknown creation keeps GHTK's fee and dates (2026-12-11 staging run). */
    @Test
    void readsTheFeeAndTheDatesOfAnOrder() {
        answer("GET /services/shipment/v2/S1.A1.100", 200, """
            {"success":true,"order":{"label_id":"S1.A1.100","partner_id":"order-1-1","status":1,"modified":"2026-12-11 22:18:08",
             "ship_money":"10000","pick_date":"2026-12-12","deliver_date":"2026-12-14"}}""");

        var status = gateway.findByLabel("S1.A1.100").orElseThrow();
        assertThat(status.fee()).isEqualByComparingTo("10000");
        assertThat(status.estimatedPick()).isEqualTo("12/12/2026");
        assertThat(status.estimatedDelivery()).isEqualTo("14/12/2026");
        assertThat(RestClientGhtkShipmentGateway.date("Chiều thứ 2")).isEqualTo("Chiều thứ 2");
    }

    /** Creation waits longer than a read: GHTK staging took more than 5 seconds on 2026-12-11. */
    @Test
    void creationWaitsLongerThanARead() {
        delays.put("POST /services/shipment/order/", 3_000L);
        answer("POST /services/shipment/order/", 200, """
            {"success":true,"order":{"partner_id":"order-1-1","label":"S1.A1.100","fee":10000,"status_id":1}}""");

        assertThat(gateway.create(request())).isInstanceOf(GhtkShipmentGateway.Created.class);

        delays.put("GET /services/shipment/v2/S1.A1.100", 3_000L);
        answer("GET /services/shipment/v2/S1.A1.100", 200, "{}");
        assertThatThrownBy(() -> gateway.findByLabel("S1.A1.100")).isInstanceOf(RetailIntegrationUnavailableException.class);
    }

    /** Orders on their own GHTK account (staging) next to production fee quotes; both URL and token are needed. */
    @Test
    void ordersUseTheirOwnAccountOnlyWhenBothItsUrlAndTokenAreSet() {
        var quote = new GhtkQuoteProperties();
        quote.setBaseUrl("http://127.0.0.1:1"); // the fee account must not be called
        quote.setToken("production-fee-token");
        quote.setClientSource("SPROD");
        quote.setPickupAddress("83 Mã Mây");
        quote.setPickupProvince("Hà Nội");
        quote.setPickupWard("Phường Hoàn Kiếm");
        quote.setTimeoutSeconds(2);
        var orders = new GhtkShipmentProperties();
        orders.setPickupName("Mland");
        orders.setPickupTel("0911222333");
        orders.setBaseUrl("http://127.0.0.1:" + server.getAddress().getPort() + "/");
        orders.setToken("staging-order-token");
        orders.setClientSource("S23174273");
        answer("GET /services/shipment/v2/S1.A1.100", 200, """
            {"success":true,"order":{"label_id":"S1.A1.100","status":1}}""");

        assertThat(new RestClientGhtkShipmentGateway(quote, orders, mapper).findByLabel("S1.A1.100")).isPresent();
        assertThat(seen.getLast()).isEqualTo("GET /services/shipment/v2/S1.A1.100 token=staging-order-token source=S23174273");
        assertThat(orders.canCreate(quote)).isTrue();

        orders.setBaseUrl(" "); // a token alone never goes to the fee account's host: everything falls back
        assertThat(orders.effectiveToken(quote)).isEqualTo("production-fee-token");
        assertThat(orders.effectiveBaseUrl(quote)).isEqualTo("http://127.0.0.1:1");
        assertThat(orders.effectiveClientSource(quote)).isEqualTo("SPROD");

        quote.setToken(null);
        assertThat(orders.canRead(quote)).isFalse();
        assertThat(orders.canCreate(quote)).isFalse();
    }

    @Test
    void anUnknownOrderIsEmptyAndAnOutageThrows() {
        answer("GET /services/shipment/v2/partner_id:order-9-1", 200, """
            {"success":false,"message":"Không tìm thấy đơn hàng"}""");
        assertThat(gateway.findByPartnerOrderId("order-9-1")).isEmpty();
        answer("GET /services/shipment/v2/S1.A1.100", 500, "");
        assertThatThrownBy(() -> gateway.findByLabel("S1.A1.100")).isInstanceOf(RetailIntegrationUnavailableException.class);
    }

    @Test
    void cancelsByLabelAndIgnoresGhtksUnreliableAnswer() {
        answer("POST /services/shipment/cancel/S1.A1.100", 200, """
            {"success":false,"message":""}""");
        gateway.cancel("S1.A1.100");
        assertThat(seen).anyMatch(line -> line.startsWith("POST /services/shipment/cancel/S1.A1.100"));
        answer("POST /services/shipment/cancel/S1.A1.100", 401, "");
        assertThatThrownBy(() -> gateway.cancel("S1.A1.100")).isInstanceOf(RetailIntegrationUnavailableException.class);
    }
}
