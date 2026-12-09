package edu.fpt.sep490_g22.ppswbs_backend.features.ringdesignconfiguration.dto;

import com.fasterxml.jackson.annotation.JsonIgnoreProperties;
import com.fasterxml.jackson.annotation.JsonProperty;
import jakarta.validation.constraints.DecimalMax;
import jakarta.validation.constraints.DecimalMin;
import lombok.*;

@Data
@NoArgsConstructor
@AllArgsConstructor
@Builder
@JsonIgnoreProperties(ignoreUnknown = true)
public class EngravingTransform3dDto {

    @Builder.Default
    private Double theta = 0.0;

    @DecimalMin("-0.40")
    @DecimalMax("0.40")
    @Builder.Default
    @JsonProperty("vOffset")
    private Double vOffset = 0.0;

    @DecimalMin("-180.0")
    @DecimalMax("180.0")
    @Builder.Default
    private Double rotationDeg = 0.0;

    @DecimalMin("0.4")
    @DecimalMax("2.0")
    @Builder.Default
    private Double scale = 1.0;
}
