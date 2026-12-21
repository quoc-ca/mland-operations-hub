package edu.fpt.sep490_g22.ppswbs_backend.features.readyringsales.controller;

import com.fasterxml.jackson.databind.ObjectMapper;
import edu.fpt.sep490_g22.ppswbs_backend.features.accountmanagement.facade.ActorRole;
import edu.fpt.sep490_g22.ppswbs_backend.features.accountmanagement.facade.ActorStatus;
import edu.fpt.sep490_g22.ppswbs_backend.features.accountmanagement.facade.CurrentAccountActor;
import edu.fpt.sep490_g22.ppswbs_backend.features.readyringsales.dto.StaffRetailShipmentSummary;
import edu.fpt.sep490_g22.ppswbs_backend.features.readyringsales.dto.StaffRetailShipmentTransitionResult;
import edu.fpt.sep490_g22.ppswbs_backend.features.readyringsales.dto.StaffRetailShipmentView;
import edu.fpt.sep490_g22.ppswbs_backend.features.readyringsales.entity.RetailShipmentStatus;
import edu.fpt.sep490_g22.ppswbs_backend.features.readyringsales.service.RetailAccessDeniedException;
import edu.fpt.sep490_g22.ppswbs_backend.features.readyringsales.service.RetailConflictException;
import edu.fpt.sep490_g22.ppswbs_backend.features.readyringsales.service.RetailNotFoundException;
import edu.fpt.sep490_g22.ppswbs_backend.features.readyringsales.service.RetailUnauthorizedException;
import edu.fpt.sep490_g22.ppswbs_backend.features.readyringsales.service.StaffRetailShipmentService;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.springframework.http.converter.json.MappingJackson2HttpMessageConverter;
import org.springframework.test.web.servlet.MockMvc;
import org.springframework.test.web.servlet.request.RequestPostProcessor;
import org.springframework.test.web.servlet.setup.MockMvcBuilders;

import java.time.Instant;
import java.util.List;

import static org.mockito.ArgumentMatchers.any;
import static org.mockito.ArgumentMatchers.anyString;
import static org.mockito.ArgumentMatchers.eq;
import static org.mockito.Mockito.mock;
import static org.mockito.Mockito.when;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.post;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

class StaffRetailShipmentControllerTest {

    private final StaffRetailShipmentService service = mock(StaffRetailShipmentService.class);
    private final edu.fpt.sep490_g22.ppswbs_backend.features.readyringsales.service.StaffShopDeliveryService shopDelivery =
        mock(edu.fpt.sep490_g22.ppswbs_backend.features.readyringsales.service.StaffShopDeliveryService.class);
    private final edu.fpt.sep490_g22.ppswbs_backend.features.readyringsales.service.RetailProofPhotoService proofPhotos =
        mock(edu.fpt.sep490_g22.ppswbs_backend.features.readyringsales.service.RetailProofPhotoService.class);
    private MockMvc mvc;
    private final ObjectMapper mapper = new ObjectMapper().findAndRegisterModules();

    @BeforeEach
    void setUp() {
        mvc = MockMvcBuilders.standaloneSetup(new StaffRetailShipmentController(service, shopDelivery, proofPhotos))
            .setMessageConverters(new MappingJackson2HttpMessageConverter(mapper),
                new org.springframework.http.converter.ResourceHttpMessageConverter())
            .setControllerAdvice(new RetailExceptionHandler())
            .build();
    }

    private static RequestPostProcessor asActor(CurrentAccountActor actor) {
        return request -> {
            request.setAttribute("currentAccountActor", actor);
            return request;
        };
    }

    private static CurrentAccountActor staff(long id) {
        return new CurrentAccountActor(id, ActorRole.STAFF, ActorStatus.ACTIVE, true, List.of(5L));
    }

    @Test
    void listRejectsUnauthenticated() throws Exception {
        when(service.list(any(), any())).thenThrow(new RetailUnauthorizedException("auth"));
        mvc.perform(get("/api/v1/staff/retail-shipments"))
            .andExpect(status().isUnauthorized())
            .andExpect(jsonPath("$.code").value("UNAUTHORIZED"));
    }

    @Test
    void listRejectsNonStaffRole() throws Exception {
        when(service.list(any(), any())).thenThrow(new RetailAccessDeniedException("forbidden"));
        mvc.perform(get("/api/v1/staff/retail-shipments").with(asActor(staff(1L))))
            .andExpect(status().isForbidden())
            .andExpect(jsonPath("$.code").value("FORBIDDEN"));
    }

    @Test
    void listReturnsBoundedPage() throws Exception {
        var summary = new StaffRetailShipmentSummary("ship-1", "order-1", "order-1", 5L, "S1234567890",
            RetailShipmentStatus.PREPARING, 0, "Nguyen A", "Ha Noi", "Ba Dinh", "Lieu Giai",
            Instant.parse("2026-01-01T00:00:00Z"), Instant.parse("2026-01-01T00:00:00Z"));
        when(service.list(any(), any())).thenReturn(new StaffRetailShipmentSummary.Page(List.of(summary), 0, 20, 1, 1));
        mvc.perform(get("/api/v1/staff/retail-shipments").with(asActor(staff(1L))))
            .andExpect(status().isOk())
            .andExpect(jsonPath("$.items[0].id").value("ship-1"))
            .andExpect(jsonPath("$.items[0].status").value("PREPARING"))
            .andExpect(jsonPath("$.totalElements").value(1));
    }

    @Test
    void detailNotFoundReturns404() throws Exception {
        when(service.detail(any(), eq("missing"))).thenThrow(new RetailNotFoundException("not found"));
        mvc.perform(get("/api/v1/staff/retail-shipments/missing").with(asActor(staff(1L))))
            .andExpect(status().isNotFound())
            .andExpect(jsonPath("$.code").value("NOT_FOUND"));
    }

    @Test
    void detailReturnsView() throws Exception {
        var view = new StaffRetailShipmentView("ship-1", "order-1", "order-1", 5L, "GHTK", "S1234567890",
            RetailShipmentStatus.PREPARING, 0, "Nguyen A", "0900", "12 Addr", "Ha Noi", "Ba Dinh", "Lieu Giai",
            Instant.parse("2026-01-01T00:00:00Z"), Instant.parse("2026-01-01T00:00:00Z"), List.of());
        when(service.detail(any(), eq("ship-1"))).thenReturn(view);
        mvc.perform(get("/api/v1/staff/retail-shipments/ship-1").with(asActor(staff(1L))))
            .andExpect(status().isOk())
            .andExpect(jsonPath("$.mockTrackingNumber").value("S1234567890"))
            .andExpect(jsonPath("$.history").isArray());
    }

    @Test
    void transitionAdvancesShipment() throws Exception {
        when(service.transition(any(), eq("ship-1"), eq(RetailShipmentStatus.HANDED_TO_CARRIER), eq(0), anyString()))
            .thenReturn(new StaffRetailShipmentTransitionResult("ship-1", RetailShipmentStatus.HANDED_TO_CARRIER, 1,
                Instant.parse("2026-01-01T00:00:00Z")));
        String body = mapper.writeValueAsString(new StaffRetailShipmentSummary.TransitionRequest(
            RetailShipmentStatus.HANDED_TO_CARRIER, 0, "packed"));
        mvc.perform(post("/api/v1/staff/retail-shipments/ship-1/transitions").with(asActor(staff(1L)))
                .contentType("application/json").content(body))
            .andExpect(status().isOk())
            .andExpect(jsonPath("$.status").value("HANDED_TO_CARRIER"))
            .andExpect(jsonPath("$.version").value(1));
    }

    @Test
    void transitionMissingNextStatusIsRejectedByValidation() throws Exception {
        String body = "{\"expectedVersion\":0}";
        mvc.perform(post("/api/v1/staff/retail-shipments/ship-1/transitions").with(asActor(staff(1L)))
                .contentType("application/json").content(body))
            .andExpect(status().isBadRequest())
            .andExpect(jsonPath("$.code").value("VALIDATION_ERROR"));
    }

    @Test
    void transitionConflictOnStaleVersion() throws Exception {
        when(service.transition(any(), eq("ship-1"), eq(RetailShipmentStatus.HANDED_TO_CARRIER), eq(5), anyString()))
            .thenThrow(new RetailConflictException("stale"));
        String body = mapper.writeValueAsString(new StaffRetailShipmentSummary.TransitionRequest(
            RetailShipmentStatus.HANDED_TO_CARRIER, 5, "packed"));
        mvc.perform(post("/api/v1/staff/retail-shipments/ship-1/transitions").with(asActor(staff(1L)))
                .contentType("application/json").content(body))
            .andExpect(status().isConflict())
            .andExpect(jsonPath("$.code").value("RETAIL_CONFLICT"));
    }

    @Test
    void anActionStepGoesToTheShopDeliveryServiceWithItsFacts() throws Exception {
        when(shopDelivery.act(any(), eq("ship-1"), any())).thenReturn(new StaffRetailShipmentTransitionResult("ship-1",
            RetailShipmentStatus.SCHEDULED, 3, Instant.parse("2026-12-10T02:00:00Z")));
        String body = "{\"expectedVersion\":2,\"action\":\"SCHEDULE\",\"date\":\"2026-12-11\",\"slot\":\"AFTERNOON\"}";
        mvc.perform(post("/api/v1/staff/retail-shipments/ship-1/transitions").with(asActor(staff(1L)))
                .contentType("application/json").content(body))
            .andExpect(status().isOk())
            .andExpect(jsonPath("$.status").value("SCHEDULED"));
        var captured = org.mockito.ArgumentCaptor.forClass(StaffRetailShipmentSummary.TransitionRequest.class);
        org.mockito.Mockito.verify(shopDelivery).act(any(), eq("ship-1"), captured.capture());
        org.assertj.core.api.Assertions.assertThat(captured.getValue().date()).isEqualTo(java.time.LocalDate.of(2026, 12, 11));
        org.assertj.core.api.Assertions.assertThat(captured.getValue().slot()).isEqualTo("AFTERNOON");
        org.mockito.Mockito.verifyNoInteractions(service);
    }

    // T132 (FR-08-088): photos on a step by nextStatus are refused, not silently dropped.
    @Test
    void photosOnAStepByNextStatusAreRefusedWithoutAChange() throws Exception {
        String body = "{\"nextStatus\":\"HANDED_TO_CARRIER\",\"expectedVersion\":2,"
            + "\"proofPhotoIds\":[\"00000000-0000-0000-0000-0000000000a1\"]}";
        mvc.perform(post("/api/v1/staff/retail-shipments/ship-1/transitions").with(asActor(staff(1L)))
                .contentType("application/json").content(body))
            .andExpect(status().isConflict())
            .andExpect(jsonPath("$.code").value("RETAIL_PROOF_PHOTOS_NOT_ALLOWED"));
        org.mockito.Mockito.verifyNoInteractions(service, shopDelivery);
    }

    // T132 (FR-08-089, FR-08-092): proof photo upload and image.
    @Test
    void uploadingAProofPhotoReturns201WithTheMediaIdAndPassesTheKey() throws Exception {
        java.util.UUID mediaId = java.util.UUID.fromString("00000000-0000-0000-0000-0000000000a1");
        var file = new org.springframework.mock.web.MockMultipartFile("file", "a.jpg", "image/jpeg", new byte[] {1, 2, 3});
        when(proofPhotos.upload(any(), eq("ship-1"), eq("key-1"), eq("image/jpeg"), any()))
            .thenReturn(new edu.fpt.sep490_g22.ppswbs_backend.features.readyringsales.dto.ProofPhotoDtos.UploadResult(
                mediaId, "image/jpeg", 3));

        mvc.perform(org.springframework.test.web.servlet.request.MockMvcRequestBuilders.multipart("/api/v1/staff/retail-shipments/ship-1/proof-photos")
                .file(file).header("Idempotency-Key", "key-1").with(asActor(staff(21L))))
            .andExpect(status().isCreated())
            .andExpect(jsonPath("$.mediaId").value(mediaId.toString()))
            .andExpect(jsonPath("$.byteCount").value(3));
    }

    @Test
    void proofPhotoRefusalsKeepTheirStatusAndCode() throws Exception {
        var file = new org.springframework.mock.web.MockMultipartFile("file", "a.jpg", "image/jpeg", new byte[] {1});
        when(proofPhotos.upload(any(), anyString(), any(), any(), any()))
            .thenThrow(new edu.fpt.sep490_g22.ppswbs_backend.features.readyringsales.service.RetailProofPhotoException(
                org.springframework.http.HttpStatus.PAYLOAD_TOO_LARGE, "RETAIL_PROOF_PHOTO_TOO_LARGE", "Ảnh vượt quá 5 MB."));
        mvc.perform(org.springframework.test.web.servlet.request.MockMvcRequestBuilders.multipart("/api/v1/staff/retail-shipments/ship-1/proof-photos")
                .file(file).header("Idempotency-Key", "k").with(asActor(staff(21L))))
            .andExpect(status().isPayloadTooLarge())
            .andExpect(jsonPath("$.code").value("RETAIL_PROOF_PHOTO_TOO_LARGE"));
    }

    @Test
    void theProofPhotoImageIsNeverCached() throws Exception {
        when(proofPhotos.openForStaff(any(), eq("ship-1"), eq("photo-1")))
            .thenReturn(new edu.fpt.sep490_g22.ppswbs_backend.features.readyringsales.dto.ProofPhotoDtos.Content(
                "image/jpeg", new java.io.ByteArrayInputStream(new byte[] {9, 8})));
        mvc.perform(get("/api/v1/staff/retail-shipments/ship-1/proof-photos/photo-1/content").with(asActor(staff(21L))))
            .andExpect(status().isOk())
            .andExpect(org.springframework.test.web.servlet.result.MockMvcResultMatchers.header()
                .string("Cache-Control", org.hamcrest.Matchers.allOf(
                    org.hamcrest.Matchers.containsString("no-store"), org.hamcrest.Matchers.containsString("private"))))
            .andExpect(org.springframework.test.web.servlet.result.MockMvcResultMatchers.content().contentType("image/jpeg"))
            .andExpect(org.springframework.test.web.servlet.result.MockMvcResultMatchers.content().bytes(new byte[] {9, 8}));

        // A stored image without a type is still sent, as bytes.
        when(proofPhotos.openForStaff(any(), eq("ship-1"), eq("photo-2")))
            .thenReturn(new edu.fpt.sep490_g22.ppswbs_backend.features.readyringsales.dto.ProofPhotoDtos.Content(
                null, new java.io.ByteArrayInputStream(new byte[] {7})));
        mvc.perform(get("/api/v1/staff/retail-shipments/ship-1/proof-photos/photo-2/content").with(asActor(staff(21L))))
            .andExpect(status().isOk())
            .andExpect(org.springframework.test.web.servlet.result.MockMvcResultMatchers.content().contentType("application/octet-stream"));

        when(proofPhotos.openForStaff(any(), eq("ship-1"), eq("photo-x"))).thenThrow(new RetailNotFoundException("x"));
        mvc.perform(get("/api/v1/staff/retail-shipments/ship-1/proof-photos/photo-x/content").with(asActor(staff(21L))))
            .andExpect(status().isNotFound());
    }
}
