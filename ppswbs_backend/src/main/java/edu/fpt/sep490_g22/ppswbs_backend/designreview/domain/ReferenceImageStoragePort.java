package edu.fpt.sep490_g22.ppswbs_backend.designreview.domain;

public interface ReferenceImageStoragePort {

    String PROVIDER_CLOUDINARY = "CLOUDINARY";
    String PROVIDER_LOCAL_DISK = "LOCAL_DISK";

    record StoredImageObject(
            String storageKey,
            String storageProvider,
            String assetId,
            String version,
            String format
    ) {}

    StoredImageObject store(String designRequestId, String contentType, byte[] data);

    byte[] load(StoredImageObject object);

    boolean deleteIfExists(StoredImageObject object);
}
