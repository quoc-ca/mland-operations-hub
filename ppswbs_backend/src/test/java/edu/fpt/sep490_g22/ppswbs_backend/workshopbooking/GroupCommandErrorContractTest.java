package edu.fpt.sep490_g22.ppswbs_backend.workshopbooking;

import com.fasterxml.jackson.databind.ObjectMapper;
import edu.fpt.sep490_g22.ppswbs_backend.features.workshopbooking.controller.WorkshopBookingExceptionHandler;
import edu.fpt.sep490_g22.ppswbs_backend.features.workshopbooking.controller.WorkshopBookingGroupController;
import edu.fpt.sep490_g22.ppswbs_backend.features.workshopbooking.service.*;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.params.ParameterizedTest;
import org.junit.jupiter.params.provider.ValueSource;
import org.springframework.http.MediaType;
import org.springframework.test.web.servlet.MockMvc;
import org.springframework.test.web.servlet.setup.MockMvcBuilders;

import java.nio.file.Files;
import java.nio.file.Path;

import static org.assertj.core.api.Assertions.assertThat;
import static org.mockito.ArgumentMatchers.*;
import static org.mockito.Mockito.*;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.post;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

/** 003.1 T138 (FR-013) and T140 (FR-031): the typed 409 codes of the group commands, through the real handler. */
class GroupCommandErrorContractTest {

    private static final String KEY = "0123456789abcdef0123";
    private static final String BODY = "{\"quoteRef\":\"Q-1\",\"contactEmail\":\"buyer@example.com\",\"contactPhone\":\"+84901234567\"}";

    private BookingGroupCreationService creation;
    private BookingIdempotencyService idempotency;
    private MockMvc mvc;

    @BeforeEach
    void setUp() {
        creation = mock(BookingGroupCreationService.class);
        idempotency = mock(BookingIdempotencyService.class);
        mvc = MockMvcBuilders.standaloneSetup(new WorkshopBookingGroupController(creation, idempotency, new ObjectMapper()))
                .setControllerAdvice(new WorkshopBookingExceptionHandler()).build();
        when(creation.requireBuyer(any(), any())).thenReturn(null);
        when(idempotency.acquireClaim(anyString(), anyString(), anyString(), anyString()))
                .thenReturn(BookingIdempotencyClaim.live(1L, 1L));
    }

    /** T140: expired, already accepted and changed quotes answer 409 with their own code and create no group. */
    @ParameterizedTest
    @ValueSource(strings = {"QUOTE_EXPIRED", "QUOTE_ALREADY_ACCEPTED", "QUOTE_CHANGED"})
    void aQuoteErrorAnswers409WithItsOwnCode(String code) throws Exception {
        when(creation.create(any(), any(), anyString(), any()))
                .thenThrow(new BookingCreationRejectedException(code, "refused"));

        mvc.perform(post("/api/v1/workshop-booking-groups").header("Idempotency-Key", KEY)
                        .accept(MediaType.APPLICATION_JSON).contentType(MediaType.APPLICATION_JSON).content(BODY))
                .andExpect(status().isConflict())
                .andExpect(jsonPath("$.code").value(code));
    }

    /** T158 / FR-055: the location refusal answers 409 with its own code and the failing lines (FR-031 shape). */
    @Test
    void anInactiveLocationAnswers409WithItsOwnCodeAndTheFailingLines() throws Exception {
        when(creation.create(any(), any(), anyString(), any())).thenThrow(new edu.fpt.sep490_g22.ppswbs_backend
                .features.workshopbooking.service.CartHoldRejectedException("PACKAGE_NOT_AVAILABLE_AT_LOCATION",
                "No seat was held", java.util.List.of(1)));

        mvc.perform(post("/api/v1/workshop-booking-groups").header("Idempotency-Key", KEY)
                        .accept(MediaType.APPLICATION_JSON).contentType(MediaType.APPLICATION_JSON).content(BODY))
                .andExpect(status().isConflict())
                .andExpect(jsonPath("$.code").value("PACKAGE_NOT_AVAILABLE_AT_LOCATION"))
                .andExpect(jsonPath("$.failingLines[0]").value(1));
    }

    /** T138: a reused key with different content on a group command answers 409 IDEMPOTENCY_CONFLICT. */
    @Test
    void aReusedKeyWithDifferentContentAnswersIdempotencyConflict() throws Exception {
        when(idempotency.acquireClaim(anyString(), anyString(), anyString(), anyString()))
                .thenThrow(new BookingIdempotencyConflictException("Idempotency-Key was used with different content"));

        mvc.perform(post("/api/v1/workshop-booking-groups").header("Idempotency-Key", KEY)
                        .accept(MediaType.APPLICATION_JSON).contentType(MediaType.APPLICATION_JSON).content(BODY))
                .andExpect(status().isConflict())
                .andExpect(jsonPath("$.code").value("IDEMPOTENCY_CONFLICT"));
        verify(creation, never()).create(any(), any(), anyString(), any());
    }

    /** T138: the seven group command entry points all claim the key, and the retired code name is absent. */
    @Test
    void everyGroupCommandClaimsTheKeyAndNoRetiredCodeRemains() throws Exception {
        Path main = Path.of("src/main/java/edu/fpt/sep490_g22/ppswbs_backend/features/workshopbooking");
        for (String file : new String[] {"controller/WorkshopBookingGroupController.java",
                "service/GroupPaymentService.java", "controller/BookingGroupRecoveryController.java",
                "controller/LatePaymentReviewController.java", "controller/TicketRecipientController.java"}) {
            assertThat(Files.readString(main.resolve(file))).as(file).contains("acquireClaim");
        }
        String recovery = Files.readString(main.resolve("controller/BookingGroupRecoveryController.java"));
        for (String action : new String[] {"RELEASE_GROUP_PENDING_HOLD", "RESEND_GROUP_CONFIRMATION", "GROUP_MAGIC_LINK_INCIDENT"}) {
            assertThat(recovery).contains(action);
        }
        try (var files = Files.walk(main)) {
            for (Path path : files.filter(p -> p.toString().endsWith(".java")).toList()) {
                assertThat(Files.readString(path)).as(path.toString()).doesNotContain("IDEMPOTENCY_KEY_REUSED");
            }
        }
    }

    /** T146: POST /workshop-cart-quotes answers 503 DEPENDENCY_UNAVAILABLE (typed, no booking data) for any cart. */
    @Test
    void theCartQuoteRouteAnswers503DependencyUnavailable() throws Exception {
        var quotes = mock(WorkshopCartQuoteService.class);
        when(quotes.quote(any(), any())).thenThrow(new WorkshopBookingProblemException(
                org.springframework.http.HttpStatus.SERVICE_UNAVAILABLE, "DEPENDENCY_UNAVAILABLE", "down"));
        MockMvc quoteMvc = MockMvcBuilders.standaloneSetup(
                        new edu.fpt.sep490_g22.ppswbs_backend.features.workshopbooking.controller.WorkshopCartQuoteController(quotes))
                .setControllerAdvice(new WorkshopBookingExceptionHandler()).build();
        String body = "{\"lines\":[{\"packageId\":7,\"sessionReferences\":[\"" + java.util.UUID.randomUUID()
                + "\"],\"participantCount\":2}]}";

        quoteMvc.perform(post("/api/v1/workshop-cart-quotes").accept(MediaType.APPLICATION_JSON)
                        .contentType(MediaType.APPLICATION_JSON).content(body))
                .andExpect(status().isServiceUnavailable())
                .andExpect(jsonPath("$.code").value("DEPENDENCY_UNAVAILABLE"));
    }

    /** T198 / FR-064: unverified Member receives 403 EMAIL_NOT_VERIFIED across quote, booking group creation, and payment initiation. */
    @Test
    void unverifiedMemberReceives403EmailNotVerifiedAcrossBookingAndPaymentControllers() throws Exception {
        var problem = new WorkshopBookingProblemException(
                org.springframework.http.HttpStatus.FORBIDDEN, "EMAIL_NOT_VERIFIED", "Email must be verified");

        // 1. WorkshopCartQuoteController
        var quotes = mock(WorkshopCartQuoteService.class);
        when(quotes.quote(eq("Bearer unverified"), any())).thenThrow(problem);
        MockMvc quoteMvc = MockMvcBuilders.standaloneSetup(
                        new edu.fpt.sep490_g22.ppswbs_backend.features.workshopbooking.controller.WorkshopCartQuoteController(quotes))
                .setControllerAdvice(new WorkshopBookingExceptionHandler()).build();
        String quoteBody = "{\"lines\":[{\"packageId\":7,\"sessionReferences\":[\"" + java.util.UUID.randomUUID()
                + "\"],\"participantCount\":1}]}";
        quoteMvc.perform(post("/api/v1/workshop-cart-quotes")
                        .header("Authorization", "Bearer unverified")
                        .accept(MediaType.APPLICATION_JSON)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(quoteBody))
                .andExpect(status().isForbidden())
                .andExpect(jsonPath("$.code").value("EMAIL_NOT_VERIFIED"));

        // 2. WorkshopBookingGroupController
        when(creation.requireBuyer(eq("Bearer unverified"), anyString())).thenThrow(problem);
        mvc.perform(post("/api/v1/workshop-booking-groups")
                        .header("Authorization", "Bearer unverified")
                        .header("Idempotency-Key", KEY)
                        .accept(MediaType.APPLICATION_JSON)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(BODY))
                .andExpect(status().isForbidden())
                .andExpect(jsonPath("$.code").value("EMAIL_NOT_VERIFIED"));
        verify(creation, never()).create(any(), any(), anyString(), any());

        // 3. GroupPaymentController
        var paymentService = mock(GroupPaymentService.class);
        var recovery = mock(BookingGroupRecoveryService.class);
        var rateLimiter = mock(GroupRecoveryRateLimiter.class);
        when(recovery.resolveVerifiedPaymentActor("Bearer unverified")).thenThrow(problem);
        MockMvc payMvc = MockMvcBuilders.standaloneSetup(
                        new edu.fpt.sep490_g22.ppswbs_backend.features.workshopbooking.controller.GroupPaymentController(
                                paymentService, recovery, rateLimiter))
                .setControllerAdvice(new WorkshopBookingExceptionHandler()).build();
        payMvc.perform(post("/api/v1/workshop-booking-groups/GRP-1/payment-attempts")
                        .header("Authorization", "Bearer unverified")
                        .header("Idempotency-Key", KEY)
                        .accept(MediaType.APPLICATION_JSON))
                .andExpect(status().isForbidden())
                .andExpect(jsonPath("$.code").value("EMAIL_NOT_VERIFIED"));
        verify(paymentService, never()).initiate(any(), any(), any(), any(), any(), any());
    }
}
