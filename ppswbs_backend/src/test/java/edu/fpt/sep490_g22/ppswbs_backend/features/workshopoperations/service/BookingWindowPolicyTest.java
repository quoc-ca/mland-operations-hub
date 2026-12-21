package edu.fpt.sep490_g22.ppswbs_backend.features.workshopoperations.service;

import edu.fpt.sep490_g22.ppswbs_backend.features.workshopoperations.TestBookingWindows;

import edu.fpt.sep490_g22.ppswbs_backend.features.workshopoperations.entity.SessionState;
import edu.fpt.sep490_g22.ppswbs_backend.features.workshopoperations.entity.WorkshopSession;
import edu.fpt.sep490_g22.ppswbs_backend.features.workshopoperations.service.BookingWindowPolicy;
import org.junit.jupiter.api.Test;

import java.time.Duration;
import java.time.Instant;

import static org.assertj.core.api.Assertions.assertThat;

/** 003.2 FR-074: boundaries of the booking window. */
class BookingWindowPolicyTest {

    private static final Instant NOW = Instant.parse("2026-12-07T03:00:00Z");

    private final BookingWindowPolicy.Window window =
            new BookingWindowPolicy.Window(NOW, Duration.ofMinutes(20), Duration.ofDays(90));

    @Test
    void lateLimitIsInclusive() {
        Instant atLimit = NOW.minus(Duration.ofMinutes(20));
        assertThat(window.allows(session(SessionState.IN_PROGRESS, atLimit))).isTrue();
        assertThat(window.allows(session(SessionState.PUBLISHED, atLimit))).isTrue();
        assertThat(window.allows(session(SessionState.IN_PROGRESS, atLimit.minusSeconds(1)))).isFalse();
    }

    @Test
    void zeroLateLimitStopsAfterTheScheduledStart() {
        var zero = new BookingWindowPolicy.Window(NOW, Duration.ZERO, Duration.ofDays(90));
        assertThat(zero.allows(session(SessionState.PUBLISHED, NOW))).isTrue();
        assertThat(zero.allows(session(SessionState.IN_PROGRESS, NOW.minusSeconds(1)))).isFalse();
    }

    @Test
    void furthestAheadIsInclusive() {
        Instant edge = NOW.plus(Duration.ofDays(90));
        assertThat(window.allows(session(SessionState.PUBLISHED, edge))).isTrue();
        assertThat(window.allows(session(SessionState.PUBLISHED, edge.plusSeconds(1)))).isFalse();
    }

    @Test
    void salesPausedAndOtherStatesAreRefused() {
        for (SessionState state : SessionState.values()) {
            boolean sellable = state == SessionState.PUBLISHED || state == SessionState.IN_PROGRESS;
            assertThat(window.allows(session(state, NOW.plus(Duration.ofDays(1))))).as(state.name())
                    .isEqualTo(sellable);
        }
    }

    @Test
    void aSessionWithoutStartTimeIsRefused() {
        assertThat(window.allows(session(SessionState.PUBLISHED, null))).isFalse();
    }

    @Test
    void theCurrentWindowUsesTheStoredSettings() {
        var current = TestBookingWindows.policy(45, 7).current();
        assertThat(current.lateLimit()).isEqualTo(Duration.ofMinutes(45));
        assertThat(current.furthestAhead()).isEqualTo(Duration.ofDays(7));
    }

    private static WorkshopSession session(SessionState state, Instant start) {
        return WorkshopSession.builder().state(state).scheduledStartAt(start).build();
    }
}
