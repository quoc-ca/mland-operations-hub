package edu.fpt.sep490_g22.ppswbs_backend.features.workshopbooking.service;

import com.fasterxml.jackson.core.JsonProcessingException;
import com.fasterxml.jackson.databind.ObjectMapper;
import edu.fpt.sep490_g22.ppswbs_backend.features.accountmanagement.facade.AccountSummary;
import edu.fpt.sep490_g22.ppswbs_backend.features.workshopbooking.dao.BookingGroupLineRepository;
import edu.fpt.sep490_g22.ppswbs_backend.features.workshopbooking.dao.BookingGroupNotificationIntentRepository;
import edu.fpt.sep490_g22.ppswbs_backend.features.workshopbooking.dao.TicketBookingRepository;
import edu.fpt.sep490_g22.ppswbs_backend.features.workshopbooking.dao.TicketPriceSnapshotRepository;
import edu.fpt.sep490_g22.ppswbs_backend.features.workshopbooking.dao.TicketRecipientChangeRepository;
import edu.fpt.sep490_g22.ppswbs_backend.features.workshopbooking.dao.TicketRecipientRepository;
import edu.fpt.sep490_g22.ppswbs_backend.features.workshopbooking.dto.TicketRecipientResponse;
import edu.fpt.sep490_g22.ppswbs_backend.features.workshopbooking.entity.*;
import edu.fpt.sep490_g22.ppswbs_backend.features.workshopbooking.facade.WorkshopOperationsAdapter;
import edu.fpt.sep490_g22.ppswbs_backend.features.workshopoperations.facade.OutcomeStatus;
import edu.fpt.sep490_g22.ppswbs_backend.features.workshopoperations.facade.RejectionReason;
import edu.fpt.sep490_g22.ppswbs_backend.features.workshopoperations.facade.TicketAttendanceOutcome;
import edu.fpt.sep490_g22.ppswbs_backend.features.workshopoperations.facade.TicketQrReissueOutcome;
import lombok.RequiredArgsConstructor;
import lombok.extern.slf4j.Slf4j;
import org.springframework.http.HttpStatus;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.time.Instant;
import java.util.Comparator;
import java.util.List;
import java.util.UUID;

/**
 * 003.1 ticket transfer to a recipient (FR-041, decision 2026-11-13; FR-041b–FR-041h, decision 2026-11-30 of
 * Hồ Hoàng Quốc). The holder of a confirmed ticket is its recipient when one is set, otherwise the buyer (the group's
 * contact email). Every online send to a person other than the holder, the first send included, rotates the QR
 * through 003.2 and counts as one online delivery (at most 3); the holder's email is refused. A resend keeps the QR
 * and is not counted (one per ticket per 60 seconds, every actor); a revoke rotates the QR, clears the recipient,
 * keeps the count and is not counted. Staff/Manager at the shop are never counted. Proof for send/change, resend and
 * revoke is one shared check ({@link #authorizeRecipientCommand}); the duplicate check takes the lookup proof. Any
 * refusal rolls the whole command back. Audit keeps masked emails only; the typed email of a check is never logged.
 */
@Service
@RequiredArgsConstructor
@Slf4j
public class TicketRecipientService {

    public static final int MAX_ONLINE_CHANGES = 3;
    /** FR-041e: at most one resend per ticket per this many seconds, from the latest recipient intent. */
    public static final long RESEND_INTERVAL_SECONDS = 60;
    /** Recipient notification intents that start the 60-second resend window (send, change, resend). */
    private static final List<String> RECIPIENT_INTENT_KINDS = List.of(
            GroupNotificationService.KIND_TICKET_RECIPIENT, GroupNotificationService.KIND_TICKET_RESEND);

    private final TicketBookingRepository tickets;
    private final BookingGroupLineRepository lines;
    private final TicketPriceSnapshotRepository priceSnapshots;
    private final TicketRecipientRepository recipients;
    private final TicketRecipientChangeRepository changes;
    private final BookingGroupNotificationIntentRepository intents;
    private final WorkshopBookingAuthorizationService authorization;
    private final BuyerVerificationService buyerVerification;
    private final WorkshopOperationsAdapter operations;
    private final GroupStaffScopeService staffScope;
    private final GroupNotificationService notifications;
    private final BookingIdempotencyService idempotency;
    private final BookingGroupRecoveryService recovery;
    private final GroupRecoveryRateLimiter rateLimiter;
    private final ObjectMapper mapper;

    /** Who is acting, resolved from the bearer before any cached replay is returned. */
    public record Actor(AccountSummary account) {
        public boolean anonymous() {
            return account == null;
        }
    }

    /** FR-041d: whether a typed email is the ticket's current recipient, the buyer, or neither. */
    public enum RecipientMatch { NONE, CURRENT_RECIPIENT, BUYER }

    /** The proven actor of a recipient command. */
    private record Authority(String actorType, String channel, String actorReference, String reason) {
        boolean online() {
            return "ONLINE".equals(channel);
        }
    }

    public Actor resolveActor(String authorizationHeader) {
        if (authorizationHeader == null || authorizationHeader.isBlank()) {
            return new Actor(null);
        }
        return new Actor(authorization.authenticate(authorizationHeader));
    }

    /**
     * {@code PUT …/recipient} (FR-041b, FR-041c, FR-041g): sends the ticket to a person other than its holder.
     * The QR is rotated and, online, one delivery is counted, also for the first send and for a send after a revoke.
     */
    @Transactional
    public TicketRecipientResponse change(String ticketCode, String recipientEmail, String buyerVerificationReference,
                                          String reason, Actor actor, String idempotencyKey, String correlation,
                                          BookingIdempotencyClaim claim) {
        TicketBooking ticket = lockTicket(ticketCode);
        BookingGroup group = ticket.getGroup();
        BookingGroupLine line = lineOf(ticket);
        Authority authority = authorizeRecipientCommand(group, line, ticket, actor, buyerVerificationReference, reason,
                "TICKET_RECIPIENT_CHANGE", correlation);
        requireConfirmed(ticket);
        // FR-053 (T-B0): the ticket's current schedule, read before any change so Operations down refuses with 503.
        String schedule = TicketScheduleText.current(operations, ticket, line);

        // One stored form (trim + lower case), the same one every email comparison in this feature uses.
        String newEmail = EmailMasking.normalize(recipientEmail);
        TicketRecipient recipient = recipients.findByTicketId(ticket.getId()).orElse(null);
        boolean sent = recipient != null && recipient.hasRecipient();
        String buyerEmail = EmailMasking.normalize(group.getContactEmail());
        if (sent && newEmail.equals(EmailMasking.normalize(recipient.getRecipientEmail()))) {
            throw conflict("RECIPIENT_UNCHANGED", "This email already holds the ticket");
        }
        if (newEmail.equals(buyerEmail)) {
            throw sent ? conflict("RECIPIENT_IS_BUYER", "This is the buyer's email; revoke the ticket instead")
                    : conflict("RECIPIENT_UNCHANGED", "The ticket is already yours");
        }
        int used = recipient == null ? 0 : recipient.getChangeCount();
        if (authority.online() && used >= MAX_ONLINE_CHANGES) {
            throw conflict("RECIPIENT_CHANGE_LIMIT_REACHED",
                    "This ticket reached 3 online deliveries; please visit the shop");
        }

        TicketQrReissueOutcome outcome = rotateQr(ticket, correlation);
        String oldEmail = sent ? recipient.getRecipientEmail() : null;
        // FR-041f (owner 2026-11-30): only the very first delivery is FIRST_SEND; once a recipient row exists (a
        // revoked one keeps its row with a NULL email), every later delivery to another person is a CHANGE.
        String kind = recipient == null ? TicketRecipientChange.KIND_FIRST_SEND : TicketRecipientChange.KIND_CHANGE;
        if (recipient == null) {
            recipient = TicketRecipient.builder().ticket(ticket).changeCount(0).build();
        }
        recipient.setRecipientEmail(newEmail);
        recipient.setQrGeneration(outcome.qrGeneration());
        if (authority.online()) recipient.setChangeCount(used + 1);
        recipient = recipients.save(recipient);
        record(ticket, oldEmail, newEmail, authority, kind, true, authority.online(), correlation, idempotencyKey);
        notifications.queue(group, ticket, GroupNotificationService.KIND_TICKET_RECIPIENT, newEmail,
                recipientSubject(group, ticket), recipientBody(group, ticket, schedule), artifacts(ticket), null,
                correlation);
        if (oldEmail != null) {
            notifications.queue(group, ticket, GroupNotificationService.KIND_TICKET_RECIPIENT_REVOKED, oldEmail,
                    revokedSubject(ticket), revokedBody(ticket, schedule), List.of(), null, correlation);
        }
        return complete(ticket, line, recipient, claim, 200, authority);
    }

    /** {@code POST …/recipient/resends} (FR-041e): the same QR again to the current recipient only; not counted. */
    @Transactional
    public TicketRecipientResponse resend(String ticketCode, String buyerVerificationReference, String reason,
                                          Actor actor, String idempotencyKey, String correlation,
                                          BookingIdempotencyClaim claim) {
        TicketBooking ticket = lockTicket(ticketCode);
        BookingGroup group = ticket.getGroup();
        BookingGroupLine line = lineOf(ticket);
        Authority authority = authorizeRecipientCommand(group, line, ticket, actor, buyerVerificationReference, reason,
                "TICKET_RECIPIENT_RESEND", correlation);
        requireConfirmed(ticket);
        TicketRecipient recipient = requireRecipient(ticket);
        if (checkedIn(ticket)) {
            throw conflict("TICKET_ALREADY_CHECKED_IN", "The ticket was already checked in");
        }
        // Read under the ticket lock, so two resends of one ticket cannot both pass (plan "Recipient flow").
        Instant resendCheckedAt = Instant.now();
        var latestIntent = intents.findFirstByTicketIdAndNotificationKindInAndCreatedAtAfterOrderByCreatedAtDesc(
                ticket.getId(), RECIPIENT_INTENT_KINDS, resendCheckedAt.minusSeconds(RESEND_INTERVAL_SECONDS));
        if (latestIntent.isPresent()) {
            long freeAt = latestIntent.get().getCreatedAt().plusSeconds(RESEND_INTERVAL_SECONDS).toEpochMilli();
            throw WorkshopBookingProblemException.limited(HttpStatus.CONFLICT, "RECIPIENT_RESEND_TOO_SOON",
                    "Wait 60 seconds before sending this ticket again",
                    new RateLimitDetails(1, RESEND_INTERVAL_SECONDS,
                            RateLimitDetails.secondsUntil(freeAt, resendCheckedAt.toEpochMilli())));
        }
        String schedule = TicketScheduleText.current(operations, ticket, line);
        String email = recipient.getRecipientEmail();
        record(ticket, email, email, authority, TicketRecipientChange.KIND_RESEND, false, false, correlation,
                idempotencyKey);
        notifications.queue(group, ticket, GroupNotificationService.KIND_TICKET_RESEND, email,
                recipientSubject(group, ticket) + " (gửi lại)", recipientBody(group, ticket, schedule),
                artifacts(ticket), null, correlation);
        return complete(ticket, line, recipient, claim, 202, authority);
    }

    /**
     * {@code POST …/recipient/revocations} (FR-041f): the recipient's QR stops working, a new QR is issued, the
     * recipient is cleared (the buyer holds the ticket again) and the revoked person is told. Not counted; nothing is
     * sent to the buyer.
     */
    @Transactional
    public TicketRecipientResponse revoke(String ticketCode, String buyerVerificationReference, String reason,
                                          Actor actor, String idempotencyKey, String correlation,
                                          BookingIdempotencyClaim claim) {
        TicketBooking ticket = lockTicket(ticketCode);
        BookingGroup group = ticket.getGroup();
        BookingGroupLine line = lineOf(ticket);
        Authority authority = authorizeRecipientCommand(group, line, ticket, actor, buyerVerificationReference, reason,
                "TICKET_RECIPIENT_REVOKE", correlation);
        requireConfirmed(ticket);
        TicketRecipient recipient = requireRecipient(ticket);
        // FR-041f: a checked-in ticket cannot be revoked. Checked here, like resend, so the rule does not rest only
        // on 003.2 refusing the QR rotation.
        if (checkedIn(ticket)) {
            throw conflict("TICKET_ALREADY_CHECKED_IN", "The ticket was already checked in");
        }
        String schedule = TicketScheduleText.current(operations, ticket, line);

        // 003.2 revokes with QrRevokeReason.RECIPIENT_CHANGED; a checked-in ticket is refused there.
        TicketQrReissueOutcome outcome = rotateQr(ticket, correlation);
        String oldEmail = recipient.getRecipientEmail();
        recipient.setRecipientEmail(null);
        recipient.setQrGeneration(outcome.qrGeneration());
        recipient = recipients.save(recipient);
        record(ticket, oldEmail, null, authority, TicketRecipientChange.KIND_REVOKE, true, false, correlation,
                idempotencyKey);
        notifications.queue(group, ticket, GroupNotificationService.KIND_TICKET_RECIPIENT_REVOKED, oldEmail,
                revokedSubject(ticket), revokedByBuyerBody(ticket, schedule), List.of(), null, correlation);
        return complete(ticket, line, recipient, claim, 200, authority);
    }

    /**
     * {@code POST …/recipient/checks} (FR-041d): read only. Lookup proof: the owning Member, a Guest with exactly one
     * stored contact value, Staff within scope or any Manager. A wrong proof answers the unknown-ticket 404. Guest
     * calls go through the lookup rate limiter, counted before the proof so a right and a wrong proof look alike.
     */
    @Transactional(readOnly = true)
    public RecipientMatch checkEmail(String ticketCode, String recipientEmail, String contactEmail, String contactPhone,
                                     Actor actor, String client, String correlation) {
        TicketBooking ticket = ticketCode == null ? null : tickets.findByTicketCode(ticketCode.trim()).orElse(null);
        if (actor.anonymous()) {
            rateLimiter.check("RECIPIENT_CHECK", ticket == null ? ticketCode : ticket.getGroup().getGroupCode(), client);
        }
        if (ticket == null) throw ticketNotFound();
        BookingGroup group = ticket.getGroup();
        AccountSummary account = actor.account();
        if (account != null && (authorization.isStaff(account) || authorization.isManager(account))) {
            if (contactEmail != null && !contactEmail.isBlank() || contactPhone != null && !contactPhone.isBlank()) {
                throw new BookingValidationException("A Staff or Manager caller sends no contact value");
            }
            BookingGroupLine line = lineOf(ticket);
            if (!staffScope.canOperateOnLine(account, line)) {
                authorization.recordDeniedAttempt(group.getGroupCode(), orZero(locationOf(line, ticket)),
                        account.role().name(), account.accountId(), "TICKET_RECIPIENT_CHECK", correlation,
                        "Outside the Staff scope or assignment");
                throw forbidden();
            }
        } else {
            try {
                recovery.requireBuyer(group, new BookingGroupRecoveryService.Actor(account), contactEmail, contactPhone);
            } catch (WorkshopBookingProblemException refused) {
                if (refused.getStatus() == HttpStatus.NOT_FOUND) throw ticketNotFound();
                throw refused;
            }
        }
        String typed = EmailMasking.normalize(recipientEmail);
        TicketRecipient recipient = recipients.findByTicketId(ticket.getId()).orElse(null);
        if (recipient != null && recipient.hasRecipient()
                && typed.equals(EmailMasking.normalize(recipient.getRecipientEmail()))) {
            return RecipientMatch.CURRENT_RECIPIENT;
        }
        if (typed.equals(EmailMasking.normalize(group.getContactEmail()))) {
            return RecipientMatch.BUYER;
        }
        return RecipientMatch.NONE;
    }

    /**
     * The proof and authority of {@code PUT}, resends and revocations (FR-041a, FR-041g, SC-008): the owning Member by
     * bearer; a Guest by a single-use buyerVerificationReference (missing = 401, unknown = the unknown-ticket 404);
     * Staff within scope or any Manager with the reference and a reason (denied attempts audited). A non-owner Member
     * answers 404; 403 only for a known Staff/Manager without authority or a role with none.
     */
    private Authority authorizeRecipientCommand(BookingGroup group, BookingGroupLine line, TicketBooking ticket,
                                                Actor actor, String buyerVerificationReference, String reason,
                                                String deniedAction, String correlation) {
        if (actor.anonymous()) {
            consumeReference(group, buyerVerificationReference);
            return new Authority("GUEST", "ONLINE", null, null);
        }
        AccountSummary account = actor.account();
        if (authorization.isMember(account)) {
            if (!authorization.isOwner(account, group.getBuyerMemberAccountId())) {
                throw ticketNotFound();
            }
            return new Authority("MEMBER", "ONLINE", String.valueOf(account.accountId()), null);
        }
        if (authorization.isStaff(account) || authorization.isManager(account)) {
            if (!staffScope.canOperateOnLine(account, line)) {
                authorization.recordDeniedAttempt(group.getGroupCode(), orZero(locationOf(line, ticket)),
                        account.role().name(), account.accountId(), deniedAction, correlation,
                        "Outside the Staff scope or assignment");
                throw forbidden();
            }
            if (reason == null || reason.isBlank()) {
                throw new BookingValidationException("reason is required for a Staff or Manager recipient command");
            }
            try {
                consumeReference(group, buyerVerificationReference);
            } catch (WorkshopBookingProblemException refused) {
                authorization.recordDeniedAttempt(group.getGroupCode(), orZero(locationOf(line, ticket)),
                        account.role().name(), account.accountId(), deniedAction, correlation,
                        "Buyer verification reference refused");
                throw refused;
            }
            return new Authority(authorization.isManager(account) ? "MANAGER" : "STAFF", "SHOP",
                    String.valueOf(account.accountId()), reason.trim());
        }
        throw forbidden();
    }

    /** Missing reference: 401 (the intended SC-008 exception); a reference that is not this group's: 404. */
    private void consumeReference(BookingGroup group, String buyerVerificationReference) {
        try {
            buyerVerification.consume(group, buyerVerificationReference);
        } catch (WorkshopBookingProblemException refused) {
            if (refused.getStatus() == HttpStatus.UNAUTHORIZED && buyerVerificationReference != null
                    && !buyerVerificationReference.isBlank()) {
                throw ticketNotFound();
            }
            throw refused;
        }
    }

    private TicketBooking lockTicket(String ticketCode) {
        if (ticketCode == null || ticketCode.isBlank()) throw ticketNotFound();
        return tickets.findByTicketCodeForUpdate(ticketCode.trim()).orElseThrow(TicketRecipientService::ticketNotFound);
    }

    private BookingGroupLine lineOf(TicketBooking ticket) {
        return lines.findByGroupIdOrderByLineIndexAsc(ticket.getGroup().getId()).stream()
                .filter(l -> l.getLineIndex() == ticket.getLineIndex()).findFirst()
                .orElseThrow(() -> new IllegalStateException("Ticket line is missing"));
    }

    private static void requireConfirmed(TicketBooking ticket) {
        if (ticket.getTicketStatus() != BookingStatus.CONFIRMED || ticket.getOperationsTicketReference() == null) {
            throw conflict("TICKET_NOT_CONFIRMED", "Only a confirmed ticket can be sent to a recipient");
        }
    }

    private TicketRecipient requireRecipient(TicketBooking ticket) {
        return recipients.findByTicketId(ticket.getId()).filter(TicketRecipient::hasRecipient)
                .orElseThrow(() -> conflict("TICKET_RECIPIENT_NOT_SET", "This ticket is not sent to anyone"));
    }

    /** Whether Operations recorded a check-in for the ticket (live CHECKED_IN/ATTENDED or an attended outcome). */
    private boolean checkedIn(TicketBooking ticket) {
        TicketAttendanceOutcome outcome = DependencyGuard.call("WorkshopOperations",
                () -> operations.getTicketAttendanceOutcome(ticket.getOperationsTicketReference()));
        if (outcome == null) return false;
        if (outcome.terminal()) return outcome.outcome() != TicketAttendanceOutcome.Outcome.NO_SHOW;
        return outcome.live() == TicketAttendanceOutcome.Live.CHECKED_IN
                || outcome.live() == TicketAttendanceOutcome.Live.ATTENDED;
    }

    private TicketQrReissueOutcome rotateQr(TicketBooking ticket, String correlation) {
        TicketQrReissueOutcome outcome = operations.reissueTicketQr(
                UUID.fromString(ticket.getOperationsTicketReference()), "RCP-" + UUID.randomUUID(), correlation);
        if (outcome.status() != OutcomeStatus.ACCEPTED || outcome.qrReference() == null) {
            throw reissueRefusal(outcome);
        }
        ticket.setQrReference(outcome.qrReference());
        return outcome;
    }

    private TicketRecipientResponse complete(TicketBooking ticket, BookingGroupLine line, TicketRecipient recipient,
                                             BookingIdempotencyClaim claim, int status, Authority authority) {
        TicketRecipientResponse response = response(ticket, line, recipient);
        idempotency.completeClaimWithinTransaction(claim.recordId(), claim.claimVersion(), status, json(response));
        log.info("Recipient command for ticket {} done by {} via {}", ticket.getTicketCode(), authority.actorType(),
                authority.channel());
        return response;
    }

    private static long orZero(Long value) {
        return value == null ? 0L : value;
    }

    /** FR-054, Q4 (audit only): the ticket's current location from Operations, the booking-time copy as fallback. */
    private Long locationOf(BookingGroupLine line, TicketBooking ticket) {
        return staffScope.auditLocationOf(line, ticket == null ? null : ticket.getOperationsTicketReference());
    }

    private static WorkshopBookingProblemException conflict(String code, String message) {
        return new WorkshopBookingProblemException(HttpStatus.CONFLICT, code, message);
    }

    private static WorkshopBookingProblemException ticketNotFound() {
        return new WorkshopBookingProblemException(HttpStatus.NOT_FOUND, "TICKET_NOT_FOUND", "Ticket not found");
    }

    private static WorkshopBookingProblemException forbidden() {
        return new WorkshopBookingProblemException(HttpStatus.FORBIDDEN, "RECIPIENT_CHANGE_FORBIDDEN",
                "Only the buyer, or Staff after verifying the buyer, may change the recipient");
    }

    private static WorkshopBookingProblemException reissueRefusal(TicketQrReissueOutcome outcome) {
        if (outcome.reason() == RejectionReason.TICKET_ALREADY_CHECKED_IN) {
            return conflict("TICKET_ALREADY_CHECKED_IN", "The recipient cannot change after check-in");
        }
        if (outcome.status() == OutcomeStatus.IN_PROGRESS) {
            return conflict("IDEMPOTENCY_CONFLICT", "A QR change for this ticket is in progress");
        }
        return conflict("TICKET_NOT_CONFIRMED", "The ticket is no longer valid for a recipient change");
    }

    private void record(TicketBooking ticket, String oldEmail, String newEmail, Authority authority, String kind,
                        boolean qrRotated, boolean countedOnline, String correlation, String idempotencyKey) {
        changes.save(TicketRecipientChange.builder().ticket(ticket)
                .oldEmailMasked(oldEmail == null ? null : EmailMasking.mask(oldEmail))
                .newEmailMasked(newEmail == null ? null : EmailMasking.mask(newEmail))
                .actorType(authority.actorType()).actorReference(authority.actorReference())
                .channel(authority.channel()).changeKind(kind)
                .qrRotated(qrRotated).countedOnline(countedOnline).reason(authority.reason())
                .correlationReference(correlation).idempotencyKey(idempotencyKey).changedAt(Instant.now()).build());
    }

    private TicketRecipientResponse response(TicketBooking ticket, BookingGroupLine line, TicketRecipient recipient) {
        String collectionKind = priceSnapshots.findByTicketId(ticket.getId())
                .map(s -> s.getCollectionKind() == null ? null : s.getCollectionKind().name()).orElse(null);
        List<String> sessions = line.getSessions().stream()
                .sorted(Comparator.comparingInt(BookingGroupLineSession::getOrdinal))
                .map(BookingGroupLineSession::getSessionReference).toList();
        int remaining = recipient == null ? MAX_ONLINE_CHANGES
                : Math.max(0, MAX_ONLINE_CHANGES - recipient.getChangeCount());
        return new TicketRecipientResponse(ticket.getTicketCode(), ticket.getTicketStatus().name(), collectionKind,
                recipient == null || !recipient.hasRecipient() ? null : EmailMasking.mask(recipient.getRecipientEmail()),
                null, sessions, remaining);
    }

    private String json(TicketRecipientResponse response) {
        try {
            return mapper.writeValueAsString(response);
        } catch (JsonProcessingException e) {
            throw new IllegalStateException("Recipient response could not be stored", e);
        }
    }

    private static String recipientSubject(BookingGroup group, TicketBooking ticket) {
        return "MLAND – " + EmailMasking.mask(group.getContactEmail()) + " gửi bạn vé workshop "
                + ticket.getPackageNameSnapshot();
    }

    private static String recipientBody(BookingGroup group, TicketBooking ticket, String schedule) {
        return "Xin chào,\n\n"
                + EmailMasking.mask(group.getContactEmail()) + " đã gửi bạn một vé workshop tại MLAND.\n\n"
                + "Mã vé: " + ticket.getTicketCode() + " · Gói: " + ticket.getPackageNameSnapshot()
                + " · Lịch: " + schedule + "\n\n"
                + "Xuất trình QR dưới đây khi check-in. Muốn đổi lịch hoặc hủy vé, vui lòng liên hệ người đã gửi vé "
                + "hoặc đến quầy MLAND.";
    }

    private static String revokedSubject(TicketBooking ticket) {
        return "MLAND – Vé " + ticket.getTicketCode() + " không còn dùng được với email này";
    }

    private static String revokedBody(TicketBooking ticket, String schedule) {
        return "Vé " + ticket.getTicketCode() + " (" + ticket.getPackageNameSnapshot() + ", " + schedule
                + ") đã được người mua chuyển cho người khác. Mã QR cũ đã hết hiệu lực. Nếu bạn nghĩ đây là nhầm lẫn, "
                + "vui lòng liên hệ người mua hoặc MLAND.";
    }

    /** FR-041f: the "old QR void" notice, worded for a revoke (the ticket went back to the buyer, not to someone else). */
    private static String revokedByBuyerBody(TicketBooking ticket, String schedule) {
        return "Vé " + ticket.getTicketCode() + " (" + ticket.getPackageNameSnapshot() + ", " + schedule
                + ") đã được người mua thu hồi. Mã QR cũ đã hết hiệu lực. Nếu bạn nghĩ đây là nhầm lẫn, "
                + "vui lòng liên hệ người mua hoặc MLAND.";
    }

    private static List<String> artifacts(TicketBooking ticket) {
        return List.of("Mã vé: " + ticket.getTicketCode(), "QR: " + ticket.getQrReference());
    }
}
