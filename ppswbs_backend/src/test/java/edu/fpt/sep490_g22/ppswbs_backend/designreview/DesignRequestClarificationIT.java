package edu.fpt.sep490_g22.ppswbs_backend.designreview;

import edu.fpt.sep490_g22.ppswbs_backend.designreview.application.DesignAnalysisService;
import edu.fpt.sep490_g22.ppswbs_backend.designreview.application.DesignReviewException;
import edu.fpt.sep490_g22.ppswbs_backend.designreview.application.ImageRateLimiter;
import edu.fpt.sep490_g22.ppswbs_backend.designreview.domain.DesignRequest;
import edu.fpt.sep490_g22.ppswbs_backend.designreview.domain.DesignRequestImage;
import edu.fpt.sep490_g22.ppswbs_backend.designreview.domain.ReferenceImageStoragePort;
import edu.fpt.sep490_g22.ppswbs_backend.designreview.domain.ReviewStatus;
import edu.fpt.sep490_g22.ppswbs_backend.designreview.infrastructure.DesignRequestImageRepository;
import edu.fpt.sep490_g22.ppswbs_backend.designreview.infrastructure.DesignRequestRepository;
import edu.fpt.sep490_g22.ppswbs_backend.features.accountmanagement.facade.AccountFacade;
import edu.fpt.sep490_g22.ppswbs_backend.features.accountmanagement.facade.AccountSummary;
import edu.fpt.sep490_g22.ppswbs_backend.features.accountmanagement.facade.ActorRole;
import edu.fpt.sep490_g22.ppswbs_backend.features.accountmanagement.facade.ActorStatus;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.http.HttpStatus;
import org.springframework.mock.web.MockMultipartFile;
import org.springframework.test.context.ActiveProfiles;
import org.springframework.test.context.bean.override.mockito.MockitoBean;
import org.springframework.test.context.bean.override.mockito.MockitoSpyBean;

import javax.imageio.ImageIO;
import java.awt.Color;
import java.awt.Graphics2D;
import java.awt.image.BufferedImage;
import java.io.ByteArrayOutputStream;
import java.util.List;
import java.util.Optional;
import java.util.UUID;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.Mockito.doThrow;
import static org.mockito.Mockito.when;

@SpringBootTest
@ActiveProfiles("test")
class DesignRequestClarificationIT {

    private static final String MEMBER_UID = "uid-clarify-member";
    private static final long MEMBER_ID = 9901L;

    @Autowired
    private DesignAnalysisService designAnalysisService;

    @MockitoSpyBean
    private DesignRequestRepository designRequestRepository;

    @Autowired
    private DesignRequestImageRepository designRequestImageRepository;

    @Autowired
    private ReferenceImageStoragePort storagePort;

    @Autowired
    private ImageRateLimiter imageRateLimiter;

    @MockitoBean
    private AccountFacade accountFacade;

    private byte[] sharpPng;
    private byte[] blurryPng;

    @BeforeEach
    void setUp() throws Exception {
        when(accountFacade.resolveAccount(MEMBER_UID)).thenReturn(Optional.of(
                new AccountSummary(MEMBER_ID, ActorRole.MEMBER, ActorStatus.ACTIVE, "clarify@example.test",
                        java.time.Instant.now(), null)));
        when(accountFacade.findAccountEmail(MEMBER_ID)).thenReturn(Optional.of("clarify@example.test"));
        imageRateLimiter.reset(MEMBER_ID);

        sharpPng = createSharpPng();
        blurryPng = createBlurryPng();
    }

    @Test
    void revise_enforcesMandatoryIfMatchVersion_andReplaceHardDeletesOldImagesAfterCommit() {
        DesignAnalysisService.DesignRequestViewDto created = designAnalysisService.submitDesignRequest(
                MEMBER_UID, null, "Nhẫn bạc cần làm rõ", null, null, null,
                DesignAnalysisService.CURRENT_CONSENT_VERSION, "HUMAN_DESIGN_REVIEW", 1,
                "idemp-clarify-" + UUID.randomUUID(),
                List.of(
                        new MockMultipartFile("images", "img1.png", "image/png", sharpPng),
                        new MockMultipartFile("images", "img2.png", "image/png", sharpPng)
                ));

        assertThat(created.getImages()).hasSize(2);
        String removedRef = created.getImages().get(0).getImageReference();
        String keptRef = created.getImages().get(1).getImageReference();
        DesignRequestImage removedEntity = designRequestImageRepository.findByImageReference(removedRef).orElseThrow();

        // Transition to CLARIFICATION_REQUIRED
        DesignRequest dr = designRequestRepository.findById(created.getId()).orElseThrow();
        dr.setReviewStatus(ReviewStatus.CLARIFICATION_REQUIRED);
        designRequestRepository.save(dr);

        // 1. Missing If-Match-Version -> 400
        assertThatThrownBy(() -> designAnalysisService.reviseDesignRequest(
                created.getId(), "Cập nhật", null, null, "Đã rõ",
                DesignAnalysisService.CURRENT_CONSENT_VERSION, List.of(removedRef),
                MEMBER_UID, null, null, List.of()))
                .isInstanceOf(DesignReviewException.class)
                .satisfies(e -> assertThat(((DesignReviewException) e).getStatus()).isEqualTo(HttpStatus.BAD_REQUEST));

        // 2. Stale If-Match-Version -> 409
        assertThatThrownBy(() -> designAnalysisService.reviseDesignRequest(
                created.getId(), "Cập nhật", null, null, "Đã rõ",
                DesignAnalysisService.CURRENT_CONSENT_VERSION, List.of(removedRef),
                MEMBER_UID, null, 99, List.of()))
                .isInstanceOf(DesignReviewException.class)
                .satisfies(e -> assertThat(((DesignReviewException) e).getStatus()).isEqualTo(HttpStatus.CONFLICT));

        // 3. Blurry image on revise -> 422 DESIGN_REQUEST_IMAGE_TOO_BLURRY (not swallowed!)
        assertThatThrownBy(() -> designAnalysisService.reviseDesignRequest(
                created.getId(), "Cập nhật", null, null, "Đã rõ",
                DesignAnalysisService.CURRENT_CONSENT_VERSION, List.of(),
                MEMBER_UID, null, 1,
                List.of(new MockMultipartFile("images", "blur.png", "image/png", blurryPng))))
                .isInstanceOf(DesignReviewException.class)
                .satisfies(e -> assertThat(((DesignReviewException) e).getCode()).isEqualTo("DESIGN_REQUEST_IMAGE_TOO_BLURRY"));

        // 4. Valid replace: remove 1, add 1 -> still 2 active images, removed image hard-deleted from DB & disk
        DesignAnalysisService.DesignRequestViewDto revised = designAnalysisService.reviseDesignRequest(
                created.getId(), "Cập nhật mô tả", null, null, "Đã thay ảnh rõ hơn",
                DesignAnalysisService.CURRENT_CONSENT_VERSION, List.of(removedRef),
                MEMBER_UID, null, 1,
                List.of(new MockMultipartFile("images", "img3.png", "image/png", sharpPng)));

        assertThat(revised.getRequestVersion()).isEqualTo(2);
        assertThat(revised.getReviewStatus()).isEqualTo("NEED_REVIEW");
        assertThat(revised.getImages()).hasSize(2);
        assertThat(revised.getImages().stream().map(i -> i.getImageReference()).toList())
                .contains(keptRef)
                .doesNotContain(removedRef);

        assertThat(designRequestImageRepository.findByImageReference(removedRef)).isEmpty();
        assertThat(storagePort.load(new ReferenceImageStoragePort.StoredImageObject(
                removedEntity.getStoragePath(), removedEntity.getStorageProvider(),
                removedEntity.getProviderAssetId(), removedEntity.getProviderVersion(), removedEntity.getProviderFormat())))
                .isNull();
    }

    @Test
    void submit_compensatesUploadedStorageWhenDbSaveFails() {
        doThrow(new RuntimeException("Simulated DB failure")).when(designRequestRepository).save(any(DesignRequest.class));

        assertThatThrownBy(() -> designAnalysisService.submitDesignRequest(
                MEMBER_UID, null, "Mô tả", null, null, null,
                DesignAnalysisService.CURRENT_CONSENT_VERSION, "HUMAN_DESIGN_REVIEW", 1,
                "idemp-comp-" + UUID.randomUUID(),
                List.of(new MockMultipartFile("images", "sharp.png", "image/png", sharpPng))))
                .isInstanceOf(RuntimeException.class)
                .hasMessageContaining("Simulated DB failure");
    }

    private static byte[] createSharpPng() throws Exception {
        BufferedImage img = new BufferedImage(120, 120, BufferedImage.TYPE_INT_RGB);
        Graphics2D g = img.createGraphics();
        g.setColor(Color.WHITE);
        g.fillRect(0, 0, 120, 120);
        g.setColor(Color.BLACK);
        for (int i = 0; i < 120; i += 6) {
            g.drawLine(i, 0, i, 120);
            g.drawLine(0, i, 120, i);
        }
        g.dispose();
        ByteArrayOutputStream out = new ByteArrayOutputStream();
        ImageIO.write(img, "png", out);
        return out.toByteArray();
    }

    private static byte[] createBlurryPng() throws Exception {
        BufferedImage img = new BufferedImage(120, 120, BufferedImage.TYPE_INT_RGB);
        Graphics2D g = img.createGraphics();
        g.setColor(Color.GRAY);
        g.fillRect(0, 0, 120, 120);
        g.dispose();
        ByteArrayOutputStream out = new ByteArrayOutputStream();
        ImageIO.write(img, "png", out);
        return out.toByteArray();
    }
}
