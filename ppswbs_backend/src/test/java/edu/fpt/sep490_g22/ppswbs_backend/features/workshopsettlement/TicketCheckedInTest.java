package edu.fpt.sep490_g22.ppswbs_backend.features.workshopsettlement;

import edu.fpt.sep490_g22.ppswbs_backend.features.workshopoperations.facade.TicketAttendanceOutcome;
import edu.fpt.sep490_g22.ppswbs_backend.features.workshopoperations.facade.TicketAttendanceOutcome.Live;
import edu.fpt.sep490_g22.ppswbs_backend.features.workshopoperations.facade.TicketAttendanceOutcome.Outcome;
import edu.fpt.sep490_g22.ppswbs_backend.features.workshopoperations.facade.WorkshopOperationsFacade;
import edu.fpt.sep490_g22.ppswbs_backend.features.workshopsettlement.facade.WorkshopOperationsSettlementAdapter;
import org.junit.jupiter.api.Test;

import static org.assertj.core.api.Assertions.assertThat;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.Mockito.mock;
import static org.mockito.Mockito.when;

/** FR-067: what counts as a checked-in ticket for the counter. */
class TicketCheckedInTest {

    private final WorkshopOperationsFacade facade = mock(WorkshopOperationsFacade.class);
    private final WorkshopOperationsSettlementAdapter operations = new WorkshopOperationsSettlementAdapter(facade);

    private boolean checkedIn(TicketAttendanceOutcome outcome) {
        when(facade.getTicketAttendanceOutcome(any())).thenReturn(outcome);
        return operations.ticketCheckedIn("OPS-1");
    }

    @Test
    void oneAttendedSessionIsEnoughBeforeAndAfterTheCorrectionWindow() {
        assertThat(checkedIn(TicketAttendanceOutcome.pending(null, Live.CHECKED_IN))).isTrue();
        assertThat(checkedIn(TicketAttendanceOutcome.pending(null, Live.ATTENDED))).isTrue();
        assertThat(checkedIn(new TicketAttendanceOutcome(true, Outcome.ATTENDED))).isTrue();
        assertThat(checkedIn(new TicketAttendanceOutcome(true, Outcome.PARTIAL))).isTrue();
    }

    @Test
    void nothingRecordedOrNoShowIsNotCheckedIn() {
        assertThat(checkedIn(TicketAttendanceOutcome.pending())).isFalse();
        assertThat(checkedIn(TicketAttendanceOutcome.pending(null, Live.NO_SHOW_PENDING))).isFalse();
        assertThat(checkedIn(new TicketAttendanceOutcome(true, Outcome.NO_SHOW))).isFalse();
    }
}
