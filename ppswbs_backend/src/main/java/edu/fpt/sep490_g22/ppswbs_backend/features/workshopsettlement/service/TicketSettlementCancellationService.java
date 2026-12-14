package edu.fpt.sep490_g22.ppswbs_backend.features.workshopsettlement.service;

import edu.fpt.sep490_g22.ppswbs_backend.features.accountmanagement.facade.ActorRole;
import edu.fpt.sep490_g22.ppswbs_backend.features.accountmanagement.facade.CurrentAccountActor;
import edu.fpt.sep490_g22.ppswbs_backend.features.loyaltypromotion.facade.AuthoritativeOutcome;
import edu.fpt.sep490_g22.ppswbs_backend.features.loyaltypromotion.facade.BenefitResult;
import edu.fpt.sep490_g22.ppswbs_backend.features.loyaltypromotion.facade.ComponentState;
import edu.fpt.sep490_g22.ppswbs_backend.features.loyaltypromotion.facade.LoyaltyFacade;
import edu.fpt.sep490_g22.ppswbs_backend.features.loyaltypromotion.facade.OutcomeKind;
import edu.fpt.sep490_g22.ppswbs_backend.features.loyaltypromotion.facade.SourceKind;
import edu.fpt.sep490_g22.ppswbs_backend.features.workshopbooking.facade.BookingOutcomeStatus;
import edu.fpt.sep490_g22.ppswbs_backend.features.workshopbooking.facade.BookingServiceOutcome;
import edu.fpt.sep490_g22.ppswbs_backend.features.workshopbooking.facade.ConsumeBuyerProofCommand;
import edu.fpt.sep490_g22.ppswbs_backend.features.workshopbooking.facade.ConsumeBuyerProofResult;
import edu.fpt.sep490_g22.ppswbs_backend.features.workshopbooking.facade.TicketFolioContext;
import edu.fpt.sep490_g22.ppswbs_backend.features.workshopoperations.facade.OutcomeStatus;
import edu.fpt.sep490_g22.ppswbs_backend.features.workshopoperations.facade.TicketCancellationOutcome;
import edu.fpt.sep490_g22.ppswbs_backend.features.workshopsettlement.dao.SettlementBusinessAuditRepository;
import edu.fpt.sep490_g22.ppswbs_backend.features.workshopsettlement.dao.SettlementFinalBillRepository;
import edu.fpt.sep490_g22.ppswbs_backend.features.workshopsettlement.dao.SettlementTicketCancellationRepository;
import edu.fpt.sep490_g22.ppswbs_backend.features.workshopsettlement.dto.TicketCancellationDtos.*;
import edu.fpt.sep490_g22.ppswbs_backend.features.workshopsettlement.dto.TicketRemedyDtos.VoucherRestorationDto;
import edu.fpt.sep490_g22.ppswbs_backend.features.workshopsettlement.entity.SettlementBusinessAudit;
import edu.fpt.sep490_g22.ppswbs_backend.features.workshopsettlement.entity.SettlementFinalBill;
import edu.fpt.sep490_g22.ppswbs_backend.features.workshopsettlement.entity.SettlementFinalBillLifecycleStatus;
import edu.fpt.sep490_g22.ppswbs_backend.features.workshopsettlement.entity.SettlementTicketCancellation;
import edu.fpt.sep490_g22.ppswbs_backend.features.workshopsettlement.facade.WorkshopBookingSettlementAdapter;
import edu.fpt.sep490_g22.ppswbs_backend.features.workshopsettlement.facade.WorkshopOperationsSettlementAdapter;
import lombok.RequiredArgsConstructor;
import lombok.extern.slf4j.Slf4j;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.transaction.support.TransactionSynchronization;
import org.springframework.transaction.support.TransactionSynchronizationManager;

import java.nio.charset.StandardCharsets;
import java.security.MessageDigest;
import java.time.Instant;
import java.time.temporal.ChronoUnit;
import java.util.*;

/**
 * 003.3 T099: Per-ticket customer cancellation service (FR-041, FR-042).
 * Handles single ticket and group-level (all-or-none) cancellations in one shared transaction.
 */
@Service
@RequiredArgsConstructor
@Slf4j
public class TicketSettlementCancellationService {

    private final SettlementTicketCancellationRepository cancellationRepository;
    private final SettlementFinalBillRepository bills;
    private final SettlementBusinessAuditRepository audits;
    private final WorkshopBookingSettlementAdapter booking;
    private final WorkshopOperationsSettlementAdapter operations;
    private final LoyaltyFacade loyalty;
    private final SettlementIdempotencyService idempotency;
    private final WorkshopSettlementAuthorizationService authorization;
    private final SettlementCustomerNotifier notifier;

    /**
     * FR-042c (2026-11-30): per ticket, the 24-hour outcome and points a cancellation would give now. Reads only and
     * spends no buyer proof. Member: own groups; Staff: in-scope locations; Manager: any; Guest: refused.
     */
    @Transactional(readOnly = true)
    public CancellationPreviewListDto previewCancellations(List<String> ticketCodes, CurrentAccountActor actor) {
        List<String> codes = ticketCodes == null ? List.of()
                : ticketCodes.stream().filter(Objects::nonNull).map(String::trim).filter(c -> !c.isEmpty()).toList();
        if (codes.isEmpty() || codes.size() > 200) {
            throw new WorkshopSettlementValidationException("TICKET_CODES_REQUIRED");
        }
        if (actor == null) {
            throw new WorkshopSettlementAuthorizationException("ACCOUNT_REQUIRED");
        }
        if (actor.role() != ActorRole.MEMBER && actor.role() != ActorRole.STAFF && actor.role() != ActorRole.MANAGER) {
            throw new WorkshopSettlementAuthorizationException("STAFF_OR_MANAGER_REQUIRED");
        }
        Instant now = Instant.now();
        List<CancellationPreviewDto> previews = new ArrayList<>();
        for (String code : codes) {
            TicketFolioContext ctx = booking.getTicketFolioContext(code)
                    .orElseThrow(() -> new WorkshopSettlementNotFoundException("TICKET_NOT_FOUND"));
            if (actor.role() == ActorRole.MEMBER) {
                if (ctx.buyerMemberAccountId() == null || !ctx.buyerMemberAccountId().equals(actor.accountId())) {
                    throw new WorkshopSettlementAuthorizationException("NOT_GROUP_OWNER");
                }
            } else {
                authorization.requireManagerOrStaff(actor, ctx.locationReference());
            }
            String refusal = null;
            if (cancellationRepository.existsByTicketCode(code)) {
                refusal = "TICKET_ALREADY_CANCELLED";
            } else if (ctx.firstSessionStart() != null && !now.isBefore(ctx.firstSessionStart())) {
                refusal = "SESSION_ALREADY_STARTED";
            } else {
                SettlementFinalBill bill = bills.findByBookingReference(code).orElse(null);
                if (bill == null || !(SettlementFinalBillLifecycleStatus.OPEN.name().equals(bill.getLifecycleStatus())
                        || SettlementFinalBillLifecycleStatus.FINALIZED.name().equals(bill.getLifecycleStatus()))) {
                    refusal = "FINAL_BILL_NOT_OPEN";
                }
            }
            boolean valid = isValidCancellation(ctx.firstSessionStart(), now);
            long used = Math.max(0L, ctx.pointsUsed());
            long returned = valid ? used : 0L;
            previews.add(new CancellationPreviewDto(code, ctx.firstSessionStart(), refusal == null, refusal,
                    valid ? "VALID_CANCELLATION" : "LATE_CANCELLATION", used, returned, used - returned));
        }
        return new CancellationPreviewListDto(previews);
    }

    /**
     * Runs the action once the current transaction has committed (at once when none is active, as in unit tests). The
     * action must open its own transaction (REQUIRES_NEW): after commit the finished transaction is still bound to the
     * thread, and plain transactional code would join it and its writes would be lost.
     */
    private static void runAfterCommit(Runnable action) {
        if (TransactionSynchronizationManager.isSynchronizationActive()) {
            TransactionSynchronizationManager.registerSynchronization(new TransactionSynchronization() {
                @Override
                public void afterCommit() {
                    action.run();
                }
            });
        } else {
            action.run();
        }
    }

    /** FR-042: at least 24 hours before the first session is a valid cancellation. */
    private static boolean isValidCancellation(Instant firstSessionStart, Instant now) {
        return firstSessionStart == null || !now.isAfter(firstSessionStart.minus(24, ChronoUnit.HOURS));
    }

    @Transactional
    public TicketCancellationDto cancelTicket(String ticketCode, CancellationRequestDto request,
                                            String idempotencyKey, String correlationId,
                                            CurrentAccountActor actor) {
        if (ticketCode == null || ticketCode.isBlank()) {
            throw new WorkshopSettlementNotFoundException("TICKET_NOT_FOUND");
        }
        TicketFolioContext context = booking.getTicketFolioContext(ticketCode.trim())
                .orElseThrow(() -> new WorkshopSettlementNotFoundException("TICKET_NOT_FOUND"));

        GroupCancellationRequestDto groupRequest = new GroupCancellationRequestDto(
                request.reason(),
                request.buyerVerificationReference(),
                List.of(ticketCode.trim())
        );

        GroupCancellationResponseDto response = cancelGroupInternal(
                context.groupCode(),
                groupRequest,
                idempotencyKey,
                correlationId,
                actor,
                true
        );

        return response.tickets().getFirst();
    }

    @Transactional
    public GroupCancellationResponseDto cancelGroup(String groupCode, GroupCancellationRequestDto request,
                                                    String idempotencyKey, String correlationId,
                                                    CurrentAccountActor actor) {
        return cancelGroupInternal(groupCode, request, idempotencyKey, correlationId, actor, false);
    }

    private GroupCancellationResponseDto cancelGroupInternal(String groupCode,
                                                             GroupCancellationRequestDto request,
                                                             String idempotencyKey,
                                                             String correlationId,
                                                             CurrentAccountActor actor,
                                                             boolean isSingleTicketRoute) {
        requireIdempotencyKey(idempotencyKey);
        String group = groupCode != null ? groupCode.trim() : "";
        List<String> ticketCodes = request.ticketCodes() == null ? List.of() : request.ticketCodes().stream().map(String::trim).toList();

        if (ticketCodes.isEmpty()) {
            throw new WorkshopSettlementValidationException("TICKET_CODES_REQUIRED");
        }
        if (Set.copyOf(ticketCodes).size() != ticketCodes.size()) {
            throw new WorkshopSettlementValidationException("DUPLICATE_TICKET_CODES");
        }

        String opRef = OperationReferences.of("CANCEL-", idempotencyKey.trim());
        String fingerprint = digest(group + "|" + String.join(",", ticketCodes) + "|"
                + request.reason().trim() + "|" + (request.buyerVerificationReference() == null ? "" : request.buyerVerificationReference().trim()));

        // Check idempotent replay
        Optional<String> priorGroupRef = idempotency.findOutcomeReference(opRef, fingerprint);
        if (priorGroupRef.isPresent()) {
            List<SettlementTicketCancellation> stored = cancellationRepository.findByGroupRequestReferenceOrderByTicketCodeAsc(priorGroupRef.get());
            if (!stored.isEmpty()) {
                // The reason is not stored per ticket, so a replay reads it again from the group's benefit.
                boolean expired = voucherExpiredUnrestored(findBenefitResultSafe(stored.getFirst().getGroupCode()));
                List<TicketCancellationDto> dtoList = stored.stream()
                        .map(c -> new TicketCancellationDto(c.getTicketCode(), c.getBenefitOutcome(), c.getPointsReturned(),
                                voucherRestoration(c.isVoucherRestored(),
                                        expired && "VALID_CANCELLATION".equals(c.getBenefitOutcome()))))
                        .toList();
                return new GroupCancellationResponseDto(stored.getFirst().getGroupCode(), dtoList);
            }
        }

        Instant now = Instant.now().truncatedTo(ChronoUnit.MICROS);
        String correlation = correlationId == null || correlationId.isBlank() || correlationId.trim().length() > 64
                ? UUID.randomUUID().toString() : correlationId.trim();

        // 1. Validation phase (all or none)
        List<String> failingTickets = new ArrayList<>();
        Map<String, TicketFolioContext> contextMap = new LinkedHashMap<>();

        for (String ticketCode : ticketCodes) {
            Optional<TicketFolioContext> optContext = booking.getTicketFolioContext(ticketCode);
            if (optContext.isEmpty()) {
                if (isSingleTicketRoute) {
                    throw new WorkshopSettlementNotFoundException("TICKET_NOT_FOUND");
                }
                failingTickets.add(ticketCode);
                continue;
            }
            TicketFolioContext ctx = optContext.get();
            if (!group.equals(ctx.groupCode())) {
                failingTickets.add(ticketCode);
                continue;
            }
            if (cancellationRepository.existsByTicketCode(ticketCode)) {
                if (isSingleTicketRoute) {
                    throw new WorkshopSettlementConflictException("TICKET_ALREADY_CANCELLED");
                }
                failingTickets.add(ticketCode);
                continue;
            }
            SettlementFinalBill bill = bills.findByBookingReference(ticketCode).orElse(null);
            // FR-041, T157: a paid-up (FINALIZED) ticket may still be cancelled before its session; its folio stays.
            if (bill == null || !(SettlementFinalBillLifecycleStatus.OPEN.name().equals(bill.getLifecycleStatus())
                    || SettlementFinalBillLifecycleStatus.FINALIZED.name().equals(bill.getLifecycleStatus()))) {
                if (isSingleTicketRoute) {
                    throw new WorkshopSettlementConflictException("FINAL_BILL_NOT_OPEN");
                }
                failingTickets.add(ticketCode);
                continue;
            }
            if (ctx.firstSessionStart() != null && !now.isBefore(ctx.firstSessionStart())) {
                if (isSingleTicketRoute) {
                    throw new WorkshopSettlementConflictException("SESSION_ALREADY_STARTED");
                }
                failingTickets.add(ticketCode);
                continue;
            }
            contextMap.put(ticketCode, ctx);
        }

        if (!failingTickets.isEmpty()) {
            throw new GroupCancellationConflictException(failingTickets);
        }

        // 2. Buyer proof authorization check
        TicketFolioContext sampleContext = contextMap.values().iterator().next();
        Long buyerMemberAccountId = sampleContext.buyerMemberAccountId();

        Long requesterAccountId = null;
        String requesterRole;
        String channel;
        String buyerProof;

        // Only an anonymous caller is a Guest: Admin and Carrier have no authority over buyer operations (003.1).
        if (actor != null && actor.role() != ActorRole.MEMBER && actor.role() != ActorRole.STAFF
                && actor.role() != ActorRole.MANAGER) {
            throw new WorkshopSettlementAuthorizationException("STAFF_OR_MANAGER_REQUIRED");
        }
        if (actor != null && actor.role() == ActorRole.MEMBER) {
            // Member must be the buyer who owns the group
            if (buyerMemberAccountId == null || !buyerMemberAccountId.equals(actor.accountId())) {
                throw new WorkshopSettlementAuthorizationException("NOT_GROUP_OWNER");
            }
            requesterAccountId = actor.accountId();
            requesterRole = "MEMBER";
            channel = "ONLINE";
            buyerProof = "MEMBER_OWNER";
        } else if (actor != null && (actor.role() == ActorRole.STAFF || actor.role() == ActorRole.MANAGER)) {
            // Staff at counter acting on buyer's behalf; T116, FR-002/FR-051: active account and, for Staff,
            // every cancelled ticket's location in scope (Manager is global).
            for (TicketFolioContext ticketContext : contextMap.values()) {
                authorization.requireManagerOrStaff(actor, ticketContext.locationReference());
            }
            if (request.buyerVerificationReference() == null || request.buyerVerificationReference().isBlank()) {
                throw new WorkshopSettlementAuthorizationException("BUYER_VERIFICATION_REQUIRED");
            }
            requesterAccountId = actor.accountId();
            requesterRole = actor.role().name();
            channel = "STAFF";
            buyerProof = request.buyerVerificationReference().trim();
        } else {
            // Guest buyer
            if (request.buyerVerificationReference() == null || request.buyerVerificationReference().isBlank()) {
                throw new WorkshopSettlementAuthorizationException("BUYER_VERIFICATION_REQUIRED");
            }
            requesterRole = "GUEST";
            channel = "ONLINE";
            buyerProof = request.buyerVerificationReference().trim();
        }

        // 3. Consume buyer proof via 003.1 Facade (MANDATORY transaction)
        Long authMemberId = "MEMBER".equals(requesterRole) ? requesterAccountId : null;
        String authRef = "MEMBER".equals(requesterRole) ? null : buyerProof;

        ConsumeBuyerProofResult proofResult = booking.consumeBuyerProof(
                new ConsumeBuyerProofCommand(group, authMemberId, authRef)
        );
        if (!proofResult.isAccepted()) {
            if (ConsumeBuyerProofResult.CODE_EXPIRED.equals(proofResult.errorCode())) {
                throw new WorkshopSettlementConflictException("BUYER_VERIFICATION_EXPIRED");
            } else if (ConsumeBuyerProofResult.CODE_FAILED.equals(proofResult.errorCode())) {
                throw new WorkshopSettlementAuthorizationException("BUYER_VERIFICATION_FAILED");
            } else {
                throw new WorkshopSettlementAuthorizationException("BUYER_VERIFICATION_REQUIRED");
            }
        }

        // 4. Execution phase: cancel each ticket
        final Long effectiveRequesterAccountId = requesterAccountId;
        final String effectiveActorRef = requesterAccountId != null ? "account:" + requesterAccountId : "GUEST";
        String groupRequestReference = "GCAN-" + UUID.randomUUID().toString();
        List<TicketCancellationDto> resultDtos = new ArrayList<>();

        var loyaltySource = booking.groupLoyaltyOutcomeSource(group);
        boolean hasLoyalty = loyaltySource != null && loyaltySource.memberOrigin() && loyaltySource.snapshotRef() != null;

        for (String ticketCode : ticketCodes) {
            TicketFolioContext ctx = contextMap.get(ticketCode);
            String cancellationReference = "TCAN-" + UUID.randomUUID().toString();

            // 4a. 003.2 Operations capacity release
            if (ctx.operationsTicketReference() != null && !ctx.operationsTicketReference().isBlank()) {
                String opsOpRef = OperationReferences.of("CANCEL-" + ticketCode + "-", idempotencyKey.trim());
                TicketCancellationOutcome opsOutcome = operations.cancelTicket(
                        UUID.fromString(ctx.operationsTicketReference()),
                        cancellationReference,
                        opsOpRef,
                        correlation
                );
                if (opsOutcome.status() != OutcomeStatus.ACCEPTED) {
                    throw new WorkshopSettlementConflictException("TICKET_CANCELLATION_REJECTED");
                }
            }

            // 4b. 24-hour evaluation (FR-042)
            boolean isValid = isValidCancellation(ctx.firstSessionStart(), now);
            String benefitOutcome = isValid ? "VALID_CANCELLATION" : "LATE_CANCELLATION";
            long pointsReturned = isValid ? ctx.pointsUsed() : 0L;

            // 4c. Loyalty benefits
            boolean voucherRestoredOnTicket = false;
            boolean voucherExpired = false;
            if (hasLoyalty) {
                var beforeResult = findBenefitResultSafe(group);
                boolean voucherAlreadyRestored = beforeResult != null
                        && (beforeResult.voucherState() == ComponentState.RESTORED
                            || beforeResult.voucherState() == ComponentState.RELEASED);

                AuthoritativeOutcome authOutcome;
                BenefitResult afterResult;
                String partRef = ctx.partRef() != null ? ctx.partRef() : ticketCode;

                if (isValid) {
                    authOutcome = new AuthoritativeOutcome(
                            SourceKind.WORKSHOP,
                            group,
                            "workshopsettlement",
                            "valid-cancel-" + ticketCode,
                            loyaltySource.nextOutcomeVersion(),
                            OutcomeKind.WORKSHOP_TICKET_VALID_CANCELLATION,
                            now,
                            loyaltySource.originalDeadline(),
                            loyaltySource.snapshotRef(),
                            true,
                            "cancellation:" + ticketCode,
                            partRef
                    );
                    afterResult = loyalty.restoreCancelledWorkshopBenefits(authOutcome);
                } else {
                    authOutcome = new AuthoritativeOutcome(
                            SourceKind.WORKSHOP,
                            group,
                            "workshopsettlement",
                            "late-cancel-" + ticketCode,
                            loyaltySource.nextOutcomeVersion(),
                            OutcomeKind.WORKSHOP_TICKET_NO_SHOW_FINAL,
                            now,
                            loyaltySource.originalDeadline(),
                            loyaltySource.snapshotRef(),
                            true,
                            "cancellation:" + ticketCode,
                            partRef
                    );
                    afterResult = loyalty.finishIneligibleEarn(authOutcome);
                }

                if (afterResult != null && !voucherAlreadyRestored) {
                    voucherRestoredOnTicket = afterResult.voucherState() == ComponentState.RESTORED
                            || afterResult.voucherState() == ComponentState.RELEASED;
                }
                voucherExpired = isValid && voucherExpiredUnrestored(afterResult);
            }

            // 4d. Close ticket folio without debt (FR-041)
            bills.findByBookingReferenceForUpdate(ticketCode).ifPresent(bill -> {
                // A customer cancellation closes an OPEN folio and leaves a FINALIZED one unchanged (FR-043, T157).
                if (!SettlementFinalBillLifecycleStatus.OPEN.name().equals(bill.getLifecycleStatus())) {
                    return;
                }
                bill.setLifecycleStatus(SettlementFinalBillLifecycleStatus.CLOSED.name());
                bills.save(bill);
                audits.save(SettlementBusinessAudit.builder()
                        .auditReference("SETTLE-AUDIT-" + UUID.randomUUID())
                        .aggregateType("SETTLEMENT_FINAL_BILL")
                        .aggregateReference(bill.getBillReference())
                        .actionCode("TICKET_FOLIO_CLOSED_CUSTOMER_CANCELLATION")
                        .actorReference(effectiveActorRef)
                        .correlationReference(correlation)
                        .createdAt(now)
                        .build());
            });

            // 4e. Persist ticket cancellation record
            cancellationRepository.save(SettlementTicketCancellation.builder()
                    .cancellationReference(cancellationReference)
                    .groupRequestReference(groupRequestReference)
                    .ticketCode(ticketCode)
                    .groupCode(group)
                    .requesterAccountId(effectiveRequesterAccountId)
                    .requesterRole(requesterRole)
                    .channel(channel)
                    .buyerProof(buyerProof)
                    .reason(request.reason().trim())
                    .requestedAt(now)
                    .firstSessionStart(ctx.firstSessionStart() != null ? ctx.firstSessionStart() : now)
                    .benefitOutcome(benefitOutcome)
                    .pointsReturned(pointsReturned)
                    .voucherRestored(voucherRestoredOnTicket)
                    .createdAt(now)
                    .build());

            // 4f. Tell Booking the ticket is cancelled so lookups stop offering it (FR-050; replay-safe, ticket only).
            // A failure here must not undo the cancellation itself; the ledger above is the source of truth.
            // It runs AFTER this transaction commits. Booking records the outcome in its own REQUIRES_NEW transaction, and
            // for the last live ticket of a group it also updates the group row; a buyer proof consumed earlier in this
            // transaction holds that row locked (FOR UPDATE), so run inside it the update waits for this very transaction
            // until the lock times out (50 s), then the ticket stays CONFIRMED although the cancellation succeeded.
            final String cancelledTicketCode = ticketCode;
            final String cancelledReference = cancellationReference;
            runAfterCommit(() -> {
                try {
                    var outcome = booking.recordBookingServiceOutcome(cancelledTicketCode, BookingServiceOutcome.CANCELLED,
                            cancelledReference, "CUST-CANCEL-OUTCOME-" + cancelledReference, correlation);
                    // A refusal is not an exception: Booking answers REJECTED and leaves the ticket as it was, so a ticket
                    // that is cancelled here would keep showing as CONFIRMED. Say so loudly instead of dropping the answer.
                    if (outcome == null || outcome.status() != BookingOutcomeStatus.ACCEPTED) {
                        log.error("Booking did not mark the ticket CANCELLED; ticket={} cancellation={} correlation={} reason={}",
                                cancelledTicketCode, cancelledReference, correlation, outcome == null ? "NO_ANSWER" : outcome.reason());
                    }
                } catch (RuntimeException ex) {
                    // The full exception is kept: it is the only trace of why a cancelled ticket stays CONFIRMED.
                    log.error("Failed to notify booking of CANCELLED outcome; ticket={} cancellation={} correlation={}",
                            cancelledTicketCode, cancelledReference, correlation, ex);
                }
            });

            // 4g. FR-042a (2026-11-30): email the buyer and the ticket recipient; sent after commit, never undoes it.
            try {
                notifier.notifyTicketCancelled(ticketCode, cancellationReference, ctx.firstSessionStart(),
                        isValid, Math.max(0L, ctx.pointsUsed()), pointsReturned, correlation);
            } catch (RuntimeException ex) {
                log.warn("Ticket cancellation email skipped; ticket={} cancellation={} ({})",
                        ticketCode, cancellationReference, ex.getClass().getSimpleName());
            }

            resultDtos.add(new TicketCancellationDto(ticketCode, benefitOutcome, pointsReturned,
                    voucherRestoration(voucherRestoredOnTicket, voucherExpired)));
        }

        // 5. Complete idempotency claim
        idempotency.execute(opRef, fingerprint, () -> groupRequestReference);

        log.info("Cancelled {} tickets for group {} (groupRequestReference={})",
                resultDtos.size(), group, groupRequestReference);

        return new GroupCancellationResponseDto(group, resultDtos);
    }

    /**
     * FR-042: every ticket of the group ended by valid or Mland cancellation, yet the used voucher stayed used. The
     * voucher module withholds it then for one reason only: it is no longer valid.
     */
    private static boolean voucherExpiredUnrestored(BenefitResult result) {
        return result != null && result.voucherState() == ComponentState.CONSUMED && !result.parts().isEmpty()
                && result.parts().stream().allMatch(part -> "VALID_CANCELLATION".equals(part.closure())
                        || "MLAND_CANCELLATION".equals(part.closure()));
    }

    private static VoucherRestorationDto voucherRestoration(boolean restored, boolean expired) {
        return new VoucherRestorationDto(restored, !restored && expired ? "EXPIRED" : null);
    }

    private BenefitResult findBenefitResultSafe(String groupCode) {
        try {
            return loyalty.findBenefitResult(SourceKind.WORKSHOP, groupCode);
        } catch (Exception ex) {
            return null;
        }
    }

    private void requireIdempotencyKey(String key) {
        if (key == null || key.trim().length() < 16 || key.trim().length() > 128) {
            throw new WorkshopSettlementValidationException("IDEMPOTENCY_KEY_REQUIRED");
        }
    }

    private static String digest(String value) {
        try {
            return HexFormat.of().formatHex(MessageDigest.getInstance("SHA-256")
                    .digest(value.getBytes(StandardCharsets.UTF_8)));
        } catch (Exception e) {
            throw new IllegalStateException("SHA-256 unavailable", e);
        }
    }
}
