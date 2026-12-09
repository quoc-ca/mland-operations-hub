package edu.fpt.sep490_g22.ppswbs_backend.features.workshopsettlement.service;

import edu.fpt.sep490_g22.ppswbs_backend.features.accountmanagement.facade.CurrentAccountActor;
import edu.fpt.sep490_g22.ppswbs_backend.features.workshopsettlement.dto.FolioCollectionDtos.*;
import lombok.RequiredArgsConstructor;
import org.springframework.stereotype.Service;


/**
 * HTTP-facing rules of the folio collections (003.3 T094-T096).
 *
 * <p>Who may do what: taking money at the counter is Manager or Staff of that
 * branch; confirming a direct transfer,  is Manager-only. The transfer confirmation is deliberately kept away from
 * the person who took the money (FR-032), which is the split the gateway gets for free from its signature.
 */
@Service
@RequiredArgsConstructor
public class FolioCollectionApiService {

    private final WorkshopSettlementAuthorizationService authorization;
    private final FolioCollectionService collections;
    private final FolioFinalizationService finalization;
    private final SettlementIdempotencyService idempotency;

    public CollectionResponse collectCash(String bookingReference, CashCollectionRequest request,
                                          String correlation, CurrentAccountActor actor) {
        CurrentAccountActor staff = authorization.requireManagerOrStaff(actor, request.branchId());
        return response(collections.collectCash(bookingReference, request.amountVnd(), request.cashReceivedVnd(),
                request.receiptReference(), request.payerLabel(), request.branchId(), staff.accountId(),
                correlation));
    }

    public CollectionResponse recordBankTransfer(String bookingReference, BankTransferRequest request,
                                                 String correlation, CurrentAccountActor actor) {
        CurrentAccountActor staff = authorization.requireManagerOrStaff(actor, request.branchId());
        return response(collections.recordBankTransfer(bookingReference, request.amountVnd(),
                request.transactionReference(), request.payerLabel(), staff.accountId(), correlation));
    }

    /** FR-032: only an actor who can see the shop bank account confirms a transfer; remote is fine. */
    public CollectionResponse confirmBankTransfer(String collectionReference, String correlation,
                                                  CurrentAccountActor actor) {
        CurrentAccountActor manager = authorization.requireManager(actor);
        return response(collections.confirmBankTransfer(collectionReference, manager.accountId(), correlation));
    }

    private static CollectionResponse response(FolioCollectionService.CollectionOutcome outcome) {
        return new CollectionResponse(outcome.collectionReference(), outcome.method().name(), outcome.amountVnd(),
                outcome.excessVnd(), outcome.status().name(), outcome.balanceDue(), outcome.pendingVnd(),
                outcome.folioStatus());
    }
}
