package edu.fpt.sep490_g22.ppswbs_backend.designreview.infrastructure;

import edu.fpt.sep490_g22.ppswbs_backend.designreview.domain.ReferenceImageStoragePort;

import java.util.Objects;

/**
 * Composite router for {@link ReferenceImageStoragePort}:
 * writes go to the explicitly configured writer ({@code cloudinary} or {@code local}),
 * while reads and deletes route deterministically by the row's {@code storageProvider}.
 */
public class RoutingReferenceImageStorageAdapter implements ReferenceImageStoragePort {

    private final ReferenceImageStoragePort writer;
    private final CloudinaryReferenceImageStorageAdapter cloudinaryAdapter;
    private final LocalStorageAdapter localAdapter;

    public RoutingReferenceImageStorageAdapter(
            String activeMode,
            CloudinaryReferenceImageStorageAdapter cloudinaryAdapter,
            LocalStorageAdapter localAdapter) {
        this.cloudinaryAdapter = Objects.requireNonNull(cloudinaryAdapter, "cloudinaryAdapter");
        this.localAdapter = Objects.requireNonNull(localAdapter, "localAdapter");
        if ("local".equalsIgnoreCase(activeMode)) {
            this.writer = localAdapter;
        } else if ("cloudinary".equalsIgnoreCase(activeMode)) {
            this.writer = cloudinaryAdapter;
        } else {
            throw new IllegalArgumentException(
                    "Unsupported app.design-review.image-storage value '" + activeMode + "'. Expected 'cloudinary' or 'local'.");
        }
    }

    @Override
    public StoredImageObject store(String designRequestId, String contentType, byte[] data) {
        return writer.store(designRequestId, contentType, data);
    }

    @Override
    public byte[] load(StoredImageObject object) {
        if (object == null) {
            return null;
        }
        return adapterForProvider(object.storageProvider()).load(object);
    }

    @Override
    public boolean deleteIfExists(StoredImageObject object) {
        if (object == null) {
            return false;
        }
        return adapterForProvider(object.storageProvider()).deleteIfExists(object);
    }

    private ReferenceImageStoragePort adapterForProvider(String storageProvider) {
        if (PROVIDER_CLOUDINARY.equalsIgnoreCase(storageProvider)) {
            return cloudinaryAdapter;
        }
        return localAdapter;
    }
}
