package edu.fpt.sep490_g22.ppswbs_backend.features.readyringsales.service;

import com.fasterxml.jackson.databind.JsonNode;
import com.fasterxml.jackson.databind.ObjectMapper;
import com.fasterxml.jackson.databind.node.ObjectNode;
import org.springframework.stereotype.Component;

import java.io.IOException;
import java.math.BigDecimal;
import java.net.URI;
import java.net.URLEncoder;
import java.net.http.HttpClient;
import java.net.http.HttpRequest;
import java.net.http.HttpResponse;
import java.nio.charset.StandardCharsets;
import java.time.Duration;
import java.time.Instant;
import java.time.LocalDateTime;
import java.time.ZoneId;
import java.time.format.DateTimeFormatter;
import java.util.Optional;

/**
 * GHTK order API over HTTPS (Session 2026-12-11). Behaviour checked on GHTK staging on 2026-12-11: a repeated partner
 * id answers 422 ORDER_ID_EXIST with the existing label; a refusal answers 422 with a readable message; a wrong token
 * answers 401, a token without the order permission 403. The token never appears in an error or a log.
 */
@Component
class RestClientGhtkShipmentGateway implements GhtkShipmentGateway {

    /** One product line per parcel with GHTK's minimum weight per ring (FR-08-040, FR-08-079). */
    static final String PRODUCT_NAME = "Nhẫn Mland";
    static final double RING_WEIGHT_KG = 0.05;
    /** Tag 2 "Giá trị cao/Đặc biệt", tag 10 "Cho xem hàng" (Session 2026-12-11). */
    static final int[] TAGS = {2, 10};
    private static final ZoneId GHTK_ZONE = ZoneId.of("Asia/Ho_Chi_Minh");
    private static final DateTimeFormatter GHTK_TIME = DateTimeFormatter.ofPattern("yyyy-MM-dd HH:mm:ss");

    private final GhtkQuoteProperties gateway;
    private final GhtkShipmentProperties shipment;
    private final ObjectMapper objectMapper;

    RestClientGhtkShipmentGateway(GhtkQuoteProperties gateway, GhtkShipmentProperties shipment, ObjectMapper objectMapper) {
        this.gateway = gateway;
        this.shipment = shipment;
        this.objectMapper = objectMapper;
    }

    /**
     * Session 2026-11-14 address rule, applied to creation: a district is optional; when GHTK does not match an old
     * district (staging 2026-12-11: "quận/ huyện ... không hợp lệ" next to a post-merger ward) the order is sent once
     * more with the two-level address. A refusal created nothing, so the same partner order id is safe.
     */
    @Override
    public CreateOutcome create(CreateRequest request) {
        CreateOutcome outcome = create(request, true);
        boolean hadDistrict = hasText(request.district()) || hasText(gateway.getPickupDistrict());
        if (hadDistrict && outcome instanceof Refused refused && mentionsDistrict(refused.message())) {
            return create(request, false);
        }
        return outcome;
    }

    private static boolean mentionsDistrict(String message) {
        String text = message == null ? "" : message.toLowerCase(java.util.Locale.ROOT);
        return text.contains("quận") || text.contains("huyện") || text.contains("district");
    }

    private CreateOutcome create(CreateRequest request, boolean withDistricts) {
        HttpResponse<String> response;
        try {
            response = send(post("/services/shipment/order/?ver=1.5", objectMapper.writeValueAsString(body(request, withDistricts))));
        } catch (IOException exception) {
            return new Unknown("GHTK did not answer: " + exception.getClass().getSimpleName());
        } catch (InterruptedException exception) {
            Thread.currentThread().interrupt();
            return new Unknown("Interrupted while waiting for GHTK");
        }
        int code = response.statusCode();
        if (code == 401 || code == 403) throw unavailable(code);
        if (code >= 500) return new Unknown("GHTK answered HTTP " + code);
        JsonNode root = read(response.body());
        if (root == null) return new Unknown("GHTK answered HTTP " + code + " without a readable body");
        JsonNode order = root.path("order");
        if (code / 100 == 2 && root.path("success").asBoolean(false) && hasText(order.path("label").asText(null))) {
            return new Created(order.path("label").asText(), order.path("fee").isNumber() ? order.path("fee").decimalValue() : null,
                text(order, "estimated_pick_time"), text(order, "estimated_deliver_time"),
                order.path("status_id").isNumber() ? order.path("status_id").asInt() : null);
        }
        JsonNode error = root.path("error");
        if ("ORDER_ID_EXIST".equals(error.path("code").asText(null)) && request.partnerOrderId().equals(error.path("partner_id").asText(null))
            && hasText(error.path("ghtk_label").asText(null))) {
            return new AlreadyExists(error.path("ghtk_label").asText());
        }
        if (code / 100 == 2 && root.path("success").asBoolean(false)) return new Unknown("GHTK answered success without a label");
        String message = root.path("message").asText("");
        return new Refused(message.isBlank() ? "GHTK từ chối tạo đơn." : message);
    }

    @Override
    public Optional<Status> findByLabel(String label) {
        return find("", label);
    }

    @Override
    public Optional<Status> findByPartnerOrderId(String partnerOrderId) {
        return find("partner_id:", partnerOrderId);
    }

    @Override
    public void cancel(String label) {
        HttpResponse<String> response = call(post("/services/shipment/cancel/" + segment(label), ""));
        if (response.statusCode() >= 300) throw unavailable(response.statusCode());
    }

    private Optional<Status> find(String prefix, String key) {
        HttpResponse<String> response = call(HttpRequest.newBuilder(uri("/services/shipment/v2/" + prefix + segment(key)))
            .timeout(timeout()).headers(headers()).GET().build());
        int code = response.statusCode();
        if (code == 404) return Optional.empty();
        if (code >= 300) throw unavailable(code);
        JsonNode root = read(response.body());
        if (root == null) throw new RetailIntegrationUnavailableException("GHTK returned an unreadable order status");
        JsonNode order = root.path("order");
        if (!root.path("success").asBoolean(false) || !order.path("status").canConvertToInt()) return Optional.empty();
        return Optional.of(new Status(text(order, "label_id"), text(order, "partner_id"), order.path("status").asInt(),
            time(text(order, "modified")), money(order.path("ship_money")), date(text(order, "pick_date")),
            date(text(order, "deliver_date"))));
    }

    ObjectNode body(CreateRequest request) {
        return body(request, true);
    }

    ObjectNode body(CreateRequest request, boolean withDistricts) {
        ObjectNode root = objectMapper.createObjectNode();
        ObjectNode product = root.putArray("products").addObject();
        product.put("name", PRODUCT_NAME);
        product.put("weight", RING_WEIGHT_KG);
        product.put("quantity", request.ringCount());
        ObjectNode order = root.putObject("order");
        order.put("id", request.partnerOrderId());
        order.put("pick_name", nfc(shipment.getPickupName()));
        order.put("pick_address", nfc(gateway.getPickupAddress()));
        order.put("pick_province", nfc(gateway.getPickupProvince()));
        if (withDistricts && hasText(gateway.getPickupDistrict())) order.put("pick_district", nfc(gateway.getPickupDistrict()));
        order.put("pick_ward", nfc(gateway.getPickupWard()));
        order.put("pick_tel", shipment.getPickupTel());
        order.put("name", nfc(request.recipientName()));
        order.put("tel", request.recipientPhone());
        order.put("address", nfc(request.address()));
        order.put("province", nfc(request.province()));
        if (withDistricts && hasText(request.district())) order.put("district", nfc(request.district()));
        order.put("ward", nfc(request.ward()));
        order.put("hamlet", "Khác");
        order.put("pick_money", 0);
        order.put("is_freeship", 1);
        order.put("value", request.declaredValue());
        order.put("transport", "road");
        order.put("pick_option", "cod");
        var tags = order.putArray("tags");
        for (int tag : TAGS) tags.add(tag);
        return root;
    }

    private HttpRequest post(String path, String json) {
        return HttpRequest.newBuilder(uri(path)).timeout(writeTimeout()).headers(headers())
            .header("Content-Type", "application/json").POST(HttpRequest.BodyPublishers.ofString(json, StandardCharsets.UTF_8))
            .build();
    }

    private HttpResponse<String> call(HttpRequest request) {
        try {
            return send(request);
        } catch (IOException exception) {
            throw new RetailIntegrationUnavailableException("GHTK is temporarily unavailable: " + exception.getClass().getSimpleName());
        } catch (InterruptedException exception) {
            Thread.currentThread().interrupt();
            throw new RetailIntegrationUnavailableException("Interrupted while waiting for GHTK");
        }
    }

    private HttpResponse<String> send(HttpRequest request) throws IOException, InterruptedException {
        HttpClient client = HttpClient.newBuilder().connectTimeout(timeout()).build();
        return client.send(request, HttpResponse.BodyHandlers.ofString(StandardCharsets.UTF_8));
    }

    private String[] headers() {
        String token = shipment.effectiveToken(gateway);
        String clientSource = shipment.effectiveClientSource(gateway);
        return hasText(clientSource)
            ? new String[] {"Token", token, "X-Client-Source", clientSource}
            : new String[] {"Token", token};
    }

    private URI uri(String path) {
        String configured = shipment.effectiveBaseUrl(gateway);
        String base = configured.endsWith("/") ? configured.substring(0, configured.length() - 1) : configured;
        return URI.create(base + path);
    }

    private Duration timeout() {
        return Duration.ofSeconds(Math.max(gateway.getTimeoutSeconds(), 1));
    }

    /** Create and cancel (FR-08-080): never shorter than the read timeout. */
    private Duration writeTimeout() {
        return Duration.ofSeconds(Math.max(shipment.getCreateTimeoutSeconds(), Math.max(gateway.getTimeoutSeconds(), 1)));
    }

    private JsonNode read(String body) {
        try {
            return body == null || body.isBlank() ? null : objectMapper.readTree(body);
        } catch (IOException exception) {
            return null;
        }
    }

    private static RetailIntegrationUnavailableException unavailable(int code) {
        return new RetailIntegrationUnavailableException(code == 401 || code == 403
            ? "GHTK refused the configured token (HTTP " + code + ")" : "GHTK answered HTTP " + code);
    }

    private static String segment(String value) {
        return URLEncoder.encode(value, StandardCharsets.UTF_8).replace("+", "%20");
    }

    private static java.math.BigDecimal money(JsonNode value) {
        if (value.isNumber()) return value.decimalValue();
        try {
            return value.isTextual() && !value.asText().isBlank() ? new java.math.BigDecimal(value.asText().trim()) : null;
        } catch (NumberFormatException exception) {
            return null;
        }
    }

    /** GHTK's pick_date and deliver_date (yyyy-MM-dd) shown as dd/MM/yyyy; anything else is kept as GHTK wrote it. */
    static String date(String value) {
        if (value == null || value.isBlank()) return null;
        try {
            return java.time.LocalDate.parse(value.trim().substring(0, Math.min(10, value.trim().length())))
                .format(DateTimeFormatter.ofPattern("dd/MM/yyyy"));
        } catch (RuntimeException exception) {
            return value.trim();
        }
    }

    private static String text(JsonNode node, String field) {
        JsonNode value = node.path(field);
        return value.isMissingNode() || value.isNull() ? null : value.asText();
    }

    private static Instant time(String value) {
        if (!hasText(value)) return null;
        try {
            return LocalDateTime.parse(value.trim(), GHTK_TIME).atZone(GHTK_ZONE).toInstant();
        } catch (RuntimeException exception) {
            return null;
        }
    }

    /**
     * Names in composed Unicode (NFC): a name stored with separate tone marks (NFD) looks the same but does not match
     * GHTK's address check (VN-2026-V2 had four such names, fixed by V233).
     */
    static String nfc(String value) {
        return value == null ? null : java.text.Normalizer.normalize(value, java.text.Normalizer.Form.NFC);
    }

    private static boolean hasText(String value) {
        return value != null && !value.isBlank();
    }
}
