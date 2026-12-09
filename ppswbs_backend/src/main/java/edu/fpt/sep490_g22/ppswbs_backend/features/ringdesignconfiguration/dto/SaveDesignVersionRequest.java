package edu.fpt.sep490_g22.ppswbs_backend.features.ringdesignconfiguration.dto;

import jakarta.validation.Valid;
import jakarta.validation.constraints.DecimalMax;
import jakarta.validation.constraints.DecimalMin;
import jakarta.validation.constraints.Max;
import jakarta.validation.constraints.Min;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.Pattern;
import jakarta.validation.constraints.Size;
import lombok.*;

import java.math.BigDecimal;
import java.util.ArrayList;
import java.util.List;

@Data
@NoArgsConstructor
@AllArgsConstructor
@Builder
public class SaveDesignVersionRequest {

    @Size(max = 128)
    private String packageReference;

    @Pattern(regexp = "2D|3D", message = "renderMode phải là 2D hoặc 3D")
    @Builder.Default
    private String renderMode = "2D";

    @Min(1)
    @Max(8)
    private Integer sectorCount;

    @Size(max = 8)
    @Valid
    @Builder.Default
    private List<RingSectorDto> sectors = new ArrayList<>();

    @Size(max = 10)
    @Valid
    @Builder.Default
    private List<Gemstone3dPlacementDto> gemstones3d = new ArrayList<>();

    @Size(max = 210000)
    private String previewImageUrl;

    @NotBlank
    @Size(min = 1, max = 128)
    private String materialReference;

    @NotBlank
    @Size(min = 1, max = 128)
    private String shapeReference;

    @NotBlank
    @Size(min = 1, max = 64)
    private String ringSize;

    @DecimalMin("0.5")
    @DecimalMax("10.0")
    private BigDecimal thicknessMm;

    @DecimalMin("0.5")
    @DecimalMax("20.0")
    private BigDecimal bandWidthMm;

    @NotNull
    @Size(max = 64)
    @Valid
    @Builder.Default
    private List<ComponentSelectionDto> components = new ArrayList<>();

    @NotNull
    @Size(max = 64)
    @Valid
    @Builder.Default
    private List<AttachmentSelectionDto> attachments = new ArrayList<>();

    @NotNull
    @Valid
    private EngravingInputDto engraving;

    @Builder.Default
    private List<GemstonePositionDto> gemstonePositions = new ArrayList<>();
}

