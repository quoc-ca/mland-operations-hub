package edu.fpt.sep490_g22.ppswbs_backend.features.ringdesignconfiguration.dto;

import com.fasterxml.jackson.annotation.JsonIgnoreProperties;
import jakarta.validation.constraints.DecimalMax;
import jakarta.validation.constraints.DecimalMin;
import jakarta.validation.constraints.Max;
import jakarta.validation.constraints.Min;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.NotNull;
import lombok.*;

import java.math.BigDecimal;

@Data
@NoArgsConstructor
@AllArgsConstructor
@Builder
@JsonIgnoreProperties(ignoreUnknown = true)
public class RingSectorDto {

    @NotNull
    @Min(0)
    @Max(7)
    private Integer sectorIndex;

    @NotNull
    @DecimalMin("1.5")
    @DecimalMax("6.0")
    private BigDecimal bandWidthMm;

    @NotNull
    @DecimalMin("1.0")
    @DecimalMax("3.0")
    private BigDecimal thicknessMm;

    @NotBlank
    private String profileShape;

    @NotBlank
    private String surfaceTexture;
}
