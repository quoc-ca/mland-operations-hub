package edu.fpt.sep490_g22.ppswbs_backend.features.homepagebanners.service;

import com.fasterxml.jackson.core.JsonProcessingException;
import com.fasterxml.jackson.databind.ObjectMapper;
import edu.fpt.sep490_g22.ppswbs_backend.features.homepagebanners.dao.HomepageBannerSetRepository;
import edu.fpt.sep490_g22.ppswbs_backend.features.homepagebanners.dao.HomepageBannerSlideRepository;
import edu.fpt.sep490_g22.ppswbs_backend.features.homepagebanners.dto.BannerStudioDtos.*;
import edu.fpt.sep490_g22.ppswbs_backend.features.homepagebanners.dto.PublicBannerDtos.*;
import edu.fpt.sep490_g22.ppswbs_backend.features.homepagebanners.entity.BannerWorkspaceRole;
import edu.fpt.sep490_g22.ppswbs_backend.features.homepagebanners.entity.HomepageBannerSet;
import edu.fpt.sep490_g22.ppswbs_backend.features.homepagebanners.entity.HomepageBannerSlide;
import edu.fpt.sep490_g22.ppswbs_backend.features.productmanagement.facade.CatalogueSalesFacade;
import edu.fpt.sep490_g22.ppswbs_backend.features.productmanagement.facade.SharedMediaException;
import edu.fpt.sep490_g22.ppswbs_backend.features.productmanagement.facade.SharedMediaFacade;
import edu.fpt.sep490_g22.ppswbs_backend.features.workshopoperations.facade.WorkshopOperationsFacade;
import lombok.RequiredArgsConstructor;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.util.List;
import java.util.Optional;
import java.util.Set;
import java.util.UUID;
import java.util.stream.Collectors;

@Service
@RequiredArgsConstructor
public class PublicBannerQueryService {

    private final HomepageBannerSetRepository setRepository;
    private final HomepageBannerSlideRepository slideRepository;
    private final BannerValidationService validationService;
    private final CatalogueSalesFacade catalogueSalesFacade;
    private final WorkshopOperationsFacade workshopOperationsFacade;
    private final SharedMediaFacade sharedMediaFacade;
    private final ObjectMapper objectMapper;

    @Transactional(readOnly = true)
    public PublicHomepageBannerResponse getPublishedBanner() {
        Optional<HomepageBannerSet> publishedOpt = setRepository.findByWorkspaceRole(BannerWorkspaceRole.PUBLISHED);
        if (publishedOpt.isEmpty() || publishedOpt.get().getPublishedRevision() <= 0) {
            return new PublicHomepageBannerResponse(false, 0L, List.of());
        }

        HomepageBannerSet publishedSet = publishedOpt.get();
        List<HomepageBannerSlide> activeSlides =
                slideRepository.findByBannerSetIdAndActiveTrueOrderByDisplayOrderAsc(publishedSet.getId());
        if (activeSlides.isEmpty()) {
            return new PublicHomepageBannerResponse(false, publishedSet.getPublishedRevision(), List.of());
        }

        Set<String> productIds = catalogueSalesFacade.listPublishedProducts().stream()
                .map(CatalogueSalesFacade.PublishedProductRef::productId)
                .collect(Collectors.toSet());
        Set<String> packageIds = workshopOperationsFacade.listPublishedPackages().stream()
                .map(WorkshopOperationsFacade.PublishedPackageRef::packageId)
                .collect(Collectors.toSet());

        List<PublicBannerSlide> resultSlides = activeSlides.stream()
                .map(slide -> toPublicSlide(slide, productIds, packageIds))
                .toList();

        return new PublicHomepageBannerResponse(true, publishedSet.getPublishedRevision(), resultSlides);
    }

    public SharedMediaFacade.Content openPublishedMedia(UUID mediaId) {
        if (!slideRepository.existsPublishedActiveSlideWithMedia(mediaId)) {
            throw new HomepageBannerException(HomepageBannerErrorCode.BANNER_MEDIA_NOT_FOUND,
                    "Requested published banner media was not found.");
        }
        try {
            return sharedMediaFacade.open(BannerStudioService.OWNER_MODULE, BannerStudioService.PUBLISHED_REF, mediaId);
        } catch (SharedMediaException ex) {
            throw new HomepageBannerException(HomepageBannerErrorCode.BANNER_MEDIA_NOT_FOUND,
                    "Requested published banner media was not found.");
        }
    }

    private PublicBannerSlide toPublicSlide(
            HomepageBannerSlide slide,
            Set<String> productIds,
            Set<String> packageIds) {
        SlideGridConfig grid = fromJson(slide.getGridConfigJson(), SlideGridConfig.class);
        SlideContentConfig content = fromJson(slide.getContentJson(), SlideContentConfig.class);

        if (content != null && content.ctaGroup() != null && content.ctaGroup().buttons() != null) {
            List<CtaButtonConfig> validButtons = content.ctaGroup().buttons().stream()
                    .map(btn -> {
                        String path = validationService.resolveCtaPath(btn.targetType(), btn.targetRef(), productIds, packageIds);
                        if (path == null) {
                            return null;
                        }
                        return new CtaButtonConfig(
                                btn.labelVi(),
                                btn.labelEn(),
                                btn.targetType(),
                                btn.targetRef(),
                                path,
                                true
                        );
                    })
                    .filter(btn -> btn != null)
                    .toList();

            CtaGroupConfig sanitizedCta = validButtons.isEmpty()
                    ? null
                    : new CtaGroupConfig(content.ctaGroup().align(), content.ctaGroup().fontSizePx(), validButtons);

            content = new SlideContentConfig(
                    content.eyebrow(),
                    content.heading(),
                    content.description(),
                    sanitizedCta,
                    content.deviceStyleOverrides()
            );
        }

        String primaryUrl = slide.getPrimaryMediaId() != null
                ? "/api/v1/homepage-banners/media/" + slide.getPrimaryMediaId()
                : null;
        String phoneUrl = slide.getPhoneMediaId() != null
                ? "/api/v1/homepage-banners/media/" + slide.getPhoneMediaId()
                : null;

        return new PublicBannerSlide(
                slide.getSlideKey(),
                slide.getDisplayOrder(),
                primaryUrl,
                phoneUrl,
                slide.getScrimOpacity(),
                slide.getLayoutMode(),
                grid,
                content
        );
    }

    private <T> T fromJson(String json, Class<T> type) {
        try {
            return objectMapper.readValue(json, type);
        } catch (JsonProcessingException e) {
            throw new IllegalStateException("Failed to deserialize banner JSON", e);
        }
    }
}
