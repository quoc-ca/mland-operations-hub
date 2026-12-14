package edu.fpt.sep490_g22.ppswbs_backend.features.readyringsales.controller;

import com.fasterxml.jackson.databind.ObjectMapper;
import edu.fpt.sep490_g22.ppswbs_backend.features.readyringsales.service.GhtkShipmentProperties;
import edu.fpt.sep490_g22.ppswbs_backend.features.readyringsales.service.GhtkShipmentService;
import org.junit.jupiter.api.Test;
import org.springframework.mock.web.MockHttpServletRequest;

import java.nio.charset.StandardCharsets;

import static org.assertj.core.api.Assertions.assertThat;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.Mockito.doThrow;
import static org.mockito.Mockito.mock;
import static org.mockito.Mockito.verify;
import static org.mockito.Mockito.verifyNoInteractions;

/** T118 (FR-08-083): the GHTK webhook checks the URL secret, always answers 200 to GHTK, reads form or JSON. */
class GhtkWebhookControllerTest {
    private final GhtkShipmentService ghtk = mock(GhtkShipmentService.class);
    private final GhtkShipmentProperties properties = new GhtkShipmentProperties();
    private final GhtkWebhookController controller = new GhtkWebhookController(ghtk, properties, new ObjectMapper());

    private static MockHttpServletRequest form() {
        var request = new MockHttpServletRequest("POST", "/api/v1/integrations/ghtk/shipment-updates");
        request.setContentType("application/x-www-form-urlencoded");
        request.addParameter("label_id", "S1.A1.100");
        request.addParameter("partner_id", "order-1-1");
        request.addParameter("status_id", "9");
        request.addParameter("reason_code", "130");
        return request;
    }

    @Test
    void aMissingOrWrongSecretIsRefusedAndNothingIsRead() {
        properties.setWebhookSecret("s3cret");
        assertThat(controller.receive(null, form()).getStatusCode().value()).isEqualTo(401);
        assertThat(controller.receive("wrong", form()).getStatusCode().value()).isEqualTo(401);
        properties.setWebhookSecret("");
        assertThat(controller.receive("", form()).getStatusCode().value()).isEqualTo(401);
        verifyNoInteractions(ghtk);
    }

    @Test
    void readsGhtksFormFields() {
        properties.setWebhookSecret("s3cret");
        assertThat(controller.receive("s3cret", form()).getStatusCode().value()).isEqualTo(200);
        verify(ghtk).onWebhook("S1.A1.100", "order-1-1", 9, "130");
    }

    @Test
    void readsTheJsonFormatOfferedOnStaging() {
        properties.setWebhookSecret("s3cret");
        var request = new MockHttpServletRequest("POST", "/api/v1/integrations/ghtk/shipment-updates");
        request.setContentType("application/json");
        request.setContent("""
            {"label_id":"S1.A1.100","partner_id":"order-1-1","status_id":5,"reason_code":""}""".getBytes(StandardCharsets.UTF_8));
        assertThat(controller.receive("s3cret", request).getStatusCode().value()).isEqualTo(200);
        verify(ghtk).onWebhook("S1.A1.100", "order-1-1", 5, "");
    }

    @Test
    void aFailureIsLeftToTheJobAndGhtkStillGets200() {
        properties.setWebhookSecret("s3cret");
        doThrow(new RuntimeException("GHTK down")).when(ghtk).onWebhook(any(), any(), any(), any());
        assertThat(controller.receive("s3cret", form()).getStatusCode().value()).isEqualTo(200);
    }
}
