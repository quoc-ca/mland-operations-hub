package edu.fpt.sep490_g22.ppswbs_backend.features.reviewmanagement;

import edu.fpt.sep490_g22.ppswbs_backend.features.accountmanagement.facade.ActorRole;
import edu.fpt.sep490_g22.ppswbs_backend.features.accountmanagement.facade.ActorStatus;
import edu.fpt.sep490_g22.ppswbs_backend.features.accountmanagement.facade.CurrentAccountActor;
import edu.fpt.sep490_g22.ppswbs_backend.features.productmanagement.facade.SharedMediaException;
import edu.fpt.sep490_g22.ppswbs_backend.features.productmanagement.facade.SharedMediaFacade;
import edu.fpt.sep490_g22.ppswbs_backend.features.reviewmanagement.dao.ReviewRepository;
import edu.fpt.sep490_g22.ppswbs_backend.features.reviewmanagement.domain.OwnerType;
import edu.fpt.sep490_g22.ppswbs_backend.features.reviewmanagement.domain.Review;
import edu.fpt.sep490_g22.ppswbs_backend.features.reviewmanagement.domain.ReviewStatus;
import edu.fpt.sep490_g22.ppswbs_backend.features.reviewmanagement.dto.ReviewMediaUploadResponse;
import edu.fpt.sep490_g22.ppswbs_backend.features.reviewmanagement.service.ReviewManagementException;
import edu.fpt.sep490_g22.ppswbs_backend.features.reviewmanagement.service.ReviewMediaService;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.springframework.http.HttpStatus;
import org.springframework.transaction.support.TransactionTemplate;

import java.io.ByteArrayInputStream;
import java.util.List;
import java.util.Optional;
import java.util.UUID;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.ArgumentMatchers.eq;
import static org.mockito.Mockito.*;

class ReviewMediaServiceTest {

    private SharedMediaFacade sharedMediaFacade;
    private ReviewRepository reviewRepository;
    private TransactionTemplate transactionTemplate;
    private ReviewMediaService mediaService;

    private final CurrentAccountActor member = new CurrentAccountActor(101L, ActorRole.MEMBER, ActorStatus.ACTIVE, true, List.of());
    private final CurrentAccountActor staff = new CurrentAccountActor(201L, ActorRole.STAFF, ActorStatus.ACTIVE, true, List.of());
    private final CurrentAccountActor admin = new CurrentAccountActor(301L, ActorRole.ADMIN, ActorStatus.ACTIVE, true, List.of());

    @BeforeEach
    void setUp() {
        sharedMediaFacade = mock(SharedMediaFacade.class);
        reviewRepository = mock(ReviewRepository.class);
        transactionTemplate = mock(TransactionTemplate.class);
        doAnswer(inv -> {
            ((java.util.function.Consumer<?>) inv.getArgument(0)).accept(null);
            return null;
        }).when(transactionTemplate).executeWithoutResult(any());
        mediaService = new ReviewMediaService(sharedMediaFacade, reviewRepository, transactionTemplate);
    }

    @Test
    void uploadReviewMedia_succeedsAndAttachesToStaging() {
        UUID mediaId = UUID.randomUUID();
        UUID cmdId = UUID.randomUUID();
        when(sharedMediaFacade.upload(eq("101"), eq(cmdId), eq("image/jpeg"), any()))
                .thenReturn(new SharedMediaFacade.UploadResult(mediaId, "READY", "image/jpeg", 123L));

        ReviewMediaUploadResponse res = mediaService.uploadReviewMedia(member, cmdId, "image/jpeg", new byte[]{1, 2, 3});

        assertThat(res.mediaId()).isEqualTo(mediaId);
        assertThat(res.previewUrl()).isEqualTo("/api/v1/reviews/media/" + mediaId);
        verify(sharedMediaFacade).attachOwned("101", "reviewmanagement", "review-staging:101", mediaId);
    }

    @Test
    void uploadReviewMedia_failsClosed503WhenStorageUnavailable() {
        UUID cmdId = UUID.randomUUID();
        when(sharedMediaFacade.upload(any(), any(), any(), any()))
                .thenThrow(new SharedMediaException(SharedMediaException.Reason.DEPENDENCY_UNAVAILABLE, new RuntimeException("down")));

        assertThatThrownBy(() -> mediaService.uploadReviewMedia(member, cmdId, "image/jpeg", new byte[]{1, 2}))
                .isInstanceOf(ReviewManagementException.class)
                .satisfies(ex -> assertThat(((ReviewManagementException) ex).getStatus()).isEqualTo(HttpStatus.SERVICE_UNAVAILABLE));
    }

    @Test
    void attachReviewImages_rejectsNewInlineBase64() {
        assertThatThrownBy(() -> mediaService.attachReviewImages("101", "REV-1", List.of("data:image/jpeg;base64,AAA"), List.of()))
                .isInstanceOf(ReviewManagementException.class)
                .satisfies(ex -> assertThat(((ReviewManagementException) ex).getCode()).isEqualTo("REVIEW_IMAGE_BASE64_NOT_ALLOWED"));
    }

    @Test
    void openReviewMedia_enforcesPublicVsHiddenVisibility() {
        UUID mediaId = UUID.randomUUID();
        Review pub = Review.builder().id("REV-PUB").status(ReviewStatus.PUBLIC).ownerType(OwnerType.MEMBER).ownerReference("101").build();
        Review hid = Review.builder().id("REV-HID").status(ReviewStatus.HIDDEN).ownerType(OwnerType.MEMBER).ownerReference("101").build();
        when(reviewRepository.findById("REV-PUB")).thenReturn(Optional.of(pub));
        when(reviewRepository.findById("REV-HID")).thenReturn(Optional.of(hid));
        when(sharedMediaFacade.open("reviewmanagement", "review:REV-PUB", mediaId))
                .thenReturn(new SharedMediaFacade.Content("image/jpeg", new ByteArrayInputStream(new byte[]{1})));
        when(sharedMediaFacade.open("reviewmanagement", "review:REV-HID", mediaId))
                .thenReturn(new SharedMediaFacade.Content("image/jpeg", new ByteArrayInputStream(new byte[]{1})));

        assertThat(mediaService.openReviewMedia("REV-PUB", mediaId, null).contentType()).isEqualTo("image/jpeg");
        assertThatThrownBy(() -> mediaService.openReviewMedia("REV-HID", mediaId, null))
                .isInstanceOf(ReviewManagementException.class)
                .satisfies(ex -> assertThat(((ReviewManagementException) ex).getStatus()).isEqualTo(HttpStatus.UNAUTHORIZED));
        assertThatThrownBy(() -> mediaService.openReviewMedia("REV-HID", mediaId, admin))
                .isInstanceOf(ReviewManagementException.class)
                .satisfies(ex -> assertThat(((ReviewManagementException) ex).getStatus()).isEqualTo(HttpStatus.FORBIDDEN));
        assertThat(mediaService.openReviewMedia("REV-HID", mediaId, staff).contentType()).isEqualTo("image/jpeg");
        assertThat(mediaService.openReviewMedia("REV-HID", mediaId, member).contentType()).isEqualTo("image/jpeg");
    }
}
