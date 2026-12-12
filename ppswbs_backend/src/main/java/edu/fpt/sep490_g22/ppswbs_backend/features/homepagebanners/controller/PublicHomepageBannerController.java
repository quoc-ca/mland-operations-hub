package edu.fpt.sep490_g22.ppswbs_backend.features.homepagebanners.controller;

import edu.fpt.sep490_g22.ppswbs_backend.features.homepagebanners.dto.PublicBannerDtos.PublicHomepageBannerResponse;
import edu.fpt.sep490_g22.ppswbs_backend.features.homepagebanners.service.PublicBannerQueryService;
import edu.fpt.sep490_g22.ppswbs_backend.features.productmanagement.facade.SharedMediaFacade;
import lombok.RequiredArgsConstructor;
import org.springframework.core.io.InputStreamResource;
import org.springframework.http.CacheControl;
import org.springframework.http.MediaType;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;

import java.time.Duration;
import java.util.UUID;

@RestController
@RequestMapping("/api/v1/homepage-banners")
@RequiredArgsConstructor
public class PublicHomepageBannerController {

    private static final CacheControl PUBLIC_MEDIA_CACHE = CacheControl.maxAge(Duration.ofDays(7)).cachePublic();

    private final PublicBannerQueryService publicBannerQueryService;

    @GetMapping
    public ResponseEntity<PublicHomepageBannerResponse> getPublishedHomepageBanners() {
        return ResponseEntity.ok(publicBannerQueryService.getPublishedBanner());
    }

    @GetMapping("/media/{mediaId}")
    public ResponseEntity<InputStreamResource> getPublishedBannerMedia(@PathVariable UUID mediaId) {
        SharedMediaFacade.Content content = publicBannerQueryService.openPublishedMedia(mediaId);
        MediaType mediaType = MediaType.parseMediaType(content.contentType());
        return ResponseEntity.ok()
                .contentType(mediaType)
                .cacheControl(PUBLIC_MEDIA_CACHE)
                .header("X-Content-Type-Options", "nosniff")
                .body(new InputStreamResource(content.content()));
    }
}
