package edu.fpt.sep490_g22.ppswbs_backend.features.ringdesignconfiguration.dto;

import edu.fpt.sep490_g22.ppswbs_backend.features.ringdesignconfiguration.domain.DifficultyLevel;
import jakarta.validation.Valid;
import jakarta.validation.constraints.Max;
import jakarta.validation.constraints.Min;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.Pattern;
import jakarta.validation.constraints.Size;

import java.math.BigDecimal;
import java.time.Instant;
import java.util.List;
import java.util.UUID;

public final class ManagerRingModelDtos {

    private ManagerRingModelDtos() {
    }

    public record ComponentDefaultDto(
            @NotBlank String reference,
            @NotNull @Min(1) Integer quantity,
            String placement
    ) {
    }

    public record DefaultComponentsPayload(
            @Valid List<ComponentDefaultDto> components,
            @Valid List<ComponentDefaultDto> attachments
    ) {
    }

    public record RingModelSectorDto(
            @NotNull @Min(0) @Max(7) Integer sectorIndex,
            @NotBlank @Size(max = 64) String profileShape,
            @NotBlank @Size(max = 64) String surfaceTexture,
            BigDecimal bandWidthMm,
            BigDecimal thicknessMm
    ) {
    }

    public record RingModelGemstone3dDto(
            @NotBlank String id,
            @NotBlank @Size(max = 64) String reference,
            @NotNull Double theta,
            @NotNull Double vOffset
    ) {
    }

    public record Default3dConfigPayload(
            @NotNull @Min(1) @Max(8) Integer sectorCount,
            @NotNull @Size(min = 1, max = 8) @Valid List<RingModelSectorDto> sectors,
            @Size(max = 10) @Valid List<RingModelGemstone3dDto> gemstones3d
    ) {
    }

    public record CreateRingModelRequest(
            @NotBlank @Size(max = 64) String modelCode,
            @NotBlank @Pattern(regexp = "2D|3D", message = "renderMode phải là 2D hoặc 3D") String renderMode,
            @NotBlank @Size(max = 255) String name,
            String description,
            @NotBlank @Size(max = 64) String materialReference,
            @NotBlank @Size(max = 64) String shapeReference,
            @Valid DefaultComponentsPayload defaultComponents,
            @Valid Default3dConfigPayload default3dConfig,
            UUID imageMediaId,
            @NotNull Boolean active
    ) {
    }

    public record UpdateRingModelRequest(
            String renderMode,
            @NotBlank @Size(max = 255) String name,
            String description,
            @NotBlank @Size(max = 64) String materialReference,
            @NotBlank @Size(max = 64) String shapeReference,
            @Valid DefaultComponentsPayload defaultComponents,
            @Valid Default3dConfigPayload default3dConfig,
            UUID imageMediaId,
            @NotNull Boolean active
    ) {
    }

    public record RingModelMediaUploadResponse(
            UUID mediaId,
            String contentType,
            long byteSize
    ) {
    }

    public record RingModelLockEventDto(
            String modelCode,
            String editStatus,
            String lockedBy,
            String lockedByName,
            Instant lockedAt
    ) {
    }

    public record ManagerRingModelDto(
            String modelCode,
            String renderMode,
            String name,
            String description,
            String materialReference,
            String shapeReference,
            DefaultComponentsPayload defaultComponents,
            Default3dConfigPayload default3dConfig,
            UUID imageMediaId,
            boolean active,
            String editStatus,
            String lockedBy,
            String lockedByName,
            Instant lockedAt,
            UpdateRingModelRequest pendingDraft,
            String difficultyScore,
            String difficultyLevel,
            String estimatedPrice,
            boolean selectable,
            String unavailableReason,
            boolean referencedByDesigns
    ) {
    }

    public record DifficultyTierRecommendationDto(
            DifficultyLevel difficultyLevel,
            String packageReference,
            String packageName,
            boolean stalePackageWarning,
            Instant updatedAt
    ) {
    }

    public record DifficultyTierMappingItem(
            @NotNull DifficultyLevel difficultyLevel,
            @NotBlank @Size(max = 128) String packageReference
    ) {
    }

    public record UpdateDifficultyTierRecommendationsRequest(
            @NotNull @Size(min = 4, max = 4) @Valid List<DifficultyTierMappingItem> mappings
    ) {
    }
}
