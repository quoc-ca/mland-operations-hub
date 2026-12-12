package edu.fpt.sep490_g22.ppswbs_backend.configuration;

import edu.fpt.sep490_g22.ppswbs_backend.features.accountmanagement.service.InvalidTokenException;
import edu.fpt.sep490_g22.ppswbs_backend.features.accountmanagement.service.TokenVerificationService;
import org.junit.jupiter.api.DisplayName;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.autoconfigure.web.servlet.AutoConfigureMockMvc;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.boot.test.mock.mockito.MockBean;
import org.springframework.http.MediaType;
import org.springframework.test.context.TestPropertySource;
import org.springframework.test.web.servlet.MockMvc;

import static org.assertj.core.api.Assertions.assertThat;
import static org.mockito.Mockito.when;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.post;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

/**
 * Full {@code SecurityFilterChain} verification for {@link IntegrationSecurityConfiguration},
 * {@link SecurityConfiguration}, and {@code PublicEndpointPolicy} (R-SEC-SYNC, T142).
 */
@SpringBootTest
@AutoConfigureMockMvc
@TestPropertySource(
        locations = "classpath:application-test.properties",
        properties = "ghtk.shipment.webhook-secret=test-ghtk-secret")
class SecurityFilterChainSyncIT {

    @Autowired
    private MockMvc mockMvc;

    @MockBean
    private TokenVerificationService tokenVerificationService;

    @Test
    @DisplayName("T142-1: Unauthenticated GHTK callback bypasses IdentityGateFilter and CSRF via IntegrationSecurityConfiguration")
    void ghtkCallbackReachesControllerWithoutBearerOrCsrf() throws Exception {
        mockMvc.perform(post("/api/v1/integrations/ghtk/shipment-updates")
                        .queryParam("hash", "test-ghtk-secret")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{}"))
                .andExpect(status().isOk());
    }

    @Test
    @DisplayName("T142-2: Unauthenticated VNPay IPN callback reaches controller via IntegrationSecurityConfiguration")
    void vnpayCallbackReachesControllerWithoutBearer() throws Exception {
        int statusCode = mockMvc.perform(get("/api/v1/integrations/payments/vnpay/events"))
                .andReturn()
                .getResponse()
                .getStatus();

        assertThat(statusCode).isNotIn(401, 403);
    }

    @Test
    @DisplayName("T142-3: Unmapped /api/v1/integrations/** route falls through to SecurityConfiguration and returns 401")
    void unmappedIntegrationRouteFallsThroughToMainSecurityChain() throws Exception {
        mockMvc.perform(post("/api/v1/integrations/unknown-webhook")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{}"))
                .andExpect(status().isUnauthorized())
                .andExpect(jsonPath("$.code").value("MISSING_BEARER_TOKEN"));
    }

    @Test
    @DisplayName("T142-4: alwaysPublic routes (workshop-packages, simulator) do not fail with 401 or 403")
    void alwaysPublicRoutesAllowAnonymousRequests() throws Exception {
        int packagesStatus = mockMvc.perform(get("/api/v1/workshop-packages"))
                .andReturn().getResponse().getStatus();
        int packageDetailStatus = mockMvc.perform(get("/api/v1/workshop-packages/1"))
                .andReturn().getResponse().getStatus();
        int simulatorStatus = mockMvc.perform(get("/api/v1/integrations/payments/simulator/test-ref"))
                .andReturn().getResponse().getStatus();

        assertThat(packagesStatus).isNotIn(401, 403);
        assertThat(packageDetailStatus).isNotIn(401, 403);
        assertThat(simulatorStatus).isNotIn(401, 403);
    }

    @Test
    @DisplayName("T142-5: guestOptionalBearer routes bypass IdentityGateFilter when Authorization is absent, and verify when present")
    void guestOptionalBearerRoutesRespectAuthorizationHeaderPresence() throws Exception {
        int aiSupportGuestStatus = mockMvc.perform(post("/api/v1/ai-support/messages")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{}"))
                .andReturn().getResponse().getStatus();
        assertThat(aiSupportGuestStatus).isNotIn(401, 403);

        mockMvc.perform(get("/api/v1/reviews/eligible-sources"))
                .andExpect(status().isUnauthorized())
                .andExpect(jsonPath("$.code").value("REVIEW_NOT_AUTHORIZED"));

        when(tokenVerificationService.verify("bad-token"))
                .thenThrow(new InvalidTokenException("Invalid token"));

        mockMvc.perform(post("/api/v1/ai-support/messages")
                        .header("Authorization", "Bearer bad-token")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{}"))
                .andExpect(status().isUnauthorized())
                .andExpect(jsonPath("$.code").value("INVALID_TOKEN"));

        mockMvc.perform(get("/api/v1/reviews/eligible-sources")
                        .header("Authorization", "Bearer bad-token"))
                .andExpect(status().isUnauthorized())
                .andExpect(jsonPath("$.code").value("INVALID_TOKEN"));
    }
}
