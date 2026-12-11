package edu.fpt.sep490_g22.ppswbs_backend.designreview.infrastructure;

import com.cloudinary.Cloudinary;
import com.cloudinary.utils.ObjectUtils;
import edu.fpt.sep490_g22.ppswbs_backend.designreview.application.DesignReviewException;
import edu.fpt.sep490_g22.ppswbs_backend.designreview.domain.ReferenceImageStoragePort;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;

import java.io.InputStream;
import java.net.URI;
import java.net.http.HttpClient;
import java.net.http.HttpRequest;
import java.net.http.HttpResponse;
import java.security.MessageDigest;
import java.security.NoSuchAlgorithmException;
import java.time.Duration;
import java.util.HexFormat;
import java.util.Map;
import java.util.Objects;
import java.util.UUID;

/**
 * Cloudinary implementation of {@link ReferenceImageStoragePort} following the 002/003.3 pattern:
 * server-side upload as {@code type=authenticated}, UUID {@code public_id} ({@code <folder>/<uuid>}),
 * {@code overwrite=false}, MD5 {@code etag} verification, and backend-only signed URL reads.
 * Fails closed with {@code 503 IMAGE_STORAGE_UNAVAILABLE} when unconfigured or on any provider failure.
 */
public class CloudinaryReferenceImageStorageAdapter implements ReferenceImageStoragePort {

    private static final Logger log = LoggerFactory.getLogger(CloudinaryReferenceImageStorageAdapter.class);
    private static final String RESOURCE_TYPE = "image";
    private static final String DELIVERY_TYPE = "authenticated";
    private static final Duration READ_TIMEOUT = Duration.ofSeconds(30);

    private final Cloudinary cloudinary;
    private final HttpClient httpClient;
    private final String folder;

    public CloudinaryReferenceImageStorageAdapter(Cloudinary cloudinary, HttpClient httpClient, String folder) {
        this.cloudinary = cloudinary;
        this.httpClient = Objects.requireNonNull(httpClient, "httpClient");
        this.folder = trimSlashes(Objects.requireNonNull(folder, "folder"));
    }

    @Override
    @SuppressWarnings("unchecked")
    public StoredImageObject store(String designRequestId, String contentType, byte[] data) {
        Cloudinary client = requireConfigured();
        String storageKey = folder + "/" + UUID.randomUUID();
        Map<String, Object> result;
        try {
            result = client.uploader().upload(data, ObjectUtils.asMap(
                    "public_id", storageKey,
                    "resource_type", RESOURCE_TYPE,
                    "type", DELIVERY_TYPE,
                    "overwrite", false,
                    "unique_filename", false,
                    "use_filename", false));
        } catch (Exception e) {
            throw unavailable("upload", e);
        }
        if (!storageKey.equals(result.get("public_id"))
                || !DELIVERY_TYPE.equals(result.get("type"))
                || !RESOURCE_TYPE.equals(result.get("resource_type"))) {
            throw unavailable("upload returned an unexpected object", null);
        }
        if (!String.valueOf(result.get("etag")).equalsIgnoreCase(md5Hex(data))) {
            throw unavailable("upload content could not be verified", null);
        }
        Object assetId = result.get("asset_id");
        Object version = result.get("version");
        Object format = result.get("format");
        if (assetId == null || version == null || format == null) {
            throw unavailable("upload metadata is incomplete", null);
        }
        return new StoredImageObject(
                storageKey,
                PROVIDER_CLOUDINARY,
                assetId.toString(),
                version.toString(),
                format.toString()
        );
    }

    @Override
    public byte[] load(StoredImageObject object) {
        if (object == null || object.storageKey() == null || object.storageKey().isBlank()) {
            return null;
        }
        Cloudinary client = requireConfigured();
        var urlBuilder = client.url()
                .resourceType(RESOURCE_TYPE)
                .type(DELIVERY_TYPE)
                .signed(true)
                .secure(true);
        if (object.version() != null && !object.version().isBlank()) {
            urlBuilder.version(object.version());
        }
        if (object.format() != null && !object.format().isBlank()) {
            urlBuilder.format(object.format());
        }
        String signedUrl = urlBuilder.generate(object.storageKey());
        HttpRequest request = HttpRequest.newBuilder(URI.create(signedUrl))
                .timeout(READ_TIMEOUT)
                .GET()
                .build();
        HttpResponse<InputStream> response;
        try {
            response = httpClient.send(request, HttpResponse.BodyHandlers.ofInputStream());
        } catch (InterruptedException e) {
            Thread.currentThread().interrupt();
            throw unavailable("load", e);
        } catch (Exception e) {
            throw unavailable("load", e);
        }
        int status = response.statusCode();
        try (InputStream body = response.body()) {
            if (status == 200) {
                return body.readAllBytes();
            }
            if (status == 404) {
                return null;
            }
        } catch (Exception e) {
            throw unavailable("load stream read", e);
        }
        throw unavailable("load returned HTTP " + status, null);
    }

    @Override
    public boolean deleteIfExists(StoredImageObject object) {
        if (object == null || object.storageKey() == null || object.storageKey().isBlank()) {
            return false;
        }
        Cloudinary client = requireConfigured();
        Map<?, ?> result;
        try {
            result = client.uploader().destroy(object.storageKey(), ObjectUtils.asMap(
                    "resource_type", RESOURCE_TYPE,
                    "type", DELIVERY_TYPE,
                    "invalidate", true));
        } catch (Exception e) {
            throw unavailable("destroy", e);
        }
        Object outcome = result.get("result");
        if ("ok".equals(outcome)) {
            return true;
        }
        if ("not found".equals(outcome)) {
            return false;
        }
        throw unavailable("destroy returned an unexpected result", null);
    }

    private Cloudinary requireConfigured() {
        if (cloudinary == null) {
            throw DesignReviewException.serviceUnavailable(
                    "IMAGE_STORAGE_UNAVAILABLE",
                    "Dịch vụ lưu trữ hình ảnh hiện không khả dụng.");
        }
        return cloudinary;
    }

    private static DesignReviewException unavailable(String operation, Exception cause) {
        log.warn("Design review image storage unavailable during {}{}", operation,
                cause == null ? "" : " (" + cause.getClass().getSimpleName() + ")");
        return DesignReviewException.serviceUnavailable(
                "IMAGE_STORAGE_UNAVAILABLE",
                "Dịch vụ lưu trữ hình ảnh hiện không khả dụng.");
    }

    private static String md5Hex(byte[] bytes) {
        try {
            return HexFormat.of().formatHex(MessageDigest.getInstance("MD5").digest(bytes));
        } catch (NoSuchAlgorithmException e) {
            throw new IllegalStateException("MD5 is not available", e);
        }
    }

    private static String trimSlashes(String value) {
        String trimmed = value.strip();
        while (trimmed.startsWith("/")) {
            trimmed = trimmed.substring(1);
        }
        while (trimmed.endsWith("/")) {
            trimmed = trimmed.substring(0, trimmed.length() - 1);
        }
        return trimmed;
    }
}
