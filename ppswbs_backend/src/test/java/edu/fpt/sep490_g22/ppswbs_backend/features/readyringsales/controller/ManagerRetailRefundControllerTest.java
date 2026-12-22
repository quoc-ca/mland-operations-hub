package edu.fpt.sep490_g22.ppswbs_backend.features.readyringsales.controller;

import com.fasterxml.jackson.databind.ObjectMapper;
import edu.fpt.sep490_g22.ppswbs_backend.features.accountmanagement.facade.ActorRole;
import edu.fpt.sep490_g22.ppswbs_backend.features.accountmanagement.facade.ActorStatus;
import edu.fpt.sep490_g22.ppswbs_backend.features.accountmanagement.facade.CurrentAccountActor;
import edu.fpt.sep490_g22.ppswbs_backend.features.readyringsales.dto.RetailRefundDtos;
import edu.fpt.sep490_g22.ppswbs_backend.features.readyringsales.service.RetailAccessDeniedException;
import edu.fpt.sep490_g22.ppswbs_backend.features.readyringsales.service.RetailConflictException;
import edu.fpt.sep490_g22.ppswbs_backend.features.readyringsales.service.RetailRefundService;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.springframework.http.MediaType;
import org.springframework.http.converter.json.MappingJackson2HttpMessageConverter;
import org.springframework.test.web.servlet.MockMvc;
import org.springframework.test.web.servlet.request.RequestPostProcessor;
import org.springframework.test.web.servlet.setup.MockMvcBuilders;

import java.time.Instant;
import java.util.List;

import static org.mockito.ArgumentMatchers.any;
import static org.mockito.ArgumentMatchers.eq;
import static org.mockito.Mockito.mock;
import static org.mockito.Mockito.verify;
import static org.mockito.Mockito.when;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.post;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

class ManagerRetailRefundControllerTest {
    private final RetailRefundService service = mock(RetailRefundService.class);
    private final CurrentAccountActor manager = new CurrentAccountActor(77L, ActorRole.MANAGER, ActorStatus.ACTIVE, true, List.of(5L));
    private MockMvc mvc;

    @BeforeEach
    void setUp() {
        mvc = MockMvcBuilders.standaloneSetup(new ManagerRetailRefundController(service))
            .setMessageConverters(new MappingJackson2HttpMessageConverter(new ObjectMapper().findAndRegisterModules()))
            .setControllerAdvice(new RetailExceptionHandler())
            .build();
    }

    private RequestPostProcessor asManager() {
        return request -> { request.setAttribute("currentAccountActor", manager); return request; };
    }

    private static RetailRefundDtos.RefundView refunded() {
        return new RetailRefundDtos.RefundView("r1", "o1", "BL-1", 5L, "DELIVERY_FAILED", "900000", "VND", "14567890",
            "REFUNDED", "DEMO-0001", "Trần Quản Lý", Instant.parse("2026-12-11T03:00:00Z"), Instant.parse("2026-12-10T03:00:00Z"), 1);
    }

    @Test
    void listPassesTheFiltersOfTheActor() throws Exception {
        when(service.list(manager, "REFUNDED", 5L, 1, 10))
            .thenReturn(new RetailRefundDtos.RefundPage(List.of(refunded()), 1, 10, 11, 2, 0, 11));
        mvc.perform(get("/api/v1/manager/retail-refunds").with(asManager())
                .param("state", "REFUNDED").param("locationId", "5").param("page", "1").param("size", "10"))
            .andExpect(status().isOk())
            .andExpect(jsonPath("$.items[0].refundTransactionCode").value("DEMO-0001"))
            .andExpect(jsonPath("$.items[0].amount").value("900000"))
            .andExpect(jsonPath("$.refundedCount").value(11));
    }

    @Test
    void markRefundedReturnsTheRefundAndMapsRefusals() throws Exception {
        when(service.markRefunded(eq(manager), eq("r1"), eq(new RetailRefundDtos.MarkRefundedRequest("DEMO-0001")))).thenReturn(refunded());
        mvc.perform(post("/api/v1/manager/retail-refunds/r1/refunded").with(asManager())
                .contentType(MediaType.APPLICATION_JSON).content("{\"refundTransactionCode\":\"DEMO-0001\"}"))
            .andExpect(status().isOk())
            .andExpect(jsonPath("$.state").value("REFUNDED"))
            .andExpect(jsonPath("$.refundedByName").value("Trần Quản Lý"));

        when(service.markRefunded(eq(manager), eq("r2"), any()))
            .thenThrow(new RetailConflictException("RETAIL_REFUND_CODE_INVALID", "Nhập mã giao dịch hoàn tiền"));
        mvc.perform(post("/api/v1/manager/retail-refunds/r2/refunded").with(asManager())
                .contentType(MediaType.APPLICATION_JSON).content("{\"refundTransactionCode\":\"\"}"))
            .andExpect(status().isConflict())
            .andExpect(jsonPath("$.code").value("RETAIL_REFUND_CODE_INVALID"));

        when(service.markRefunded(eq(null), eq("r3"), any())).thenThrow(new RetailAccessDeniedException("denied"));
        mvc.perform(post("/api/v1/manager/retail-refunds/r3/refunded"))
            .andExpect(status().isForbidden());
        verify(service).markRefunded(null, "r3", null);
    }
}
