package edu.fpt.sep490_g22.ppswbs_backend.workshopsettlement;

import edu.fpt.sep490_g22.ppswbs_backend.features.workshopsettlement.facade.WorkshopBookingSettlementAdapter;
import edu.fpt.sep490_g22.ppswbs_backend.features.workshopsettlement.service.SettlementCustomerNotifier;
import edu.fpt.sep490_g22.ppswbs_backend.features.workshopsettlement.service.SettlementNotificationHandoffService;
import org.junit.jupiter.api.Test;
import org.mockito.ArgumentCaptor;

import static org.assertj.core.api.Assertions.assertThat;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.ArgumentMatchers.anyString;
import static org.mockito.Mockito.mock;
import static org.mockito.Mockito.never;
import static org.mockito.Mockito.verify;
import static org.mockito.Mockito.when;

class SettlementCustomerNotifierTest {
    private final SettlementNotificationHandoffService handoffs = mock(SettlementNotificationHandoffService.class);
    private final WorkshopBookingSettlementAdapter booking = mock(WorkshopBookingSettlementAdapter.class);
    private final SettlementCustomerNotifier notifier = new SettlementCustomerNotifier(handoffs, booking);

    @Test
    void handsOneNoticeToTheBookingContactEmailWithoutAnyLink() {
        when(booking.notificationRecipient("BK-1")).thenReturn("buyer@example.test");
        when(handoffs.create(anyString(), anyString(), anyString(), anyString(), anyString())).thenReturn("SETTLE-NOTIF-1");

        String reference = notifier.notifyVerified("BK-1", "REFUND_VERIFIED", 60_000L, "CASE-1", "CORR-1");

        assertThat(reference).isEqualTo("SETTLE-NOTIF-1");
        ArgumentCaptor<String> content = ArgumentCaptor.forClass(String.class);
        verify(handoffs).create(org.mockito.ArgumentMatchers.eq("CASE-1"), org.mockito.ArgumentMatchers.eq("REFUND_VERIFIED"),
                org.mockito.ArgumentMatchers.eq("CORR-1"), org.mockito.ArgumentMatchers.eq("buyer@example.test"), content.capture());
        assertThat(content.getValue()).contains("60.000").contains("BK-1").doesNotContain("http");
    }

    @Test
    void skipsTheNoticeWhenTheBookingHasNoEmail() {
        when(booking.notificationRecipient("BK-1")).thenReturn(" ");

        assertThat(notifier.notifyVerified("BK-1", "FINAL_PAYMENT_VERIFIED", 1L, "BILL-1", "CORR-1")).isNull();
        verify(handoffs, never()).create(any(), any(), any(), any(), any());
    }

    @Test
    void aFailedRecipientLookupNeverPropagatesToTheSettlement() {
        when(booking.notificationRecipient("BK-1")).thenThrow(new IllegalStateException("boom"));

        assertThat(notifier.notifyVerified("BK-1", "FINAL_PAYMENT_VERIFIED", 1L, "BILL-1", "CORR-1")).isNull();
        verify(handoffs, never()).create(any(), any(), any(), any(), any());
    }
@Test
    void lateCancellationTellsTheBuyerThePointsLostAndTheRecipientTheTicketIsVoid() {
        when(booking.notificationRecipient("WT-7")).thenReturn("buyer@example.test");
        when(booking.ticketRecipientEmail("WT-7")).thenReturn("friend@example.test");
        when(handoffs.create(anyString(), anyString(), anyString(), anyString(), anyString(), anyString(), any(), any()))
                .thenReturn("SETTLE-NOTIF-9");

        String reference = notifier.notifyTicketCancelled("WT-7", "TCAN-1",
                java.time.Instant.parse("2026-12-01T02:00:00Z"), false, 300L, 0L, "CORR-1");

        assertThat(reference).isEqualTo("SETTLE-NOTIF-9");
        ArgumentCaptor<String> body = ArgumentCaptor.forClass(String.class);
        verify(handoffs).create(org.mockito.ArgumentMatchers.eq("TCAN-1"), org.mockito.ArgumentMatchers.eq("TICKET_CANCELLED"),
                org.mockito.ArgumentMatchers.eq("CORR-1"), org.mockito.ArgumentMatchers.eq("buyer@example.test"), body.capture(),
                anyString(), any(), any());
        assertThat(body.getValue()).contains("WT-7").contains("09:00 01/12/2026").contains("hủy muộn")
                .contains("300 điểm đã dùng không được hoàn lại");
        verify(handoffs).create(org.mockito.ArgumentMatchers.eq("TCAN-1"), org.mockito.ArgumentMatchers.eq("TICKET_CANCELLED_RECIPIENT"),
                anyString(), org.mockito.ArgumentMatchers.eq("friend@example.test"), anyString(), anyString(), any(), any());
    }

    @Test
    void mlandRemedyOfferLinksTheBuyerToTheRemedyAnswerPage() {
        when(booking.notificationRecipient("WT-9")).thenReturn("buyer@example.test");
        when(handoffs.create(anyString(), anyString(), anyString(), anyString(), anyString(), anyString(), any(), any()))
                .thenReturn("SETTLE-NOTIF-10");

        String reference = notifier.notifyMlandRemedyOffer("WT-9", "S-1", "03/12 09:30",
                java.time.Instant.parse("2026-12-02T02:00:00Z"), "CORR-1");

        assertThat(reference).isEqualTo("SETTLE-NOTIF-10");
        ArgumentCaptor<String> body = ArgumentCaptor.forClass(String.class);
        verify(handoffs).create(org.mockito.ArgumentMatchers.eq("WT-9"), org.mockito.ArgumentMatchers.eq("MLAND_REMEDY_OFFER"),
                org.mockito.ArgumentMatchers.eq("CORR-1"), org.mockito.ArgumentMatchers.eq("buyer@example.test"), body.capture(),
                anyString(), org.mockito.ArgumentMatchers.eq("/workshop-tickets/WT-9/remedy"),
                org.mockito.ArgumentMatchers.isNull());
        assertThat(body.getValue()).contains("03/12 09:30").contains("liên kết bên dưới");
    }

    @Test
    void mlandDirectRefundLinksTheBuyerToTheTicketLookup() {
        when(booking.notificationRecipient("WT-9")).thenReturn("buyer@example.test");

        notifier.notifyMlandDirectRefund("WT-9", "S-1", "CORR-1");

        verify(handoffs).create(org.mockito.ArgumentMatchers.eq("WT-9"), org.mockito.ArgumentMatchers.eq("MLAND_DIRECT_REFUND"),
                org.mockito.ArgumentMatchers.eq("CORR-1"), org.mockito.ArgumentMatchers.eq("buyer@example.test"), anyString(),
                anyString(), org.mockito.ArgumentMatchers.eq("/workshop-booking/lookup"),
                org.mockito.ArgumentMatchers.isNull());
    }

    @Test
    void theRemedyLinkEncodesTheTicketCode() {
        assertThat(SettlementCustomerNotifier.remedyAnswerPath(" WT 1/2 "))
                .isEqualTo("/workshop-tickets/WT%201%2F2/remedy");
    }
}

