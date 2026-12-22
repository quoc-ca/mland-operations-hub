package edu.fpt.sep490_g22.ppswbs_backend.features.workshopsettlement.service;

import edu.fpt.sep490_g22.ppswbs_backend.features.accountmanagement.facade.AccountFacade;
import edu.fpt.sep490_g22.ppswbs_backend.features.accountmanagement.facade.ActorRole;
import edu.fpt.sep490_g22.ppswbs_backend.features.accountmanagement.facade.ActorStatus;
import edu.fpt.sep490_g22.ppswbs_backend.features.accountmanagement.facade.CurrentAccountActor;
import edu.fpt.sep490_g22.ppswbs_backend.features.workshopbooking.facade.TicketFolioContext;
import edu.fpt.sep490_g22.ppswbs_backend.features.workshopsettlement.dao.SettlementBusinessAuditRepository;
import edu.fpt.sep490_g22.ppswbs_backend.features.workshopsettlement.dao.SettlementFinalBillRepository;
import edu.fpt.sep490_g22.ppswbs_backend.features.workshopsettlement.entity.SettlementFinalBill;
import edu.fpt.sep490_g22.ppswbs_backend.features.workshopsettlement.facade.WorkshopBookingSettlementAdapter;
import edu.fpt.sep490_g22.ppswbs_backend.features.workshopsettlement.facade.WorkshopOperationsSettlementAdapter;
import edu.fpt.sep490_g22.ppswbs_backend.features.workshopsettlement.service.FolioBalanceService.FolioBalance;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;

import java.util.ArrayList;
import java.util.List;
import java.util.Optional;

import static org.assertj.core.api.Assertions.assertThat;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.ArgumentMatchers.anyLong;
import static org.mockito.ArgumentMatchers.anyString;
import static org.mockito.Mockito.*;

/** 003.3 FR-066 (T237): which OPEN folios wait for an operator, and whose. */
class FolioWaitingCountServiceTest {

    private static final long BRANCH = 7L;
    private static final long OTHER_BRANCH = 8L;
    private static final long STAFF_ID = 21L;

    private final SettlementFinalBillRepository bills = mock(SettlementFinalBillRepository.class);
    private final WorkshopBookingSettlementAdapter booking = mock(WorkshopBookingSettlementAdapter.class);
    private final WorkshopOperationsSettlementAdapter operations = mock(WorkshopOperationsSettlementAdapter.class);
    private final FolioBalanceService balances = mock(FolioBalanceService.class);
    private final SettlementBusinessAuditRepository audits = mock(SettlementBusinessAuditRepository.class);
    private final WorkshopSettlementAuthorizationService authorization =
            new WorkshopSettlementAuthorizationService(mock(AccountFacade.class), audits, operations);
    private final FolioWaitingCountService service =
            new FolioWaitingCountService(bills, booking, operations, balances, authorization);

    private final CurrentAccountActor manager =
            new CurrentAccountActor(1L, ActorRole.MANAGER, ActorStatus.ACTIVE, true, List.of());
    private final CurrentAccountActor staff =
            new CurrentAccountActor(STAFF_ID, ActorRole.STAFF, ActorStatus.ACTIVE, true, List.of(BRANCH));

    private final List<SettlementFinalBill> open = new ArrayList<>();

    @BeforeEach
    void setUp() {
        when(bills.findByLifecycleStatusInOrderByIdAsc(List.of("OPEN"))).thenReturn(open);
        when(operations.serviceStarted(anyString())).thenReturn(true);
        when(operations.ticketCheckedIn(any())).thenReturn(true);
        when(operations.staffAssignedToBooking(anyLong(), anyString())).thenReturn(true);
    }

    private void folio(String ticket, String line, long location, FolioBalance balance) {
        SettlementFinalBill bill = SettlementFinalBill.builder()
                .billReference("BILL-" + ticket).bookingReference(ticket).lifecycleStatus("OPEN").build();
        open.add(bill);
        when(booking.getTicketFolioContext(ticket)).thenReturn(Optional.of(
                new TicketFolioContext(ticket, "GRP-1", line, "PKG-1", location, List.of("S-1"), null)));
        when(balances.balanceOf(bill)).thenReturn(balance);
    }

    private static FolioBalance owes(long due) {
        return new FolioBalance(due, 0, due);
    }

    @Test
    void countsOpenFoliosWithMoneyLeftOrReadyToFinalize() {
        folio("TK-OWES", "LINE-1", BRANCH, owes(200_000));
        folio("TK-READY", "LINE-1", BRANCH, owes(0));
        folio("TK-PART-PENDING", "LINE-1", BRANCH, new FolioBalance(500_000, 300_000, 200_000));

        assertThat(service.countWaiting(manager)).isEqualTo(3);
    }

    @Test
    void aBalanceCoveredByAPaymentInProgressIsNotTheOperatorsWork() {
        folio("TK-VNPAY", "LINE-1", BRANCH, new FolioBalance(500_000, 500_000, 0));
        folio("TK-ZERO-PENDING", "LINE-1", BRANCH, new FolioBalance(0, 100_000, 0));

        assertThat(service.countWaiting(manager)).isZero();
    }

    @Test
    void aFolioWhoseServiceHasNotStartedIsNotCounted() {
        folio("TK-FUTURE", "LINE-FUTURE", BRANCH, owes(200_000));
        folio("TK-NOW", "LINE-NOW", BRANCH, owes(200_000));
        when(operations.serviceStarted("LINE-FUTURE")).thenReturn(false);

        assertThat(service.countWaiting(manager)).isEqualTo(1);
    }

    @Test
    void aFolioWhoseTicketIsNotCheckedInIsNotCounted() {
        folio("TK-ABSENT", "LINE-1", BRANCH, owes(200_000));
        folio("TK-HERE", "LINE-1", BRANCH, owes(200_000));
        when(booking.getTicketFolioContext("TK-ABSENT")).thenReturn(Optional.of(new TicketFolioContext("TK-ABSENT", "GRP-1",
                "LINE-1", "PKG-1", BRANCH, List.of("S-1"), null, "OPS-ABSENT", DAY, 0L, null, 0L)));
        when(operations.ticketCheckedIn("OPS-ABSENT")).thenReturn(false);

        assertThat(service.countWaiting(manager)).isEqualTo(1);
    }

    @Test
    void aFolioWithoutTicketContextIsSkipped() {
        folio("TK-1", "LINE-1", BRANCH, owes(1));
        open.add(SettlementFinalBill.builder().billReference("BILL-X").bookingReference("TK-X").lifecycleStatus("OPEN").build());
        when(booking.getTicketFolioContext("TK-X")).thenReturn(Optional.empty());

        assertThat(service.countWaiting(manager)).isEqualTo(1);
    }

    @Test
    void managerCountsEveryLocation() {
        folio("TK-A", "LINE-A", BRANCH, owes(1));
        folio("TK-B", "LINE-B", OTHER_BRANCH, owes(1));

        assertThat(service.countWaiting(manager)).isEqualTo(2);
        verify(operations, never()).staffAssignedToBooking(anyLong(), anyString());
    }

    @Test
    void staffCountsOnlyAssignedFoliosOfTheirLocations() {
        folio("TK-MINE", "LINE-MINE", BRANCH, owes(1));
        folio("TK-OTHER-BRANCH", "LINE-OTHER", OTHER_BRANCH, owes(1));
        folio("TK-NOT-ASSIGNED", "LINE-UNASSIGNED", BRANCH, owes(1));
        when(operations.staffAssignedToBooking(STAFF_ID, "LINE-UNASSIGNED")).thenReturn(false);

        assertThat(service.countWaiting(staff)).isEqualTo(1);
        verify(operations, never()).staffAssignedToBooking(STAFF_ID, "LINE-OTHER");
        verifyNoInteractions(audits);
    }

    @Test
    void ticketsOfOneLineReadTheStartedAndAssignmentChecksOnce() {
        folio("TK-1", "LINE-1", BRANCH, owes(1));
        folio("TK-2", "LINE-1", BRANCH, owes(1));

        assertThat(service.countWaiting(staff)).isEqualTo(2);
        verify(operations, times(1)).serviceStarted("LINE-1");
        verify(operations, times(1)).staffAssignedToBooking(STAFF_ID, "LINE-1");
    }

    @Test
    void readsOnlyOpenFolios() {
        service.countWaiting(manager);

        verify(bills).findByLifecycleStatusInOrderByIdAsc(List.of("OPEN"));
        verify(balances, never()).balanceOf(any());
    }

    // ---- FR-066a (T245): the list ----

    private static final java.time.Instant DAY = java.time.Instant.parse("2026-12-01T02:00:00Z");

    private void folioAt(String ticket, String line, long location, FolioBalance balance, int dayOffset) {
        SettlementFinalBill bill = SettlementFinalBill.builder()
                .billReference("BILL-" + ticket).bookingReference(ticket).lifecycleStatus("OPEN").build();
        open.add(bill);
        when(booking.getTicketFolioContext(ticket)).thenReturn(Optional.of(new TicketFolioContext(ticket, "GRP-1", line,
                "PKG-1", location, List.of("S-1"), null, null, DAY.plus(java.time.Duration.ofDays(dayOffset)), 0L, null, 0L)));
        when(balances.balanceOf(bill)).thenReturn(balance);
    }

    @Test
    void listsTheCountedFoliosOldestSessionFirstWithWorkAndAmount() {
        folioAt("TK-NEW", "LINE-1", BRANCH, owes(150_000), 3);
        folioAt("TK-OLD", "LINE-2", BRANCH, owes(0), 1);
        folioAt("TK-PENDING", "LINE-3", BRANCH, new FolioBalance(100_000, 100_000, 0), 0);
        when(operations.locationName(BRANCH)).thenReturn("Hoàn Kiếm");
        when(operations.activeLocations()).thenReturn(List.of(
                new edu.fpt.sep490_g22.ppswbs_backend.features.workshopoperations.facade.WorkshopLocationSnapshot(BRANCH, "HK", "Hoàn Kiếm", true)));

        var page = service.listWaiting(manager, null, null, 0);

        assertThat(page.total()).isEqualTo(service.countWaiting(manager)).isEqualTo(2);
        assertThat(page.items()).extracting("ticketCode").containsExactly("TK-OLD", "TK-NEW");
        assertThat(page.items().get(0).work().name()).isEqualTo("FINALIZE");
        assertThat(page.items().get(0).amountToCollectVnd()).isZero();
        assertThat(page.items().get(1).work().name()).isEqualTo("COLLECT");
        assertThat(page.items().get(1).amountToCollectVnd()).isEqualTo(150_000);
        assertThat(page.items().get(1).locationName()).isEqualTo("Hoàn Kiếm");
        assertThat(page.locations()).extracting("name").containsExactly("Hoàn Kiếm");
        verify(operations, times(1)).locationName(BRANCH);
    }

    @Test
    void filtersByWorkAndLocation() {
        folioAt("TK-COLLECT", "LINE-1", BRANCH, owes(1_000), 0);
        folioAt("TK-FINALIZE", "LINE-2", BRANCH, owes(0), 1);
        folioAt("TK-ELSEWHERE", "LINE-3", OTHER_BRANCH, owes(5_000), 2);

        assertThat(service.listWaiting(manager, "collect", null, 0).items()).extracting("ticketCode")
                .containsExactly("TK-COLLECT", "TK-ELSEWHERE");
        assertThat(service.listWaiting(manager, "FINALIZE", null, 0).items()).extracting("ticketCode")
                .containsExactly("TK-FINALIZE");
        assertThat(service.listWaiting(manager, "ALL", OTHER_BRANCH, 0).items()).extracting("ticketCode")
                .containsExactly("TK-ELSEWHERE");
    }

    @Test
    void pagesOfTwentyWithTheTotal() {
        for (int i = 0; i < 25; i++) {
            folioAt(String.format("TK-%02d", i), "LINE-" + i, BRANCH, owes(1_000), i);
        }

        var first = service.listWaiting(manager, null, null, 0);
        var second = service.listWaiting(manager, null, null, 1);

        assertThat(first.items()).hasSize(20);
        assertThat(first.total()).isEqualTo(25);
        assertThat(second.items()).extracting("ticketCode").containsExactly("TK-20", "TK-21", "TK-22", "TK-23", "TK-24");
        assertThat(service.listWaiting(manager, null, null, 2).items()).isEmpty();
    }

    @Test
    void staffSeesOnlyTheirScopeAndNoLocationFilter() {
        folioAt("TK-MINE", "LINE-MINE", BRANCH, owes(1), 0);
        folioAt("TK-OTHER", "LINE-OTHER", OTHER_BRANCH, owes(1), 1);

        var page = service.listWaiting(staff, null, OTHER_BRANCH, 0);
        assertThat(page.items()).isEmpty();
        assertThat(page.locations()).isEmpty();
        assertThat(service.listWaiting(staff, null, null, 0).items()).extracting("ticketCode").containsExactly("TK-MINE");
        verify(operations, never()).activeLocations();
    }

    @Test
    void refusesAnUnknownWorkFilterOrANegativePage() {
        org.assertj.core.api.Assertions.assertThatThrownBy(() -> service.listWaiting(manager, "DEBT", null, 0))
                .hasMessageContaining("INVALID_WORK_FILTER");
        org.assertj.core.api.Assertions.assertThatThrownBy(() -> service.listWaiting(manager, null, null, -1))
                .hasMessageContaining("INVALID_PAGE");
    }
}
