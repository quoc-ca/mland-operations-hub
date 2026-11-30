package edu.fpt.sep490_g22.ppswbs_backend.features.custommanufacturing.controller;

import com.fasterxml.jackson.databind.ObjectMapper;
import edu.fpt.sep490_g22.ppswbs_backend.designreview.application.DesignAnalysisService;
import edu.fpt.sep490_g22.ppswbs_backend.designreview.web.DesignReviewExceptionHandler;
import edu.fpt.sep490_g22.ppswbs_backend.features.accountmanagement.facade.AccountFacade;
import edu.fpt.sep490_g22.ppswbs_backend.features.accountmanagement.facade.AccountSummary;
import edu.fpt.sep490_g22.ppswbs_backend.features.accountmanagement.facade.ActorRole;
import edu.fpt.sep490_g22.ppswbs_backend.features.accountmanagement.facade.ActorStatus;
import edu.fpt.sep490_g22.ppswbs_backend.features.accountmanagement.facade.CurrentAccountActor;
import edu.fpt.sep490_g22.ppswbs_backend.features.accountmanagement.facade.VerifiedIdentity;
import edu.fpt.sep490_g22.ppswbs_backend.features.custommanufacturing.dao.CustomOrderRepository;
import edu.fpt.sep490_g22.ppswbs_backend.features.custommanufacturing.service.CustomOrderService;
import org.junit.jupiter.api.AfterEach;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.extension.ExtendWith;
import org.mockito.Mock;
import org.mockito.junit.jupiter.MockitoExtension;
import org.springframework.http.MediaType;
import org.springframework.http.converter.json.MappingJackson2HttpMessageConverter;
import org.springframework.security.authentication.UsernamePasswordAuthenticationToken;
import org.springframework.security.core.Authentication;
import org.springframework.security.core.authority.SimpleGrantedAuthority;
import org.springframework.security.core.context.SecurityContextHolder;
import org.springframework.test.web.servlet.MockMvc;
import org.springframework.test.web.servlet.setup.MockMvcBuilders;

import java.time.Instant;
import java.util.List;
import java.util.Optional;

import static org.mockito.Mockito.verify;
import static org.mockito.Mockito.verifyNoInteractions;
import static org.mockito.Mockito.when;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.post;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

@ExtendWith(MockitoExtension.class)
class MemberCustomOrderControllerTest {

    @Mock
    private CustomOrderService customOrderService;

    @Mock
    private DesignAnalysisService designAnalysisService;

    @Mock
    private AccountFacade accountFacade;

    @Mock
    private CustomOrderRepository customOrderRepository;

    private MockMvc mockMvc;

    @BeforeEach
    void setUp() {
        mockMvc = MockMvcBuilders
                .standaloneSetup(new MemberCustomOrderController(
                        customOrderService, designAnalysisService, accountFacade, customOrderRepository))
                .setControllerAdvice(new DesignReviewExceptionHandler())
                .setMessageConverters(new MappingJackson2HttpMessageConverter(new ObjectMapper()))
                .build();
    }

    @AfterEach
    void tearDown() {
        SecurityContextHolder.clearContext();
    }

    @Test
    void unverifiedMemberCanListCustomOrdersButReceives403EmailNotVerifiedOnMutations() throws Exception {
        Authentication auth = memberAuth(5001L, "uid-unverified", false);
        SecurityContextHolder.getContext().setAuthentication(auth);
        when(accountFacade.resolveAccount("uid-unverified")).thenReturn(Optional.of(
                new AccountSummary(5001L, ActorRole.MEMBER, ActorStatus.ACTIVE, "unverified@mland.vn", Instant.now(), Instant.now())));
        when(customOrderService.listMyCustomOrders(5001L)).thenReturn(List.of());

        mockMvc.perform(get("/api/v1/members/me/custom-orders").principal(auth))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.items").isArray());
        verify(customOrderService).listMyCustomOrders(5001L);

        mockMvc.perform(post("/api/v1/members/me/custom-orders/CO-1/shipping-quote")
                        .principal(auth)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{\"addressId\":1}"))
                .andExpect(status().isForbidden())
                .andExpect(jsonPath("$.code").value("EMAIL_NOT_VERIFIED"));

        mockMvc.perform(post("/api/v1/members/me/custom-orders/CO-1/payment")
                        .principal(auth)
                        .header("Idempotency-Key", "idemp-pay-1")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{}"))
                .andExpect(status().isForbidden())
                .andExpect(jsonPath("$.code").value("EMAIL_NOT_VERIFIED"));

        mockMvc.perform(post("/api/v1/members/me/custom-orders/CO-1/cancel")
                        .principal(auth))
                .andExpect(status().isForbidden())
                .andExpect(jsonPath("$.code").value("EMAIL_NOT_VERIFIED"));
    }

    @Test
    void nonMemberCallerReceives403MemberInactiveOrInvalidOnMutations() throws Exception {
        CurrentAccountActor staffActor = new CurrentAccountActor(6001L, ActorRole.STAFF, ActorStatus.ACTIVE, true, List.of(1L));
        UsernamePasswordAuthenticationToken auth = new UsernamePasswordAuthenticationToken(
                staffActor, "token", List.of(new SimpleGrantedAuthority("ROLE_STAFF")));
        auth.setDetails(new VerifiedIdentity("uid-staff", "staff@mland.vn", true, Instant.now()));
        SecurityContextHolder.getContext().setAuthentication(auth);

        mockMvc.perform(post("/api/v1/members/me/custom-orders/CO-1/cancel")
                        .principal(auth))
                .andExpect(status().isForbidden())
                .andExpect(jsonPath("$.code").value("MEMBER_INACTIVE_OR_INVALID"));
        verifyNoInteractions(customOrderService);
    }

    private Authentication memberAuth(Long accountId, String uid, boolean emailVerified) {
        CurrentAccountActor actor = new CurrentAccountActor(
                accountId, ActorRole.MEMBER, ActorStatus.ACTIVE, emailVerified, List.of());
        UsernamePasswordAuthenticationToken auth = new UsernamePasswordAuthenticationToken(
                actor, "token", List.of(new SimpleGrantedAuthority("ROLE_MEMBER")));
        auth.setDetails(new VerifiedIdentity(uid, "member@mland.vn", emailVerified, Instant.now()));
        return auth;
    }
}
