package edu.fpt.sep490_g22.ppswbs_backend.features.homepagebanners;

import edu.fpt.sep490_g22.ppswbs_backend.features.homepagebanners.dto.BannerStudioDtos.*;
import edu.fpt.sep490_g22.ppswbs_backend.features.homepagebanners.entity.BannerLayoutMode;
import edu.fpt.sep490_g22.ppswbs_backend.features.homepagebanners.service.BannerValidationService;
import edu.fpt.sep490_g22.ppswbs_backend.features.homepagebanners.service.HomepageBannerErrorCode;
import edu.fpt.sep490_g22.ppswbs_backend.features.homepagebanners.service.HomepageBannerException;
import org.junit.jupiter.api.DisplayName;
import org.junit.jupiter.api.Test;

import java.util.List;
import java.util.Set;
import java.util.UUID;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;

class BannerValidationServiceTest {

    private final BannerValidationService service = new BannerValidationService();

    private StudioBannerSlide validSlide(String key, UUID mediaId, boolean active) {
        ViewportGridLayout grid = new ViewportGridLayout(4, 4, List.of(
                new GridRegion(BlockType.HEADING, 1, 2, 1, 3),
                new GridRegion(BlockType.CTA_GROUP, 3, 3, 1, 2)
        ));
        SlideContentConfig content = new SlideContentConfig(
                null,
                new StyledBilingualText("Chào mừng", "Welcome", 32, "#FFFFFF", "left"),
                null,
                new CtaGroupConfig("left", 16, List.of(
                        new CtaButtonConfig("Khám phá", "Explore", CtaTargetType.WORKSHOP_PACKAGE, "10", null, null)
                )),
                null
        );
        return new StudioBannerSlide(
                key,
                0,
                active,
                mediaId,
                null,
                35,
                BannerLayoutMode.SHARED,
                new SlideGridConfig(grid, null, null, null),
                content
        );
    }

    @Test
    @DisplayName("Validates and publishes 1..5 active slides with valid grid, copy, and allowlisted CTAs")
    void validateForPublishAcceptsValidSlide() {
        UUID mediaId = UUID.randomUUID();
        service.validateForPublish(
                List.of(validSlide("slide-1", mediaId, true)),
                Set.of("101"),
                Set.of("10")
        );
    }

    @Test
    @DisplayName("Rejects overlapping grid regions")
    void rejectsOverlappingGridRegions() {
        ViewportGridLayout overlapping = new ViewportGridLayout(4, 4, List.of(
                new GridRegion(BlockType.HEADING, 1, 2, 1, 3),
                new GridRegion(BlockType.DESCRIPTION, 2, 3, 2, 4)
        ));
        StudioBannerSlide slide = new StudioBannerSlide(
                "slide-1", 0, true, UUID.randomUUID(), null, 20,
                BannerLayoutMode.SHARED,
                new SlideGridConfig(overlapping, null, null, null),
                new SlideContentConfig(null, null, null, null, null)
        );

        assertThatThrownBy(() -> service.validateForDraft(List.of(slide)))
                .isInstanceOf(HomepageBannerException.class)
                .extracting("code")
                .isEqualTo(HomepageBannerErrorCode.BANNER_VALIDATION_FAILED);
    }

    @Test
    @DisplayName("Rejects publish when zero active slides exist")
    void rejectsPublishWithZeroActiveSlides() {
        StudioBannerSlide inactive = validSlide("slide-1", UUID.randomUUID(), false);

        assertThatThrownBy(() -> service.validateForPublish(List.of(inactive), Set.of(), Set.of("10")))
                .isInstanceOf(HomepageBannerException.class)
                .extracting("code")
                .isEqualTo(HomepageBannerErrorCode.BANNER_PUBLISH_SLIDE_COUNT_INVALID);
    }

    @Test
    @DisplayName("Rejects publish when bilingual copy is missing on populated block")
    void rejectsPublishWithMissingEnglishCopy() {
        ViewportGridLayout grid = new ViewportGridLayout(4, 4, List.of(
                new GridRegion(BlockType.HEADING, 1, 2, 1, 3)
        ));
        StudioBannerSlide slide = new StudioBannerSlide(
                "slide-1", 0, true, UUID.randomUUID(), null, 30,
                BannerLayoutMode.SHARED,
                new SlideGridConfig(grid, null, null, null),
                new SlideContentConfig(
                        null,
                        new StyledBilingualText("Chỉ có tiếng Việt", " ", 28, "#112233", "center"),
                        null, null, null
                )
        );

        assertThatThrownBy(() -> service.validateForPublish(List.of(slide), Set.of(), Set.of()))
                .isInstanceOf(HomepageBannerException.class)
                .extracting("code")
                .isEqualTo(HomepageBannerErrorCode.BANNER_VALIDATION_FAILED);
    }

    @Test
    @DisplayName("Detects stale CTA warnings and resolves public paths")
    void collectsStaleWarningsAndResolvesPaths() {
        StudioBannerSlide slide = validSlide("slide-1", UUID.randomUUID(), true);
        List<String> warnings = service.collectStaleWarnings(List.of(slide), Set.of(), Set.of());

        assertThat(warnings).hasSize(1);
        assertThat(warnings.get(0)).contains("unpublished workshop package #10");
        assertThat(service.resolveCtaPath(CtaTargetType.PAGE, "WORKSHOPS", Set.of(), Set.of())).isEqualTo("/workshops");
        assertThat(service.resolveCtaPath(CtaTargetType.WORKSHOP_PACKAGE, "10", Set.of(), Set.of())).isNull();
        assertThat(service.resolveCtaPath(CtaTargetType.PRODUCT, "55", Set.of("55"), Set.of())).isEqualTo("/products/55");
    }
}
