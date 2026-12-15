package edu.fpt.sep490_g22.ppswbs_backend.designreview.application;

import edu.fpt.sep490_g22.ppswbs_backend.designreview.domain.*;
import edu.fpt.sep490_g22.ppswbs_backend.designreview.infrastructure.*;
import edu.fpt.sep490_g22.ppswbs_backend.features.accountmanagement.facade.AccountFacade;
import edu.fpt.sep490_g22.ppswbs_backend.features.accountmanagement.facade.AccountSummary;
import edu.fpt.sep490_g22.ppswbs_backend.features.accountmanagement.facade.ActorRole;
import edu.fpt.sep490_g22.ppswbs_backend.features.accountmanagement.facade.ActorStatus;
import edu.fpt.sep490_g22.ppswbs_backend.features.custommanufacturing.dao.CustomOrderQuoteRepository;
import edu.fpt.sep490_g22.ppswbs_backend.features.ringdesignconfiguration.facade.WorkshopRingDesignFacade;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.DisplayName;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.extension.ExtendWith;
import org.mockito.Mock;
import org.mockito.junit.jupiter.MockitoExtension;
import org.springframework.dao.DataAccessResourceFailureException;
import org.springframework.mock.web.MockMultipartFile;
import org.springframework.transaction.PlatformTransactionManager;
import org.springframework.transaction.support.SimpleTransactionStatus;

import javax.imageio.ImageIO;
import java.awt.Color;
import java.awt.Graphics2D;
import java.awt.image.BufferedImage;
import java.io.ByteArrayOutputStream;
import java.time.Instant;
import java.util.List;
import java.util.Optional;

import static org.assertj.core.api.Assertions.assertThatThrownBy;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.ArgumentMatchers.anyInt;
import static org.mockito.ArgumentMatchers.anyString;
import static org.mockito.Mockito.*;

@ExtendWith(MockitoExtension.class)
class DesignAnalysisServiceTest {

    @Mock private DesignRequestRepository requestRepository;
    @Mock private DesignRequestImageRepository designRequestImageRepository;
    @Mock private DesignAnalysisResultRepository analysisResultRepository;
    @Mock private ImageConsentRepository consentRepository;
    @Mock private TemporaryImageReferenceRepository temporaryImageRepository;
    @Mock private AccountFacade accountFacade;
    @Mock private ImageRateLimiter imageRateLimiter;
    @Mock private ReferenceImageStoragePort storagePort;
    @Mock private ImageQualityService imageQualityService;
    @Mock private GuestDesignRequestQuotaService guestQuotaService;
    @Mock private CustomDesignReferenceSnapshotRepository snapshotRepository;
    @Mock private CustomDesignRequestRevisionRepository revisionRepository;
    @Mock private CustomOrderQuoteRepository customOrderQuoteRepository;
    @Mock private PlatformTransactionManager transactionManager;

    private DesignAnalysisService service;

    @BeforeEach
    void setUp() {
        service = new DesignAnalysisService(
                requestRepository,
                designRequestImageRepository,
                analysisResultRepository,
                consentRepository,
                temporaryImageRepository,
                accountFacade,
                imageRateLimiter,
                storagePort,
                imageQualityService,
                guestQuotaService,
                Optional.<WorkshopRingDesignFacade>empty(),
                snapshotRepository,
                revisionRepository,
                Optional.of(customOrderQuoteRepository),
                transactionManager
        );
        lenient().when(transactionManager.getTransaction(any())).thenReturn(new SimpleTransactionStatus());
    }

    @Test
    @DisplayName("submitDesignRequest compensates uploaded Cloudinary assets when DB persistence fails")
    void submitDesignRequest_whenDbFailsAfterUpload_compensatesByDeletingUploadedImages() throws Exception {
        byte[] jpeg = validJpegBytes();
        MockMultipartFile file = new MockMultipartFile("images", "ring.jpg", "image/jpeg", jpeg);

        when(accountFacade.resolveAccount("uid-1")).thenReturn(Optional.of(
                new AccountSummary(100L, ActorRole.MEMBER, ActorStatus.ACTIVE, "m@mland.vn", Instant.now(), Instant.now())));
        when(requestRepository.findByOwnerAccountIdAndRequestVersionAndIdempotencyKey(eq(100L), anyInt(), eq("idemp-1")))
                .thenReturn(Optional.empty());
        when(imageRateLimiter.tryAcquire(100L)).thenReturn(new ImageRateLimiter.RateLimitResult(true, 0));
        when(imageQualityService.evaluateQuality(any())).thenReturn(
                new ImageQualityService.QualityCheckResult("PASS", 0.95, null));

        ReferenceImageStoragePort.StoredImageObject stored = new ReferenceImageStoragePort.StoredImageObject(
                "ppswbs/design-requests/img-1",
                ReferenceImageStoragePort.PROVIDER_CLOUDINARY,
                "img-1",
                "v1",
                "jpg"
        );
        when(storagePort.store(anyString(), eq("image/jpeg"), any())).thenReturn(stored);
        when(requestRepository.save(any())).thenThrow(new DataAccessResourceFailureException("DB write error"));

        assertThatThrownBy(() -> service.submitDesignRequest(
                "uid-1", null, "Nhẫn custom Cloudinary", null, null, null,
                DesignAnalysisService.CURRENT_CONSENT_VERSION, "INDEPENDENT_DESIGN_IMAGE_ANALYSIS", 1,
                "idemp-1", List.of(file)))
                .isInstanceOf(DataAccessResourceFailureException.class);

        verify(storagePort).deleteIfExists(stored);
    }

    private static byte[] validJpegBytes() throws Exception {
        BufferedImage img = new BufferedImage(100, 100, BufferedImage.TYPE_INT_RGB);
        Graphics2D g = img.createGraphics();
        g.setColor(Color.WHITE);
        g.fillRect(0, 0, 100, 100);
        g.dispose();
        ByteArrayOutputStream out = new ByteArrayOutputStream();
        ImageIO.write(img, "jpg", out);
        return out.toByteArray();
    }
}
