package edu.fpt.sep490_g22.ppswbs_backend.designreview;

import edu.fpt.sep490_g22.ppswbs_backend.designreview.application.DesignReviewException;
import edu.fpt.sep490_g22.ppswbs_backend.designreview.domain.ReferenceImageStoragePort;
import edu.fpt.sep490_g22.ppswbs_backend.designreview.infrastructure.CloudinaryReferenceImageStorageAdapter;
import edu.fpt.sep490_g22.ppswbs_backend.designreview.infrastructure.LocalStorageAdapter;
import edu.fpt.sep490_g22.ppswbs_backend.designreview.infrastructure.RoutingReferenceImageStorageAdapter;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.io.TempDir;
import org.springframework.http.HttpStatus;

import java.net.http.HttpClient;
import java.nio.charset.StandardCharsets;
import java.nio.file.Path;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;

class PersistentReferenceImageStorageTest {

    @TempDir
    Path tempDir;

    @Test
    void localStorageAdapter_persistsAcrossRestartAndRejectsPathTraversal() {
        byte[] payload = "ring-image-bytes".getBytes(StandardCharsets.UTF_8);
        LocalStorageAdapter writer = new LocalStorageAdapter(tempDir);

        ReferenceImageStoragePort.StoredImageObject stored = writer.store("dr-1", "image/png", payload);
        assertThat(stored.storageProvider()).isEqualTo(ReferenceImageStoragePort.PROVIDER_LOCAL_DISK);
        assertThat(stored.storageKey()).endsWith(".png");

        // Simulate backend restart with a fresh adapter instance pointing to the same directory
        LocalStorageAdapter restartedReader = new LocalStorageAdapter(tempDir);
        assertThat(restartedReader.load(stored)).isEqualTo(payload);

        // Path traversal must be rejected / return null
        ReferenceImageStoragePort.StoredImageObject traversal = new ReferenceImageStoragePort.StoredImageObject(
                "../../etc/passwd", ReferenceImageStoragePort.PROVIDER_LOCAL_DISK, null, null, null);
        assertThat(restartedReader.load(traversal)).isNull();
        assertThat(restartedReader.deleteIfExists(traversal)).isFalse();

        assertThat(restartedReader.deleteIfExists(stored)).isTrue();
        assertThat(restartedReader.load(stored)).isNull();
    }

    @Test
    void cloudinaryMode_failsClosed503WhenUnconfigured_withoutLocalFallback() {
        CloudinaryReferenceImageStorageAdapter unconfiguredCloudinary = new CloudinaryReferenceImageStorageAdapter(
                null, HttpClient.newHttpClient(), "ppswbs/design-requests");
        LocalStorageAdapter local = new LocalStorageAdapter(tempDir);
        RoutingReferenceImageStorageAdapter router = new RoutingReferenceImageStorageAdapter(
                "cloudinary", unconfiguredCloudinary, local);

        assertThatThrownBy(() -> router.store("dr-1", "image/png", new byte[] {1, 2, 3}))
                .isInstanceOf(DesignReviewException.class)
                .satisfies(ex -> {
                    DesignReviewException dre = (DesignReviewException) ex;
                    assertThat(dre.getStatus()).isEqualTo(HttpStatus.SERVICE_UNAVAILABLE);
                    assertThat(dre.getCode()).isEqualTo("IMAGE_STORAGE_UNAVAILABLE");
                });

        // No file written to local disk
        assertThat(tempDir.toFile().list()).isEmpty();
    }

    @Test
    void routingAdapter_routesReadsByRowStorageProvider() {
        CloudinaryReferenceImageStorageAdapter unconfiguredCloudinary = new CloudinaryReferenceImageStorageAdapter(
                null, HttpClient.newHttpClient(), "ppswbs/design-requests");
        LocalStorageAdapter local = new LocalStorageAdapter(tempDir);
        RoutingReferenceImageStorageAdapter router = new RoutingReferenceImageStorageAdapter(
                "local", unconfiguredCloudinary, local);

        ReferenceImageStoragePort.StoredImageObject localObj = router.store("dr-1", "image/png", new byte[] {4, 5, 6});
        assertThat(router.load(localObj)).isEqualTo(new byte[] {4, 5, 6});

        ReferenceImageStoragePort.StoredImageObject cloudinaryObj = new ReferenceImageStoragePort.StoredImageObject(
                "ppswbs/design-requests/abc", ReferenceImageStoragePort.PROVIDER_CLOUDINARY, "a1", "1", "png");
        assertThatThrownBy(() -> router.load(cloudinaryObj))
                .isInstanceOf(DesignReviewException.class)
                .satisfies(ex -> assertThat(((DesignReviewException) ex).getCode()).isEqualTo("IMAGE_STORAGE_UNAVAILABLE"));
    }
}
