package edu.fpt.sep490_g22.ppswbs_backend.features.ringdesignconfiguration;

import com.fasterxml.jackson.databind.ObjectMapper;
import edu.fpt.sep490_g22.ppswbs_backend.features.ringdesignconfiguration.dao.*;
import edu.fpt.sep490_g22.ppswbs_backend.features.ringdesignconfiguration.domain.*;
import edu.fpt.sep490_g22.ppswbs_backend.features.ringdesignconfiguration.dto.*;
import edu.fpt.sep490_g22.ppswbs_backend.features.ringdesignconfiguration.rules.ManagerDesignRuleAdapter;
import edu.fpt.sep490_g22.ppswbs_backend.features.ringdesignconfiguration.rules.RingDifficultyPolicyEvaluator;
import edu.fpt.sep490_g22.ppswbs_backend.features.ringdesignconfiguration.service.RingDifficultyPolicyAccessService;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.DisplayName;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.extension.ExtendWith;
import org.mockito.Mock;
import org.mockito.junit.jupiter.MockitoExtension;

import java.math.BigDecimal;
import java.util.List;
import java.util.Optional;

import static org.assertj.core.api.Assertions.assertThat;
import static org.mockito.Mockito.lenient;

@ExtendWith(MockitoExtension.class)
class RingDesign3dRuleAndFacadeTest {

    @Mock private RingMaterialRepository materialRepository;
    @Mock private RingShapeRepository shapeRepository;
    @Mock private RingGemstoneRepository gemstoneRepository;
    @Mock private RingAttachmentRepository attachmentRepository;
    @Mock private RingCatalogueModelRepository catalogueModelRepository;
    @Mock private RingDifficultyPolicyAccessService policyAccessService;

    private ManagerDesignRuleAdapter adapter;

    @BeforeEach
    void setUp() {
        adapter = new ManagerDesignRuleAdapter(
                materialRepository,
                shapeRepository,
                gemstoneRepository,
                attachmentRepository,
                catalogueModelRepository,
                null,
                new RingDifficultyPolicyEvaluator(),
                new ObjectMapper()
        );

        lenient().when(materialRepository.findByMaterialCode("MAT-SILVER-925")).thenReturn(Optional.of(RingMaterial.builder()
                .materialCode("MAT-SILVER-925")
                .materialName("Bạc 925")
                .unitPrice(new BigDecimal("900000.00"))
                .currency("VND")
                .difficultyScore(new BigDecimal("1.0000"))
                .isActive(true)
                .build()));
        lenient().when(shapeRepository.findByShapeCode("SHP-CLASSIC-ROUND")).thenReturn(Optional.of(RingShape.builder()
                .shapeCode("SHP-CLASSIC-ROUND")
                .shapeName("Tròn cổ điển")
                .priceAdjustment(BigDecimal.ZERO)
                .currency("VND")
                .difficultyScore(new BigDecimal("1.0000"))
                .isActive(true)
                .build()));
        lenient().when(gemstoneRepository.findByGemstoneCode("GEM-CZ-WHITE-2MM")).thenReturn(Optional.of(RingGemstone.builder()
                .gemstoneCode("GEM-CZ-WHITE-2MM")
                .gemstoneName("Đá CZ Trắng 2mm")
                .unitPrice(new BigDecimal("50000.00"))
                .currency("VND")
                .difficultyScore(new BigDecimal("0.8000"))
                .maxQuantity(10)
                .isActive(true)
                .build()));
        lenient().when(attachmentRepository.findByAttachmentCode("ATT-BEAD-EDGE")).thenReturn(Optional.of(RingAttachment.builder()
                .attachmentCode("ATT-BEAD-EDGE")
                .attachmentName("Viền hạt bi Milgrain")
                .unitPrice(new BigDecimal("100000.00"))
                .currency("VND")
                .difficultyScore(new BigDecimal("1.2000"))
                .maxQuantity(2)
                .isActive(true)
                .build()));
    }

    @Test
    @DisplayName("3D allows OUTER_BAND engraving with gemstones when >=5.0mm, while 2D keeps strict block")
    void outerEngravingWithGemstones_3dAllowedWithClearance_2dBlocked() {
        List<RingSectorDto> sectors = List.of(RingSectorDto.builder()
                .sectorIndex(0)
                .bandWidthMm(new BigDecimal("4.0"))
                .thicknessMm(new BigDecimal("2.0"))
                .profileShape("beveled")
                .surfaceTexture("ball-peen")
                .build());

        SaveDesignVersionRequest req3d = SaveDesignVersionRequest.builder()
                .renderMode("3D")
                .sectorCount(1)
                .sectors(sectors)
                .materialReference("MAT-SILVER-925")
                .shapeReference("SHP-CLASSIC-ROUND")
                .ringSize("14")
                .components(List.of(ComponentSelectionDto.builder().reference("GEM-CZ-WHITE-2MM").quantity(1).placement("CUSTOM").build()))
                .gemstones3d(List.of(Gemstone3dPlacementDto.builder().id("gem-1").reference("GEM-CZ-WHITE-2MM").theta(0.0).vOffset(0.0).build()))
                .attachments(List.of())
                .engraving(EngravingInputDto.builder()
                        .enabled(true)
                        .items(List.of(EngravingItemDto.builder()
                                .id("e1").type("TEXT").content("2026").placement("OUTER_BAND")
                                .transform(EngravingTransform3dDto.builder()
                                        .theta(Math.PI).vOffset(0.0).rotationDeg(15.0).scale(1.0).build())
                                .build()))
                        .build())
                .build();

        ValidationResultDto val3d = adapter.validateCompatibility(req3d, null);
        assertThat(val3d.isValid()).isTrue();

        EvaluationResultDto eval3d = adapter.evaluate(req3d);
        // Material(1.0) + Max_sector(beveled 1.3 + ball-peen 0.8 = 2.1) + Gem(0.8) + Eng(0.5) = 4.4000
        assertThat(eval3d.getDifficultyScore()).isEqualTo("4.4000");
        assertThat(eval3d.getWarnings()).anyMatch(w -> w.contains("gồ ghề"));

        // 2D backward compatibility: same outer engraving + gemstone is rejected
        SaveDesignVersionRequest req2d = SaveDesignVersionRequest.builder()
                .renderMode("2D")
                .materialReference("MAT-SILVER-925")
                .shapeReference("SHP-CLASSIC-ROUND")
                .ringSize("14")
                .components(req3d.getComponents())
                .attachments(List.of())
                .engraving(req3d.getEngraving())
                .build();
        ValidationResultDto val2d = adapter.validateCompatibility(req2d, null);
        assertThat(val2d.isValid()).isFalse();
        assertThat(val2d.getReasons()).anyMatch(r -> r.contains("không thể khắc lazer"));
    }

    @Test
    @DisplayName("3D evaluates multi-sector integral mass and adds multiSectorBonus per distinct sector")
    void multiSectorIntegralMassAndDifficultyBonus() {
        List<RingSectorDto> sectors = List.of(
                RingSectorDto.builder()
                        .sectorIndex(0)
                        .bandWidthMm(new BigDecimal("4.0"))
                        .thicknessMm(new BigDecimal("2.0"))
                        .profileShape("knife-edge") // 1.5
                        .surfaceTexture("knurled")  // 0.9 -> sum = 2.4
                        .build(),
                RingSectorDto.builder()
                        .sectorIndex(1)
                        .bandWidthMm(new BigDecimal("2.0"))
                        .thicknessMm(new BigDecimal("1.5"))
                        .profileShape("domed")      // 1.0
                        .surfaceTexture("polished") // 0.0 -> sum = 1.0
                        .build()
        );

        SaveDesignVersionRequest req = SaveDesignVersionRequest.builder()
                .renderMode("3D")
                .sectorCount(2)
                .sectors(sectors)
                .materialReference("MAT-SILVER-925")
                .shapeReference("SHP-CLASSIC-ROUND")
                .ringSize("10") // P = 50mm
                .components(List.of())
                .attachments(List.of())
                .engraving(EngravingInputDto.builder().enabled(false).build())
                .build();

        EvaluationResultDto eval = adapter.evaluate(req);
        // Material(1.0) + MaxSector(2.4) + 1 distinct extra * 0.25 = 3.6500
        assertThat(eval.getDifficultyScore()).isEqualTo("3.6500");

        // Vol0 = (50 + pi*2)*2*4 = 450.26548, Vol1 = (50 + pi*1.5)*1.5*2 = 164.13716
        // Mean cm3 = (450.26548 + 164.13716)/2/1000 = 0.307201 -> * 10.36 = 3.18g -> excess 0.18g -> 21,600đ
        assertThat(eval.getEstimatedWeightGrams()).isEqualTo("3.18");
        assertThat(eval.getExcessMaterialCost()).isEqualTo("21600.00");
        assertThat(eval.getEstimatedPrice()).isEqualTo("921600.00");
    }

    @Test
    @DisplayName("Engraving allows up to 2 TEXT and 2 SYMBOL items independently while rejecting 3rd TEXT item")
    void engravingQuotas_allowTwoTextAndOneSymbolIndependently_blockThirdText() {
        List<RingSectorDto> sectors = List.of(RingSectorDto.builder()
                .sectorIndex(0)
                .bandWidthMm(new BigDecimal("4.0"))
                .thicknessMm(new BigDecimal("2.0"))
                .profileShape("domed")
                .surfaceTexture("polished")
                .build());

        SaveDesignVersionRequest validCombo = SaveDesignVersionRequest.builder()
                .renderMode("3D")
                .sectorCount(1)
                .sectors(sectors)
                .materialReference("MAT-SILVER-925")
                .shapeReference("SHP-CLASSIC-ROUND")
                .ringSize("14")
                .components(List.of())
                .attachments(List.of())
                .engraving(EngravingInputDto.builder()
                        .enabled(true)
                        .items(List.of(
                                EngravingItemDto.builder().id("t1").type("TEXT").content("MLAND").placement("INNER_BAND").build(),
                                EngravingItemDto.builder().id("t2").type("TEXT").content("2026").placement("INNER_BAND").build(),
                                EngravingItemDto.builder().id("s1").type("SYMBOL").content("HEART").placement("OUTER_BAND").build()
                        ))
                        .build())
                .build();

        ValidationResultDto validResult = adapter.validateCompatibility(validCombo, null);
        assertThat(validResult.isValid()).isTrue();

        SaveDesignVersionRequest tooManyText = SaveDesignVersionRequest.builder()
                .renderMode("3D")
                .sectorCount(1)
                .sectors(sectors)
                .materialReference("MAT-SILVER-925")
                .shapeReference("SHP-CLASSIC-ROUND")
                .ringSize("14")
                .components(List.of())
                .attachments(List.of())
                .engraving(EngravingInputDto.builder()
                        .enabled(true)
                        .items(List.of(
                                EngravingItemDto.builder().id("t1").type("TEXT").content("A").placement("INNER_BAND").build(),
                                EngravingItemDto.builder().id("t2").type("TEXT").content("B").placement("INNER_BAND").build(),
                                EngravingItemDto.builder().id("t3").type("TEXT").content("C").placement("OUTER_BAND").build()
                        ))
                        .build())
                .build();

        ValidationResultDto rejected = adapter.validateCompatibility(tooManyText, null);
        assertThat(rejected.isValid()).isFalse();
        assertThat(rejected.getReasons()).anyMatch(r -> r.contains("TEXT_ENGRAVING_LIMIT_EXCEEDED"));
    }
}
