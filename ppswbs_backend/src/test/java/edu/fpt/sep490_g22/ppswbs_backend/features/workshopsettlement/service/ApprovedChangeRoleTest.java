package edu.fpt.sep490_g22.ppswbs_backend.features.workshopsettlement.service;

import edu.fpt.sep490_g22.ppswbs_backend.features.accountmanagement.facade.ActorRole;
import edu.fpt.sep490_g22.ppswbs_backend.features.accountmanagement.facade.ActorStatus;
import edu.fpt.sep490_g22.ppswbs_backend.features.accountmanagement.facade.CurrentAccountActor;
import edu.fpt.sep490_g22.ppswbs_backend.features.loyaltypromotion.facade.LoyaltyFacade;
import edu.fpt.sep490_g22.ppswbs_backend.features.workshopbooking.facade.TicketFolioContext;
import edu.fpt.sep490_g22.ppswbs_backend.features.workshopbooking.facade.WorkshopBookingFacade;
import edu.fpt.sep490_g22.ppswbs_backend.features.workshopoperations.facade.TicketSessionReplacementOutcome;
import edu.fpt.sep490_g22.ppswbs_backend.features.workshopsettlement.dao.SettlementBusinessAuditRepository;
import edu.fpt.sep490_g22.ppswbs_backend.features.workshopsettlement.dao.SettlementFinalBillRepository;
import edu.fpt.sep490_g22.ppswbs_backend.features.workshopsettlement.dao.SettlementTicketChangeRepository;
import edu.fpt.sep490_g22.ppswbs_backend.features.workshopsettlement.dao.SettlementTicketChangeRequestRepository;
import edu.fpt.sep490_g22.ppswbs_backend.features.workshopsettlement.entity.SettlementFinalBill;
import edu.fpt.sep490_g22.ppswbs_backend.features.workshopsettlement.entity.SettlementTicketChange;
import edu.fpt.sep490_g22.ppswbs_backend.features.workshopsettlement.entity.SettlementTicketChangeRequest;
import edu.fpt.sep490_g22.ppswbs_backend.features.workshopsettlement.facade.WorkshopOperationsSettlementAdapter;
import org.junit.jupiter.api.Test;
import org.mockito.ArgumentCaptor;

import java.time.Instant;
import java.time.temporal.ChronoUnit;
import java.util.List;
import java.util.Optional;
import java.util.UUID;

import static org.assertj.core.api.Assertions.assertThat;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.Mockito.atLeastOnce;
import static org.mockito.Mockito.mock;
import static org.mockito.Mockito.verify;
import static org.mockito.Mockito.when;

/** FR-045a: a queued change approved by a Staff member records the Staff role on the allowance it grants. */
class ApprovedChangeRoleTest {

    @Test
    void aStaffApprovalNeverRecordsTheManagerRole() {
        WorkshopBookingFacade booking = mock(WorkshopBookingFacade.class);
        WorkshopOperationsSettlementAdapter operations = mock(WorkshopOperationsSettlementAdapter.class);
        SettlementFinalBillRepository bills = mock(SettlementFinalBillRepository.class);
        SettlementTicketChangeRepository changes = mock(SettlementTicketChangeRepository.class);
        FolioBalanceService balances = mock(FolioBalanceService.class);
        TicketChangeService service = new TicketChangeService(booking, operations, bills, changes, balances,
                mock(SettlementBusinessAuditRepository.class), mock(LoyaltyFacade.class),
                mock(WorkshopSettlementAuthorizationService.class),
                mock(SettlementTicketChangeRequestRepository.class), mock(TicketChangeNotifier.class));
        UUID from = UUID.randomUUID();
        UUID target = UUID.randomUUID();
        Instant start = Instant.now().plus(72, ChronoUnit.HOURS);
        when(booking.getTicketFolioContext("T-1")).thenReturn(Optional.of(new TicketFolioContext("T-1", "GRP-1", "L1",
                "7", 10L, List.of(from.toString()), 100L, UUID.randomUUID().toString(), start, 0L, "L1-T1", 0L)));
        when(bills.findByBookingReference("T-1")).thenReturn(Optional.of(SettlementFinalBill.builder()
                .billReference("BILL-1").bookingReference("T-1").lifecycleStatus("OPEN").build()));
        when(balances.balanceOf(any())).thenReturn(new FolioBalanceService.FolioBalance(0L, 0L, 0L));
        when(operations.replaceTicketSessions(any())).thenReturn(TicketSessionReplacementOutcome.accepted());
        SettlementTicketChangeRequest request = SettlementTicketChangeRequest.builder()
                .requestReference("CHG-REQ-1").ticketCode("T-1").changeType("ADVANCE")
                .targetSessionReferences(target.toString()).requesterAccountId(100L).requesterRole("MEMBER")
                .channel("ONLINE").buyerProof("MEMBER_OWNER").build();

        service.applyApproved(request,
                new CurrentAccountActor(200L, ActorRole.STAFF, ActorStatus.ACTIVE, false, List.of(10L)),
                "Approved at the counter", "CORR", Instant.now());

        ArgumentCaptor<SettlementTicketChange> saved = ArgumentCaptor.forClass(SettlementTicketChange.class);
        verify(changes, atLeastOnce()).save(saved.capture());
        assertThat(saved.getAllValues()).filteredOn(change -> "MANAGER_GRANTED".equals(change.getChangeType()))
                .singleElement().satisfies(grant -> {
                    assertThat(grant.getRequesterRole()).isEqualTo("STAFF");
                    assertThat(grant.getRequesterAccountId()).isEqualTo(200L);
                });
    }
}
