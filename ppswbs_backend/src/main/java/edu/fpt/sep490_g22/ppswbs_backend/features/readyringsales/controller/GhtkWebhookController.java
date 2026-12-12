package edu.fpt.sep490_g22.ppswbs_backend.features.readyringsales.controller;

import com.fasterxml.jackson.databind.JsonNode;
import com.fasterxml.jackson.databind.ObjectMapper;
import edu.fpt.sep490_g22.ppswbs_backend.features.readyringsales.service.GhtkShipmentProperties;
import edu.fpt.sep490_g22.ppswbs_backend.features.readyringsales.service.GhtkShipmentService;
import jakarta.servlet.http.HttpServletRequest;
import lombok.RequiredArgsConstructor;
import lombok.extern.slf4j.Slf4j;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.RestController;

import java.io.IOException;
import java.nio.charset.StandardCharsets;
import java.security.MessageDigest;

/**
 * GHTK webhook (FR-08-083). GHTK signs nothing, so the URL carries a server secret in {@code hash}; without it the
 * answer is 401 and nothing is read. With it the answer is always 200 (GHTK retries only once), and the status applied
 * is read back from GHTK. Form fields (GHTK's default) and JSON (staging option) are both accepted; nothing of the body
 * is stored or logged.
 */
@RestController
@RequestMapping("/api/v1/integrations/ghtk/shipment-updates")
@RequiredArgsConstructor
@Slf4j
class GhtkWebhookController {
    private final GhtkShipmentService ghtk;
    private final GhtkShipmentProperties properties;
    private final ObjectMapper objectMapper;

    @PostMapping
    ResponseEntity<Void> receive(@RequestParam(name = "hash", required = false) String hash, HttpServletRequest request) {
        if (!secretMatches(hash)) return ResponseEntity.status(401).build();
        try {
            Fields fields = fields(request);
            ghtk.onWebhook(fields.label(), fields.partnerOrderId(), fields.statusId(), fields.reasonCode());
        } catch (RuntimeException | IOException exception) {
            log.warn("GHTK webhook left to the status job ({})", exception.getClass().getSimpleName());
        }
        return ResponseEntity.ok().build();
    }

    private boolean secretMatches(String hash) {
        String secret = properties.getWebhookSecret();
        if (secret == null || secret.isBlank() || hash == null) return false;
        return MessageDigest.isEqual(secret.getBytes(StandardCharsets.UTF_8), hash.getBytes(StandardCharsets.UTF_8));
    }

    private Fields fields(HttpServletRequest request) throws IOException {
        String type = request.getContentType();
        if (type != null && type.toLowerCase().startsWith("application/json")) {
            JsonNode body = objectMapper.readTree(request.getInputStream());
            return new Fields(text(body, "label_id"), text(body, "partner_id"),
                body.path("status_id").canConvertToInt() ? body.path("status_id").asInt() : number(text(body, "status_id")),
                text(body, "reason_code"));
        }
        return new Fields(request.getParameter("label_id"), request.getParameter("partner_id"),
            number(request.getParameter("status_id")), request.getParameter("reason_code"));
    }

    private static String text(JsonNode node, String field) {
        JsonNode value = node == null ? null : node.get(field);
        return value == null || value.isNull() ? null : value.asText();
    }

    private static Integer number(String value) {
        try {
            return value == null ? null : Integer.valueOf(value.trim());
        } catch (NumberFormatException exception) {
            return null;
        }
    }

    private record Fields(String label, String partnerOrderId, Integer statusId, String reasonCode) { }
}
