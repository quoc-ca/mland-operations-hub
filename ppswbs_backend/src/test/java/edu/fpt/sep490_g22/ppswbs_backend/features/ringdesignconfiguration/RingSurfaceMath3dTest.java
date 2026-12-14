package edu.fpt.sep490_g22.ppswbs_backend.features.ringdesignconfiguration;

import edu.fpt.sep490_g22.ppswbs_backend.features.ringdesignconfiguration.dto.*;
import edu.fpt.sep490_g22.ppswbs_backend.features.ringdesignconfiguration.rules.RingSurfaceMath3d;
import org.junit.jupiter.api.DisplayName;
import org.junit.jupiter.api.Test;

import java.math.BigDecimal;
import java.util.List;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.within;

class RingSurfaceMath3dTest {

    @Test
    @DisplayName("Perimeter and inner radius follow P = size + 40 and R_in = P / 2pi")
    void ringSizePerimeterAndRadius() {
        assertThat(RingSurfaceMath3d.parsePerimeterMm("8")).isCloseTo(48.0, within(1e-6));
        assertThat(RingSurfaceMath3d.innerRadiusMm("8")).isCloseTo(48.0 / (2.0 * Math.PI), within(1e-6));
        assertThat(RingSurfaceMath3d.innerRadiusMm("6")).isCloseTo(46.0 / (2.0 * Math.PI), within(1e-6));
        assertThat(RingSurfaceMath3d.innerRadiusMm("29")).isCloseTo(69.0 / (2.0 * Math.PI), within(1e-6));
    }

    @Test
    @DisplayName("Auto-fitted engraving box shrinks when rotated or band is narrow and never exceeds single-face |v|<=0.40")
    void autoFittedEngravingBox_ClampsAndShrinksToSafeBandHeight() {
        // 160x160 custom image base box is 2.6x2.6mm; rotated 45 deg at scale=2.0 -> H_proj ~ 7.35mm
        // Narrow band width = 2.0mm -> H_safe = 0.78 * 2.0 = 1.56mm
        var box = RingSurfaceMath3d.computeAutoFittedEngravingBox(
                2.6, 2.6, 2.0, 45.0, 2.0, 0.35);

        assertThat(box.autoResized()).isTrue();
        double hProj = box.widthMm() * Math.abs(Math.sin(Math.toRadians(45.0)))
                + box.heightMm() * Math.abs(Math.cos(Math.toRadians(45.0)));
        assertThat(hProj).isLessThanOrEqualTo(0.78 * 2.0 + 1e-6);

        double halfRatio = hProj / (2.0 * 2.0);
        assertThat(Math.abs(box.clampedVOffset()) + halfRatio).isLessThanOrEqualTo(0.40 + 1e-6);
    }

    @Test
    @DisplayName("3D clearance detects <5.0mm gemstone spacing and <5.0mm outer engraving overlap while allowing >=5.0mm opposite placement")
    void validateClearance3d_GemstonesAndOuterEngraving() {
        List<RingSectorDto> sectors = List.of(RingSectorDto.builder()
                .sectorIndex(0)
                .bandWidthMm(new BigDecimal("4.0"))
                .thicknessMm(new BigDecimal("2.0"))
                .profileShape("domed")
                .surfaceTexture("polished")
                .build());

        // Opposite sides theta=0 vs theta=pi on size 10 (innerR=7.96mm, outerR~9.96mm -> diameter ~20mm >> 5mm)
        SaveDesignVersionRequest validReq = SaveDesignVersionRequest.builder()
                .renderMode("3D")
                .ringSize("10")
                .sectorCount(1)
                .sectors(sectors)
                .gemstones3d(List.of(Gemstone3dPlacementDto.builder()
                        .id("g1").reference("GEM-CZ-WHITE-2MM").theta(0.0).vOffset(0.0).build()))
                .engraving(EngravingInputDto.builder()
                        .enabled(true)
                        .items(List.of(EngravingItemDto.builder()
                                .id("e1").type("TEXT").content("LOVE").placement("OUTER_BAND")
                                .transform(EngravingTransform3dDto.builder()
                                        .theta(Math.PI).vOffset(0.0).rotationDeg(0.0).scale(1.0).build())
                                .build()))
                        .build())
                .build();

        assertThat(RingSurfaceMath3d.validateClearance3d(validReq)).isEmpty();

        // Overlapping outer engraving at theta=0.05 (~0.5mm from gemstone g1) -> rejected
        SaveDesignVersionRequest overlappingReq = SaveDesignVersionRequest.builder()
                .renderMode("3D")
                .ringSize("10")
                .sectorCount(1)
                .sectors(sectors)
                .gemstones3d(validReq.getGemstones3d())
                .engraving(EngravingInputDto.builder()
                        .enabled(true)
                        .items(List.of(EngravingItemDto.builder()
                                .id("e1").type("TEXT").content("LOVE").placement("OUTER_BAND")
                                .transform(EngravingTransform3dDto.builder()
                                        .theta(0.05).vOffset(0.0).rotationDeg(0.0).scale(1.0).build())
                                .build()))
                        .build())
                .build();

        assertThat(RingSurfaceMath3d.validateClearance3d(overlappingReq))
                .anyMatch(msg -> msg.contains("ENGRAVING_GEMSTONE_CONFLICT_3D"));

        // Two gemstones too close (<5mm) -> rejected
        SaveDesignVersionRequest closeGemsReq = SaveDesignVersionRequest.builder()
                .renderMode("3D")
                .ringSize("10")
                .sectorCount(1)
                .sectors(sectors)
                .gemstones3d(List.of(
                        Gemstone3dPlacementDto.builder().id("g1").reference("GEM-CZ-WHITE-2MM").theta(0.0).vOffset(0.0).build(),
                        Gemstone3dPlacementDto.builder().id("g2").reference("GEM-CZ-BLUE-2MM").theta(0.2).vOffset(0.0).build()))
                .engraving(EngravingInputDto.builder().enabled(false).build())
                .build();

        assertThat(RingSurfaceMath3d.validateClearance3d(closeGemsReq))
                .anyMatch(msg -> msg.contains("GEMSTONE_SPACING_TOO_CLOSE"));
    }

    @Test
    @DisplayName("UTC-012-005: Rejects two gemstones closer than 5.0mm and accepts spacing >= 5.0mm")
    void validateClearance3d_RejectsGemstonesCloserThan5Mm() {
        List<RingSectorDto> sectors = List.of(RingSectorDto.builder()
                .sectorIndex(0)
                .bandWidthMm(new BigDecimal("4.0"))
                .thicknessMm(new BigDecimal("2.0"))
                .profileShape("domed")
                .surfaceTexture("polished")
                .build());

        SaveDesignVersionRequest closeReq = SaveDesignVersionRequest.builder()
                .renderMode("3D")
                .ringSize("10")
                .sectorCount(1)
                .sectors(sectors)
                .gemstones3d(List.of(
                        Gemstone3dPlacementDto.builder().id("g1").reference("GEM-CZ-WHITE-2MM").theta(0.0).vOffset(0.0).build(),
                        Gemstone3dPlacementDto.builder().id("g2").reference("GEM-CZ-BLUE-2MM").theta(0.35).vOffset(0.0).build()))
                .engraving(EngravingInputDto.builder().enabled(false).build())
                .build();
        assertThat(RingSurfaceMath3d.validateClearance3d(closeReq))
                .anyMatch(m -> m.contains("GEMSTONE_SPACING_TOO_CLOSE"));

        SaveDesignVersionRequest spacedReq = SaveDesignVersionRequest.builder()
                .renderMode("3D")
                .ringSize("10")
                .sectorCount(1)
                .sectors(sectors)
                .gemstones3d(List.of(
                        Gemstone3dPlacementDto.builder().id("g1").reference("GEM-CZ-WHITE-2MM").theta(0.0).vOffset(0.0).build(),
                        Gemstone3dPlacementDto.builder().id("g2").reference("GEM-CZ-BLUE-2MM").theta(Math.PI).vOffset(0.0).build()))
                .engraving(EngravingInputDto.builder().enabled(false).build())
                .build();
        assertThat(RingSurfaceMath3d.validateClearance3d(spacedReq)).isEmpty();
    }
}
