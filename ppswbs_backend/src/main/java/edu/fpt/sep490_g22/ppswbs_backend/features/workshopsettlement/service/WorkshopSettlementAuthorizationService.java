package edu.fpt.sep490_g22.ppswbs_backend.features.workshopsettlement.service;

import edu.fpt.sep490_g22.ppswbs_backend.features.accountmanagement.facade.*;
import edu.fpt.sep490_g22.ppswbs_backend.features.workshopsettlement.dao.SettlementBusinessAuditRepository;
import edu.fpt.sep490_g22.ppswbs_backend.features.workshopsettlement.dto.TicketChangeDtos.TicketChangeType;
import edu.fpt.sep490_g22.ppswbs_backend.features.workshopsettlement.entity.SettlementBusinessAudit;
import lombok.RequiredArgsConstructor;
import org.springframework.stereotype.Service;

import java.util.UUID;
import java.util.List;

/** Centralizes Settlement role/status/location checks without reading Firebase claims directly. */
@Service
@RequiredArgsConstructor
public class WorkshopSettlementAuthorizationService {
    private final AccountFacade accounts;
    private final SettlementBusinessAuditRepository auditRepository;
    private final edu.fpt.sep490_g22.ppswbs_backend.features.workshopsettlement.facade.WorkshopOperationsSettlementAdapter operations;

    public AccountSummary requireActive(String firebaseUid) {
        AccountSummary actor = accounts.resolveAccount(firebaseUid).orElse(null);
        if (actor == null) throw deny("UNKNOWN", "ACCOUNT_NOT_FOUND");
        if (actor.status() != ActorStatus.ACTIVE) {
            throw deny(actor.accountId().toString(), "ACCOUNT_NOT_ACTIVE");
        }
        return actor;
    }

    public AccountSummary requireManager(String firebaseUid) {
        AccountSummary actor = requireActive(firebaseUid);
        if (actor.role() != ActorRole.MANAGER) {
            throw deny(actor.accountId().toString(), "MANAGER_REQUIRED");
        }
        return actor;
    }

    public AccountSummary requireManagerOrStaff(String firebaseUid, Long bookingLocationId) {
        AccountSummary actor = requireActive(firebaseUid);
        if (actor.role() == ActorRole.MANAGER) return actor;
        if (actor.role() != ActorRole.STAFF || bookingLocationId == null
                || !accounts.getLocationScope(actor.accountId()).contains(bookingLocationId)) {
            throw deny(actor.accountId().toString(), "LOCATION_SCOPE_DENIED");
        }
        return actor;
    }

    /** Uses the canonical actor already resolved by IdentityGate for HTTP requests. */
    public CurrentAccountActor requireManager(CurrentAccountActor actor) {
        requireActive(actor);
        if (actor.role() != ActorRole.MANAGER) throw deny(actor.accountId().toString(), "MANAGER_REQUIRED");
        return actor;
    }


    /** Manager is global for Feature 003; Staff remains scoped to active locations. */
    public CurrentAccountActor requireManagerOrStaff(CurrentAccountActor actor, Long bookingLocationId) {
        requireActive(actor);
        if (actor.role() == ActorRole.MANAGER) return actor;
        if (actor.role() != ActorRole.STAFF || bookingLocationId == null
                || actor.activeLocationIds() == null || !actor.activeLocationIds().contains(bookingLocationId)) {
            throw deny(actor.accountId().toString(), "LOCATION_SCOPE_DENIED");
        }
        return actor;
    }

    /**
     * Manager is global. A Staff member needs the booking's location in scope AND an active assignment to one of the
     * sessions the booking holds a ticket for (owner decision 2026-11-06).
     */
    public CurrentAccountActor requireManagerOrAssignedStaff(CurrentAccountActor actor, Long bookingLocationId, String bookingReference) {
        requireManagerOrStaff(actor, bookingLocationId);
        if (actor.role() == ActorRole.MANAGER) return actor;
        if (bookingReference == null || bookingReference.isBlank()
                || !operations.staffAssignedToBooking(actor.accountId(), bookingReference)) {
            throw deny(actor.accountId().toString(), "SESSION_ASSIGNMENT_REQUIRED");
        }
        return actor;
    }

    /**
     * The Staff part of {@link #requireManagerOrAssignedStaff} as a yes/no answer, with no denial audit: whether this
     * Staff member may open the folio of a booking at that location (003.3 FR-066 counts many folios in one read, and
     * a folio out of scope is simply not counted). The caller has already checked that the actor is an active Staff.
     */
    public boolean staffMayOpenFolio(CurrentAccountActor staff, Long bookingLocationId, String bookingReference) {
        return staff != null && bookingLocationId != null
                && staff.activeLocationIds().contains(bookingLocationId)
                && bookingReference != null && !bookingReference.isBlank()
                && operations.staffAssignedToBooking(staff.accountId(), bookingReference);
    }

    /**
     * 003.3 FR-038a: counter work on a refund request, which has no booking location of its own — the payer is
     * at a branch counter, so any active Staff member or a Manager may record what the payer hands over.
     */
    public CurrentAccountActor requireManagerOrAnyStaff(CurrentAccountActor actor) {
        requireActive(actor);
        if (actor.role() != ActorRole.MANAGER && actor.role() != ActorRole.STAFF) {
            throw deny(actor.accountId().toString(), "STAFF_OR_MANAGER_REQUIRED");
        }
        return actor;
    }

    /**
     * 003.3 FR-044b (decided 2026-11-26): late-arrival support is entered by Staff or a Manager only; a buyer (Member or
     * Guest) changes ADVANCE only. Checked before any buyer proof or contact, so the refusal says nothing about the
     * ticket. The Staff scope and assignment check stays where it was.
     */
    static void requireLateArrivalStaff(TicketChangeType type, CurrentAccountActor actor) {
        if (type == TicketChangeType.LATE_ARRIVAL
                && (actor == null || actor.role() != ActorRole.STAFF && actor.role() != ActorRole.MANAGER)) {
            throw new WorkshopSettlementAuthorizationException("LATE_ARRIVAL_STAFF_ONLY");
        }
    }

    private void requireActive(CurrentAccountActor actor) {
        if (actor == null || actor.accountId() == null) throw deny("UNKNOWN", "ACCOUNT_NOT_FOUND");
        if (actor.status() != ActorStatus.ACTIVE) throw deny(actor.accountId().toString(), "ACCOUNT_NOT_ACTIVE");
    }

    public void requireMemberOwnership(String firebaseUid, Long ownerAccountId) {
        AccountSummary actor = requireActive(firebaseUid);
        if (actor.role() != ActorRole.MEMBER || !actor.accountId().equals(ownerAccountId)) {
            throw deny(actor.accountId().toString(), "MEMBER_OWNERSHIP_REQUIRED");
        }
    }

    private WorkshopSettlementAuthorizationException deny(String actorReference, String reason) {
        auditRepository.save(SettlementBusinessAudit.builder()
                .auditReference("SETTLE-AUTH-" + UUID.randomUUID())
                .aggregateType("AUTHORIZATION")
                .aggregateReference(actorReference)
                .actionCode("DENIED_" + reason)
                .actorReference(actorReference)
                .correlationReference("AUTH-" + UUID.randomUUID())
                .build());
        return new WorkshopSettlementAuthorizationException(reason);
    }
}
