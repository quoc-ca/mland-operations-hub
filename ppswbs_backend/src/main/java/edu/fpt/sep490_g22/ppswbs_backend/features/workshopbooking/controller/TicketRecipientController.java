package edu.fpt.sep490_g22.ppswbs_backend.features.workshopbooking.controller;

import com.fasterxml.jackson.core.JsonProcessingException;
import com.fasterxml.jackson.databind.ObjectMapper;
import edu.fpt.sep490_g22.ppswbs_backend.features.workshopbooking.dto.BuyerVerificationDtos.BuyerVerificationChallenge;
import edu.fpt.sep490_g22.ppswbs_backend.features.workshopbooking.dto.BuyerVerificationDtos.BuyerVerificationConfirmation;
import edu.fpt.sep490_g22.ppswbs_backend.features.workshopbooking.dto.BuyerVerificationDtos.BuyerVerificationRequest;
import edu.fpt.sep490_g22.ppswbs_backend.features.workshopbooking.dto.BuyerVerificationDtos.BuyerVerificationResult;
import edu.fpt.sep490_g22.ppswbs_backend.features.workshopbooking.dto.RecipientCheckRequest;
import edu.fpt.sep490_g22.ppswbs_backend.features.workshopbooking.dto.RecipientCheckResult;
import edu.fpt.sep490_g22.ppswbs_backend.features.workshopbooking.dto.RecipientCommandRequest;
import edu.fpt.sep490_g22.ppswbs_backend.features.workshopbooking.dto.TicketRecipientRequest;
import jakarta.servlet.http.HttpServletRequest;
import edu.fpt.sep490_g22.ppswbs_backend.features.workshopbooking.dto.TicketRecipientResponse;
import edu.fpt.sep490_g22.ppswbs_backend.features.workshopbooking.service.*;
import jakarta.validation.Valid;
import lombok.RequiredArgsConstructor;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.*;

import java.util.Locale;
import java.util.UUID;

/** Buyer verification and ticket recipient routes (003.1 FR-041 / T095, decision 2026-11-13). */
@RestController
@RequestMapping("/api/v1")
@RequiredArgsConstructor
public class TicketRecipientController {

    private static final String COMMAND_ACTION = "CHANGE_TICKET_RECIPIENT";
    private static final String RESEND_ACTION = "RESEND_TICKET_RECIPIENT";
    private static final String REVOKE_ACTION = "REVOKE_TICKET_RECIPIENT";

    private final BuyerVerificationService buyerVerification;
    private final BuyerVerificationAccessService internalAccess;
    private final TicketRecipientService recipients;
    private final BookingIdempotencyService idempotency;
    private final ObjectMapper mapper;

    @PostMapping("/workshop-booking-groups/{groupCode}/buyer-verifications")
    public ResponseEntity<BuyerVerificationChallenge> requestVerification(
            @PathVariable String groupCode,
            @RequestHeader(value = "X-Correlation-Id", required = false) String correlationId,
            @RequestHeader(value = "Authorization", required = false) String authorization,
            @Valid @RequestBody BuyerVerificationRequest request) {
        BuyerVerificationService.Challenge challenge;
        if (authorization != null && !authorization.isBlank()) {
            // Staff or Manager (FR-048, T148): authority comes from the bearer, so no contact value is sent.
            if (hasText(request.contactEmail()) || hasText(request.contactPhone())) {
                throw new BookingValidationException("A Staff or Manager caller sends no contact value");
            }
            String correlation = correlation(correlationId);
            internalAccess.requireInternalAuthority(authorization, groupCode, correlation);
            challenge = buyerVerification.requestChallengeForStaff(groupCode.trim(), correlation);
        } else {
            challenge = buyerVerification.requestChallenge(groupCode,
                    request.contactEmail(), request.contactPhone(), correlation(correlationId));
        }
        return ResponseEntity.status(HttpStatus.ACCEPTED)
                .body(new BuyerVerificationChallenge(challenge.verificationId(), challenge.expiresAt(), challenge.maskedEmail()));
    }

    @PostMapping("/workshop-booking-groups/{groupCode}/buyer-verifications/{verificationId}/confirmations")
    public ResponseEntity<BuyerVerificationResult> confirmVerification(
            @PathVariable String groupCode,
            @PathVariable String verificationId,
            @RequestHeader(value = "X-Correlation-Id", required = false) String correlationId,
            @RequestHeader(value = "Authorization", required = false) String authorization,
            @Valid @RequestBody BuyerVerificationConfirmation request) {
        if (authorization != null && !authorization.isBlank()) {
            internalAccess.requireInternalAuthority(authorization, groupCode, correlation(correlationId));
        }
        BuyerVerificationService.ConfirmResult result = buyerVerification.confirm(groupCode, verificationId, request.otp());
        if (result.errorCode() != null) {
            HttpStatus status = "BUYER_VERIFICATION_FAILED".equals(result.errorCode())
                    ? HttpStatus.BAD_REQUEST : HttpStatus.CONFLICT;
            throw new WorkshopBookingProblemException(status, result.errorCode(), "Buyer verification was not accepted")
                    .withRemainingAttempts(result.remainingAttempts());
        }
        return ResponseEntity.ok(new BuyerVerificationResult(result.reference().buyerVerificationReference(),
                result.reference().expiresAt()));
    }

    @PutMapping("/workshop-tickets/{ticketCode}/recipient")
    public ResponseEntity<TicketRecipientResponse> changeRecipient(
            @PathVariable String ticketCode,
            @RequestHeader("Idempotency-Key") String idempotencyKey,
            @RequestHeader(value = "X-Correlation-Id", required = false) String correlationId,
            @RequestHeader(value = "Authorization", required = false) String authorization,
            @Valid @RequestBody TicketRecipientRequest request) {
        idempotencyKey = requireIdempotencyKey(idempotencyKey);
        String correlation = correlation(correlationId);
        // Authenticate any bearer before a cached response may be returned.
        TicketRecipientService.Actor actor = recipients.resolveActor(authorization);
        String semantic = ticketCode + "|" + request.recipientEmail().trim().toLowerCase(Locale.ROOT) + "|"
                + (request.buyerVerificationReference() == null ? "" : request.buyerVerificationReference()) + "|"
                + (request.reason() == null ? "" : request.reason().trim()) + "|"
                + (actor.anonymous() ? "anonymous" : actor.account().accountId());
        BookingIdempotencyClaim claim = idempotency.acquireClaim(idempotencyKey, COMMAND_ACTION, semantic, correlation);
        if (claim.cachedOutcome()) {
            return replay(claim);
        }
        return ResponseEntity.ok(recipients.change(ticketCode, request.recipientEmail(),
                request.buyerVerificationReference(), request.reason(), actor, idempotencyKey, correlation, claim));
    }

    /** FR-041d: read only, lookup proof, Guest lookup rate limit; no Idempotency-Key. */
    @PostMapping("/workshop-tickets/{ticketCode}/recipient/checks")
    public ResponseEntity<RecipientCheckResult> checkRecipient(
            @PathVariable String ticketCode,
            @RequestHeader(value = "X-Correlation-Id", required = false) String correlationId,
            @RequestHeader(value = "Authorization", required = false) String authorization,
            @Valid @RequestBody RecipientCheckRequest request,
            HttpServletRequest http) {
        TicketRecipientService.Actor actor = recipients.resolveActor(authorization);
        TicketRecipientService.RecipientMatch match = recipients.checkEmail(ticketCode, request.recipientEmail(),
                request.contactEmail(), request.contactPhone(), actor, http.getRemoteAddr(), correlation(correlationId));
        return ResponseEntity.ok().header("Cache-Control", "no-store").body(new RecipientCheckResult(match.name()));
    }

    /** FR-041e: the same QR again to the current recipient; 202. */
    @PostMapping("/workshop-tickets/{ticketCode}/recipient/resends")
    public ResponseEntity<TicketRecipientResponse> resendRecipient(
            @PathVariable String ticketCode,
            @RequestHeader("Idempotency-Key") String idempotencyKey,
            @RequestHeader(value = "X-Correlation-Id", required = false) String correlationId,
            @RequestHeader(value = "Authorization", required = false) String authorization,
            @Valid @RequestBody(required = false) RecipientCommandRequest request) {
        return command(RESEND_ACTION, ticketCode, idempotencyKey, correlationId, authorization, request,
                (actor, reference, reason, correlation, claim) -> recipients.resend(ticketCode, reference, reason,
                        actor, idempotencyKey, correlation, claim), HttpStatus.ACCEPTED);
    }

    /** FR-041f: revoke the recipient's QR and give the ticket back to the buyer; 200. */
    @PostMapping("/workshop-tickets/{ticketCode}/recipient/revocations")
    public ResponseEntity<TicketRecipientResponse> revokeRecipient(
            @PathVariable String ticketCode,
            @RequestHeader("Idempotency-Key") String idempotencyKey,
            @RequestHeader(value = "X-Correlation-Id", required = false) String correlationId,
            @RequestHeader(value = "Authorization", required = false) String authorization,
            @Valid @RequestBody(required = false) RecipientCommandRequest request) {
        return command(REVOKE_ACTION, ticketCode, idempotencyKey, correlationId, authorization, request,
                (actor, reference, reason, correlation, claim) -> recipients.revoke(ticketCode, reference, reason,
                        actor, idempotencyKey, correlation, claim), HttpStatus.OK);
    }

    @FunctionalInterface
    private interface RecipientCommand {
        TicketRecipientResponse run(TicketRecipientService.Actor actor, String reference, String reason,
                                    String correlation, BookingIdempotencyClaim claim);
    }

    /** Idempotency-Key as on PUT: same key and content replays the first outcome, other content 409. */
    private ResponseEntity<TicketRecipientResponse> command(String action, String ticketCode, String idempotencyKey,
                                                            String correlationId, String authorization,
                                                            RecipientCommandRequest request, RecipientCommand command,
                                                            HttpStatus success) {
        idempotencyKey = requireIdempotencyKey(idempotencyKey);
        String correlation = correlation(correlationId);
        TicketRecipientService.Actor actor = recipients.resolveActor(authorization);
        String reference = request == null ? null : request.buyerVerificationReference();
        String reason = request == null ? null : request.reason();
        String semantic = ticketCode + "|" + (reference == null ? "" : reference) + "|"
                + (reason == null ? "" : reason.trim()) + "|"
                + (actor.anonymous() ? "anonymous" : actor.account().accountId());
        BookingIdempotencyClaim claim = idempotency.acquireClaim(idempotencyKey, action, semantic, correlation);
        if (claim.cachedOutcome()) {
            return replay(claim);
        }
        return ResponseEntity.status(success).body(command.run(actor, reference, reason, correlation, claim));
    }

    private ResponseEntity<TicketRecipientResponse> replay(BookingIdempotencyClaim claim) {
        try {
            return ResponseEntity.status(claim.statusCode())
                    .body(mapper.readValue(claim.responsePayload(), TicketRecipientResponse.class));
        } catch (JsonProcessingException ex) {
            throw new IllegalStateException("The stored recipient response could not be read", ex);
        }
    }

    /** Validates the length of the trimmed key and returns it trimmed, as the settlement controllers do. */
    private static String requireIdempotencyKey(String idempotencyKey) {
        if (idempotencyKey == null || idempotencyKey.trim().length() < 16 || idempotencyKey.trim().length() > 128) {
            throw new BookingValidationException("Idempotency-Key must contain 16 to 128 characters");
        }
        return idempotencyKey.trim();
    }

    private static boolean hasText(String value) {
        return value != null && !value.isBlank();
    }

    private static String correlation(String correlationId) {
        return correlationId == null || correlationId.isBlank() ? UUID.randomUUID().toString() : correlationId.trim();
    }
}
