package edu.fpt.sep490_g22.ppswbs_backend.features.workshopsettlement.service;

import edu.fpt.sep490_g22.ppswbs_backend.features.workshopsettlement.facade.WorkshopBookingSettlementAdapter;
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
        assertThat(body.getValue()).contains("03/12 09:30").contains("liên kết bên dưới")
                .contains("trước 09:00 02/12/2026 (giờ Việt Nam)").doesNotContain("2026-12-02T02:00:00Z");
    }

    @Test
    void mlandRemedyOfferRemindsTheBuyerToAskTheRecipientOnlyWhenTheTicketWasSent() {
        when(booking.notificationRecipient(anyString())).thenReturn("buyer@example.test");
        when(booking.ticketRecipientEmail("WT-SENT")).thenReturn("guest@example.test");

        notifier.notifyMlandRemedyOffer("WT-SENT", "S-1", "03/12 09:30", null, "CORR-1");
        notifier.notifyMlandRemedyOffer("WT-OWN", "S-1", "03/12 09:30", null, "CORR-1");

        ArgumentCaptor<String> body = ArgumentCaptor.forClass(String.class);
        verify(handoffs, org.mockito.Mockito.times(2)).create(anyString(), anyString(), anyString(), anyString(),
                body.capture(), anyString(), any(), any());
        assertThat(body.getAllValues().get(0)).contains("Vé này đã được gửi cho người khác");
        assertThat(body.getAllValues().get(1)).doesNotContain("gửi cho người khác");
    }

    @Test
    void mlandRemedyTellsTheRecipientTheDeadlineAndLaterTheCancellationWithoutTheRefund() {
        when(booking.ticketRecipientEmail("WT-9")).thenReturn(" guest@example.test ");

        notifier.notifyMlandRemedyRecipientOf("WT-9", java.time.Instant.parse("2026-12-02T02:00:00Z"), "CORR-1");
        notifier.notifyMlandRemedyTicketCancelledRecipient("WT-9", "MREMEDY-1", "CORR-2");

        ArgumentCaptor<String> reference = ArgumentCaptor.forClass(String.class);
        ArgumentCaptor<String> kind = ArgumentCaptor.forClass(String.class);
        ArgumentCaptor<String> to = ArgumentCaptor.forClass(String.class);
        ArgumentCaptor<String> body = ArgumentCaptor.forClass(String.class);
        verify(handoffs, org.mockito.Mockito.times(2)).create(reference.capture(), kind.capture(), anyString(),
                to.capture(), body.capture(), anyString(), org.mockito.ArgumentMatchers.isNull(),
                org.mockito.ArgumentMatchers.isNull());
        assertThat(reference.getAllValues()).containsExactly("WT-9", "MREMEDY-1");
        assertThat(kind.getAllValues()).containsExactly("MLAND_REMEDY_RECIPIENT", "MLAND_REMEDY_CANCELLED_RECIPIENT");
        assertThat(to.getAllValues()).containsOnly("guest@example.test");
        assertThat(body.getAllValues().get(0)).contains("trước 09:00 02/12/2026 (giờ Việt Nam)")
                .contains("liên hệ người mua vé");
        assertThat(body.getAllValues().get(1)).contains("đã được hủy").contains("QR").doesNotContain("hoàn");
    }

    @Test
    void aTicketWithoutARecipientOrWithAFailedLookupSendsNoRecipientEmail() {
        when(booking.ticketRecipientEmail("WT-ERR")).thenThrow(new IllegalStateException("boom"));

        for (String ticket : new String[]{"WT-OWN", "WT-ERR"}) {
            assertThat(notifier.notifyMlandRemedyRecipientOf(ticket, null, "CORR")).isNull();
            assertThat(notifier.notifyMlandRemedyTicketCancelledRecipient(ticket, "MREMEDY-1", "CORR")).isNull();
        }
        org.mockito.Mockito.verifyNoInteractions(handoffs);
    }

    @Test
    void bankRefundCompletedTellsThePayerTheMaskedAccountAndBankReference() {
        when(booking.notificationRecipient("GRP-1-L0-T1")).thenReturn("buyer@example.test");
        when(handoffs.create(anyString(), anyString(), anyString(), anyString(), anyString(), anyString(), any(), any()))
                .thenReturn("SETTLE-NOTIF-20");
        var request = new edu.fpt.sep490_g22.ppswbs_backend.features.workshopsettlement.entity.SettlementRefundRequest();
        request.setRequestReference("REFUND-1");
        request.setBookingReference("GRP-1-L0-T1");
        request.setGroupReference("GRP-1");
        request.setAmountVnd(200_000L);
        request.setReason(edu.fpt.sep490_g22.ppswbs_backend.features.workshopsettlement.entity.RefundReason.MLAND_CANCELLATION);
        request.setRecipientBankCode("VCB");
        request.setRecipientAccountMasked("****7890");
        request.setBankTransferReference("FT-1");
        request.setConfirmedAt(java.time.Instant.parse("2026-12-09T03:06:36Z"));

        assertThat(notifier.notifyBankRefundCompleted(request, "CORR-9")).isEqualTo("SETTLE-NOTIF-20");

        ArgumentCaptor<String> body = ArgumentCaptor.forClass(String.class);
        ArgumentCaptor<String> subject = ArgumentCaptor.forClass(String.class);
        verify(handoffs).create(org.mockito.ArgumentMatchers.eq("REFUND-1"),
                org.mockito.ArgumentMatchers.eq("BANK_REFUND_COMPLETED"), org.mockito.ArgumentMatchers.eq("CORR-9"),
                org.mockito.ArgumentMatchers.eq("buyer@example.test"), body.capture(), subject.capture(),
                org.mockito.ArgumentMatchers.isNull(), org.mockito.ArgumentMatchers.isNull());
        assertThat(subject.getValue()).contains("Đã hoàn 200.000 VND").contains("GRP-1");
        assertThat(body.getValue()).contains("vé GRP-1-L0-T1").contains("MLAND hủy buổi workshop")
                .contains("VCB ****7890").contains("FT-1").contains("10:06 09/12/2026");
    }

    @Test
    void bankRefundCompletedIsSkippedWithoutContactEmail() {
        when(booking.notificationRecipient("GRP-1-L0-T1")).thenReturn(" ");
        var request = new edu.fpt.sep490_g22.ppswbs_backend.features.workshopsettlement.entity.SettlementRefundRequest();
        request.setRequestReference("REFUND-1");
        request.setBookingReference("GRP-1-L0-T1");
        request.setAmountVnd(1L);

        assertThat(notifier.notifyBankRefundCompleted(request, "CORR-9")).isNull();
        verify(handoffs, never()).create(anyString(), anyString(), anyString(), anyString(), anyString(), anyString(),
                any(), any());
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

    @Test
    void theTicketLookupLinkCarriesTheGroupCodeOfAGroupTicket() {
        assertThat(SettlementCustomerNotifier.ticketLookupPath("GRP-1B8C4463D4A1401AB1F3-L0-T1"))
                .isEqualTo("/workshop-booking/lookup?code=GRP-1B8C4463D4A1401AB1F3");
        assertThat(SettlementCustomerNotifier.ticketLookupPath("WT-9"))
                .isEqualTo("/workshop-booking/lookup");
        assertThat(SettlementCustomerNotifier.ticketLookupPath(null))
                .isEqualTo("/workshop-booking/lookup");
    }
}
