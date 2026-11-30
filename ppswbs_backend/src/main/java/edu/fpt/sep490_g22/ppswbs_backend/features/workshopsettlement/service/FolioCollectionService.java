package edu.fpt.sep490_g22.ppswbs_backend.features.workshopsettlement.service;

import edu.fpt.sep490_g22.ppswbs_backend.common.payment.PaymentGatewayCheckoutPort;
import edu.fpt.sep490_g22.ppswbs_backend.common.payment.PaymentOwnerRegistrationPort;
import edu.fpt.sep490_g22.ppswbs_backend.features.workshopsettlement.dao.SettlementBusinessAuditRepository;
import edu.fpt.sep490_g22.ppswbs_backend.features.workshopsettlement.dao.SettlementCashDayCloseRepository;
import edu.fpt.sep490_g22.ppswbs_backend.features.workshopsettlement.dao.SettlementFinalBillRepository;
import edu.fpt.sep490_g22.ppswbs_backend.features.workshopsettlement.dao.SettlementFolioCollectionRepository;
import edu.fpt.sep490_g22.ppswbs_backend.features.workshopsettlement.entity.*;
import lombok.RequiredArgsConstructor;
import lombok.extern.slf4j.Slf4j;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.time.Duration;
import java.time.Instant;
import java.time.LocalDate;
import java.time.ZoneId;
import java.time.format.DateTimeFormatter;
import java.util.List;
import java.util.UUID;

/**
 * Records and verifies the collections of one folio (003.3 T094, FR-031..FR-034).
 *
 * <p>Rules this service owns:
 * <ul>
 *   <li>a collection belongs to exactly one folio, which must be OPEN, and the folio row is locked while the
 *       balance is read and assigned, so the same balance is never assigned twice;</li>
 *   <li>only a CONFIRMED collection reduces the balance; a PENDING_VERIFICATION one reserves its part;</li>
 *   <li>cash is confirmed by the Staff who took it, recording what was handed over and returned, and only
 *       the applied amount reaches the folio; a direct transfer is confirmed only by a Manager who has seen
 *       the money in the shop account; VNPay is confirmed only from signed gateway evidence, never by a
 *       person, and never under 5,000 VND;</li>
 *   <li>the same bank transaction or cash receipt cannot be recorded twice;</li>
 *   <li>a pending VNPay part must be reconciled before another method is used for it; closing the QR is not
 *       proof of failure;</li>
 *   <li>money that arrives above the balance is kept in full and flagged as excess owed back, never waived,
 *       hidden, or allowed to finalize twice.</li>
 * </ul>
 *
 * <p>Confirming a collection that clears the balance finalizes the folio, which is how FR-035's
 * "Chờ xác minh thanh toán" resolves itself once the part is proven.
 */
@Service
@RequiredArgsConstructor
@Slf4j
public class FolioCollectionService {

    /** The VNPay floor of a single collection (FR-033). Cash and transfer have no floor of their own. */
    public static final long VNPAY_MINIMUM_VND = 5_000;
    /** Cash is collected in whole thousands of VND only (2026-12-01). */
    public static final long CASH_STEP_VND = 1_000;
    /** A folio VNPay checkout stops accepting payment 10 minutes after creation, as every final-payment attempt. */
    public static final Duration VNPAY_CHECKOUT_LIFETIME = Duration.ofMinutes(10);
    private static final ZoneId VIETNAM = ZoneId.of("Asia/Ho_Chi_Minh");
    private static final DateTimeFormatter PROVIDER_DATE = DateTimeFormatter.ofPattern("uuuuMMddHHmmss").withZone(VIETNAM);

    private final SettlementFinalBillRepository bills;
    private final SettlementFolioCollectionRepository collections;
    private final SettlementCashDayCloseRepository cashCloses;
    private final SettlementBusinessAuditRepository audits;
    private final FolioBalanceService balances;
    private final FolioFinalizationService finalization;
    /** Money owed back is opened as a bank refund at once (FR-038); a missing bean must fail at startup. */
    private final BankRefundService bankRefunds;
    private final PaymentOwnerRegistrationPort paymentOwners;
    private final PaymentGatewayCheckoutPort checkout;
    private final edu.fpt.sep490_g22.ppswbs_backend.features.workshopsettlement.facade.WorkshopBookingSettlementAdapter booking;
    private final MlandCancelledFolioCloser mlandFolioCloser;

    public record CollectionOutcome(String collectionReference, FolioCollectionMethod method, long amountVnd,
                                    long excessVnd, FolioCollectionStatus status, long balanceDue, long pendingVnd,
                                    String folioStatus) {
    }

    // ---- recording ----

    /** FR-031/FR-032: cash taken at the counter by Staff with collection authority, confirmed on the spot. */
    @Transactional
    public CollectionOutcome collectCash(String bookingReference, long amountVnd, long cashReceivedVnd,
                                         String receiptReference, String payerLabel, Long branchId,
                                         Long actorAccountId, String correlationReference) {
        // Decided 2026-12-01 (Hồ Hoàng Quốc): cash is taken in whole thousands of VND only; an odd part goes through VNPay.
        if (amountVnd > 0 && amountVnd % CASH_STEP_VND != 0) {
            throw new WorkshopSettlementValidationException("CASH_AMOUNT_NOT_ROUND");
        }
        if (cashReceivedVnd < amountVnd) {
            throw new WorkshopSettlementValidationException("CASH_RECEIVED_BELOW_APPLIED_AMOUNT");
        }
        if (branchId == null) {
            throw new WorkshopSettlementValidationException("CASH_NEEDS_A_BRANCH");
        }
        SettlementFinalBill folio = lockOpenFolio(bookingReference);
        // FR-043: a Mland-cancelled ticket is owed its money back, so no new cash is taken for it.
        if (mlandFolioCloser.isMlandCancelled(folio.getBookingReference())) {
            throw new WorkshopSettlementConflictException("TICKET_MLAND_CANCELLED");
        }
        requireNoPendingGatewayPart(folio);
        requireFreeAmount(folio, amountVnd, FolioCollectionMethod.CASH);
        requireNotRecordedTwice(FolioCollectionMethod.CASH, receiptReference);

        long excess = excessOver(folio, amountVnd);
        SettlementFolioCollection collection = collections.saveAndFlush(SettlementFolioCollection.builder()
                .collectionReference(reference())
                .billReference(folio.getBillReference())
                .bookingReference(folio.getBookingReference())
                .method(FolioCollectionMethod.CASH)
                .amountVnd(amountVnd)
                .cashReceivedVnd(cashReceivedVnd)
                .cashChangeVnd(cashReceivedVnd - amountVnd)
                .excessVnd(excess)
                .status(FolioCollectionStatus.CONFIRMED)
                .externalReference(blankToNull(receiptReference))
                .payerLabel(blankToNull(payerLabel))
                .branchId(branchId)
                .cashBusinessDay(cashBusinessDay(branchId))
                .recordedByAccountId(actorAccountId)
                .confirmedByAccountId(actorAccountId)
                .confirmedAt(Instant.now())
                .currencyCode("VND")
                .build());
        audit(folio, "FOLIO_CASH_COLLECTED", actorAccountId, collection, correlationReference);
        flagExcess(folio, collection, actorAccountId, correlationReference);
        return settle(folio, collection, correlationReference);
    }

    /**
     * FR-031: the customer transfers to the shop account and leaves the reference. Nothing is proven yet, so
     * the balance does not move and the product is not handed over.
     */
    @Transactional
    public CollectionOutcome recordBankTransfer(String bookingReference, long amountVnd,
                                                String customerTransactionReference, String payerLabel,
                                                Long actorAccountId, String correlationReference) {
        if (customerTransactionReference == null || customerTransactionReference.isBlank()) {
            throw new WorkshopSettlementValidationException("TRANSFER_REFERENCE_REQUIRED");
        }
        SettlementFinalBill folio = lockOpenFolio(bookingReference);
        requireNoPendingGatewayPart(folio);
        requireFreeAmount(folio, amountVnd, FolioCollectionMethod.BANK_TRANSFER);
        requireNotRecordedTwice(FolioCollectionMethod.BANK_TRANSFER, customerTransactionReference);

        SettlementFolioCollection collection = collections.saveAndFlush(SettlementFolioCollection.builder()
                .collectionReference(reference())
                .billReference(folio.getBillReference())
                .bookingReference(folio.getBookingReference())
                .method(FolioCollectionMethod.BANK_TRANSFER)
                .branchId(branchOf(folio))
                .amountVnd(amountVnd)
                .status(FolioCollectionStatus.PENDING_VERIFICATION)
                .externalReference(customerTransactionReference.trim())
                .payerLabel(blankToNull(payerLabel))
                .recordedByAccountId(actorAccountId)
                .currencyCode("VND")
                .build());
        audit(folio, "FOLIO_TRANSFER_RECORDED", actorAccountId, collection, correlationReference);
        return outcome(folio, collection);
    }

    /**
     * Reserves the part a VNPay attempt is about, so no other method may take it meanwhile (FR-034), and builds
     * its checkout (T108, FR-031, FR-049). The merchant reference is created here, never taken from the client,
     * and is the only key signed evidence can settle this part by. The checkout stops accepting payment
     * {@link #VNPAY_CHECKOUT_LIFETIME} after creation.
     */
    @Transactional
    public CollectionOutcome recordGatewayAttempt(String bookingReference, long amountVnd, String clientIp,
                                                  Long actorAccountId, String correlationReference) {
        if (amountVnd < VNPAY_MINIMUM_VND) {
            // FR-033: the screen must say so before collecting; the system never raises or waives an amount.
            throw new WorkshopSettlementValidationException("VNPAY_BELOW_MINIMUM");
        }
        SettlementFinalBill folio = lockOpenFolio(bookingReference);
        requireNoPendingGatewayPart(folio);
        requireFreeAmount(folio, amountVnd, FolioCollectionMethod.VNPAY);

        String merchantReference = merchantReference();
        Instant createdAt = Instant.now();
        Instant expiresAt = createdAt.plus(VNPAY_CHECKOUT_LIFETIME);
        String providerCreateDate = PROVIDER_DATE.format(createdAt);
        String paymentUrl = checkout.createFinalPaymentUrl(merchantReference, folio.getBookingReference(), amountVnd,
                createdAt, expiresAt, clientIp == null || clientIp.isBlank() ? "127.0.0.1" : clientIp.trim());

        SettlementFolioCollection collection = collections.saveAndFlush(SettlementFolioCollection.builder()
                .collectionReference(reference())
                .billReference(folio.getBillReference())
                .bookingReference(folio.getBookingReference())
                .method(FolioCollectionMethod.VNPAY)
                .branchId(branchOf(folio))
                .amountVnd(amountVnd)
                .status(FolioCollectionStatus.PENDING_VERIFICATION)
                .externalReference(merchantReference)
                .recordedByAccountId(actorAccountId)
                .currencyCode("VND")
                .paymentUrlSnapshot(paymentUrl)
                .paymentExpiresAt(expiresAt)
                .providerCreateDate(providerCreateDate)
                .build());
        paymentOwners.registerOwner(merchantReference, folio.getBookingReference(), "FINAL_PAYMENT",
                amountVnd, "VND", providerCreateDate);
        audit(folio, "FOLIO_GATEWAY_ATTEMPT_RECORDED", actorAccountId, collection, correlationReference);
        return outcome(folio, collection);
    }

    // ---- verifying ----

    /**
     * FR-032: a direct transfer becomes real money only when an actor who can see the shop account says so.
     * The caller has already checked that authority; remote confirmation is allowed.
     */
    @Transactional
    public CollectionOutcome confirmBankTransfer(String collectionReference, Long confirmingAccountId,
                                                 String correlationReference) {
        SettlementFolioCollection collection = requirePending(collectionReference,
                FolioCollectionMethod.BANK_TRANSFER);
        return confirmCollection(collection, confirmingAccountId, "FOLIO_TRANSFER_CONFIRMED", correlationReference);
    }

    /** FR-032: VNPay is confirmed from signed gateway evidence only, so no account id is recorded. */
    @Transactional
    public CollectionOutcome confirmGatewayCollection(String merchantReference, long verifiedAmountVnd,
                                                      String correlationReference) {
        SettlementFolioCollection collection = collections
                .findByMethodAndExternalReference(FolioCollectionMethod.VNPAY, merchantReference)
                .orElseThrow(() -> new WorkshopSettlementNotFoundException());
        if (collection.getStatus() == FolioCollectionStatus.CONFIRMED) {
            return outcome(lockFolio(collection.getBookingReference()), collection);
        }
        if (!collection.isPending()) {
            throw new WorkshopSettlementConflictException("COLLECTION_NOT_PENDING");
        }
        if (collection.getAmountVnd() != verifiedAmountVnd) {
            throw new WorkshopSettlementConflictException("COLLECTION_AMOUNT_MISMATCH");
        }
        return confirmCollection(collection, null, "FOLIO_GATEWAY_COLLECTION_CONFIRMED", correlationReference);
    }

    /**
     * T109, FR-031/FR-034: a Manager reconciles a pending VNPay or transfer part as not paid, with a reason,
     * which is what frees the balance for another method. Closing the QR or the screen is not proof of failure,
     * so only this reconciled decision or the provider's own failure reaches {@code FAILED}. Money that still
     * arrives for the part afterwards is owed back in full (T110).
     */
    @Transactional
    public CollectionOutcome markPendingFailed(String collectionReference, Long actorAccountId, String reason,
                                               String correlationReference) {
        if (reason == null || reason.isBlank()) {
            throw new WorkshopSettlementValidationException("REASON_REQUIRED");
        }
        SettlementFolioCollection collection = collections.findByCollectionReference(collectionReference)
                .orElseThrow(WorkshopSettlementNotFoundException::new);
        return fail(collection, actorAccountId, "FOLIO_COLLECTION_FAILED", reason.trim(), correlationReference);
    }

    /**
     * T109, FR-032: VNPay itself reported the pending part as not paid — a signed IPN or a signed QueryDR answer
     * with transaction status {@code 02}. The caller has already checked the signature and that the answer is
     * about exactly this merchant reference and amount. A part that is no longer pending is left alone.
     */
    @Transactional
    public boolean failGatewayCollectionFromProvider(String merchantReference, String providerOutcome,
                                                     String correlationReference) {
        SettlementFolioCollection collection = collections
                .findByMethodAndExternalReference(FolioCollectionMethod.VNPAY, merchantReference)
                .orElse(null);
        if (collection == null || !collection.isPending()) {
            return false;
        }
        fail(collection, null, "FOLIO_GATEWAY_COLLECTION_FAILED", providerOutcome, correlationReference);
        return true;
    }

    /**
     * T149, FR-034: 24 hours after the attempt was created VNPay still reports no successful payment, so the
     * pending part is failed as {@code SYSTEM} and the balance it locked is free again. Money signed after this
     * is kept in full and routed to an excess refund by {@link #routeUnappliedGatewayMoney}.
     */
    @Transactional
    public boolean autoFailGatewayCollection(String merchantReference, String providerOutcome,
                                             String correlationReference) {
        SettlementFolioCollection collection = collections
                .findByMethodAndExternalReference(FolioCollectionMethod.VNPAY, merchantReference)
                .orElse(null);
        if (collection == null || !collection.isPending()) {
            return false;
        }
        fail(collection, null, "FOLIO_GATEWAY_COLLECTION_AUTO_FAILED", providerOutcome, correlationReference);
        return true;
    }

    /**
     * T110/T121, FR-034: signed VNPay money that cannot settle a pending part of an OPEN folio — the folio is no
     * longer OPEN, the part is no longer pending, or no VNPAY part has that merchant reference — is never
     * rejected. The caller has already recorded the verified evidence; here it is kept in full as money owed
     * back and opened as an {@code EXCESS_OR_DUPLICATE_MONEY} bank refund (FR-038), deduplicated on the evidence.
     */
    @Transactional
    public void routeUnappliedGatewayMoney(SettlementFinalBill folio, String merchantReference,
                                           String evidenceReference, long amountVnd, String cause,
                                           String correlationReference) {
        log.info("Verified VNPay money of {} VND for folio {} could not settle a pending part ({}) and is owed back",
                amountVnd, folio.getBillReference(), cause);
        audits.save(SettlementBusinessAudit.builder()
                .auditReference("AUDIT-" + UUID.randomUUID())
                .aggregateType("SETTLEMENT_FINAL_BILL")
                .aggregateReference(folio.getBillReference())
                .actionCode("FOLIO_GATEWAY_MONEY_EXCESS_OWED")
                .actorReference("SYSTEM")
                .correlationReference(correlationReference == null || correlationReference.isBlank()
                        ? "CORR-" + UUID.randomUUID() : correlationReference)
                .evidenceReference(merchantReference)
                .reasonReference(cause)
                .createdAt(Instant.now())
                .build());
        bankRefunds.open(folio.getBookingReference(), folio.getGroupReference(),
                RefundReason.EXCESS_OR_DUPLICATE_MONEY, evidenceReference, amountVnd, correlationReference);
    }

    @Transactional(readOnly = true)
    public List<SettlementFolioCollection> listCollections(String bookingReference) {
        return collections.findByBillReferenceOrderByIdAsc(lockFolio(bookingReference).getBillReference());
    }

    // ---- internals ----

    private CollectionOutcome fail(SettlementFolioCollection collection, Long actorAccountId, String action,
                                   String reason, String correlationReference) {
        SettlementFinalBill folio = lockFolio(collection.getBookingReference());
        if (!collection.isPending()) {
            throw new WorkshopSettlementConflictException("COLLECTION_NOT_PENDING");
        }
        collection.setStatus(FolioCollectionStatus.FAILED);
        collection.setPaymentUrlSnapshot(null);
        collections.saveAndFlush(collection);
        audit(folio, action, actorAccountId, collection, reason, correlationReference);
        // T158: a Mland-cancelled folio that was waiting on this part may now close.
        mlandFolioCloser.closeIfSettled(folio.getBookingReference(), null,
                actorAccountId == null ? "SYSTEM" : "account:" + actorAccountId, correlationReference, Instant.now());
        return outcome(folio, collection);
    }

    /**
     * T158, FR-034/FR-043: a part confirmed after Mland cancelled the ticket (or once the folio is no longer OPEN)
     * is recorded in full, never applied to the balance, and owed back through the excess refund. The folio then
     * closes if the cancellation refund is already {@code REFUNDED} and nothing else is pending.
     */
    private CollectionOutcome confirmAfterCancellation(SettlementFinalBill folio, SettlementFolioCollection collection,
                                                       Long confirmingAccountId, String correlationReference) {
        collection.setStatus(FolioCollectionStatus.CONFIRMED);
        collection.setConfirmedByAccountId(confirmingAccountId);
        collection.setConfirmedAt(Instant.now());
        collection.setExcessVnd(collection.getAmountVnd());
        collection.setPaymentUrlSnapshot(null);
        collections.saveAndFlush(collection);
        audit(folio, "FOLIO_COLLECTION_CONFIRMED_AFTER_CANCELLATION", confirmingAccountId, collection,
                correlationReference);
        flagExcess(folio, collection, confirmingAccountId, correlationReference);
        mlandFolioCloser.closeIfSettled(folio.getBookingReference(), null,
                confirmingAccountId == null ? "SYSTEM" : "account:" + confirmingAccountId, correlationReference,
                Instant.now());
        return outcome(folio, collection);
    }

    private CollectionOutcome confirmCollection(SettlementFolioCollection collection, Long confirmingAccountId,
                                                String action, String correlationReference) {
        SettlementFinalBill folio = lockFolio(collection.getBookingReference());
        if (!SettlementFinalBillLifecycleStatus.OPEN.name().equals(folio.getLifecycleStatus())
                || mlandFolioCloser.isMlandCancelled(folio.getBookingReference())) {
            return confirmAfterCancellation(folio, collection, confirmingAccountId, correlationReference);
        }
        long excess = excessOver(folio, collection.getAmountVnd());
        collection.setStatus(FolioCollectionStatus.CONFIRMED);
        collection.setConfirmedByAccountId(confirmingAccountId);
        collection.setConfirmedAt(Instant.now());
        collection.setExcessVnd(excess);
        collection.setPaymentUrlSnapshot(null);
        collections.saveAndFlush(collection);
        audit(folio, action, confirmingAccountId, collection, correlationReference);
        flagExcess(folio, collection, confirmingAccountId, correlationReference);
        return settle(folio, collection, correlationReference);
    }

    /** Finalizes the folio when this confirmation cleared the balance and nothing is left unproven. */
    private CollectionOutcome settle(SettlementFinalBill folio, SettlementFolioCollection collection,
                                     String correlationReference) {
        SettlementFinalBill current = finalization.finalizeIfSettled(folio, correlationReference);
        return outcome(current, collection);
    }

    /** Locks the folio of one ticket or booking; a collection may only be added while it is OPEN. */
    private SettlementFinalBill lockOpenFolio(String bookingReference) {
        SettlementFinalBill folio = lockFolio(bookingReference);
        if (!SettlementFinalBillLifecycleStatus.OPEN.name().equals(folio.getLifecycleStatus())) {
            throw new WorkshopSettlementConflictException("FOLIO_NOT_OPEN");
        }
        return folio;
    }

    private SettlementFinalBill lockFolio(String bookingReference) {
        if (bookingReference == null || bookingReference.isBlank()) {
            throw new WorkshopSettlementValidationException("BOOKING_REFERENCE_REQUIRED");
        }
        return bills.findByBookingReferenceForUpdate(bookingReference.trim())
                .orElseThrow(WorkshopSettlementNotFoundException::new);
    }

    /** FR-034: confirmed and pending money both count, so one balance is never assigned twice. */
    private void requireFreeAmount(SettlementFinalBill folio, long amountVnd, FolioCollectionMethod method) {
        if (amountVnd <= 0) {
            throw new WorkshopSettlementValidationException("COLLECTION_AMOUNT_INVALID");
        }
        if (method == FolioCollectionMethod.VNPAY && amountVnd < VNPAY_MINIMUM_VND) {
            throw new WorkshopSettlementValidationException("VNPAY_BELOW_MINIMUM");
        }
        FolioBalanceService.FolioBalance balance = balances.balanceOf(folio);
        if (balance.balanceDue() == 0) {
            throw new WorkshopSettlementConflictException("FOLIO_HAS_NO_BALANCE");
        }
        if (amountVnd > balance.unassignedVnd() && method != FolioCollectionMethod.CASH) {
            // Cash is already in the drawer, so it is recorded in full and the excess is owed back instead.
            throw new WorkshopSettlementConflictException("COLLECTION_EXCEEDS_UNASSIGNED_BALANCE");
        }
        // Decided 2026-12-01 (Hồ Hoàng Quốc): never leave a remainder nobody can collect. Cash takes whole thousands only and
        // VNPay takes at least 5,000, so a remainder under 5,000 that is not a whole thousand would be stuck.
        if (method == FolioCollectionMethod.CASH || method == FolioCollectionMethod.VNPAY) {
            long remainder = balance.unassignedVnd() - amountVnd;
            if (remainder > 0 && remainder < VNPAY_MINIMUM_VND && remainder % CASH_STEP_VND != 0) {
                throw new WorkshopSettlementValidationException("COLLECTION_LEAVES_UNCOLLECTABLE_REMAINDER");
            }
        }
    }

    /**
     * FR-034: a pending gateway part must be reconciled before the balance is taken another way; a customer
     * closing the QR proves nothing.
     */
    private void requireNoPendingGatewayPart(SettlementFinalBill folio) {
        boolean pendingGateway = collections
                .findByBillReferenceAndStatusOrderByIdAsc(folio.getBillReference(),
                        FolioCollectionStatus.PENDING_VERIFICATION)
                .stream()
                .anyMatch(item -> item.getMethod() == FolioCollectionMethod.VNPAY);
        if (pendingGateway) {
            throw new WorkshopSettlementConflictException("PENDING_GATEWAY_PART_MUST_BE_RECONCILED");
        }
    }

    private void requireNotRecordedTwice(FolioCollectionMethod method, String externalReference) {
        if (externalReference == null || externalReference.isBlank()) {
            return;
        }
        collections.findByMethodAndExternalReference(method, externalReference.trim()).ifPresent(existing -> {
            throw new WorkshopSettlementConflictException("COLLECTION_ALREADY_RECORDED");
        });
    }

    private long excessOver(SettlementFinalBill folio, long amountVnd) {
        long balanceDue = balances.balanceOf(folio).balanceDue();
        return Math.max(0L, amountVnd - balanceDue);
    }

    private void flagExcess(SettlementFinalBill folio, SettlementFolioCollection collection, Long actorAccountId,
                            String correlationReference) {
        if (collection.getExcessVnd() <= 0) {
            return;
        }
        // Kept in full on the folio and owed back; 003.3 T097/T098 raise the Manager refund from this flag.
        log.info("Collection {} of folio {} exceeds the balance by {} VND and is owed back",
                collection.getCollectionReference(), folio.getBillReference(), collection.getExcessVnd());
        audit(folio, "FOLIO_COLLECTION_EXCESS_OWED", actorAccountId, collection, correlationReference);
        // Deduplicated on (reason, source), so one collection opens at most one refund however often this runs.
        bankRefunds.open(folio.getBookingReference(), folio.getGroupReference(),
                RefundReason.EXCESS_OR_DUPLICATE_MONEY, collection.getCollectionReference(),
                collection.getExcessVnd(), correlationReference);
    }

    /**
     * T133 (FR-056): every collection carries the ticket's canonical branch (workshop_location.id), read through the
     * 003.1 folio context; unresolved stays null and is listed by the back-fill evidence rather than guessed.
     */
    private Long branchOf(SettlementFinalBill folio) {
        return branchOfTicket(folio.getBookingReference());
    }

    /** The location of the ticket now (T186, FR-060); money received is stamped with it at that moment. */
    Long branchOfTicket(String ticketCode) {
        try {
            return booking.getTicketFolioContext(ticketCode)
                    .map(edu.fpt.sep490_g22.ppswbs_backend.features.workshopbooking.facade.TicketFolioContext::locationReference)
                    .orElse(null);
        } catch (RuntimeException e) {
            log.warn("Branch of ticket {} unresolved for a new collection: {}", ticketCode, e.toString());
            return null;
        }
    }

    /** FR-036: cash taken after a branch's close belongs to the next working day. */
    private LocalDate cashBusinessDay(Long branchId) {
        LocalDate today = LocalDate.now(VIETNAM);
        return cashCloses.findByBranchIdAndBusinessDay(branchId, today).isPresent() ? today.plusDays(1) : today;
    }

    private SettlementFolioCollection requirePending(String collectionReference, FolioCollectionMethod method) {
        SettlementFolioCollection collection = collections.findByCollectionReference(collectionReference)
                .orElseThrow(WorkshopSettlementNotFoundException::new);
        if (collection.getMethod() != method) {
            throw new WorkshopSettlementConflictException("COLLECTION_METHOD_MISMATCH");
        }
        if (!collection.isPending()) {
            throw new WorkshopSettlementConflictException("COLLECTION_NOT_PENDING");
        }
        return collection;
    }

    private CollectionOutcome outcome(SettlementFinalBill folio, SettlementFolioCollection collection) {
        FolioBalanceService.FolioBalance balance = balances.balanceOf(folio);
        return new CollectionOutcome(collection.getCollectionReference(), collection.getMethod(),
                collection.getAmountVnd(), collection.getExcessVnd(), collection.getStatus(), balance.balanceDue(),
                balance.pendingVnd(), folio.getLifecycleStatus());
    }

    private void audit(SettlementFinalBill folio, String action, Long actorAccountId,
                       SettlementFolioCollection collection, String correlationReference) {
        audit(folio, action, actorAccountId, collection, folio.getBookingReference(), correlationReference);
    }

    private void audit(SettlementFinalBill folio, String action, Long actorAccountId,
                       SettlementFolioCollection collection, String reason, String correlationReference) {
        audits.save(SettlementBusinessAudit.builder()
                .auditReference("AUDIT-" + UUID.randomUUID())
                .aggregateType("SETTLEMENT_FOLIO_COLLECTION")
                .aggregateReference(collection.getCollectionReference())
                .actionCode(action)
                .actorReference(actorAccountId == null ? "SYSTEM" : "account:" + actorAccountId)
                .correlationReference(correlationReference == null || correlationReference.isBlank()
                        ? "CORR-" + UUID.randomUUID() : correlationReference)
                .evidenceReference(collection.getExternalReference())
                .reasonReference(reason)
                .createdAt(Instant.now())
                .build());
    }

    private static String reference() {
        return "COLL-" + UUID.randomUUID();
    }

    /** VNPay {@code vnp_TxnRef}: letters and digits only, unique per checkout. */
    private static String merchantReference() {
        return "FOL" + UUID.randomUUID().toString().replace("-", "").toUpperCase(java.util.Locale.ROOT);
    }

    private static String blankToNull(String value) {
        return value == null || value.isBlank() ? null : value.trim();
    }
}
