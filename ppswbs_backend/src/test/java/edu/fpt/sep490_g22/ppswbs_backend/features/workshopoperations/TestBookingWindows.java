package edu.fpt.sep490_g22.ppswbs_backend.features.workshopoperations;

import edu.fpt.sep490_g22.ppswbs_backend.features.workshopoperations.dto.BookingSettingsDto;
import edu.fpt.sep490_g22.ppswbs_backend.features.workshopoperations.service.BookingWindowPolicy;
import edu.fpt.sep490_g22.ppswbs_backend.features.workshopoperations.service.WorkshopBookingSettingsService;

import static org.mockito.Mockito.mock;
import static org.mockito.Mockito.when;

/** The real window rule over the seeded settings (20 minutes, 90 days) for unit tests. */
public final class TestBookingWindows {

    private TestBookingWindows() {
    }

    public static BookingWindowPolicy policy() {
        return policy(20, 90);
    }

    public static BookingWindowPolicy policy(int lateMinutes, int furthestDays) {
        WorkshopBookingSettingsService settings = mock(WorkshopBookingSettingsService.class);
        when(settings.read()).thenReturn(new BookingSettingsDto(lateMinutes, furthestDays, 200_000L, 0L));
        return new BookingWindowPolicy(settings);
    }
}
