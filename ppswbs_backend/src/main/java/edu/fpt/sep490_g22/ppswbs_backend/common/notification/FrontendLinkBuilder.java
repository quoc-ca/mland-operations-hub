package edu.fpt.sep490_g22.ppswbs_backend.common.notification;

import org.springframework.web.util.UriUtils;

import java.net.URI;
import java.nio.charset.StandardCharsets;
import java.util.Optional;

/**
 * Technical helper to build validated absolute frontend links with encoded path segments.
 */
public final class FrontendLinkBuilder {

    private FrontendLinkBuilder() {
    }

    /**
     * Builds {@code <baseUrl><pathPrefix><encodedIdentifier>} when {@code baseUrl} is a valid HTTP/HTTPS origin
     * and {@code identifier} is non-blank; otherwise returns empty so callers can omit the URL placeholder.
     */
    public static Optional<String> buildUrl(String baseUrl, String pathPrefix, String identifier) {
        if (baseUrl == null || baseUrl.isBlank() || identifier == null || identifier.isBlank()) {
            return Optional.empty();
        }
        String trimmedBase = baseUrl.trim();
        while (trimmedBase.endsWith("/")) {
            trimmedBase = trimmedBase.substring(0, trimmedBase.length() - 1);
        }
        URI uri;
        try {
            uri = URI.create(trimmedBase);
        } catch (IllegalArgumentException ex) {
            return Optional.empty();
        }
        String scheme = uri.getScheme();
        if (scheme == null || (!"http".equalsIgnoreCase(scheme) && !"https".equalsIgnoreCase(scheme))) {
            return Optional.empty();
        }
        if (uri.getHost() == null || uri.getHost().isBlank()) {
            return Optional.empty();
        }
        String normalizedPrefix = (pathPrefix == null || pathPrefix.isBlank()) ? "/" : pathPrefix;
        if (!normalizedPrefix.startsWith("/")) {
            normalizedPrefix = "/" + normalizedPrefix;
        }
        if (!normalizedPrefix.endsWith("/")) {
            normalizedPrefix = normalizedPrefix + "/";
        }
        String encodedId = UriUtils.encodePathSegment(identifier.trim(), StandardCharsets.UTF_8);
        return Optional.of(trimmedBase + normalizedPrefix + encodedId);
    }
}
