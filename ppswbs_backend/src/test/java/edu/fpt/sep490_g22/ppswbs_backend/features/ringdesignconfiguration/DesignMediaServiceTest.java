package edu.fpt.sep490_g22.ppswbs_backend.features.ringdesignconfiguration;

import edu.fpt.sep490_g22.ppswbs_backend.features.accountmanagement.facade.ActorRole;
import edu.fpt.sep490_g22.ppswbs_backend.features.accountmanagement.facade.ActorStatus;
import edu.fpt.sep490_g22.ppswbs_backend.features.accountmanagement.facade.CurrentAccountActor;
import edu.fpt.sep490_g22.ppswbs_backend.features.productmanagement.facade.SharedMediaException;
import edu.fpt.sep490_g22.ppswbs_backend.features.productmanagement.facade.SharedMediaFacade;
import edu.fpt.sep490_g22.ppswbs_backend.features.ringdesignconfiguration.dao.RingDesignRepository;
import edu.fpt.sep490_g22.ppswbs_backend.features.ringdesignconfiguration.domain.RingDesign;
import edu.fpt.sep490_g22.ppswbs_backend.features.ringdesignconfiguration.domain.RingDesignOwnerType;
import edu.fpt.sep490_g22.ppswbs_backend.features.ringdesignconfiguration.dto.CustomEngravingImageDto;
import edu.fpt.sep490_g22.ppswbs_backend.features.ringdesignconfiguration.dto.EngravingInputDto;
import edu.fpt.sep490_g22.ppswbs_backend.features.ringdesignconfiguration.dto.SaveDesignVersionRequest;
import edu.fpt.sep490_g22.ppswbs_backend.features.ringdesignconfiguration.service.DesignMediaService;
import edu.fpt.sep490_g22.ppswbs_backend.features.ringdesignconfiguration.service.RingDesignException;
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
import static org.mockito.Mockito.*;

class DesignMediaServiceTest {

    private SharedMediaFacade sharedMediaFacade;
    private RingDesignRepository designRepository;
    private TransactionTemplate transactionTemplate;
    private DesignMediaService mediaService;

    private final CurrentAccountActor owner = new CurrentAccountActor(101L, ActorRole.MEMBER, ActorStatus.ACTIVE, true, List.of());
    private final CurrentAccountActor otherMember = new CurrentAccountActor(102L, ActorRole.MEMBER, ActorStatus.ACTIVE, true, List.of());
    private final CurrentAccountActor staff = new CurrentAccountActor(201L, ActorRole.STAFF, ActorStatus.ACTIVE, true, List.of());

    @BeforeEach
    void setUp() {
        sharedMediaFacade = mock(SharedMediaFacade.class);
        designRepository = mock(RingDesignRepository.class);
        transactionTemplate = mock(TransactionTemplate.class);
        doAnswer(inv -> {
            ((java.util.function.Consumer<?>) inv.getArgument(0)).accept(null);
            return null;
        }).when(transactionTemplate).executeWithoutResult(any());
        mediaService = new DesignMediaService(sharedMediaFacade, designRepository, transactionTemplate);
    }

    @Test
    void uploadDesignMedia_failsClosed503WhenStorageUnavailable() {
        when(sharedMediaFacade.upload(any(), any(), any(), any()))
                .thenThrow(new SharedMediaException(SharedMediaException.Reason.DEPENDENCY_UNAVAILABLE, new RuntimeException("down")));

        assertThatThrownBy(() -> mediaService.uploadDesignMedia(owner, UUID.randomUUID(), "image/png", new byte[]{1, 2}))
                .isInstanceOf(RingDesignException.class)
                .satisfies(ex -> assertThat(((RingDesignException) ex).getStatus()).isEqualTo(HttpStatus.SERVICE_UNAVAILABLE));
    }

    @Test
    void attachDesignMedia_rejectsInlineBase64InPreviewOrEngraving() {
        SaveDesignVersionRequest badPreview = SaveDesignVersionRequest.builder()
                .previewImageUrl("data:image/webp;base64,AAA")
                .build();
        assertThatThrownBy(() -> mediaService.attachDesignMedia("101", "DSG-1", badPreview))
                .isInstanceOf(RingDesignException.class)
                .satisfies(ex -> assertThat(((RingDesignException) ex).getCode()).isEqualTo("DESIGN_MEDIA_BASE64_NOT_ALLOWED"));

        SaveDesignVersionRequest badEngraving = SaveDesignVersionRequest.builder()
                .engraving(EngravingInputDto.builder()
                        .enabled(true)
                        .customImages(List.of(CustomEngravingImageDto.builder().imageUrl("data:image/png;base64,BBB").build()))
                        .build())
                .build();
        assertThatThrownBy(() -> mediaService.attachDesignMedia("101", "DSG-1", badEngraving))
                .isInstanceOf(RingDesignException.class)
                .satisfies(ex -> assertThat(((RingDesignException) ex).getCode()).isEqualTo("DESIGN_MEDIA_BASE64_NOT_ALLOWED"));
    }

    @Test
    void openDesignMedia_allowsOwnerAndStaffBlocksOtherMember() {
        UUID mediaId = UUID.randomUUID();
        RingDesign design = RingDesign.builder()
                .designReference("DSG-1")
                .ownerType(RingDesignOwnerType.MEMBER)
                .ownerReference("101")
                .build();
        when(sharedMediaFacade.open("ringdesignconfiguration", "design-staging:102", mediaId))
                .thenThrow(new SharedMediaException(SharedMediaException.Reason.NOT_FOUND, null));
        when(sharedMediaFacade.open("ringdesignconfiguration", "design-staging:101", mediaId))
                .thenThrow(new SharedMediaException(SharedMediaException.Reason.NOT_FOUND, null));
        when(designRepository.findDesignReferencesReferencingMedia(mediaId.toString())).thenReturn(List.of("DSG-1"));
        when(designRepository.findLatestByDesignReference("DSG-1")).thenReturn(Optional.of(design));
        when(sharedMediaFacade.open("ringdesignconfiguration", "design:DSG-1", mediaId))
                .thenReturn(new SharedMediaFacade.Content("image/webp", new ByteArrayInputStream(new byte[]{1})));

        assertThat(mediaService.openDesignMedia(mediaId, owner).contentType()).isEqualTo("image/webp");
        assertThat(mediaService.openDesignMedia(mediaId, staff).contentType()).isEqualTo("image/webp");
        assertThatThrownBy(() -> mediaService.openDesignMedia(mediaId, otherMember))
                .isInstanceOf(RingDesignException.class)
                .satisfies(ex -> assertThat(((RingDesignException) ex).getStatus()).isEqualTo(HttpStatus.FORBIDDEN));
    }
}
