package edu.fpt.sep490_g22.ppswbs_backend.features.homepagebanners.dto;

import edu.fpt.sep490_g22.ppswbs_backend.features.homepagebanners.entity.BannerLayoutMode;

import java.util.List;

public final class PublicBannerDtos {

    private PublicBannerDtos() {
    }

    public record PublicHomepageBannerResponse(
            boolean hasPublished,
            long publishedRevision,
            List<PublicBannerSlide> slides
    ) {
    }

    public record PublicBannerSlide(
            String slideKey,
            int displayOrder,
            String primaryImageUrl,
            String phoneImageUrl,
            int scrimOpacity,
            BannerLayoutMode layoutMode,
            BannerStudioDtos.SlideGridConfig gridConfig,
            BannerStudioDtos.SlideContentConfig content
    ) {
    }

    public record ApiErrorResponse(
            String code,
            String message,
            String correlationId,
            List<String> details
    ) {
    }
}
