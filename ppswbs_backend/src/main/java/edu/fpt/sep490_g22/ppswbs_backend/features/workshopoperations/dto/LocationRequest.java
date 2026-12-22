package edu.fpt.sep490_g22.ppswbs_backend.features.workshopoperations.dto;

import jakarta.validation.constraints.NotBlank;
import lombok.AllArgsConstructor;
import lombok.Builder;
import lombok.Data;
import lombok.NoArgsConstructor;

@Data
@Builder
@NoArgsConstructor
@AllArgsConstructor
public class LocationRequest {

    @NotBlank(message = "Location code is required")
    @jakarta.validation.constraints.Size(max = 64, message = "Location code must be at most 64 characters")
    private String code;

    @NotBlank(message = "Location name is required")
    @jakarta.validation.constraints.Size(max = 255, message = "Location name must be at most 255 characters")
    private String name;

    @jakarta.validation.constraints.Size(max = 1000, message = "Location address must be at most 1000 characters")
    private String address;

    @Builder.Default
    private Boolean active = true;
}
