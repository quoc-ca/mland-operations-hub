package edu.fpt.sep490_g22.ppswbs_backend.designreview.infrastructure;

import com.cloudinary.Cloudinary;
import com.cloudinary.utils.ObjectUtils;
import edu.fpt.sep490_g22.ppswbs_backend.designreview.domain.ReferenceImageStoragePort;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.context.annotation.Bean;
import org.springframework.context.annotation.Configuration;

import java.net.http.HttpClient;
import java.nio.file.Path;
import java.time.Duration;

/**
 * Configures persistent reference image storage for Feature 004 ({@code T044}).
 * Reads {@code app.design-review.image-storage=cloudinary|local} (default {@code cloudinary})
 * with no silent fallback to local disk when {@code cloudinary} is selected and credentials are absent.
 */
@Configuration(proxyBeanMethods = false)
public class DesignReviewImageStorageConfiguration {

    private static final Logger log = LoggerFactory.getLogger(DesignReviewImageStorageConfiguration.class);
    private static final int PROVIDER_TIMEOUT_SECONDS = 30;

    @Bean
    public ReferenceImageStoragePort referenceImageStoragePort(
            @Value("${app.design-review.image-storage:cloudinary}") String storageMode,
            @Value("${CLOUDINARY_CLOUD_NAME:}") String cloudName,
            @Value("${CLOUDINARY_API_KEY:}") String apiKey,
            @Value("${CLOUDINARY_API_SECRET:}") String apiSecret,
            @Value("${DESIGN_REVIEW_CLOUDINARY_FOLDER:ppswbs/design-requests}") String cloudinaryFolder,
            @Value("${app.storage.local-dir:./data/design-images}") String localDir) {
        HttpClient httpClient = HttpClient.newBuilder()
                .connectTimeout(Duration.ofSeconds(10))
                .followRedirects(HttpClient.Redirect.NEVER)
                .build();

        Cloudinary cloudinary = null;
        if (!cloudName.isBlank() && !apiKey.isBlank() && !apiSecret.isBlank()) {
            cloudinary = new Cloudinary(ObjectUtils.asMap(
                    "cloud_name", cloudName,
                    "api_key", apiKey,
                    "api_secret", apiSecret,
                    "secure", true,
                    "timeout", PROVIDER_TIMEOUT_SECONDS));
        } else if ("cloudinary".equalsIgnoreCase(storageMode)) {
            log.warn("Cloudinary is not configured for design-review; reference image uploads/reads will fail closed (503 IMAGE_STORAGE_UNAVAILABLE)");
        }

        CloudinaryReferenceImageStorageAdapter cloudinaryAdapter =
                new CloudinaryReferenceImageStorageAdapter(cloudinary, httpClient, cloudinaryFolder);
        LocalStorageAdapter localAdapter = new LocalStorageAdapter(Path.of(localDir));

        return new RoutingReferenceImageStorageAdapter(storageMode, cloudinaryAdapter, localAdapter);
    }
}
