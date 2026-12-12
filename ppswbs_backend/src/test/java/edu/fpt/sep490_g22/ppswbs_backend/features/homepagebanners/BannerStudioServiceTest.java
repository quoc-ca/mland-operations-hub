package edu.fpt.sep490_g22.ppswbs_backend.features.homepagebanners;

import com.fasterxml.jackson.databind.ObjectMapper;
import edu.fpt.sep490_g22.ppswbs_backend.features.accountmanagement.facade.AccountFacade;
import edu.fpt.sep490_g22.ppswbs_backend.features.accountmanagement.facade.ActorRole;
import edu.fpt.sep490_g22.ppswbs_backend.features.accountmanagement.facade.ActorStatus;
import edu.fpt.sep490_g22.ppswbs_backend.features.accountmanagement.facade.CurrentAccountActor;
import edu.fpt.sep490_g22.ppswbs_backend.features.homepagebanners.dao.HomepageBannerAuditRepository;
import edu.fpt.sep490_g22.ppswbs_backend.features.homepagebanners.dao.HomepageBannerIdempotencyRepository;
import edu.fpt.sep490_g22.ppswbs_backend.features.homepagebanners.dao.HomepageBannerSetRepository;
import edu.fpt.sep490_g22.ppswbs_backend.features.homepagebanners.dao.HomepageBannerSlideRepository;
import edu.fpt.sep490_g22.ppswbs_backend.features.homepagebanners.dto.BannerStudioDtos.*;
import edu.fpt.sep490_g22.ppswbs_backend.features.homepagebanners.entity.BannerLayoutMode;
import edu.fpt.sep490_g22.ppswbs_backend.features.homepagebanners.entity.BannerWorkspaceRole;
import edu.fpt.sep490_g22.ppswbs_backend.features.homepagebanners.entity.HomepageBannerSet;
import edu.fpt.sep490_g22.ppswbs_backend.features.homepagebanners.entity.HomepageBannerSlide;
import edu.fpt.sep490_g22.ppswbs_backend.features.homepagebanners.service.BannerStudioService;
import edu.fpt.sep490_g22.ppswbs_backend.features.homepagebanners.service.BannerValidationService;
import edu.fpt.sep490_g22.ppswbs_backend.features.homepagebanners.service.HomepageBannerErrorCode;
import edu.fpt.sep490_g22.ppswbs_backend.features.homepagebanners.service.HomepageBannerException;
import edu.fpt.sep490_g22.ppswbs_backend.features.productmanagement.facade.CatalogueSalesFacade;
import edu.fpt.sep490_g22.ppswbs_backend.features.productmanagement.facade.SharedMediaFacade;
import edu.fpt.sep490_g22.ppswbs_backend.features.workshopoperations.facade.WorkshopOperationsFacade;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.DisplayName;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.extension.ExtendWith;
import org.mockito.Mock;
import org.mockito.junit.jupiter.MockitoExtension;
import org.springframework.transaction.PlatformTransactionManager;
import org.springframework.transaction.TransactionStatus;
import org.springframework.transaction.support.SimpleTransactionStatus;

import java.util.List;
import java.util.Optional;
import java.util.UUID;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.ArgumentMatchers.eq;
import static org.mockito.Mockito.*;

@ExtendWith(MockitoExtension.class)
class BannerStudioServiceTest {

    @Mock
    private HomepageBannerSetRepository setRepository;
    @Mock
    private HomepageBannerSlideRepository slideRepository;
    @Mock
    private HomepageBannerAuditRepository auditRepository;
    @Mock
    private HomepageBannerIdempotencyRepository idempotencyRepository;
    @Mock
    private SharedMediaFacade sharedMediaFacade;
    @Mock
    private CatalogueSalesFacade catalogueSalesFacade;
    @Mock
    private WorkshopOperationsFacade workshopOperationsFacade;
    @Mock
    private AccountFacade accountFacade;
    @Mock
    private PlatformTransactionManager transactionManager;

    private BannerStudioService studioService;

    private final CurrentAccountActor managerA = new CurrentAccountActor(10L, ActorRole.MANAGER, ActorStatus.ACTIVE, true, List.of());
    private final CurrentAccountActor managerB = new CurrentAccountActor(20L, ActorRole.MANAGER, ActorStatus.ACTIVE, true, List.of());
    private final CurrentAccountActor staff = new CurrentAccountActor(30L, ActorRole.STAFF, ActorStatus.ACTIVE, true, List.of());

    @BeforeEach
    void setUp() {
        lenient().when(transactionManager.getTransaction(any())).thenReturn(new SimpleTransactionStatus());
        studioService = new BannerStudioService(
                setRepository,
                slideRepository,
                auditRepository,
                idempotencyRepository,
                new BannerValidationService(),
                sharedMediaFacade,
                catalogueSalesFacade,
                workshopOperationsFacade,
                accountFacade,
                new ObjectMapper(),
                transactionManager
        );
    }

    @Test
    @DisplayName("Rejects non-Manager actor with BANNER_ACCESS_DENIED")
    void rejectsNonManagerActor() {
        assertThatThrownBy(() -> studioService.loadStudio(staff))
                .isInstanceOf(HomepageBannerException.class)
                .extracting("code")
                .isEqualTo(HomepageBannerErrorCode.BANNER_ACCESS_DENIED);
    }

    @Test
    @DisplayName("Uploads media outside transaction, acquires draft lock, and blocks second Manager")
    void uploadAcquiresDraftLockAndBlocksOtherManager() {
        UUID cmdId = UUID.randomUUID();
        UUID mediaId = UUID.randomUUID();

        HomepageBannerSet emptyDraft = HomepageBannerSet.builder()
                .id(1L)
                .workspaceRole(BannerWorkspaceRole.DRAFT)
                .version(0L)
                .build();

        when(setRepository.findByWorkspaceRole(BannerWorkspaceRole.DRAFT)).thenReturn(Optional.empty());
        when(setRepository.findByWorkspaceRoleForUpdate(BannerWorkspaceRole.DRAFT)).thenReturn(Optional.of(emptyDraft));
        when(sharedMediaFacade.upload(eq("10"), eq(cmdId), eq("image/png"), any()))
                .thenReturn(new SharedMediaFacade.UploadResult(mediaId, "READY", "image/png", 128L));

        BannerMediaUploadResponse result = studioService.uploadDraftMedia(managerA, cmdId, "image/png", new byte[]{1, 2, 3});

        assertThat(result.mediaId()).isEqualTo(mediaId);
        verify(sharedMediaFacade).attachOwned("10", "homepagebanners", "DRAFT", mediaId);
        assertThat(emptyDraft.getDraftOwnerId()).isEqualTo("10");

        when(setRepository.findByWorkspaceRole(BannerWorkspaceRole.DRAFT)).thenReturn(Optional.of(emptyDraft));
        assertThatThrownBy(() -> studioService.uploadDraftMedia(managerB, UUID.randomUUID(), "image/png", new byte[]{1}))
                .isInstanceOf(HomepageBannerException.class)
                .extracting("code")
                .isEqualTo(HomepageBannerErrorCode.BANNER_DRAFT_LOCKED_BY_OTHER);
    }

    @Test
    @DisplayName("Rejects saveDraft on version mismatch with BANNER_VERSION_CONFLICT")
    void rejectsVersionMismatch() {
        HomepageBannerSet draftSet = HomepageBannerSet.builder()
                .id(1L)
                .workspaceRole(BannerWorkspaceRole.DRAFT)
                .version(2L)
                .draftOwnerId("10")
                .build();
        when(idempotencyRepository.findByActorIdAndActionAndIdempotencyKey("10", "SAVE_DRAFT", "idem-123456"))
                .thenReturn(Optional.empty());
        when(setRepository.findByWorkspaceRoleForUpdate(BannerWorkspaceRole.DRAFT)).thenReturn(Optional.of(draftSet));

        SaveBannerDraftRequest req = new SaveBannerDraftRequest(List.of());

        assertThatThrownBy(() -> studioService.saveDraft(managerA, "idem-123456", 1L, req))
                .isInstanceOf(HomepageBannerException.class)
                .extracting("code")
                .isEqualTo(HomepageBannerErrorCode.BANNER_VERSION_CONFLICT);
    }

    @Test
    @DisplayName("Discards draft, releases draft media, and records audit event")
    void discardDraftReleasesMediaAndAudits() {
        UUID mediaId = UUID.randomUUID();
        HomepageBannerSet draftSet = HomepageBannerSet.builder()
                .id(1L)
                .workspaceRole(BannerWorkspaceRole.DRAFT)
                .version(3L)
                .draftOwnerId("10")
                .draftOwnerName("Manager A")
                .build();
        HomepageBannerSlide slide = HomepageBannerSlide.builder()
                .id(11L)
                .bannerSetId(1L)
                .slideKey("slide-1")
                .displayOrder(0)
                .active(true)
                .primaryMediaId(mediaId)
                .scrimOpacity(35)
                .layoutMode(BannerLayoutMode.SHARED)
                .gridConfigJson("{}")
                .contentJson("{}")
                .build();

        when(idempotencyRepository.findByActorIdAndActionAndIdempotencyKey("10", "DISCARD_DRAFT", "idem-discard-1"))
                .thenReturn(Optional.empty());
        when(setRepository.findByWorkspaceRoleForUpdate(BannerWorkspaceRole.DRAFT)).thenReturn(Optional.of(draftSet));
        when(slideRepository.findByBannerSetIdOrderByDisplayOrderAsc(1L)).thenReturn(List.of(slide));
        when(setRepository.saveAndFlush(any())).thenAnswer(inv -> inv.getArgument(0));
        when(setRepository.findByWorkspaceRole(BannerWorkspaceRole.DRAFT)).thenReturn(Optional.of(draftSet));
        when(setRepository.findByWorkspaceRole(BannerWorkspaceRole.PUBLISHED)).thenReturn(Optional.empty());
        when(catalogueSalesFacade.listPublishedProducts()).thenReturn(List.of());
        when(workshopOperationsFacade.listPublishedPackages()).thenReturn(List.of());

        BannerStudioStateResponse response = studioService.discardDraft(managerA, "idem-discard-1", 3L);

        assertThat(response.hasDraft()).isFalse();
        verify(sharedMediaFacade).release("homepagebanners", "DRAFT", mediaId);
        verify(slideRepository).deleteByBannerSetId(1L);
        verify(auditRepository).save(any());
    }
}
