package edu.fpt.sep490_g22.ppswbs_backend.features.homepagebanners;

import com.fasterxml.jackson.databind.ObjectMapper;
import edu.fpt.sep490_g22.ppswbs_backend.features.accountmanagement.facade.ActorRole;
import edu.fpt.sep490_g22.ppswbs_backend.features.accountmanagement.facade.ActorStatus;
import edu.fpt.sep490_g22.ppswbs_backend.features.accountmanagement.facade.CurrentAccountActor;
import edu.fpt.sep490_g22.ppswbs_backend.features.homepagebanners.controller.BannerManagementController;
import edu.fpt.sep490_g22.ppswbs_backend.features.homepagebanners.controller.HomepageBannerExceptionHandler;
import edu.fpt.sep490_g22.ppswbs_backend.features.homepagebanners.controller.PublicHomepageBannerController;
import edu.fpt.sep490_g22.ppswbs_backend.features.homepagebanners.dto.BannerStudioDtos.*;
import edu.fpt.sep490_g22.ppswbs_backend.features.homepagebanners.dto.PublicBannerDtos.PublicHomepageBannerResponse;
import edu.fpt.sep490_g22.ppswbs_backend.features.homepagebanners.service.BannerStudioService;
import edu.fpt.sep490_g22.ppswbs_backend.features.homepagebanners.service.HomepageBannerErrorCode;
import edu.fpt.sep490_g22.ppswbs_backend.features.homepagebanners.service.HomepageBannerException;
import edu.fpt.sep490_g22.ppswbs_backend.features.homepagebanners.service.PublicBannerQueryService;
import edu.fpt.sep490_g22.ppswbs_backend.features.productmanagement.facade.SharedMediaFacade;
import org.junit.jupiter.api.AfterEach;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.DisplayName;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.extension.ExtendWith;
import org.mockito.InjectMocks;
import org.mockito.Mock;
import org.mockito.junit.jupiter.MockitoExtension;
import org.springframework.http.MediaType;
import org.springframework.http.converter.ResourceHttpMessageConverter;
import org.springframework.http.converter.json.MappingJackson2HttpMessageConverter;
import org.springframework.mock.web.MockMultipartFile;
import org.springframework.security.authentication.UsernamePasswordAuthenticationToken;
import org.springframework.security.core.authority.SimpleGrantedAuthority;
import org.springframework.security.core.context.SecurityContextHolder;
import org.springframework.test.web.servlet.MockMvc;
import org.springframework.test.web.servlet.setup.MockMvcBuilders;

import java.io.ByteArrayInputStream;
import java.util.List;
import java.util.UUID;

import static org.hamcrest.Matchers.containsString;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.ArgumentMatchers.eq;
import static org.mockito.Mockito.when;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.multipart;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.post;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.*;

@ExtendWith(MockitoExtension.class)
class BannerControllersMockMvcTest {

    private MockMvc mockMvc;

    @Mock
    private BannerStudioService bannerStudioService;
    @Mock
    private PublicBannerQueryService publicBannerQueryService;

    @InjectMocks
    private BannerManagementController managementController;
    @InjectMocks
    private PublicHomepageBannerController publicController;

    private final ObjectMapper objectMapper = new ObjectMapper();

    @BeforeEach
    void setUp() {
        mockMvc = MockMvcBuilders
                .standaloneSetup(managementController, publicController)
                .setControllerAdvice(new HomepageBannerExceptionHandler())
                .setMessageConverters(
                        new ResourceHttpMessageConverter(),
                        new MappingJackson2HttpMessageConverter(objectMapper)
                )
                .build();
    }

    @AfterEach
    void tearDown() {
        SecurityContextHolder.clearContext();
    }

    private void authenticateAsManager() {
        CurrentAccountActor actor = new CurrentAccountActor(10L, ActorRole.MANAGER, ActorStatus.ACTIVE, true, List.of());
        SecurityContextHolder.getContext().setAuthentication(
                new UsernamePasswordAuthenticationToken(actor, null, List.of(new SimpleGrantedAuthority("ROLE_MANAGER")))
        );
    }

    @Test
    @DisplayName("GET /api/v1/homepage-banners returns public response")
    void publicGetPublishedBanners() throws Exception {
        when(publicBannerQueryService.getPublishedBanner())
                .thenReturn(new PublicHomepageBannerResponse(false, 0L, List.of()));

        mockMvc.perform(get("/api/v1/homepage-banners"))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.hasPublished").value(false))
                .andExpect(jsonPath("$.publishedRevision").value(0));
    }

    @Test
    @DisplayName("GET /api/v1/homepage-banners/media/{mediaId} streams with 7-day Cache-Control and nosniff")
    void publicMediaStreamsWith7DayCache() throws Exception {
        UUID mediaId = UUID.randomUUID();
        when(publicBannerQueryService.openPublishedMedia(mediaId))
                .thenReturn(new SharedMediaFacade.Content("image/webp", new ByteArrayInputStream(new byte[]{1, 2, 3})));

        mockMvc.perform(get("/api/v1/homepage-banners/media/{mediaId}", mediaId))
                .andExpect(status().isOk())
                .andExpect(content().contentType("image/webp"))
                .andExpect(header().string("Cache-Control", containsString("max-age=604800")))
                .andExpect(header().string("Cache-Control", containsString("public")))
                .andExpect(header().string("X-Content-Type-Options", "nosniff"));
    }

    @Test
    @DisplayName("GET /api/v1/banner-management/media/{mediaId} streams with Cache-Control: no-store")
    void studioMediaStreamsWithNoStore() throws Exception {
        authenticateAsManager();
        UUID mediaId = UUID.randomUUID();
        when(bannerStudioService.openStudioMedia(any(), eq(mediaId)))
                .thenReturn(new SharedMediaFacade.Content("image/png", new ByteArrayInputStream(new byte[]{4, 5})));

        mockMvc.perform(get("/api/v1/banner-management/media/{mediaId}", mediaId))
                .andExpect(status().isOk())
                .andExpect(content().contentType("image/png"))
                .andExpect(header().string("Cache-Control", containsString("no-store")))
                .andExpect(header().string("X-Content-Type-Options", "nosniff"));
    }

    @Test
    @DisplayName("POST /api/v1/banner-management/media-uploads returns 201 Created")
    void uploadBannerMediaReturns201() throws Exception {
        authenticateAsManager();
        UUID cmdId = UUID.randomUUID();
        UUID mediaId = UUID.randomUUID();
        MockMultipartFile file = new MockMultipartFile("file", "hero.png", "image/png", new byte[]{1, 2, 3, 4});

        when(bannerStudioService.uploadDraftMedia(any(), eq(cmdId), eq("image/png"), any()))
                .thenReturn(new BannerMediaUploadResponse(mediaId, "image/png", 4L));

        mockMvc.perform(multipart("/api/v1/banner-management/media-uploads")
                        .file(file)
                        .header("Idempotency-Key", cmdId.toString()))
                .andExpect(status().isCreated())
                .andExpect(jsonPath("$.mediaId").value(mediaId.toString()))
                .andExpect(jsonPath("$.contentType").value("image/png"));
    }

    @Test
    @DisplayName("POST /api/v1/banner-management/draft/publish maps lock conflict to 409")
    void publishDraftMapsConflictTo409() throws Exception {
        authenticateAsManager();
        when(bannerStudioService.publishDraft(any(), eq("idem-pub-1234"), eq(1L)))
                .thenThrow(new HomepageBannerException(
                        HomepageBannerErrorCode.BANNER_DRAFT_LOCKED_BY_OTHER,
                        "Draft is locked by another Manager."));

        mockMvc.perform(post("/api/v1/banner-management/draft/publish")
                        .header("Idempotency-Key", "idem-pub-1234")
                        .header("If-Match-Version", "1")
                        .contentType(MediaType.APPLICATION_JSON))
                .andExpect(status().isConflict())
                .andExpect(jsonPath("$.code").value("BANNER_DRAFT_LOCKED_BY_OTHER"));
    }
}
