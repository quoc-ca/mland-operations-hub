package edu.fpt.sep490_g22.ppswbs_backend.features.workshopbooking;

import edu.fpt.sep490_g22.ppswbs_backend.features.workshopbooking.controller.WorkshopBookingExceptionHandler;
import edu.fpt.sep490_g22.ppswbs_backend.features.workshopbooking.dao.BookingBuyerVerificationRepository;
import edu.fpt.sep490_g22.ppswbs_backend.features.workshopbooking.dao.BookingGroupRepository;
import edu.fpt.sep490_g22.ppswbs_backend.features.workshopbooking.dto.ProblemDetailResponse;
import edu.fpt.sep490_g22.ppswbs_backend.features.workshopbooking.entity.BookingBuyerVerification;
import edu.fpt.sep490_g22.ppswbs_backend.features.workshopbooking.entity.BookingGroup;
import edu.fpt.sep490_g22.ppswbs_backend.features.workshopbooking.entity.BookingStatus;
import edu.fpt.sep490_g22.ppswbs_backend.features.workshopbooking.service.BookingRateLimitException;
import edu.fpt.sep490_g22.ppswbs_backend.features.workshopbooking.service.BuyerVerificationService;
import edu.fpt.sep490_g22.ppswbs_backend.features.workshopbooking.service.GroupNotificationService;
import edu.fpt.sep490_g22.ppswbs_backend.features.workshopbooking.service.GroupRecoveryRateLimiter;
import edu.fpt.sep490_g22.ppswbs_backend.features.workshopbooking.service.RateLimitDetails;
import edu.fpt.sep490_g22.ppswbs_backend.features.workshopbooking.service.WorkshopBookingProblemException;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.DisplayName;
import org.junit.jupiter.api.Test;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.mock.web.MockHttpServletRequest;

import java.time.Duration;
import java.time.Instant;
import java.util.ArrayList;
import java.util.List;
import java.util.Optional;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.catchThrowableOfType;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.ArgumentMatchers.anyString;
import static org.mockito.Mockito.mock;
import static org.mockito.Mockito.when;

/**
 * 003.1 Clarifications 2026-12-01 (T209–T211): limit refusals carry their numbers, a wrong OTP answers the entries
 * left, and a contact mismatch or unknown group counts down and locks like a real challenge.
 */
class GuestLimitDetailsTest {

    private static final String CODE = "GRP-DETAILS";
    private static final String EMAIL = "buyer@example.com";

    private BookingGroupRepository groups;
    private BookingBuyerVerificationRepository verifications;
    private edu.fpt.sep490_g22.ppswbs_backend.features.workshopbooking.dao.TicketBookingRepository tickets;
    private BookingGroup group;

    @BeforeEach
    void setUp() {
        groups = mock(BookingGroupRepository.class);
        verifications = mock(BookingBuyerVerificationRepository.class);
        tickets = mock(edu.fpt.sep490_g22.ppswbs_backend.features.workshopbooking.dao.TicketBookingRepository.class);
        when(tickets.existsByGroupIdAndTicketStatus(any(), any())).thenReturn(true);
        group = BookingGroup.builder().id(9L).groupCode(CODE).groupStatus(BookingStatus.CONFIRMED)
                .contactEmail(EMAIL).build();
        when(groups.findByGroupCodeForUpdate(CODE)).thenReturn(Optional.of(group));
        when(groups.findByGroupCodeForUpdate("GRP-NONE")).thenReturn(Optional.empty());
        when(verifications.findRecentByGroup(any(), any())).thenReturn(List.of());
        when(verifications.findByGroupAndStatus(any(), anyString())).thenReturn(List.of());
    }

    private BuyerVerificationService otp(int maxPerHour, int maxAttempts) {
        return new BuyerVerificationService(groups, verifications, tickets, mock(GroupNotificationService.class),
                Duration.ofMinutes(10), Duration.ofMinutes(15), Duration.ofSeconds(60), maxPerHour, maxAttempts);
    }

    private static BookingBuyerVerification sentAgo(long seconds) {
        return BookingBuyerVerification.builder().status(BookingBuyerVerification.SUPERSEDED)
                .createdAt(Instant.now().minusSeconds(seconds)).build();
    }

    @Test
    @DisplayName("limiter refusal names the limit, the window and when the oldest attempt leaves it")
    void limiterRefusalCarriesNumbers() {
        GroupRecoveryRateLimiter limiter = new GroupRecoveryRateLimiter(2, 900);
        limiter.check("LOOKUP", CODE, "c");
        limiter.check("LOOKUP", CODE, "c");

        BookingRateLimitException ex = catchThrowableOfType(BookingRateLimitException.class,
                () -> limiter.check("LOOKUP", CODE, "c"));

        assertThat(ex.getDetails().limit()).isEqualTo(2);
        assertThat(ex.getDetails().windowSeconds()).isEqualTo(900);
        assertThat(ex.getDetails().retryAfterSeconds()).isBetween(898L, 900L);
    }

    @Test
    @DisplayName("OTP cool-down refusal: limit 1 per 60 s, retry when the last send is 60 s old")
    void otpCooldownCarriesNumbers() {
        when(verifications.findRecentByGroup(any(), any())).thenReturn(List.of(sentAgo(20)));

        WorkshopBookingProblemException ex = catchThrowableOfType(WorkshopBookingProblemException.class,
                () -> otp(15, 5).requestChallenge(CODE, EMAIL, null, "c"));

        assertThat(ex.getCode()).isEqualTo("BUYER_VERIFICATION_RATE_LIMITED");
        assertThat(ex.getRateLimit().limit()).isEqualTo(1);
        assertThat(ex.getRateLimit().windowSeconds()).isEqualTo(60);
        assertThat(ex.getRateLimit().retryAfterSeconds()).isBetween(39L, 41L);
    }

    @Test
    @DisplayName("OTP hourly refusal: limit 15 per 3600 s, retry when the 15th newest send leaves the hour")
    void otpHourlyCarriesNumbers() {
        List<BookingBuyerVerification> fifteen = new ArrayList<>();
        for (int i = 0; i < 15; i++) fifteen.add(sentAgo(120 + i * 60L)); // newest first, oldest 960 s ago
        when(verifications.findRecentByGroup(any(), any())).thenReturn(fifteen);

        WorkshopBookingProblemException ex = catchThrowableOfType(WorkshopBookingProblemException.class,
                () -> otp(15, 5).requestChallenge(CODE, EMAIL, null, "c"));

        assertThat(ex.getRateLimit().limit()).isEqualTo(15);
        assertThat(ex.getRateLimit().windowSeconds()).isEqualTo(3600);
        assertThat(ex.getRateLimit().retryAfterSeconds()).isBetween(2639L, 2641L);
    }

    @Test
    @DisplayName("default OTP send limit is 15 per hour: 14 sends in the hour still accept a request")
    void fourteenSendsStillAccepted() {
        List<BookingBuyerVerification> fourteen = new ArrayList<>();
        for (int i = 0; i < 14; i++) fourteen.add(sentAgo(120 + i * 60L));
        when(verifications.findRecentByGroup(any(), any())).thenReturn(fourteen);

        assertThat(otp(15, 5).requestChallenge(CODE, EMAIL, null, "c")).isNotNull();
    }

    @Test
    @DisplayName("a wrong code answers the entries left, then locks")
    void wrongCodeCountsDown() {
        BookingBuyerVerification pending = BookingBuyerVerification.builder().verificationReference("V-1").group(group)
                .status(BookingBuyerVerification.PENDING).otpSalt("s").otpHash("not-the-hash")
                .otpExpiresAt(Instant.now().plusSeconds(300)).createdAt(Instant.now()).build();
        when(verifications.findByVerificationReferenceForUpdate("V-1")).thenReturn(Optional.of(pending));
        BuyerVerificationService svc = otp(15, 3);

        assertThat(svc.confirm(CODE, "V-1", "123456").remainingAttempts()).isEqualTo(2);
        assertThat(svc.confirm(CODE, "V-1", "123456").remainingAttempts()).isEqualTo(1);
        assertThat(svc.confirm(CODE, "V-1", "123456").errorCode()).isEqualTo("BUYER_VERIFICATION_LOCKED");
    }

    @Test
    @DisplayName("a contact mismatch counts down and locks exactly like a real challenge")
    void mismatchCountsDownLikeReal() {
        BookingBuyerVerification mismatch = BookingBuyerVerification.builder().verificationReference("V-M").group(group)
                .status(BookingBuyerVerification.PROOF_MISMATCH)
                .otpExpiresAt(Instant.now().plusSeconds(300)).createdAt(Instant.now()).build();
        when(verifications.findByVerificationReferenceForUpdate("V-M")).thenReturn(Optional.of(mismatch));
        BuyerVerificationService svc = otp(15, 3);

        BuyerVerificationService.ConfirmResult first = svc.confirm(CODE, "V-M", "123456");
        assertThat(first.errorCode()).isEqualTo("BUYER_VERIFICATION_FAILED");
        assertThat(first.remainingAttempts()).isEqualTo(2);
        assertThat(svc.confirm(CODE, "V-M", "123456").remainingAttempts()).isEqualTo(1);
        assertThat(svc.confirm(CODE, "V-M", "123456").errorCode()).isEqualTo("BUYER_VERIFICATION_LOCKED");
        assertThat(svc.confirm(CODE, "V-M", "123456").errorCode()).isEqualTo("BUYER_VERIFICATION_LOCKED");
    }

    @Test
    @DisplayName("an unknown group counts down and locks exactly like a real challenge")
    void unknownGroupCountsDownLikeReal() {
        BuyerVerificationService svc = otp(15, 3);
        String id = svc.requestChallenge("GRP-NONE", EMAIL, null, "c").verificationId();
        when(verifications.findByVerificationReferenceForUpdate(id)).thenReturn(Optional.empty());

        assertThat(svc.confirm("GRP-NONE", id, "123456").remainingAttempts()).isEqualTo(2);
        assertThat(svc.confirm("GRP-NONE", id, "123456").remainingAttempts()).isEqualTo(1);
        assertThat(svc.confirm("GRP-NONE", id, "123456").errorCode()).isEqualTo("BUYER_VERIFICATION_LOCKED");
    }

    @Test
    @DisplayName("a group with no CONFIRMED ticket left gets the mismatch answer and no OTP mail")
    void noConfirmedTicketSendsNothing() {
        GroupNotificationService mail = mock(GroupNotificationService.class);
        BuyerVerificationService svc = new BuyerVerificationService(groups, verifications, tickets, mail,
                Duration.ofMinutes(10), Duration.ofMinutes(15), Duration.ofSeconds(60), 15, 5);
        when(tickets.existsByGroupIdAndTicketStatus(9L, BookingStatus.CONFIRMED)).thenReturn(false);
        org.mockito.ArgumentCaptor<BookingBuyerVerification> saved = org.mockito.ArgumentCaptor.forClass(BookingBuyerVerification.class);

        BuyerVerificationService.Challenge answer = svc.requestChallenge(CODE, EMAIL, null, "c");

        assertThat(answer.verificationId()).isNotBlank();
        assertThat(answer.maskedEmail()).isNull();
        org.mockito.Mockito.verify(verifications).save(saved.capture());
        assertThat(saved.getValue().getStatus()).isEqualTo(BookingBuyerVerification.PROOF_MISMATCH);
        org.mockito.Mockito.verifyNoInteractions(mail);
    }

    @Test
    @DisplayName("a new request ends an earlier mismatched challenge exactly like a real one")
    void newRequestSupersedesMismatch() {
        BookingBuyerVerification mismatch = BookingBuyerVerification.builder().verificationReference("V-OLD").group(group)
                .status(BookingBuyerVerification.PROOF_MISMATCH)
                .otpExpiresAt(Instant.now().plusSeconds(300)).createdAt(Instant.now().minusSeconds(120)).build();
        when(verifications.findByGroupAndStatus(9L, BookingBuyerVerification.PROOF_MISMATCH)).thenReturn(List.of(mismatch));
        when(verifications.findByVerificationReferenceForUpdate("V-OLD")).thenReturn(Optional.of(mismatch));
        BuyerVerificationService svc = otp(15, 5);

        svc.requestChallenge(CODE, "someone.else@example.com", null, "c");

        assertThat(mismatch.getStatus()).isEqualTo(BookingBuyerVerification.SUPERSEDED);
        assertThat(svc.confirm(CODE, "V-OLD", "123456").errorCode()).isEqualTo("BUYER_VERIFICATION_EXPIRED");
    }

    @Test
    @DisplayName("an unknown group gets the same send limits and supersession as a real one")
    void unknownGroupHasSendLimitsAndSupersession() {
        BuyerVerificationService coolingDown = otp(15, 5);
        coolingDown.requestChallenge("GRP-NONE", EMAIL, null, "c");
        WorkshopBookingProblemException ex = catchThrowableOfType(WorkshopBookingProblemException.class,
                () -> coolingDown.requestChallenge("GRP-NONE", EMAIL, null, "c"));
        assertThat(ex.getCode()).isEqualTo("BUYER_VERIFICATION_RATE_LIMITED");
        assertThat(ex.getRateLimit().limit()).isEqualTo(1);

        BuyerVerificationService noCooldown = new BuyerVerificationService(groups, verifications, tickets,
                mock(GroupNotificationService.class), Duration.ofMinutes(10), Duration.ofMinutes(15), Duration.ZERO, 2, 5);
        String first = noCooldown.requestChallenge("GRP-NONE", EMAIL, null, "c").verificationId();
        String second = noCooldown.requestChallenge("GRP-NONE", EMAIL, null, "c").verificationId();
        when(verifications.findByVerificationReferenceForUpdate(any())).thenReturn(Optional.empty());
        assertThat(noCooldown.confirm("GRP-NONE", first, "123456").errorCode()).isEqualTo("BUYER_VERIFICATION_EXPIRED");
        assertThat(noCooldown.confirm("GRP-NONE", second, "123456").remainingAttempts()).isEqualTo(4);
        assertThat(catchThrowableOfType(WorkshopBookingProblemException.class,
                () -> noCooldown.requestChallenge("GRP-NONE", EMAIL, null, "c")).getRateLimit().limit()).isEqualTo(2);
    }

    @Test
    @DisplayName("handler writes the numbers into the problem body and Retry-After on a 429")
    void handlerWritesNumbers() {
        WorkshopBookingExceptionHandler handler = new WorkshopBookingExceptionHandler();
        MockHttpServletRequest request = new MockHttpServletRequest();

        ResponseEntity<ProblemDetailResponse> limited = handler.handleRateLimit(
                new BookingRateLimitException("x", new RateLimitDetails(30, 900, 120)), request);
        assertThat(limited.getStatusCode()).isEqualTo(HttpStatus.TOO_MANY_REQUESTS);
        assertThat(limited.getHeaders().getFirst("Retry-After")).isEqualTo("120");
        assertThat(limited.getHeaders().getFirst("X-Correlation-Id")).isNotBlank();
        assertThat(limited.getBody().getLimit()).isEqualTo(30);
        assertThat(limited.getBody().getWindowSeconds()).isEqualTo(900);
        assertThat(limited.getBody().getRetryAfterSeconds()).isEqualTo(120);

        ResponseEntity<ProblemDetailResponse> tooSoon = handler.handleProblem(WorkshopBookingProblemException.limited(
                HttpStatus.CONFLICT, "RECIPIENT_RESEND_TOO_SOON", "x", new RateLimitDetails(1, 60, 42)), request);
        assertThat(tooSoon.getStatusCode()).isEqualTo(HttpStatus.CONFLICT);
        assertThat(tooSoon.getHeaders().getFirst("Retry-After")).isNull();
        assertThat(tooSoon.getBody().getRetryAfterSeconds()).isEqualTo(42);

        ResponseEntity<ProblemDetailResponse> wrong = handler.handleProblem(new WorkshopBookingProblemException(
                HttpStatus.BAD_REQUEST, "BUYER_VERIFICATION_FAILED", "x").withRemainingAttempts(3), request);
        assertThat(wrong.getBody().getRemainingAttempts()).isEqualTo(3);
        assertThat(wrong.getBody().getLimit()).isNull();

        ResponseEntity<ProblemDetailResponse> plain = handler.handleProblem(new WorkshopBookingProblemException(
                HttpStatus.CONFLICT, "INVALID_STATE", "x"), request);
        assertThat(plain.getBody().getLimit()).isNull();
        assertThat(plain.getBody().getRemainingAttempts()).isNull();
    }
}
