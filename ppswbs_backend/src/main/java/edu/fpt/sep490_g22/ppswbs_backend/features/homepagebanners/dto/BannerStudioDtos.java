package edu.fpt.sep490_g22.ppswbs_backend.features.homepagebanners.dto;

import edu.fpt.sep490_g22.ppswbs_backend.features.homepagebanners.entity.BannerLayoutMode;
import edu.fpt.sep490_g22.ppswbs_backend.features.productmanagement.facade.CatalogueSalesFacade;
import edu.fpt.sep490_g22.ppswbs_backend.features.workshopoperations.facade.WorkshopOperationsFacade;
import jakarta.validation.Valid;
import jakarta.validation.constraints.Max;
import jakarta.validation.constraints.Min;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.NotEmpty;
import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.Pattern;
import jakarta.validation.constraints.Size;

import java.util.List;
import java.util.UUID;

public final class BannerStudioDtos {

    private BannerStudioDtos() {
    }

    public enum BlockType {
        EYEBROW,
        HEADING,
        DESCRIPTION,
        CTA_GROUP
    }

    public enum CtaTargetType {
        PAGE,
        PRODUCT,
        WORKSHOP_PACKAGE
    }

    public record BannerMediaUploadResponse(
            UUID mediaId,
            String contentType,
            long byteSize
    ) {
    }

    public record BannerStudioStateResponse(
            boolean hasDraft,
            String draftOwnerId,
            String draftOwnerName,
            boolean editableByCaller,
            long draftVersion,
            long publishedRevision,
            List<StudioBannerSlide> draftSlides,
            List<StudioBannerSlide> publishedSlides,
            List<String> staleWarnings,
            CtaAllowlistPayload ctaAllowlist
    ) {
    }

    public record SaveBannerDraftRequest(
            @NotNull @Size(max = 5) @Valid List<StudioBannerSlide> slides
    ) {
    }

    public record StudioBannerSlide(
            @NotBlank @Size(max = 36) String slideKey,
            @Min(0) int displayOrder,
            boolean active,
            UUID primaryMediaId,
            UUID phoneMediaId,
            @Min(0) @Max(80) int scrimOpacity,
            @NotNull BannerLayoutMode layoutMode,
            @NotNull @Valid SlideGridConfig gridConfig,
            @NotNull @Valid SlideContentConfig content
    ) {
    }

    public record SlideGridConfig(
            @Valid ViewportGridLayout shared,
            @Valid ViewportGridLayout laptop,
            @Valid ViewportGridLayout tablet,
            @Valid ViewportGridLayout phone
    ) {
    }

    public record ViewportGridLayout(
            @Min(1) @Max(8) int rows,
            @Min(1) @Max(8) int cols,
            @NotNull @Size(max = 4) @Valid List<GridRegion> regions
    ) {
    }

    public record GridRegion(
            @NotNull BlockType blockType,
            @Min(1) @Max(8) int rowStart,
            @Min(1) @Max(8) int rowEnd,
            @Min(1) @Max(8) int colStart,
            @Min(1) @Max(8) int colEnd
    ) {
    }

    public record SlideContentConfig(
            @Valid StyledBilingualText eyebrow,
            @Valid StyledBilingualText heading,
            @Valid StyledBilingualText description,
            @Valid CtaGroupConfig ctaGroup,
            @Valid PerDeviceStyleOverrides deviceStyleOverrides
    ) {
    }

    public record PerDeviceStyleOverrides(
            @Valid ViewportBlockStyles laptop,
            @Valid ViewportBlockStyles tablet,
            @Valid ViewportBlockStyles phone
    ) {
    }

    public record ViewportBlockStyles(
            @Valid BlockLayoutStyle eyebrow,
            @Valid BlockLayoutStyle heading,
            @Valid BlockLayoutStyle description,
            @Valid BlockLayoutStyle ctaGroup
    ) {
    }

    public record BlockLayoutStyle(
            @Min(12) @Max(72) Integer fontSizePx,
            @Pattern(regexp = "^(left|center|right)$") String align
    ) {
    }

    public record StyledBilingualText(
            @Size(max = 500) String vi,
            @Size(max = 500) String en,
            @Min(12) @Max(72) int fontSizePx,
            @NotBlank @Pattern(regexp = "^#[0-9A-Fa-f]{6}$") String colorHex,
            @NotBlank @Pattern(regexp = "^(left|center|right)$") String align
    ) {
    }

    public record CtaGroupConfig(
            @NotBlank @Pattern(regexp = "^(left|center|right)$") String align,
            @Min(12) @Max(72) int fontSizePx,
            @NotEmpty @Size(min = 1, max = 2) @Valid List<CtaButtonConfig> buttons
    ) {
    }

    public record CtaButtonConfig(
            @Size(max = 80) String labelVi,
            @Size(max = 80) String labelEn,
            @NotNull CtaTargetType targetType,
            @NotBlank @Size(max = 200) String targetRef,
            String resolvedPath,
            Boolean available
    ) {
    }

    public record CtaAllowlistPayload(
            List<CtaPageOption> pages,
            List<CatalogueSalesFacade.PublishedProductRef> products,
            List<WorkshopOperationsFacade.PublishedPackageRef> workshopPackages
    ) {
    }

    public record CtaPageOption(
            String key,
            String labelVi,
            String labelEn,
            String path
    ) {
    }
}
