package edu.fpt.sep490_g22.ppswbs_backend.features.workshopbooking.service;

import edu.fpt.sep490_g22.ppswbs_backend.features.workshopbooking.dao.BookingBuyerVerificationRepository;
import edu.fpt.sep490_g22.ppswbs_backend.features.workshopbooking.dao.BookingGroupRepository;
import edu.fpt.sep490_g22.ppswbs_backend.features.workshopbooking.dao.TicketBookingRepository;
import edu.fpt.sep490_g22.ppswbs_backend.features.workshopbooking.entity.BookingBuyerVerification;
import edu.fpt.sep490_g22.ppswbs_backend.features.workshopbooking.entity.BookingGroup;
import edu.fpt.sep490_g22.ppswbs_backend.features.workshopbooking.entity.BookingStatus;
import edu.fpt.sep490_g22.ppswbs_backend.features.workshopbooking.facade.ConsumeBuyerProofResult;
import lombok.extern.slf4j.Slf4j;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.http.HttpStatus;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Propagation;
import org.springframework.transaction.annotation.Transactional;

import java.nio.charset.StandardCharsets;
import java.security.MessageDigest;
import java.security.NoSuchAlgorithmException;
import java.security.SecureRandom;
import java.time.Duration;
import java.time.Instant;
import java.time.temporal.ChronoUnit;
import java.util.HexFormat;
import java.util.List;
import java.util.UUID;

/**
 * Buyer verification by OTP (003.1 FR-041, decision 2026-11-13). The OTP goes only to the group's original
 * contact email, is valid 10 minutes with at most 5 wrong attempts, and only its salted hash is stored. A success
 * yields a single-use buyerVerificationReference valid 15 minutes. A new request supersedes the active challenge;
 * requests are at least 60 seconds apart and at most 15 per hour per group (5 before 2026-12-01). Neither the
 * response nor the timing path reveals whether the supplied contact matched: a wrong code answers the entries left
 * (2026-12-01), and a contact mismatch or an unknown group counts down and locks the same way.
 */
@Service
@Slf4j
public class BuyerVerificationService {

    private static final SecureRandom RANDOM = new SecureRandom();

    private final BookingGroupRepository groups;
    private final BookingBuyerVerificationRepository verifications;
    private final TicketBookingRepository tickets;
    private final GroupNotificationService notifications;
    private final Duration otpTtl;
    private final Duration referenceTtl;
    private final Duration cooldown;
    private final int maxPerHour;
    private final int maxAttempts;
    /**
     * Wrong entries against a verification id that has no row (unknown group, or a made-up id), kept in this
     * instance's memory until the code would have expired, so such an id counts down and locks like a real one.
     */
    private final java.util.concurrent.ConcurrentHashMap<String, PhantomAttempts> phantoms =
            new java.util.concurrent.ConcurrentHashMap<>();

    private record PhantomAttempts(int failed, Instant expiresAt) { }

    /** Send times per unknown group code within the last hour, oldest first (same limits as a real group). */
    private final java.util.concurrent.ConcurrentHashMap<String, java.util.Deque<Instant>> phantomSends =
            new java.util.concurrent.ConcurrentHashMap<>();

    public BuyerVerificationService(
            BookingGroupRepository groups,
            BookingBuyerVerificationRepository verifications,
            TicketBookingRepository tickets,
            GroupNotificationService notifications,
            @Value("${workshop.booking.buyer-verification.otp-ttl:PT10M}") Duration otpTtl,
            @Value("${workshop.booking.buyer-verification.reference-ttl:PT15M}") Duration referenceTtl,
            @Value("${workshop.booking.buyer-verification.resend-cooldown:PT60S}") Duration cooldown,
            @Value("${workshop.booking.buyer-verification.max-sends-per-hour:15}") int maxPerHour,
            @Value("${workshop.booking.buyer-verification.max-wrong-attempts:5}") int maxAttempts) {
        this.groups = groups;
        this.verifications = verifications;
        this.tickets = tickets;
        this.notifications = notifications;
        this.otpTtl = otpTtl;
        this.referenceTtl = referenceTtl;
        this.cooldown = cooldown;
        this.maxPerHour = maxPerHour;
        this.maxAttempts = maxAttempts;
    }

    /** {@code maskedEmail} is set only for a Staff or Manager request (they do not know the booking's email); never for a buyer. */
    public record Challenge(String verificationId, Instant expiresAt, String maskedEmail) {
        public Challenge(String verificationId, Instant expiresAt) {
            this(verificationId, expiresAt, null);
        }
    }

    public record VerifiedReference(String buyerVerificationReference, Instant expiresAt) { }

    /** A consumed proof: the verification row, now CONSUMED. */
    public record ConsumedProof(Long verificationId) { }

    @Transactional
    public Challenge requestChallenge(String groupCode, String contactEmail, String contactPhone,
                                      String correlationReference) {
        boolean hasEmail = contactEmail != null && !contactEmail.isBlank();
        boolean hasPhone = contactPhone != null && !contactPhone.isBlank();
        if (hasEmail == hasPhone) {
            throw new BookingValidationException("Provide exactly one of contactEmail or contactPhone");
        }
        Instant now = Instant.now().truncatedTo(ChronoUnit.MICROS);
        String verificationId = UUID.randomUUID().toString();
        Instant expiresAt = now.plus(otpTtl);
        BookingGroup group = groups.findByGroupCodeForUpdate(groupCode).orElse(null);
        if (group == null) {
            // Unknown group: same answer as a mismatch, nothing stored in the database. The same send limits apply
            // and a new request ends the previous one, so neither the answer nor its timing tells the group is unknown.
            phantomChallenge(groupCode, verificationId, now, expiresAt);
            return new Challenge(verificationId, expiresAt);
        }
        requireWithinSendLimits(group, now);
        // A new request ends every active challenge of the group, matched or not (2026-12-01): a mismatched one must
        // expire exactly like a real one, or asking twice would tell a right contact from a wrong one.
        supersedeActive(group);
        // 2026-12-01: a group with no CONFIRMED ticket left has nothing an OTP can authorize, so nothing is sent; the
        // answer stays the one of a mismatch, so it does not tell a stranger the group is fully cancelled.
        boolean matches = group.getGroupStatus() == BookingStatus.CONFIRMED
                && tickets.existsByGroupIdAndTicketStatus(group.getId(), BookingStatus.CONFIRMED) && (hasEmail
                ? EmailMasking.normalize(contactEmail).equals(EmailMasking.normalize(group.getContactEmail()))
                : ContactPhones.sameContact(contactPhone, group.getContactPhone()));
        if (!matches) {
            verifications.save(BookingBuyerVerification.builder()
                    .verificationReference(verificationId).group(group)
                    .status(BookingBuyerVerification.PROOF_MISMATCH).otpExpiresAt(expiresAt).createdAt(now).build());
            return new Challenge(verificationId, expiresAt);
        }
        issue(group, verificationId, now, expiresAt, correlationReference);
        return new Challenge(verificationId, expiresAt);
    }

    /**
     * Staff or Manager request (FR-048, T148): the caller's authority over the group is checked by the caller; no
     * contact value is sent and the OTP still goes only to the group's original contact email. Same send limits.
     */
    @Transactional
    public Challenge requestChallengeForStaff(String groupCode, String correlationReference) {
        BookingGroup group = groups.findByGroupCodeForUpdate(groupCode)
                .filter(g -> g.getGroupStatus() == BookingStatus.CONFIRMED)
                .orElseThrow(() -> new WorkshopBookingProblemException(HttpStatus.NOT_FOUND, "BOOKING_NOT_FOUND",
                        "Booking not found"));
        Instant now = Instant.now().truncatedTo(ChronoUnit.MICROS);
        requireWithinSendLimits(group, now);
        String verificationId = UUID.randomUUID().toString();
        Instant expiresAt = now.plus(otpTtl);
        issue(group, verificationId, now, expiresAt, correlationReference);
        return new Challenge(verificationId, expiresAt, EmailMasking.mask(group.getContactEmail()));
    }

    private void requireWithinSendLimits(BookingGroup group, Instant now) {
        requireWithinSendLimits(verifications.findRecentByGroup(group.getId(), now.minus(Duration.ofHours(1))).stream()
                .map(BookingBuyerVerification::getCreatedAt).toList(), now);
    }

    /** Marks every active challenge of the group, real (PENDING) or mismatched, as superseded. */
    private void supersedeActive(BookingGroup group) {
        for (String status : List.of(BookingBuyerVerification.PENDING, BookingBuyerVerification.PROOF_MISMATCH)) {
            for (BookingBuyerVerification active : verifications.findByGroupAndStatus(group.getId(), status)) {
                active.setStatus(BookingBuyerVerification.SUPERSEDED);
            }
        }
    }

    /**
     * Request for an unknown group code: the send limits of a real group, counted in memory per code, and the code's
     * earlier challenges end like superseded ones. Single-node V1, as {@link GroupRecoveryRateLimiter}.
     */
    private void phantomChallenge(String groupCode, String verificationId, Instant now, Instant expiresAt) {
        String code = groupCode == null ? "" : groupCode;
        java.util.Deque<Instant> sends = phantomSends.computeIfAbsent(code, k -> new java.util.ArrayDeque<>());
        synchronized (sends) {
            Instant hourAgo = now.minus(Duration.ofHours(1));
            sends.removeIf(sent -> !sent.isAfter(hourAgo));
            List<Instant> newestFirst = new java.util.ArrayList<>(sends);
            java.util.Collections.reverse(newestFirst);
            requireWithinSendLimits(newestFirst, now);
            sends.addLast(now);
        }
        String prefix = code + "|";
        phantoms.replaceAll((key, value) -> key.startsWith(prefix) && value.failed() < maxAttempts
                && value.expiresAt().isAfter(now) ? new PhantomAttempts(value.failed(), now) : value);
        phantoms.put(phantomKey(groupCode, verificationId), new PhantomAttempts(0, expiresAt));
        prunePhantoms(now);
        if (phantomSends.size() > 10_000) {
            phantomSends.entrySet().removeIf(e -> {
                synchronized (e.getValue()) {
                    return e.getValue().isEmpty() || !e.getValue().peekLast().isAfter(now.minus(Duration.ofHours(1)));
                }
            });
        }
    }

    /** {@code recent}: send times within the last hour, newest first. */
    private void requireWithinSendLimits(List<Instant> recent, Instant now) {
        Duration hour = Duration.ofHours(1);
        RateLimitDetails details = null;
        if (recent.size() >= maxPerHour) {
            // Newest first: the send at position maxPerHour - 1 is the one whose leaving the hour frees a slot.
            Instant freeAt = recent.get(maxPerHour - 1).plus(hour);
            details = new RateLimitDetails(maxPerHour, hour.toSeconds(),
                    RateLimitDetails.secondsUntil(freeAt.toEpochMilli(), now.toEpochMilli()));
        } else if (!recent.isEmpty() && recent.getFirst().isAfter(now.minus(cooldown))) {
            Instant freeAt = recent.getFirst().plus(cooldown);
            details = new RateLimitDetails(1, cooldown.toSeconds(),
                    RateLimitDetails.secondsUntil(freeAt.toEpochMilli(), now.toEpochMilli()));
        }
        if (details != null) {
            throw WorkshopBookingProblemException.limited(HttpStatus.TOO_MANY_REQUESTS,
                    "BUYER_VERIFICATION_RATE_LIMITED", "Please wait before requesting another verification code",
                    details);
        }
    }

    private static String phantomKey(String groupCode, String verificationId) {
        return (groupCode == null ? "" : groupCode) + "|" + verificationId;
    }

    private void prunePhantoms(Instant now) {
        if (phantoms.size() > 10_000) {
            phantoms.entrySet().removeIf(e -> !e.getValue().expiresAt().isAfter(now));
        }
    }

    /** A wrong entry against an id with no row: counted in memory, locked and expired like a stored one. */
    private ConfirmResult phantomFailure(String groupCode, String verificationId, Instant now) {
        String key = phantomKey(groupCode, verificationId);
        PhantomAttempts updated = phantoms.compute(key, (k, current) -> {
            if (current == null) {
                return new PhantomAttempts(1, now.plus(otpTtl));
            }
            if (!current.expiresAt().isAfter(now) || current.failed() >= maxAttempts) {
                return current;
            }
            return new PhantomAttempts(current.failed() + 1, current.expiresAt());
        });
        prunePhantoms(now);
        if (!updated.expiresAt().isAfter(now)) {
            return ConfirmResult.of("BUYER_VERIFICATION_EXPIRED");
        }
        if (updated.failed() >= maxAttempts) {
            return ConfirmResult.of("BUYER_VERIFICATION_LOCKED");
        }
        return ConfirmResult.failed(maxAttempts - updated.failed());
    }

    /** A wrong entry against a stored challenge (real or contact mismatch): counted, then locked. */
    private ConfirmResult storedFailure(BookingBuyerVerification verification) {
        verification.setFailedAttempts(verification.getFailedAttempts() + 1);
        if (verification.getFailedAttempts() >= maxAttempts) {
            verification.setStatus(BookingBuyerVerification.LOCKED);
            return ConfirmResult.of("BUYER_VERIFICATION_LOCKED");
        }
        return ConfirmResult.failed(maxAttempts - verification.getFailedAttempts());
    }

    private void issue(BookingGroup group, String verificationId, Instant now, Instant expiresAt,
                       String correlationReference) {
        for (BookingBuyerVerification active : verifications.findByGroupAndStatus(group.getId(), BookingBuyerVerification.PENDING)) {
            active.setStatus(BookingBuyerVerification.SUPERSEDED);
        }
        String otp = String.format("%06d", RANDOM.nextInt(1_000_000));
        String salt = HexFormat.of().formatHex(randomBytes(16));
        verifications.save(BookingBuyerVerification.builder()
                .verificationReference(verificationId).group(group).status(BookingBuyerVerification.PENDING)
                .otpHash(hash(salt, otp)).otpSalt(salt).otpExpiresAt(expiresAt).createdAt(now).build());
        notifications.queue(group, null, GroupNotificationService.KIND_BUYER_VERIFICATION_OTP, group.getContactEmail(),
                "MLAND – Mã xác minh đặt chỗ " + group.getGroupCode(),
                otpBody(group.getGroupCode(), otp, otpTtl), List.of(), expiresAt, correlationReference);
        log.info("Buyer verification challenge issued for group {}", group.getGroupCode());
    }

    /**
     * Checks the OTP. A wrong code is counted and committed even though the caller is refused, so this runs in its
     * own transaction and returns the refusal instead of throwing inside it.
     */
    @Transactional(propagation = Propagation.REQUIRES_NEW)
    public ConfirmResult confirm(String groupCode, String verificationId, String otp) {
        if (otp == null || !otp.matches("^[0-9]{6}$")) {
            // Malformed input is refused before any lookup and not counted.
            return ConfirmResult.failed(null);
        }
        Instant now = Instant.now().truncatedTo(ChronoUnit.MICROS);
        BookingBuyerVerification verification = verifications.findByVerificationReferenceForUpdate(verificationId).orElse(null);
        if (verification == null || !verification.getGroup().getGroupCode().equals(groupCode)) {
            return phantomFailure(groupCode, verificationId, now);
        }
        if (BookingBuyerVerification.LOCKED.equals(verification.getStatus())) {
            return ConfirmResult.of("BUYER_VERIFICATION_LOCKED");
        }
        if (BookingBuyerVerification.PROOF_MISMATCH.equals(verification.getStatus())) {
            // No code was sent: every entry is wrong, counted and locked like a real challenge.
            if (!verification.getOtpExpiresAt().isAfter(now)) {
                return ConfirmResult.of("BUYER_VERIFICATION_EXPIRED");
            }
            return storedFailure(verification);
        }
        if (!BookingBuyerVerification.PENDING.equals(verification.getStatus()) || !verification.getOtpExpiresAt().isAfter(now)) {
            return ConfirmResult.of("BUYER_VERIFICATION_EXPIRED");
        }
        if (!MessageDigest.isEqual(hash(verification.getOtpSalt(), otp).getBytes(StandardCharsets.US_ASCII),
                verification.getOtpHash().getBytes(StandardCharsets.US_ASCII))) {
            return storedFailure(verification);
        }
        verification.setStatus(BookingBuyerVerification.VERIFIED);
        verification.setOtpHash(null);
        verification.setOtpSalt(null);
        verification.setBuyerVerificationReference(UUID.randomUUID().toString());
        verification.setReferenceExpiresAt(now.plus(referenceTtl));
        return new ConfirmResult(null, new VerifiedReference(verification.getBuyerVerificationReference(),
                verification.getReferenceExpiresAt()));
    }

    /**
     * Consumes a buyerVerificationReference for one recipient change of this group, inside the caller's
     * transaction (a rollback restores it). Unknown or foreign references are refused as missing proof.
     */
    @Transactional(propagation = Propagation.MANDATORY)
    public ConsumedProof consume(BookingGroup group, String buyerVerificationReference) {
        if (buyerVerificationReference == null || buyerVerificationReference.isBlank()) {
            throw new WorkshopBookingProblemException(HttpStatus.UNAUTHORIZED, "BUYER_VERIFICATION_REQUIRED",
                    "Buyer verification is required");
        }
        BookingBuyerVerification verification = verifications
                .findByBuyerVerificationReferenceForUpdate(buyerVerificationReference.trim()).orElse(null);
        if (verification == null || !verification.getGroup().getId().equals(group.getId())) {
            throw new WorkshopBookingProblemException(HttpStatus.UNAUTHORIZED, "BUYER_VERIFICATION_REQUIRED",
                    "Buyer verification is required");
        }
        Instant now = Instant.now();
        if (!BookingBuyerVerification.VERIFIED.equals(verification.getStatus())
                || verification.getReferenceExpiresAt() == null || !verification.getReferenceExpiresAt().isAfter(now)) {
            throw new WorkshopBookingProblemException(HttpStatus.CONFLICT, "BUYER_VERIFICATION_EXPIRED",
                    "Buyer verification has expired or was already used");
        }
        verification.setStatus(BookingBuyerVerification.CONSUMED);
        verification.setConsumedAt(now);
        return new ConsumedProof(verification.getId());
    }

    /**
     * Verifies and consumes buyer proof for group operations (003.1 T107 for 003.3 T099, T100, T101).
     * A Member is accepted when they own the group; otherwise the single-use buyerVerificationReference
     * must be valid and is marked CONSUMED. Never reveals whether the group exists to a stranger.
     */
    @Transactional(propagation = Propagation.MANDATORY)
    public ConsumeBuyerProofResult consumeProof(String groupCode, Long memberAccountId, String buyerVerificationReference) {
        if (groupCode == null || groupCode.isBlank()) {
            return ConsumeBuyerProofResult.refused(ConsumeBuyerProofResult.CODE_REQUIRED);
        }
        BookingGroup group = groups.findByGroupCodeForUpdate(groupCode.trim()).orElse(null);
        if (group == null) {
            return ConsumeBuyerProofResult.refused(ConsumeBuyerProofResult.CODE_REQUIRED);
        }
        if (memberAccountId != null && group.getBuyerMemberAccountId() != null
                && group.getBuyerMemberAccountId().equals(memberAccountId)) {
            return ConsumeBuyerProofResult.accepted();
        }
        if (buyerVerificationReference == null || buyerVerificationReference.isBlank()) {
            return ConsumeBuyerProofResult.refused(ConsumeBuyerProofResult.CODE_REQUIRED);
        }
        BookingBuyerVerification verification = verifications
                .findByBuyerVerificationReferenceForUpdate(buyerVerificationReference.trim()).orElse(null);
        if (verification == null || !verification.getGroup().getId().equals(group.getId())) {
            return ConsumeBuyerProofResult.refused(ConsumeBuyerProofResult.CODE_REQUIRED);
        }
        if (BookingBuyerVerification.LOCKED.equals(verification.getStatus())) {
            return ConsumeBuyerProofResult.refused(ConsumeBuyerProofResult.CODE_FAILED);
        }
        Instant now = Instant.now();
        if (!BookingBuyerVerification.VERIFIED.equals(verification.getStatus())
                || verification.getReferenceExpiresAt() == null || !verification.getReferenceExpiresAt().isAfter(now)) {
            return ConsumeBuyerProofResult.refused(ConsumeBuyerProofResult.CODE_EXPIRED);
        }
        verification.setStatus(BookingBuyerVerification.CONSUMED);
        verification.setConsumedAt(now);
        verifications.save(verification);
        return ConsumeBuyerProofResult.accepted();
    }

    /** {@code remainingAttempts} is set only on {@code BUYER_VERIFICATION_FAILED} after a counted wrong entry. */
    public record ConfirmResult(String errorCode, VerifiedReference reference, Integer remainingAttempts) {
        public ConfirmResult(String errorCode, VerifiedReference reference) {
            this(errorCode, reference, null);
        }

        static ConfirmResult failed(Integer remainingAttempts) {
            return new ConfirmResult("BUYER_VERIFICATION_FAILED", null, remainingAttempts);
        }

        static ConfirmResult of(String code) {
            return new ConfirmResult(code, null, null);
        }
    }

    private static String otpBody(String groupCode, String otp, Duration ttl) {
        return "Xin chào,\n\n"
                + "Mã xác minh người mua của đặt chỗ " + groupCode + " là:\n\n"
                + otp + "\n\n"
                + "Nhập mã này trên trang bạn đang mở để xác nhận thao tác với đặt chỗ, ví dụ chọn ca thay thế hoặc "
                + "hoàn tiền, đổi lịch, hủy vé hay thay người nhận vé.\n\n"
                + "Mã có hiệu lực trong " + ttl.toMinutes() + " phút và chỉ dùng được một lần. Mã này là riêng của bạn, đừng chia sẻ cho "
                + "người khác; nhân viên MLAND chỉ hỏi mã khi bạn đang ở quầy.\n\n"
                + "Nếu bạn không yêu cầu mã, hãy bỏ qua email này; đặt chỗ của bạn không thay đổi.";
    }

    private static byte[] randomBytes(int size) {
        byte[] bytes = new byte[size];
        RANDOM.nextBytes(bytes);
        return bytes;
    }

    static String hash(String salt, String otp) {
        try {
            MessageDigest digest = MessageDigest.getInstance("SHA-256");
            return HexFormat.of().formatHex(digest.digest((salt + ":" + otp).getBytes(StandardCharsets.UTF_8)));
        } catch (NoSuchAlgorithmException e) {
            throw new IllegalStateException("SHA-256 unavailable", e);
        }
    }
}
