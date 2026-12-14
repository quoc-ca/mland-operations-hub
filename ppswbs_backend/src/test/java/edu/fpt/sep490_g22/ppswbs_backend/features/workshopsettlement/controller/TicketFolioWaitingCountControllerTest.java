package edu.fpt.sep490_g22.ppswbs_backend.features.workshopsettlement.controller;

import com.fasterxml.jackson.databind.ObjectMapper;
import edu.fpt.sep490_g22.ppswbs_backend.features.accountmanagement.facade.AccountFacade;
import edu.fpt.sep490_g22.ppswbs_backend.features.accountmanagement.facade.ActorRole;
import edu.fpt.sep490_g22.ppswbs_backend.features.accountmanagement.facade.ActorStatus;
import edu.fpt.sep490_g22.ppswbs_backend.features.accountmanagement.facade.CurrentAccountActor;
import edu.fpt.sep490_g22.ppswbs_backend.features.workshopsettlement.dao.SettlementBusinessAuditRepository;
import edu.fpt.sep490_g22.ppswbs_backend.features.workshopsettlement.facade.WorkshopOperationsSettlementAdapter;
import edu.fpt.sep490_g22.ppswbs_backend.features.workshopsettlement.service.FolioWaitingCountService;
import edu.fpt.sep490_g22.ppswbs_backend.features.workshopsettlement.service.TicketFolioApiService;
import edu.fpt.sep490_g22.ppswbs_backend.features.workshopsettlement.service.WorkshopSettlementAuthorizationService;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.params.ParameterizedTest;
import org.junit.jupiter.params.provider.EnumSource;
import org.springframework.http.converter.json.MappingJackson2HttpMessageConverter;
import org.springframework.security.authentication.UsernamePasswordAuthenticationToken;
import org.springframework.test.web.servlet.MockMvc;

import edu.fpt.sep490_g22.ppswbs_backend.features.workshopsettlement.dto.WaitingFolioDtos;

import java.util.List;

import static org.mockito.ArgumentMatchers.any;
import static org.mockito.ArgumentMatchers.anyInt;
import static org.mockito.ArgumentMatchers.eq;
import static org.mockito.Mockito.*;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.*;
import static org.springframework.test.web.servlet.setup.MockMvcBuilders.standaloneSetup;

/** 003.3 FR-066 (T237): GET /workshop-ticket-folios/waiting-count is for an active Staff member or Manager only. */
class TicketFolioWaitingCountControllerTest {

    private static final String ROUTE = "/api/v1/workshop-ticket-folios/waiting-count";

    private final FolioWaitingCountService waitingFolios = mock(FolioWaitingCountService.class);
    private final WorkshopSettlementAuthorizationService authorization = new WorkshopSettlementAuthorizationService(
            mock(AccountFacade.class), mock(SettlementBusinessAuditRepository.class),
            mock(WorkshopOperationsSettlementAdapter.class));
    private MockMvc mvc;

    @BeforeEach
    void setUp() {
        mvc = standaloneSetup(new TicketFolioStatusController(mock(TicketFolioApiService.class), waitingFolios, authorization))
                .setControllerAdvice(new WorkshopSettlementProblemHandler())
                .setMessageConverters(new MappingJackson2HttpMessageConverter(new ObjectMapper()))
                .build();
    }

    private static UsernamePasswordAuthenticationToken as(ActorRole role, ActorStatus status) {
        return new UsernamePasswordAuthenticationToken(
                new CurrentAccountActor(5L, role, status, true, List.of(7L)), null);
    }

    @ParameterizedTest
    @EnumSource(value = ActorRole.class, names = {"STAFF", "MANAGER"})
    void staffAndManagerGetTheWaitingCount(ActorRole role) throws Exception {
        when(waitingFolios.countWaiting(any())).thenReturn(4L);

        mvc.perform(get(ROUTE).principal(as(role, ActorStatus.ACTIVE)))
                .andExpect(status().isOk())
                .andExpect(header().string("Cache-Control", "no-store"))
                .andExpect(jsonPath("$.waiting").value(4));

        verify(waitingFolios).countWaiting(argThat(actor -> actor.role() == role));
    }

    @ParameterizedTest
    @EnumSource(value = ActorRole.class, names = {"STAFF", "MANAGER"}, mode = EnumSource.Mode.EXCLUDE)
    void otherRolesAreRefused(ActorRole role) throws Exception {
        mvc.perform(get(ROUTE).principal(as(role, ActorStatus.ACTIVE)))
                .andExpect(status().isForbidden());

        verifyNoInteractions(waitingFolios);
    }

    @ParameterizedTest
    @EnumSource(value = ActorStatus.class, names = "ACTIVE", mode = EnumSource.Mode.EXCLUDE)
    void aStaffAccountThatIsNotActiveIsRefused(ActorStatus status) throws Exception {
        mvc.perform(get(ROUTE).principal(as(ActorRole.STAFF, status)))
                .andExpect(status().isForbidden());

        verifyNoInteractions(waitingFolios);
    }

    @org.junit.jupiter.api.Test
    void noAccountIsRefused() throws Exception {
        mvc.perform(get(ROUTE)).andExpect(status().isForbidden());

        verifyNoInteractions(waitingFolios);
    }

    // ---- FR-066a (T245) ----

    @ParameterizedTest
    @EnumSource(value = ActorRole.class, names = {"STAFF", "MANAGER"})
    void staffAndManagerGetThePageWithTheirFilters(ActorRole role) throws Exception {
        when(waitingFolios.listWaiting(any(), any(), any(), anyInt())).thenReturn(new WaitingFolioDtos.WaitingFolioPage(
                List.of(new WaitingFolioDtos.WaitingFolioRow("TK-1", null, 7L, "Hoàn Kiếm",
                        WaitingFolioDtos.WaitingWork.COLLECT, 150_000L)), 1, 20, 21L, List.of()));

        mvc.perform(get("/api/v1/workshop-ticket-folios/waiting").param("work", "COLLECT").param("locationId", "7")
                        .param("page", "1").principal(as(role, ActorStatus.ACTIVE)))
                .andExpect(status().isOk())
                .andExpect(header().string("Cache-Control", "no-store"))
                .andExpect(jsonPath("$.items[0].ticketCode").value("TK-1"))
                .andExpect(jsonPath("$.items[0].work").value("COLLECT"))
                .andExpect(jsonPath("$.items[0].amountToCollectVnd").value(150000))
                .andExpect(jsonPath("$.total").value(21));

        verify(waitingFolios).listWaiting(argThat(actor -> actor.role() == role), eq("COLLECT"), eq(7L), eq(1));
    }

    @ParameterizedTest
    @EnumSource(value = ActorRole.class, names = {"STAFF", "MANAGER"}, mode = EnumSource.Mode.EXCLUDE)
    void otherRolesCannotList(ActorRole role) throws Exception {
        mvc.perform(get("/api/v1/workshop-ticket-folios/waiting").principal(as(role, ActorStatus.ACTIVE)))
                .andExpect(status().isForbidden());

        verifyNoInteractions(waitingFolios);
    }

    @org.junit.jupiter.api.Test
    void anUnknownWorkFilterIs422() throws Exception {
        when(waitingFolios.listWaiting(any(), eq("DEBT"), any(), anyInt()))
                .thenThrow(new edu.fpt.sep490_g22.ppswbs_backend.features.workshopsettlement.service.WorkshopSettlementValidationException("INVALID_WORK_FILTER"));

        mvc.perform(get("/api/v1/workshop-ticket-folios/waiting").param("work", "DEBT").principal(as(ActorRole.MANAGER, ActorStatus.ACTIVE)))
                .andExpect(status().isUnprocessableEntity());
    }
}
