package edu.fpt.sep490_g22.ppswbs_backend.features.homepagebanners.service;

import edu.fpt.sep490_g22.ppswbs_backend.features.homepagebanners.dto.BannerStudioDtos.*;
import edu.fpt.sep490_g22.ppswbs_backend.features.homepagebanners.entity.BannerLayoutMode;
import org.springframework.stereotype.Service;

import java.util.ArrayList;
import java.util.EnumSet;
import java.util.HashSet;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;
import java.util.Set;
import java.util.regex.Pattern;

@Service
public class BannerValidationService {

    private static final Pattern HEX_COLOR = Pattern.compile("^#[0-9A-Fa-f]{6}$");
    private static final Set<String> VALID_ALIGNS = Set.of("left", "center", "right");

    public static final List<CtaPageOption> ALLOWLISTED_PAGES = List.of(
            new CtaPageOption("WORKSHOPS", "Workshop chế tác", "Workshops", "/workshops"),
            new CtaPageOption("RING_DESIGN", "Thiết kế nhẫn", "Ring Design", "/design/rings"),
            new CtaPageOption("PRODUCTS", "Sản phẩm", "Products", "/products"),
            new CtaPageOption("PROMOTIONS", "Ưu đãi", "Promotions", "/promotions"),
            new CtaPageOption("TICKET_LOOKUP", "Tra cứu vé", "Ticket Lookup", "/workshop-booking/lookup")
    );

    private static final Map<String, String> PAGE_PATHS = buildPagePaths();

    private static Map<String, String> buildPagePaths() {
        Map<String, String> map = new LinkedHashMap<>();
        for (CtaPageOption option : ALLOWLISTED_PAGES) {
            map.put(option.key(), option.path());
        }
        return Map.copyOf(map);
    }

    public void validateForDraft(List<StudioBannerSlide> slides) {
        if (slides == null) {
            throw new HomepageBannerException(HomepageBannerErrorCode.BANNER_VALIDATION_FAILED,
                    "Slides list must not be null.");
        }
        if (slides.size() > 5) {
            throw new HomepageBannerException(HomepageBannerErrorCode.BANNER_PUBLISH_SLIDE_COUNT_INVALID,
                    "At most 5 slides are allowed in a banner set.");
        }
        Set<String> seenKeys = new HashSet<>();
        for (int i = 0; i < slides.size(); i++) {
            StudioBannerSlide slide = slides.get(i);
            String prefix = "Slide #" + (i + 1) + ": ";
            if (slide == null) {
                throw new HomepageBannerException(HomepageBannerErrorCode.BANNER_VALIDATION_FAILED,
                        prefix + "slide must not be null.");
            }
            if (slide.slideKey() == null || slide.slideKey().isBlank()) {
                throw new HomepageBannerException(HomepageBannerErrorCode.BANNER_VALIDATION_FAILED,
                        prefix + "slideKey is required.");
            }
            if (!seenKeys.add(slide.slideKey().trim())) {
                throw new HomepageBannerException(HomepageBannerErrorCode.BANNER_VALIDATION_FAILED,
                        prefix + "duplicate slideKey " + slide.slideKey());
            }
            if (slide.scrimOpacity() < 0 || slide.scrimOpacity() > 80) {
                throw new HomepageBannerException(HomepageBannerErrorCode.BANNER_VALIDATION_FAILED,
                        prefix + "scrimOpacity must be between 0 and 80.");
            }
            validateGridConfig(slide.layoutMode(), slide.gridConfig(), false, prefix);
            validateContentStyles(slide.content(), prefix);
        }
    }

    public void validateForPublish(
            List<StudioBannerSlide> slides,
            Set<String> publishedProductIds,
            Set<String> publishedPackageIds) {
        validateForDraft(slides);

        long activeCount = slides.stream().filter(StudioBannerSlide::active).count();
        if (activeCount < 1 || activeCount > 5) {
            throw new HomepageBannerException(HomepageBannerErrorCode.BANNER_PUBLISH_SLIDE_COUNT_INVALID,
                    "Published banner sets must have between 1 and 5 active slides.");
        }

        for (int i = 0; i < slides.size(); i++) {
            StudioBannerSlide slide = slides.get(i);
            if (!slide.active()) {
                continue;
            }
            String prefix = "Active slide #" + (i + 1) + ": ";
            if (slide.primaryMediaId() == null) {
                throw new HomepageBannerException(HomepageBannerErrorCode.BANNER_VALIDATION_FAILED,
                        prefix + "primaryMediaId is required before publishing.");
            }
            validateGridConfig(slide.layoutMode(), slide.gridConfig(), true, prefix);
            validatePublishContent(slide.content(), publishedProductIds, publishedPackageIds, prefix);
        }
    }

    public String resolveCtaPath(CtaTargetType type, String ref, Set<String> publishedProductIds, Set<String> publishedPackageIds) {
        if (type == null || ref == null || ref.isBlank()) {
            return null;
        }
        String trimmed = ref.trim();
        return switch (type) {
            case PAGE -> PAGE_PATHS.get(trimmed);
            case PRODUCT -> publishedProductIds.contains(trimmed) ? "/products/" + trimmed : null;
            case WORKSHOP_PACKAGE -> publishedPackageIds.contains(trimmed) ? "/workshops/" + trimmed : null;
        };
    }

    public List<String> collectStaleWarnings(
            List<StudioBannerSlide> slides,
            Set<String> publishedProductIds,
            Set<String> publishedPackageIds) {
        if (slides == null || slides.isEmpty()) {
            return List.of();
        }
        List<String> warnings = new ArrayList<>();
        for (int i = 0; i < slides.size(); i++) {
            StudioBannerSlide slide = slides.get(i);
            if (slide.content() == null || slide.content().ctaGroup() == null
                    || slide.content().ctaGroup().buttons() == null) {
                continue;
            }
            for (CtaButtonConfig btn : slide.content().ctaGroup().buttons()) {
                if (btn.targetType() == CtaTargetType.PRODUCT
                        && !publishedProductIds.contains(btn.targetRef())) {
                    warnings.add("Slide #" + (i + 1) + " CTA targets unpublished product #" + btn.targetRef());
                } else if (btn.targetType() == CtaTargetType.WORKSHOP_PACKAGE
                        && !publishedPackageIds.contains(btn.targetRef())) {
                    warnings.add("Slide #" + (i + 1) + " CTA targets unpublished workshop package #" + btn.targetRef());
                }
            }
        }
        return warnings;
    }

    private void validateGridConfig(BannerLayoutMode mode, SlideGridConfig grid, boolean requireAllTargets, String prefix) {
        if (mode == null || grid == null) {
            throw new HomepageBannerException(HomepageBannerErrorCode.BANNER_VALIDATION_FAILED,
                    prefix + "layoutMode and gridConfig are required.");
        }
        if (mode == BannerLayoutMode.SHARED) {
            if (grid.shared() == null) {
                if (requireAllTargets) {
                    throw new HomepageBannerException(HomepageBannerErrorCode.BANNER_VALIDATION_FAILED,
                            prefix + "gridConfig.shared is required in SHARED mode.");
                }
            } else {
                validateViewportGrid(grid.shared(), prefix + "shared ");
            }
        } else {
            validateTarget(grid.laptop(), requireAllTargets, prefix + "laptop ");
            validateTarget(grid.tablet(), requireAllTargets, prefix + "tablet ");
            validateTarget(grid.phone(), requireAllTargets, prefix + "phone ");
        }
    }

    private void validateTarget(ViewportGridLayout layout, boolean required, String prefix) {
        if (layout == null) {
            if (required) {
                throw new HomepageBannerException(HomepageBannerErrorCode.BANNER_VALIDATION_FAILED,
                        prefix + "grid layout is required in PER_DEVICE mode.");
            }
            return;
        }
        validateViewportGrid(layout, prefix);
    }

    private void validateViewportGrid(ViewportGridLayout layout, String prefix) {
        if (layout.rows() < 1 || layout.rows() > 8 || layout.cols() < 1 || layout.cols() > 8) {
            throw new HomepageBannerException(HomepageBannerErrorCode.BANNER_VALIDATION_FAILED,
                    prefix + "grid dimensions must be between 1x1 and 8x8.");
        }
        if (layout.regions() == null) {
            throw new HomepageBannerException(HomepageBannerErrorCode.BANNER_VALIDATION_FAILED,
                    prefix + "regions list must not be null.");
        }
        Set<BlockType> seenTypes = EnumSet.noneOf(BlockType.class);
        boolean[][] occupied = new boolean[layout.rows() + 1][layout.cols() + 1];

        for (GridRegion region : layout.regions()) {
            if (region == null || region.blockType() == null) {
                throw new HomepageBannerException(HomepageBannerErrorCode.BANNER_VALIDATION_FAILED,
                        prefix + "region and blockType are required.");
            }
            if (!seenTypes.add(region.blockType())) {
                throw new HomepageBannerException(HomepageBannerErrorCode.BANNER_VALIDATION_FAILED,
                        prefix + "duplicate blockType " + region.blockType() + " in same grid.");
            }
            if (region.rowStart() < 1 || region.rowEnd() < region.rowStart() || region.rowEnd() > layout.rows()
                    || region.colStart() < 1 || region.colEnd() < region.colStart() || region.colEnd() > layout.cols()) {
                throw new HomepageBannerException(HomepageBannerErrorCode.BANNER_VALIDATION_FAILED,
                        prefix + "region bounds out of grid range for " + region.blockType());
            }
            for (int r = region.rowStart(); r <= region.rowEnd(); r++) {
                for (int c = region.colStart(); c <= region.colEnd(); c++) {
                    if (occupied[r][c]) {
                        throw new HomepageBannerException(HomepageBannerErrorCode.BANNER_VALIDATION_FAILED,
                                prefix + "overlapping grid cells at (" + r + "," + c + ").");
                    }
                    occupied[r][c] = true;
                }
            }
        }
    }

    private void validateContentStyles(SlideContentConfig content, String prefix) {
        if (content == null) {
            throw new HomepageBannerException(HomepageBannerErrorCode.BANNER_VALIDATION_FAILED,
                    prefix + "content is required.");
        }
        validateTextStyle(content.eyebrow(), prefix + "eyebrow ");
        validateTextStyle(content.heading(), prefix + "heading ");
        validateTextStyle(content.description(), prefix + "description ");
        if (content.ctaGroup() != null) {
            validateFontAndAlign(content.ctaGroup().fontSizePx(), content.ctaGroup().align(), prefix + "ctaGroup ");
            if (content.ctaGroup().buttons() == null || content.ctaGroup().buttons().isEmpty()
                    || content.ctaGroup().buttons().size() > 2) {
                throw new HomepageBannerException(HomepageBannerErrorCode.BANNER_VALIDATION_FAILED,
                        prefix + "ctaGroup must contain 1 or 2 buttons.");
            }
            for (CtaButtonConfig btn : content.ctaGroup().buttons()) {
                if (btn.targetType() == null || btn.targetRef() == null || btn.targetRef().isBlank()) {
                    throw new HomepageBannerException(HomepageBannerErrorCode.BANNER_VALIDATION_FAILED,
                            prefix + "CTA button targetType and targetRef are required.");
                }
                if (btn.targetType() == CtaTargetType.PAGE && !PAGE_PATHS.containsKey(btn.targetRef().trim())) {
                    throw new HomepageBannerException(HomepageBannerErrorCode.BANNER_CTA_TARGET_UNAVAILABLE,
                            prefix + "CTA page target is not allowlisted: " + btn.targetRef());
                }
            }
        }
        if (content.deviceStyleOverrides() != null) {
            validateViewportStyles(content.deviceStyleOverrides().laptop(), prefix + "laptop ");
            validateViewportStyles(content.deviceStyleOverrides().tablet(), prefix + "tablet ");
            validateViewportStyles(content.deviceStyleOverrides().phone(), prefix + "phone ");
        }
    }

    private void validateViewportStyles(ViewportBlockStyles styles, String prefix) {
        if (styles == null) {
            return;
        }
        validateBlockStyle(styles.eyebrow(), prefix + "eyebrow ");
        validateBlockStyle(styles.heading(), prefix + "heading ");
        validateBlockStyle(styles.description(), prefix + "description ");
        validateBlockStyle(styles.ctaGroup(), prefix + "ctaGroup ");
    }

    private void validateBlockStyle(BlockLayoutStyle style, String prefix) {
        if (style == null) {
            return;
        }
        if (style.fontSizePx() != null && (style.fontSizePx() < 12 || style.fontSizePx() > 72)) {
            throw new HomepageBannerException(HomepageBannerErrorCode.BANNER_VALIDATION_FAILED,
                    prefix + "fontSizePx must be between 12 and 72.");
        }
        if (style.align() != null && !VALID_ALIGNS.contains(style.align())) {
            throw new HomepageBannerException(HomepageBannerErrorCode.BANNER_VALIDATION_FAILED,
                    prefix + "align must be left, center, or right.");
        }
    }

    private void validateTextStyle(StyledBilingualText text, String prefix) {
        if (text == null) {
            return;
        }
        validateFontAndAlign(text.fontSizePx(), text.align(), prefix);
        if (text.colorHex() == null || !HEX_COLOR.matcher(text.colorHex()).matches()) {
            throw new HomepageBannerException(HomepageBannerErrorCode.BANNER_VALIDATION_FAILED,
                    prefix + "colorHex must match #RRGGBB.");
        }
    }

    private void validateFontAndAlign(int fontSizePx, String align, String prefix) {
        if (fontSizePx < 12 || fontSizePx > 72) {
            throw new HomepageBannerException(HomepageBannerErrorCode.BANNER_VALIDATION_FAILED,
                    prefix + "fontSizePx must be between 12 and 72.");
        }
        if (align == null || !VALID_ALIGNS.contains(align)) {
            throw new HomepageBannerException(HomepageBannerErrorCode.BANNER_VALIDATION_FAILED,
                    prefix + "align must be left, center, or right.");
        }
    }

    private void validatePublishContent(
            SlideContentConfig content,
            Set<String> publishedProductIds,
            Set<String> publishedPackageIds,
            String prefix) {
        requireBilingual(content.eyebrow(), prefix + "eyebrow ");
        requireBilingual(content.heading(), prefix + "heading ");
        requireBilingual(content.description(), prefix + "description ");
        if (content.ctaGroup() != null) {
            for (CtaButtonConfig btn : content.ctaGroup().buttons()) {
                if (btn.labelVi() == null || btn.labelVi().isBlank()
                        || btn.labelEn() == null || btn.labelEn().isBlank()) {
                    throw new HomepageBannerException(HomepageBannerErrorCode.BANNER_VALIDATION_FAILED,
                            prefix + "CTA button requires both Vietnamese and English labels.");
                }
                if (resolveCtaPath(btn.targetType(), btn.targetRef(), publishedProductIds, publishedPackageIds) == null) {
                    throw new HomepageBannerException(HomepageBannerErrorCode.BANNER_CTA_TARGET_UNAVAILABLE,
                            prefix + "CTA target is unavailable or unpublished: "
                                    + btn.targetType() + ":" + btn.targetRef());
                }
            }
        }
    }

    private void requireBilingual(StyledBilingualText text, String prefix) {
        if (text == null) {
            return;
        }
        if (text.vi() == null || text.vi().isBlank() || text.en() == null || text.en().isBlank()) {
            throw new HomepageBannerException(HomepageBannerErrorCode.BANNER_VALIDATION_FAILED,
                    prefix + "requires both Vietnamese and English copy before publishing.");
        }
    }
}
