package edu.fpt.sep490_g22.ppswbs_backend.features.ringdesignconfiguration.dto;

import com.fasterxml.jackson.annotation.JsonIgnoreProperties;
import com.fasterxml.jackson.annotation.JsonProperty;
import jakarta.validation.constraints.DecimalMax;
import jakarta.validation.constraints.DecimalMin;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.Size;
import lombok.*;

@Data
@NoArgsConstructor
@AllArgsConstructor
@Builder
@JsonIgnoreProperties(ignoreUnknown = true)
public class Gemstone3dPlacementDto {

    @NotBlank
    @Size(max = 64)
    private String id;

    @NotBlank
    @Size(max = 128)
    private String reference;

    @NotNull
    private Double theta;

    @NotNull
    @DecimalMin("-0.45")
    @DecimalMax("0.45")
    @JsonProperty("vOffset")
    private Double vOffset;
}
