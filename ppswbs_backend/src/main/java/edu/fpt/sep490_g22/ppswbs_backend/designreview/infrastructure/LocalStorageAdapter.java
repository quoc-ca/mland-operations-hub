package edu.fpt.sep490_g22.ppswbs_backend.designreview.infrastructure;

import edu.fpt.sep490_g22.ppswbs_backend.designreview.application.DesignReviewException;
import edu.fpt.sep490_g22.ppswbs_backend.designreview.domain.ReferenceImageStoragePort;
import lombok.extern.slf4j.Slf4j;

import java.io.IOException;
import java.nio.file.Files;
import java.nio.file.Path;
import java.util.Objects;
import java.util.UUID;

/**
 * Local-disk implementation of {@link ReferenceImageStoragePort} for explicit dev/test mode
 * ({@code app.design-review.image-storage=local}). Persists UUID-keyed files under {@code localDir}
 * using {@link Files} with path-traversal canonicalization.
 */
@Slf4j
public class LocalStorageAdapter implements ReferenceImageStoragePort {

    private final Path rootDir;

    public LocalStorageAdapter(Path rootDir) {
        this.rootDir = Objects.requireNonNull(rootDir, "rootDir").toAbsolutePath().normalize();
    }

    @Override
    public StoredImageObject store(String designRequestId, String contentType, byte[] data) {
        String ext = extensionFor(contentType);
        String key = UUID.randomUUID() + ext;
        Path target = resolveSafe(key);
        try {
            Files.createDirectories(rootDir);
            Files.write(target, data);
            log.info("Stored reference image on local disk: key={}, size={} bytes", key, data.length);
            return new StoredImageObject(key, PROVIDER_LOCAL_DISK, null, null, ext.startsWith(".") ? ext.substring(1) : null);
        } catch (IOException e) {
            log.warn("Failed to write reference image to local disk: {}", e.getMessage());
            throw DesignReviewException.serviceUnavailable(
                    "IMAGE_STORAGE_UNAVAILABLE",
                    "Không thể lưu hình ảnh lên hệ thống lưu trữ cục bộ.");
        }
    }

    @Override
    public byte[] load(StoredImageObject object) {
        if (object == null || object.storageKey() == null || object.storageKey().isBlank()) {
            return null;
        }
        Path target = resolveSafeOrNull(object.storageKey());
        if (target == null || !Files.isRegularFile(target)) {
            return null;
        }
        try {
            return Files.readAllBytes(target);
        } catch (IOException e) {
            log.warn("Failed to read reference image from local disk: key={}, err={}", object.storageKey(), e.getMessage());
            return null;
        }
    }

    @Override
    public boolean deleteIfExists(StoredImageObject object) {
        if (object == null || object.storageKey() == null || object.storageKey().isBlank()) {
            return false;
        }
        Path target = resolveSafeOrNull(object.storageKey());
        if (target == null) {
            return false;
        }
        try {
            boolean deleted = Files.deleteIfExists(target);
            log.info("Deleted local-disk reference image: key={}, deleted={}", object.storageKey(), deleted);
            return deleted;
        } catch (IOException e) {
            log.warn("Failed to delete reference image from local disk: key={}, err={}", object.storageKey(), e.getMessage());
            return false;
        }
    }

    private Path resolveSafe(String key) {
        Path resolved = resolveSafeOrNull(key);
        if (resolved == null) {
            throw DesignReviewException.badRequest("IMAGE_INVALID", "Đường dẫn lưu trữ hình ảnh không hợp lệ.");
        }
        return resolved;
    }

    private Path resolveSafeOrNull(String key) {
        if (key == null || key.isBlank() || key.contains("\0")) {
            return null;
        }
        Path resolved = rootDir.resolve(key).normalize();
        if (!resolved.startsWith(rootDir) || resolved.equals(rootDir)) {
            return null;
        }
        return resolved;
    }

    private static String extensionFor(String contentType) {
        if (contentType == null) {
            return ".bin";
        }
        return switch (contentType.toLowerCase()) {
            case "image/png" -> ".png";
            case "image/webp" -> ".webp";
            case "image/jpeg", "image/jpg" -> ".jpg";
            default -> ".bin";
        };
    }
}
