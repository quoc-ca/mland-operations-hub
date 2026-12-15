package edu.fpt.sep490_g22.ppswbs_backend.features.ringdesignconfiguration;

import com.fasterxml.jackson.databind.ObjectMapper;
import edu.fpt.sep490_g22.ppswbs_backend.features.accountmanagement.facade.AccountFacade;
import edu.fpt.sep490_g22.ppswbs_backend.features.accountmanagement.facade.ActorRole;
import edu.fpt.sep490_g22.ppswbs_backend.features.accountmanagement.facade.ActorStatus;
import edu.fpt.sep490_g22.ppswbs_backend.features.accountmanagement.facade.CurrentAccountActor;
import edu.fpt.sep490_g22.ppswbs_backend.features.productmanagement.facade.SharedMediaFacade;
import edu.fpt.sep490_g22.ppswbs_backend.features.ringdesignconfiguration.dao.*;
import edu.fpt.sep490_g22.ppswbs_backend.features.ringdesignconfiguration.domain.*;
import edu.fpt.sep490_g22.ppswbs_backend.features.ringdesignconfiguration.dto.*;
import edu.fpt.sep490_g22.ppswbs_backend.features.ringdesignconfiguration.dto.ManagerRingModelDtos.*;
import edu.fpt.sep490_g22.ppswbs_backend.features.ringdesignconfiguration.rules.DesignOptionRulesPort;
import edu.fpt.sep490_g22.ppswbs_backend.features.ringdesignconfiguration.service.*;
import edu.fpt.sep490_g22.ppswbs_backend.features.workshopoperations.facade.WorkshopOperationsFacade;
import edu.fpt.sep490_g22.ppswbs_backend.features.workshopoperations.facade.WorkshopOperationsFacade.PublishedPackageRef;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.DisplayName;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.extension.ExtendWith;
import org.mockito.Mock;
import org.mockito.junit.jupiter.MockitoExtension;
import org.springframework.transaction.PlatformTransactionManager;
import org.springframework.transaction.support.SimpleTransactionStatus;

import java.math.BigDecimal;
import java.time.Instant;
import java.util.List;
import java.util.Optional;
import java.util.UUID;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.Mockito.*;

@ExtendWith(MockitoExtension.class)
class RingDesignT041aAndT041bTest {

    @Mock private RingDifficultyTierRecommendationRepository tierRepo;
    @Mock private RingDifficultyTierRecommendationAuditRepository tierAuditRepo;
    @Mock private WorkshopOperationsFacade workshopOperationsFacade;
    @Mock private RingDesignIdempotencyService idempotencyService;

    @Mock private RingCatalogueModelRepository modelRepo;
    @Mock private RingCatalogueModelAuditRepository modelAuditRepo;
    @Mock private RingDesignRepository designRepo;
    @Mock private RingMaterialRepository materialRepo;
    @Mock private RingShapeRepository shapeRepo;
    @Mock private RingGemstoneRepository gemstoneRepo;
    @Mock private RingAttachmentRepository attachmentRepo;
    @Mock private DesignOptionRulesPort rulesPort;
    @Mock private SharedMediaFacade sharedMediaFacade;
    @Mock private AccountFacade accountFacade;
    @Mock private RingModelSseService sseService;
    @Mock private PlatformTransactionManager transactionManager;
    @Mock private GuestDesignSessionService guestSessionService;

    private final ObjectMapper objectMapper = new ObjectMapper();
    private final CurrentAccountActor manager = new CurrentAccountActor(10L, ActorRole.MANAGER, ActorStatus.ACTIVE, true, List.of());

    private ManagerDifficultyTierRecommendationService tierService;
    private ManagerRingModelService modelService;
    private WorkshopRingDesignApplicationService designService;

    @BeforeEach
    void setUp() {
        lenient().when(transactionManager.getTransaction(any())).thenReturn(new SimpleTransactionStatus());
        tierService = new ManagerDifficultyTierRecommendationService(
                tierRepo, tierAuditRepo, workshopOperationsFacade, idempotencyService, objectMapper);
        modelService = new ManagerRingModelService(
                modelRepo, modelAuditRepo, designRepo, materialRepo, shapeRepo,
                gemstoneRepo, attachmentRepo, rulesPort, sharedMediaFacade,
                accountFacade, sseService, objectMapper, transactionManager);
        designService = new WorkshopRingDesignApplicationService(
                designRepo, modelRepo, guestSessionService, idempotencyService,
                rulesPort, objectMapper, null, tierService);
    }

    @Test
    @DisplayName("T041a: getMappings flags stalePackageWarning when mapped 003.2 package is unpublished")
    void getMappings_FlagsStalePackage() {
        when(tierRepo.findAllByOrderByDifficultyLevelAsc()).thenReturn(List.of(
                RingDifficultyTierRecommendation.builder().difficultyLevel(DifficultyLevel.EASY).packageReference("101").updatedAt(Instant.now()).build(),
                RingDifficultyTierRecommendation.builder().difficultyLevel(DifficultyLevel.MEDIUM).packageReference("999").updatedAt(Instant.now()).build()
        ));
        when(workshopOperationsFacade.listPublishedPackages()).thenReturn(List.of(
                new PublishedPackageRef("101", "Basic Silver", "Phù hợp người mới")
        ));

        List<DifficultyTierRecommendationDto> result = tierService.getMappings(manager);

        assertThat(result).hasSize(4);
        assertThat(result.get(0).difficultyLevel()).isEqualTo(DifficultyLevel.EASY);
        assertThat(result.get(0).stalePackageWarning()).isFalse();
        assertThat(result.get(0).packageName()).isEqualTo("Basic Silver");
        assertThat(result.get(1).difficultyLevel()).isEqualTo(DifficultyLevel.MEDIUM);
        assertThat(result.get(1).stalePackageWarning()).isTrue();
    }

    @Test
    @DisplayName("T041a: updateMappings rejects TOO_RISKY and persists valid 4-tier mappings with audit")
    void updateMappings_ValidatesAndPersists() {
        UpdateDifficultyTierRecommendationsRequest badReq = new UpdateDifficultyTierRecommendationsRequest(List.of(
                new DifficultyTierMappingItem(DifficultyLevel.EASY, "101"),
                new DifficultyTierMappingItem(DifficultyLevel.MEDIUM, "102"),
                new DifficultyTierMappingItem(DifficultyLevel.HARD, "103"),
                new DifficultyTierMappingItem(DifficultyLevel.TOO_RISKY, "104")
        ));
        assertThatThrownBy(() -> tierService.updateMappings(manager, "idem-tier-1", badReq))
                .isInstanceOf(RingDesignException.class)
                .extracting("code")
                .isEqualTo("DESIGN_TIER_RECOMMENDATION_INVALID");

        when(workshopOperationsFacade.listPublishedPackages()).thenReturn(List.of(
                new PublishedPackageRef("101", "Pkg Easy", "Mô tả Easy"),
                new PublishedPackageRef("102", "Pkg Medium", "Mô tả Medium")
        ));
        when(tierRepo.findAllByOrderByDifficultyLevelAsc()).thenReturn(List.of());

        UpdateDifficultyTierRecommendationsRequest validReq = new UpdateDifficultyTierRecommendationsRequest(List.of(
                new DifficultyTierMappingItem(DifficultyLevel.EASY, "101"),
                new DifficultyTierMappingItem(DifficultyLevel.MEDIUM, "102"),
                new DifficultyTierMappingItem(DifficultyLevel.HARD, "102"),
                new DifficultyTierMappingItem(DifficultyLevel.VERY_HARD, "102")
        ));
        List<DifficultyTierRecommendationDto> saved = tierService.updateMappings(manager, "idem-tier-2", validReq);

        assertThat(saved).hasSize(4);
        verify(tierRepo).saveAll(any());
        verify(tierAuditRepo).save(any());

        when(tierRepo.findById(DifficultyLevel.EASY)).thenReturn(Optional.of(
                RingDifficultyTierRecommendation.builder().difficultyLevel(DifficultyLevel.EASY).packageReference("101").build()));
        var resolved = tierService.resolveRecommendation(DifficultyLevel.EASY);
        assertThat(resolved.recommendationCode()).isEqualTo(RecommendationCode.TIER_MAPPED);
        assertThat(resolved.packageReference()).isEqualTo("101");
        assertThat(resolved.reason()).isEqualTo("Mô tả Easy");
    }

    @Test
    @DisplayName("T041b: createModel 3D rejects defaultComponents.components and accepts valid 3D preset")
    void createModel3d_ValidatesGemstonesAndSaves() {
        when(modelRepo.findByModelCode("MOD-3D-01")).thenReturn(Optional.empty());
        when(materialRepo.findByMaterialCode("MAT-SILVER-925")).thenReturn(Optional.of(new RingMaterial()));
        when(shapeRepositoryFind("SHP-CLASSIC-ROUND")).thenReturn(Optional.of(new RingShape()));

        Default3dConfigPayload valid3d = new Default3dConfigPayload(
                2,
                List.of(
                        new RingModelSectorDto(0, "domed", "polished", new BigDecimal("3.5"), new BigDecimal("1.8")),
                        new RingModelSectorDto(1, "beveled", "matte", new BigDecimal("3.5"), new BigDecimal("1.8"))
                ),
                List.of()
        );

        CreateRingModelRequest badReq = new CreateRingModelRequest(
                "MOD-3D-01", "3D", "3D Model", "Desc",
                "MAT-SILVER-925", "SHP-CLASSIC-ROUND",
                new DefaultComponentsPayload(List.of(new ComponentDefaultDto("GEM-CZ-WHITE-2MM", 1, "CENTER")), List.of()),
                valid3d, UUID.randomUUID(), true
        );

        assertThatThrownBy(() -> modelService.createModel(manager, "idem-3d-1", badReq))
                .isInstanceOf(RingDesignException.class)
                .extracting("code")
                .isEqualTo("DESIGN_MODEL_VALIDATION_FAILED");

        when(rulesPort.evaluate(any())).thenReturn(EvaluationResultDto.builder()
                .difficultyScore("3.5000")
                .difficultyLevel(DifficultyLevel.MEDIUM)
                .estimatedPrice("950000")
                .build());
        when(modelRepo.save(any())).thenAnswer(inv -> inv.getArgument(0));

        CreateRingModelRequest goodReq = new CreateRingModelRequest(
                "MOD-3D-01", "3D", "3D Model", "Desc",
                "MAT-SILVER-925", "SHP-CLASSIC-ROUND",
                new DefaultComponentsPayload(List.of(), List.of()),
                valid3d, UUID.randomUUID(), true
        );
        ManagerRingModelDto dto = modelService.createModel(manager, "idem-3d-2", goodReq);

        assertThat(dto.renderMode()).isEqualTo("3D");
        assertThat(dto.default3dConfig()).isNotNull();
        assertThat(dto.default3dConfig().sectorCount()).isEqualTo(2);
    }

    @Test
    @DisplayName("T041b & T041a: createDesign blocks cross-mode PUBLISHED_MODEL and getDesign resolves legacy rows dynamically")
    void createDesignCrossModeBlockedAndLegacyDesignResolvedDynamically() {
        RingCatalogueModel model3d = RingCatalogueModel.builder()
                .modelCode("MOD-3D-01")
                .renderMode("3D")
                .materialReference("MAT-SILVER-925")
                .shapeReference("SHP-CLASSIC-ROUND")
                .default3dConfigJson("{\"sectorCount\":1,\"sectors\":[{\"sectorIndex\":0,\"profileShape\":\"domed\",\"surfaceTexture\":\"polished\"}],\"gemstones3d\":[]}")
                .build();
        when(modelRepo.findByModelCode("MOD-3D-01")).thenReturn(Optional.of(model3d));

        CreateDesignRequest crossModeReq = CreateDesignRequest.builder()
                .startMode("PUBLISHED_MODEL")
                .sourceModelReference("MOD-3D-01")
                .renderMode("2D")
                .build();

        assertThatThrownBy(() -> designService.createDraft(crossModeReq, 100L, null, "idem-cross-1"))
                .isInstanceOf(RingDesignException.class)
                .extracting("code")
                .isEqualTo("DESIGN_OPTION_INVALID");

        RingDesign legacyDesign = RingDesign.builder()
                .designReference("DSG-LEGACY")
                .designVersion(1)
                .ownerType(RingDesignOwnerType.MEMBER)
                .ownerReference("100")
                .materialReference("MAT-SILVER-925")
                .shapeReference("SHP-CLASSIC-ROUND")
                .ringSize("8")
                .difficultyLevel("HARD")
                .recommendationCode("WAX_CASTING")
                .recommendedPackageReference("PKG-WAX-CASTING")
                .componentSnapshot("{\"renderMode\":\"2D\",\"components\":[],\"attachments\":[]}")
                .estimatedPrice(new BigDecimal("900000"))
                .difficultyScore(new BigDecimal("7.5000"))
                .build();
        when(designRepo.findLatestByDesignReference("DSG-LEGACY")).thenReturn(Optional.of(legacyDesign));
        when(rulesPort.validateCompatibility(any(), any())).thenReturn(ValidationResultDto.builder().valid(true).reasons(List.of()).build());
        when(tierRepo.findById(DifficultyLevel.HARD)).thenReturn(Optional.of(
                RingDifficultyTierRecommendation.builder().difficultyLevel(DifficultyLevel.HARD).packageReference("205").build()));
        when(workshopOperationsFacade.listPublishedPackages()).thenReturn(List.of(
                new PublishedPackageRef("205", "Silver Clay Advanced", "Gói Silver Clay nâng cao")
        ));

        DesignResponseDto response = designService.getDesign("DSG-LEGACY", 100L, null);
        assertThat(response.getEvaluation().getRecommendationCode()).isEqualTo(RecommendationCode.TIER_MAPPED);
        assertThat(response.getEvaluation().getRecommendedPackageReference()).isEqualTo("205");
        assertThat(response.getEvaluation().getRecommendationReason()).isEqualTo("Gói Silver Clay nâng cao");
    }

    private Optional<RingShape> shapeRepositoryFind(String code) {
        return shapeRepo.findByShapeCode(code);
    }
}
