package edu.fpt.sep490_g22.ppswbs_backend.features.ringdesignconfiguration.dto;

import jakarta.validation.Valid;
import jakarta.validation.constraints.Min;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.Size;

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

    public record CreateRingModelRequest(
            @NotBlank @Size(max = 64) String modelCode,
            @Size(max = 128) String packageReference,
            @NotBlank @Size(max = 255) String name,
            String description,
            @NotBlank @Size(max = 64) String materialReference,
            @NotBlank @Size(max = 64) String shapeReference,
            @Valid DefaultComponentsPayload defaultComponents,
            UUID imageMediaId,
            @NotNull Boolean active
    ) {
    }

    public record UpdateRingModelRequest(
            @Size(max = 128) String packageReference,
            @NotBlank @Size(max = 255) String name,
            String description,
            @NotBlank @Size(max = 64) String materialReference,
            @NotBlank @Size(max = 64) String shapeReference,
            @Valid DefaultComponentsPayload defaultComponents,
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
            String packageReference,
            String name,
            String description,
            String materialReference,
            String shapeReference,
            DefaultComponentsPayload defaultComponents,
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
            String recommendationCode,
            boolean selectable,
            String unavailableReason,
            boolean referencedByDesigns,
            boolean stalePackageWarning
    ) {
    }
}
