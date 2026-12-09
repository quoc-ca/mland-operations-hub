package edu.fpt.sep490_g22.ppswbs_backend.features.ringdesignconfiguration;

import com.fasterxml.jackson.databind.ObjectMapper;
import edu.fpt.sep490_g22.ppswbs_backend.features.accountmanagement.facade.AccountFacade;
import edu.fpt.sep490_g22.ppswbs_backend.features.accountmanagement.facade.ActorRole;
import edu.fpt.sep490_g22.ppswbs_backend.features.accountmanagement.facade.ActorStatus;
import edu.fpt.sep490_g22.ppswbs_backend.features.accountmanagement.facade.CurrentAccountActor;
import edu.fpt.sep490_g22.ppswbs_backend.features.productmanagement.facade.SharedMediaFacade;
import edu.fpt.sep490_g22.ppswbs_backend.features.ringdesignconfiguration.dao.*;
import edu.fpt.sep490_g22.ppswbs_backend.features.ringdesignconfiguration.domain.*;
import edu.fpt.sep490_g22.ppswbs_backend.features.ringdesignconfiguration.dto.EvaluationResultDto;
import edu.fpt.sep490_g22.ppswbs_backend.features.ringdesignconfiguration.dto.ManagerRingModelDtos.*;
import edu.fpt.sep490_g22.ppswbs_backend.features.ringdesignconfiguration.rules.DesignOptionRulesPort;
import edu.fpt.sep490_g22.ppswbs_backend.features.ringdesignconfiguration.service.ManagerRingModelService;
import edu.fpt.sep490_g22.ppswbs_backend.features.ringdesignconfiguration.service.RingDesignException;
import edu.fpt.sep490_g22.ppswbs_backend.features.ringdesignconfiguration.service.RingModelSseService;
import edu.fpt.sep490_g22.ppswbs_backend.features.workshopoperations.facade.WorkshopOperationsFacade;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.DisplayName;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.extension.ExtendWith;
import org.mockito.Mock;
import org.mockito.junit.jupiter.MockitoExtension;
import org.springframework.transaction.PlatformTransactionManager;
import org.springframework.transaction.support.SimpleTransactionStatus;

import java.util.List;
import java.util.Optional;
import java.util.UUID;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.Mockito.*;

@ExtendWith(MockitoExtension.class)
class ManagerRingModelServiceTest {

    @Mock private RingCatalogueModelRepository modelRepository;
    @Mock private RingCatalogueModelAuditRepository auditRepository;
    @Mock private RingDesignRepository ringDesignRepository;
    @Mock private RingMaterialRepository materialRepository;
    @Mock private RingShapeRepository shapeRepository;
    @Mock private RingGemstoneRepository gemstoneRepository;
    @Mock private RingAttachmentRepository attachmentRepository;
    @Mock private DesignOptionRulesPort designOptionRulesPort;
    @Mock private SharedMediaFacade sharedMediaFacade;
    @Mock private WorkshopOperationsFacade workshopOperationsFacade;
    @Mock private AccountFacade accountFacade;
    @Mock private RingModelSseService sseService;
    @Mock private PlatformTransactionManager transactionManager;

    private ManagerRingModelService service;

    private final CurrentAccountActor managerA = new CurrentAccountActor(10L, ActorRole.MANAGER, ActorStatus.ACTIVE, true, List.of());
    private final CurrentAccountActor managerB = new CurrentAccountActor(20L, ActorRole.MANAGER, ActorStatus.ACTIVE, true, List.of());
    private final CurrentAccountActor staff = new CurrentAccountActor(30L, ActorRole.STAFF, ActorStatus.ACTIVE, true, List.of());

    @BeforeEach
    void setUp() {
        lenient().when(transactionManager.getTransaction(any())).thenReturn(new SimpleTransactionStatus());
        service = new ManagerRingModelService(
                modelRepository,
                auditRepository,
                ringDesignRepository,
                materialRepository,
                shapeRepository,
                gemstoneRepository,
                attachmentRepository,
                designOptionRulesPort,
                sharedMediaFacade,
                workshopOperationsFacade,
                accountFacade,
                sseService,
                new ObjectMapper(),
                transactionManager
        );
    }

    @Test
    @DisplayName("Rejects non-Manager actor with DESIGN_MODEL_MANAGEMENT_DENIED")
    void rejectsNonManager() {
        assertThatThrownBy(() -> service.listModels(staff))
                .isInstanceOf(RingDesignException.class)
                .extracting("code")
                .isEqualTo("DESIGN_MODEL_MANAGEMENT_DENIED");
    }

    @Test
    @DisplayName("Acquires edit lock for Manager A, broadcasts SSE, and blocks Manager B with 409 lock conflict")
    void acquireEditLockAndBlockOtherManager() {
        RingCatalogueModel model = RingCatalogueModel.builder()
                .id(1L)
                .modelCode("MOD-TEST")
                .name("Test Ring")
                .materialReference("MAT-SILVER-925")
                .shapeReference("SHP-CLASSIC-ROUND")
                .isActive(false)
                .editStatus(RingModelEditStatus.IDLE)
                .build();

        when(modelRepository.findByModelCodeForUpdate("MOD-TEST")).thenReturn(Optional.of(model));
        when(modelRepository.save(any())).thenAnswer(inv -> inv.getArgument(0));
        when(workshopOperationsFacade.listPublishedPackages()).thenReturn(List.of());
        when(designOptionRulesPort.evaluate(any())).thenReturn(EvaluationResultDto.builder()
                .difficultyScore("1.50")
                .difficultyLevel(DifficultyLevel.EASY)
                .estimatedPrice("850000")
                .recommendationCode(RecommendationCode.SIGNATURE_SILVER)
                .build());

        ManagerRingModelDto locked = service.acquireEditLock(managerA, "MOD-TEST", "idem-lock-1");

        assertThat(locked.editStatus()).isEqualTo("UPDATING");
        assertThat(locked.lockedBy()).isEqualTo("10");
        verify(sseService).broadcastLockEvent(any());
        verify(auditRepository).save(any());

        assertThatThrownBy(() -> service.acquireEditLock(managerB, "MOD-TEST", "idem-lock-2"))
                .isInstanceOf(RingDesignException.class)
                .extracting("code")
                .isEqualTo("DESIGN_MODEL_LOCK_CONFLICT");
    }

    @Test
    @DisplayName("Blocks activation when TOO_RISKY or imageMediaId is null")
    void blocksActivationWhenTooRiskyOrMissingImage() {
        when(modelRepository.findByModelCode("MOD-RISKY")).thenReturn(Optional.empty());
        when(workshopOperationsFacade.listPublishedPackages()).thenReturn(List.of());
        when(materialRepository.findByMaterialCode("MAT-SILVER-925")).thenReturn(Optional.of(new RingMaterial()));
        when(shapeRepository.findByShapeCode("SHP-CLASSIC-ROUND")).thenReturn(Optional.of(new RingShape()));
        when(designOptionRulesPort.evaluate(any())).thenReturn(EvaluationResultDto.builder()
                .difficultyScore("4.95")
                .difficultyLevel(DifficultyLevel.TOO_RISKY)
                .estimatedPrice("1200000")
                .build());

        CreateRingModelRequest req = new CreateRingModelRequest(
                "MOD-RISKY",
                "PKG-COUPLE-SILVER",
                "Risky Ring",
                "Desc",
                "MAT-SILVER-925",
                "SHP-CLASSIC-ROUND",
                new DefaultComponentsPayload(List.of(), List.of()),
                UUID.randomUUID(),
                true
        );

        assertThatThrownBy(() -> service.createModel(managerA, "idem-create-1", req))
                .isInstanceOf(RingDesignException.class)
                .extracting("code")
                .isEqualTo("DESIGN_MODEL_ACTIVATION_INVALID");
    }

    @Test
    @DisplayName("Blocks hard delete when saved customer designs reference modelCode")
    void blocksHardDeleteWhenReferenced() {
        RingCatalogueModel model = RingCatalogueModel.builder()
                .id(1L)
                .modelCode("MOD-USED")
                .editStatus(RingModelEditStatus.IDLE)
                .build();
        when(modelRepository.findByModelCodeForUpdate("MOD-USED")).thenReturn(Optional.of(model));
        when(ringDesignRepository.existsBySourceModelReference("MOD-USED")).thenReturn(true);

        assertThatThrownBy(() -> service.hardDeleteModel(managerA, "MOD-USED", "idem-del-1"))
                .isInstanceOf(RingDesignException.class)
                .extracting("code")
                .isEqualTo("DESIGN_MODEL_CONFLICT");
    }
}
