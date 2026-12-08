package edu.fpt.sep490_g22.ppswbs_backend.features.ringdesignconfiguration;

import com.fasterxml.jackson.databind.ObjectMapper;
import edu.fpt.sep490_g22.ppswbs_backend.features.accountmanagement.facade.ActorRole;
import edu.fpt.sep490_g22.ppswbs_backend.features.accountmanagement.facade.ActorStatus;
import edu.fpt.sep490_g22.ppswbs_backend.features.accountmanagement.facade.CurrentAccountActor;
import edu.fpt.sep490_g22.ppswbs_backend.features.productmanagement.facade.SharedMediaFacade;
import edu.fpt.sep490_g22.ppswbs_backend.features.ringdesignconfiguration.controller.ManagerRingModelController;
import edu.fpt.sep490_g22.ppswbs_backend.features.ringdesignconfiguration.controller.WorkshopRingDesignExceptionHandler;
import edu.fpt.sep490_g22.ppswbs_backend.features.ringdesignconfiguration.dto.ManagerRingModelDtos.ManagerRingModelDto;
import edu.fpt.sep490_g22.ppswbs_backend.features.ringdesignconfiguration.dto.ManagerRingModelDtos.RingModelMediaUploadResponse;
import edu.fpt.sep490_g22.ppswbs_backend.features.ringdesignconfiguration.service.ManagerRingModelService;
import edu.fpt.sep490_g22.ppswbs_backend.features.ringdesignconfiguration.service.RingDesignException;
import edu.fpt.sep490_g22.ppswbs_backend.features.ringdesignconfiguration.service.RingModelSseService;
import org.junit.jupiter.api.AfterEach;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.DisplayName;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.extension.ExtendWith;
import org.mockito.InjectMocks;
import org.mockito.Mock;
import org.mockito.junit.jupiter.MockitoExtension;
import org.springframework.http.converter.ResourceHttpMessageConverter;
import org.springframework.http.converter.json.MappingJackson2HttpMessageConverter;
import org.springframework.mock.web.MockMultipartFile;
import org.springframework.security.authentication.UsernamePasswordAuthenticationToken;
import org.springframework.security.core.authority.SimpleGrantedAuthority;
import org.springframework.security.core.context.SecurityContextHolder;
import org.springframework.test.web.servlet.MockMvc;
import org.springframework.test.web.servlet.setup.MockMvcBuilders;
import org.springframework.web.servlet.mvc.method.annotation.SseEmitter;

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
class ManagerRingModelControllerMockMvcTest {

    private MockMvc mockMvc;

    @Mock private ManagerRingModelService modelService;
    @Mock private RingModelSseService sseService;

    @InjectMocks private ManagerRingModelController controller;

    private final ObjectMapper objectMapper = new ObjectMapper()
            .registerModule(new com.fasterxml.jackson.datatype.jsr310.JavaTimeModule());

    @BeforeEach
    void setUp() {
        mockMvc = MockMvcBuilders
                .standaloneSetup(controller)
                .setControllerAdvice(new WorkshopRingDesignExceptionHandler())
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
    @DisplayName("GET /api/v1/workshop-design-models/{modelCode}/image streams with 7-day cache")
    void publicModelImageStreamsWith7DayCache() throws Exception {
        when(modelService.openPublicModelImage("MOD-1"))
                .thenReturn(new SharedMediaFacade.Content("image/png", new ByteArrayInputStream(new byte[]{1, 2, 3})));

        mockMvc.perform(get("/api/v1/workshop-design-models/{modelCode}/image", "MOD-1"))
                .andExpect(status().isOk())
                .andExpect(content().contentType("image/png"))
                .andExpect(header().string("Cache-Control", containsString("max-age=604800")))
                .andExpect(header().string("X-Content-Type-Options", "nosniff"));
    }

    @Test
    @DisplayName("GET /api/v1/catalogue-management/ring-models returns list for Manager")
    void listModelsForManager() throws Exception {
        authenticateAsManager();
        ManagerRingModelDto dto = new ManagerRingModelDto(
                "MOD-1", "PKG-COUPLE-SILVER", "Classic", "Desc",
                "MAT-SILVER-925", "SHP-CLASSIC-ROUND", null, UUID.randomUUID(),
                true, "IDLE", null, null, null, null,
                "1.50", "EASY", "850000", "STANDARD_RECOMMENDED", true, null, false, false
        );
        when(modelService.listModels(any())).thenReturn(List.of(dto));

        mockMvc.perform(get("/api/v1/catalogue-management/ring-models"))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$[0].modelCode").value("MOD-1"))
                .andExpect(jsonPath("$[0].editStatus").value("IDLE"));
    }

    @Test
    @DisplayName("POST /api/v1/catalogue-management/ring-models/media-uploads returns 201")
    void uploadModelMediaReturns201() throws Exception {
        authenticateAsManager();
        UUID cmdId = UUID.randomUUID();
        UUID mediaId = UUID.randomUUID();
        MockMultipartFile file = new MockMultipartFile("file", "ring.png", "image/png", new byte[]{1, 2, 3});

        when(modelService.uploadModelMedia(any(), eq(cmdId), eq("image/png"), any()))
                .thenReturn(new RingModelMediaUploadResponse(mediaId, "image/png", 3L));

        mockMvc.perform(multipart("/api/v1/catalogue-management/ring-models/media-uploads")
                        .file(file)
                        .header("Idempotency-Key", cmdId.toString()))
                .andExpect(status().isCreated())
                .andExpect(jsonPath("$.mediaId").value(mediaId.toString()));
    }

    @Test
    @DisplayName("POST /api/v1/catalogue-management/ring-models/{modelCode}/edit-lock maps conflict to 409")
    void acquireEditLockConflictReturns409() throws Exception {
        authenticateAsManager();
        when(modelService.acquireEditLock(any(), eq("MOD-1"), eq("idem-lock-1")))
                .thenThrow(RingDesignException.conflict("DESIGN_MODEL_LOCK_CONFLICT", "Locked by other"));

        mockMvc.perform(post("/api/v1/catalogue-management/ring-models/{modelCode}/edit-lock", "MOD-1")
                        .header("Idempotency-Key", "idem-lock-1"))
                .andExpect(status().isConflict())
                .andExpect(jsonPath("$.code").value("DESIGN_MODEL_LOCK_CONFLICT"));
    }

    @Test
    @DisplayName("GET /api/v1/catalogue-management/ring-models/events returns SSE emitter for Manager")
    void sseEventsSubscribesForManager() throws Exception {
        authenticateAsManager();
        when(sseService.subscribe()).thenReturn(new SseEmitter());

        mockMvc.perform(get("/api/v1/catalogue-management/ring-models/events"))
                .andExpect(status().isOk());
    }
}
