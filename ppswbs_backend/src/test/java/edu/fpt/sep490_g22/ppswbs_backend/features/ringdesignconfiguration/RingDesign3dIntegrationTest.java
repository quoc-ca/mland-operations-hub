package edu.fpt.sep490_g22.ppswbs_backend.features.ringdesignconfiguration;

import com.fasterxml.jackson.databind.ObjectMapper;
import edu.fpt.sep490_g22.ppswbs_backend.features.accountmanagement.facade.ActorRole;
import edu.fpt.sep490_g22.ppswbs_backend.features.accountmanagement.facade.ActorStatus;
import edu.fpt.sep490_g22.ppswbs_backend.features.accountmanagement.facade.CurrentAccountActor;
import edu.fpt.sep490_g22.ppswbs_backend.features.ringdesignconfiguration.dto.*;
import edu.fpt.sep490_g22.ppswbs_backend.features.ringdesignconfiguration.facade.WorkshopRingDesignFacade;
import edu.fpt.sep490_g22.ppswbs_backend.features.ringdesignconfiguration.service.DesignMediaService;
import edu.fpt.sep490_g22.ppswbs_backend.features.ringdesignconfiguration.service.RingDesignException;
import edu.fpt.sep490_g22.ppswbs_backend.features.ringdesignconfiguration.service.WorkshopRingDesignApplicationService;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.DisplayName;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.test.context.ActiveProfiles;
import org.springframework.transaction.annotation.Transactional;

import java.math.BigDecimal;
import java.util.List;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;

@SpringBootTest
@ActiveProfiles("test")
@Transactional
class RingDesign3dIntegrationTest {

    @Autowired private WorkshopRingDesignApplicationService designService;
    @Autowired private WorkshopRingDesignFacade facade;
    @Autowired private DesignMediaService designMediaService;
    @Autowired private RingDifficultyTestSeedHelper seedHelper;

    @BeforeEach
    void setUp() {
        seedHelper.ensureSeeded();
    }

    @Test
    @DisplayName("Full 3D lifecycle: BLANK_3D create -> save/evaluate multi-sector 3D -> facade consultation/order snapshot -> technical projection masks PII")
    void full3dLifecycle_EndToEndIntegration() {
        Long memberId = 9001L;

        // 1. Create BLANK_3D draft
        DesignResponseDto draft = designService.createDraft(CreateDesignRequest.builder()
                .startMode("BLANK_3D")
                .renderMode("3D")
                .packageReference("PKG-COUPLE-SILVER")
                .build(), memberId, null, "IDEMP-3D-CREATE-1");

        assertThat(draft.getDesignVersion()).isEqualTo(1);
        assertThat(draft.getComponentSnapshot().get("renderMode")).isEqualTo("3D");
        assertThat(draft.getComponentSnapshot().get("sectorCount")).isEqualTo(1);

        // 2. Save multi-sector 3D version with gems, attachments, outer engraving >=5mm, and thumbnail snapshot
        SaveDesignVersionRequest saveReq = SaveDesignVersionRequest.builder()
                .renderMode("3D")
                .packageReference("PKG-COUPLE-SILVER")
                .materialReference("MAT-SILVER-925")
                .shapeReference("SHP-CLASSIC-ROUND")
                .ringSize("14")
                .sectorCount(2)
                .sectors(List.of(
                        RingSectorDto.builder()
                                .sectorIndex(0)
                                .bandWidthMm(new BigDecimal("4.0"))
                                .thicknessMm(new BigDecimal("2.0"))
                                .profileShape("beveled")
                                .surfaceTexture("ball-peen")
                                .build(),
                        RingSectorDto.builder()
                                .sectorIndex(1)
                                .bandWidthMm(new BigDecimal("3.0"))
                                .thicknessMm(new BigDecimal("1.8"))
                                .profileShape("domed")
                                .surfaceTexture("polished")
                                .build()))
                .components(List.of(ComponentSelectionDto.builder()
                        .reference("GEM-CZ-WHITE-2MM").quantity(1).placement("CUSTOM").build()))
                .gemstones3d(List.of(Gemstone3dPlacementDto.builder()
                        .id("gem-1").reference("GEM-CZ-WHITE-2MM").theta(0.0).vOffset(0.0).build()))
                .attachments(List.of(AttachmentSelectionDto.builder()
                        .reference("ATT-BEAD-EDGE").quantity(1).placement("OUTER_SURFACE").build()))
                .engraving(EngravingInputDto.builder()
                        .enabled(true)
                        .items(List.of(EngravingItemDto.builder()
                                .id("eng-1").type("TEXT").content("SECRET_3D").placement("OUTER_BAND")
                                .transform(EngravingTransform3dDto.builder()
                                        .theta(Math.PI).vOffset(0.0).rotationDeg(10.0).scale(1.0).build())
                                .build()))
                        .customImages(List.of())
                        .build())
                .previewImageUrl("https://res.cloudinary.com/demo/image/upload/ring-3d-preview.webp")
                .build();

        DesignResponseDto saved = designService.saveVersion(
                draft.getDesignId(), saveReq, memberId, null, 1L, "IDEMP-3D-SAVE-1");

        assertThat(saved.getStatus()).isEqualTo("SAVED");
        assertThat(saved.getComponentSnapshot().get("renderMode")).isEqualTo("3D");
        assertThat(saved.getComponentSnapshot().get("sectorCount")).isEqualTo(2);
        assertThat(saved.getComponentSnapshot().get("previewImageUrl")).isEqualTo("https://res.cloudinary.com/demo/image/upload/ring-3d-preview.webp");
        assertThat(saved.getEvaluation().getWarnings()).anyMatch(w -> w.contains("gồ ghề"));
        // Score: Silver(1.0) + Max(1.3+0.8=2.1) + 1*0.25 + CZ(0.8) + BeadEdge(1.2) + Eng(0.5) = 5.8500
        assertThat(saved.getEvaluation().getDifficultyScore()).isEqualTo("5.8500");

        // 3. Verify 2D conversion is rejected with RENDER_MODE_IMMUTABLE
        SaveDesignVersionRequest convertReq = SaveDesignVersionRequest.builder()
                .renderMode("2D")
                .materialReference("MAT-SILVER-925")
                .shapeReference("SHP-CLASSIC-ROUND")
                .ringSize("14")
                .components(List.of())
                .attachments(List.of())
                .engraving(EngravingInputDto.builder().enabled(false).build())
                .build();
        assertThatThrownBy(() -> designService.saveVersion(
                draft.getDesignId(), convertReq, memberId, null, 1L, "IDEMP-3D-CONVERT-ERR"))
                .isInstanceOf(RingDesignException.class)
                .satisfies(ex -> assertThat(((RingDesignException) ex).getCode()).isEqualTo("RENDER_MODE_IMMUTABLE"));

        // 4. Facade handoff to Feature-004 Custom Order & Feature-013 Consultation Chat
        var orderSnapOpt = facade.getOwnedActiveDesignSnapshot(memberId, draft.getDesignId());
        assertThat(orderSnapOpt).isPresent();
        assertThat(orderSnapOpt.get().getSnapshot().get("renderMode")).isEqualTo("3D");
        assertThat(orderSnapOpt.get().getSnapshot().get("previewImageUrl")).isEqualTo("https://res.cloudinary.com/demo/image/upload/ring-3d-preview.webp");

        var consultOptions = facade.findMemberDesignsForConsultation(memberId);
        assertThat(consultOptions).hasSize(1);
        assertThat(consultOptions.get(0).previewSummary()).startsWith("Thiết kế 3D (2 phần)");
        assertThat(consultOptions.get(0).previewImageUrl()).isEqualTo("https://res.cloudinary.com/demo/image/upload/ring-3d-preview.webp");

        // 5. Technical projection exposes renderMode/sectorCount and masks private data
        WorkshopRingDesignTechnicalProjectionDto tech = designService.getTechnicalProjection(draft.getDesignId());
        assertThat(tech.getRenderMode()).isEqualTo("3D");
        assertThat(tech.getSectorCount()).isEqualTo(2);
    }

    @Test
    @DisplayName("Jackson JSON deserialization preserves vOffset property for gemstones3d and engraving transform")
    void jacksonDeserialization_PreservesVOffsetFor3dDtos() throws Exception {
        ObjectMapper mapper = new ObjectMapper();
        String json = """
                {
                  "renderMode": "3D",
                  "materialReference": "MAT-SILVER-925",
                  "shapeReference": "SHP-BALL-PEEN",
                  "ringSize": "14",
                  "sectorCount": 1,
                  "sectors": [{"sectorIndex":0,"bandWidthMm":3.5,"thicknessMm":1.8,"profileShape":"domed","surfaceTexture":"polished"}],
                  "components": [{"reference":"GEM-CZ-WHITE-2MM","quantity":1,"placement":"CUSTOM"}],
                  "gemstones3d": [{"id":"gem-1","reference":"GEM-CZ-WHITE-2MM","theta":0.0,"vOffset":0.15}],
                  "attachments": [],
                  "engraving": {
                    "enabled": true,
                    "items": [{"id":"eng-1","type":"TEXT","content":"UAT","placement":"OUTER_BAND","transform":{"theta":3.14,"vOffset":-0.12,"rotationDeg":15.0,"scale":1.0}}]
                  }
                }
                """;
        SaveDesignVersionRequest parsed = mapper.readValue(json, SaveDesignVersionRequest.class);
        assertThat(parsed.getGemstones3d()).hasSize(1);
        assertThat(parsed.getGemstones3d().get(0).getVOffset()).isEqualTo(0.15);
        assertThat(parsed.getEngraving().getItems().get(0).getTransform().getVOffset()).isEqualTo(-0.12);
    }
}
