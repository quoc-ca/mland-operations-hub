package edu.fpt.sep490_g22.ppswbs_backend.features.workshopoperations.service;

import edu.fpt.sep490_g22.ppswbs_backend.features.workshopoperations.dto.BookingSettingsDto;
import edu.fpt.sep490_g22.ppswbs_backend.features.workshopoperations.entity.SessionState;
import edu.fpt.sep490_g22.ppswbs_backend.features.workshopoperations.entity.WorkshopSession;
import lombok.RequiredArgsConstructor;
import org.springframework.stereotype.Component;

import java.time.Duration;
import java.time.Instant;

/**
 * 003.2 FR-074: the one rule for "may this session still take a new booking" (capacity aside).
 * Take one {@link Window} per command so all its sessions use the same clock and settings.
 */
@Component
@RequiredArgsConstructor
public class BookingWindowPolicy {

    private final WorkshopBookingSettingsService settingsService;

    public Window current() {
        BookingSettingsDto settings = settingsService.read();
        return new Window(Instant.now(), Duration.ofMinutes(settings.lateBookingLimitMinutes()),
                Duration.ofDays(settings.furthestBookingDays()));
    }

    public record Window(Instant now, Duration lateLimit, Duration furthestAhead) {

        public boolean allows(WorkshopSession session) {
            Instant start = session.getScheduledStartAt();
            return (session.getState() == SessionState.PUBLISHED || session.getState() == SessionState.IN_PROGRESS)
                    && start != null
                    && !now.isAfter(start.plus(lateLimit))
                    && !start.isAfter(now.plus(furthestAhead));
        }
    }
}
