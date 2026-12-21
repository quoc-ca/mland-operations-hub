package edu.fpt.sep490_g22.ppswbs_backend.features.readyringsales.service;

import edu.fpt.sep490_g22.ppswbs_backend.features.accountmanagement.facade.ActorRole;
import edu.fpt.sep490_g22.ppswbs_backend.features.accountmanagement.facade.ActorStatus;
import edu.fpt.sep490_g22.ppswbs_backend.features.accountmanagement.facade.CurrentAccountActor;
import edu.fpt.sep490_g22.ppswbs_backend.features.accountmanagement.facade.StaffContactFacade;
import edu.fpt.sep490_g22.ppswbs_backend.features.readyringsales.dao.RetailShipmentRepository;
import edu.fpt.sep490_g22.ppswbs_backend.features.readyringsales.dto.ShopDeliveryFacts;
import edu.fpt.sep490_g22.ppswbs_backend.features.readyringsales.dto.GhtkShipmentFacts;
import edu.fpt.sep490_g22.ppswbs_backend.features.readyringsales.dto.StaffRetailShipmentSummary;
import edu.fpt.sep490_g22.ppswbs_backend.features.readyringsales.dto.StaffRetailShipmentTransitionResult;
import edu.fpt.sep490_g22.ppswbs_backend.features.readyringsales.dto.StaffRetailShipmentView;
import edu.fpt.sep490_g22.ppswbs_backend.features.readyringsales.entity.RetailShipment;
import edu.fpt.sep490_g22.ppswbs_backend.features.readyringsales.entity.RetailShipmentStatus;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.PageRequest;
import org.springframework.data.domain.Pageable;
import org.springframework.data.domain.Sort;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Isolation;
import org.springframework.transaction.annotation.Transactional;

import java.util.HashMap;
import java.util.List;
import java.util.Map;

/**
 * Staff/Manager operations on the fictional GHTK shipments (FE-08 mock-shipment slice).
 *
 * <p>Authorization model mirrors {@code PickupOperationsService}: the identity gate has already
 * resolved the {@link CurrentAccountActor}; this service re-checks active STAFF or MANAGER status
 * server-side and scopes every read and write to the actor's assigned branch locations. There is
 * no debug or header-based identity path here.
 *
 * <p>Transitions are Staff-driven only (no GHTK callback exists in this slice): the entity guard
 * {@link RetailShipment#advanceTo} rejects skipped, repeated, or post-delivery moves, the
 * expected-version check rejects stale concurrent updates, and every accepted move appends an
 * audited history entry and mirrors the new status onto the branch order's fulfilment state.
 */
@Service
public class StaffRetailShipmentService {

    static final String CURRENT_ACTOR_ATTRIBUTE = "currentAccountActor";

    private static final java.util.regex.Pattern ACCOUNT_LABEL = java.util.regex.Pattern.compile("(STAFF|MANAGER)#\\d+");

    private final RetailShipmentRepository shipments;
    private final GhtkShipmentService ghtk;
    private final StaffContactFacade contacts;
    private final RetailProofPhotoService proofs;

    @org.springframework.beans.factory.annotation.Autowired
    public StaffRetailShipmentService(RetailShipmentRepository shipments, GhtkShipmentService ghtk, StaffContactFacade contacts,
                                      RetailProofPhotoService proofs) {
        this.shipments = shipments;
        this.ghtk = ghtk;
        this.contacts = contacts;
        this.proofs = proofs;
    }

    /** Tests without proof photos (Session 2026-12-19). */
    StaffRetailShipmentService(RetailShipmentRepository shipments, GhtkShipmentService ghtk, StaffContactFacade contacts) {
        this(shipments, ghtk, contacts, null);
    }

    /** Tests without staff names (Session 2026-12-11). */
    StaffRetailShipmentService(RetailShipmentRepository shipments, GhtkShipmentService ghtk) {
        this(shipments, ghtk, null);
    }

    /** Tests without live GHTK (Session 2026-12-11). */
    StaffRetailShipmentService(RetailShipmentRepository shipments) {
        this(shipments, null);
    }

    @Transactional(readOnly = true, isolation = Isolation.READ_COMMITTED)
    public StaffRetailShipmentSummary.Page list(CurrentAccountActor actor, StaffRetailShipmentSummary.ListQuery query) {
        requireActiveStaffOrManager(actor);
        Pageable pageable = PageRequest.of(query.page(), query.size(),
            Sort.by(Sort.Direction.DESC, "createdAt").and(Sort.by(Sort.Direction.ASC, "id")));
        List<Long> locations = actor.activeLocationIds();
        if (query.locationId() != null) {
            if (!locations.contains(query.locationId())) {
                throw new RetailAccessDeniedException("Location is outside the assigned locations");
            }
            locations = List.of(query.locationId());
        }
        Page<RetailShipment> page = shipments.findStaffShipments(locations, query.status(), pageable);
        List<StaffRetailShipmentSummary> items = page.getContent().stream().map(shipment -> summary(shipment, actor.accountId(), awaitingGhtk(shipment))).toList();
        return new StaffRetailShipmentSummary.Page(items, page.getNumber(), page.getSize(),
            page.getTotalElements(), page.getTotalPages());
    }

    @Transactional(readOnly = true, isolation = Isolation.READ_COMMITTED)
    public StaffRetailShipmentView detail(CurrentAccountActor actor, String shipmentId) {
        requireActiveStaffOrManager(actor);
        RetailShipment shipment = shipments.findByIdAndLocationIdIn(shipmentId, actor.activeLocationIds())
            .orElseThrow(() -> new RetailNotFoundException("Retail shipment does not exist"));
        return withProofPhotoCounts(withNames(view(shipment, actor.accountId(), awaitingGhtk(shipment))));
    }

    /**
     * Session 2026-12-12: the history keeps the stored actor label ("STAFF#3") for the record, but the screen shows the
     * person's name from the account profile; a label without a known name stays as stored.
     */
    private StaffRetailShipmentView withNames(StaffRetailShipmentView view) {
        if (contacts == null || view.history() == null) return view;
        Map<Long, String> names = new HashMap<>();
        List<StaffRetailShipmentView.HistoryEntry> history = view.history().stream().map(entry -> {
            if (entry.actorId() == null || entry.actorLabel() == null || !ACCOUNT_LABEL.matcher(entry.actorLabel()).matches()) {
                return entry;
            }
            String name = names.computeIfAbsent(entry.actorId(), id -> contacts.findContact(id)
                .map(StaffContactFacade.StaffContact::fullName).filter(value -> !value.isBlank()).orElse(""));
            if (name.isEmpty()) return entry;
            return new StaffRetailShipmentView.HistoryEntry(entry.status(), entry.actorId(), name, entry.note(),
                entry.createdAt(), entry.previousStatus(), entry.action(), entry.reason(), entry.attemptNumber(),
                entry.appointmentDate(), entry.appointmentSlot(), entry.id(), entry.proofPhotoCount());
        }).toList();
        return view.withHistory(history);
    }


    /** Session 2026-12-19 (FR-08-092): how many proof photos each step of the shipment has. */
    private StaffRetailShipmentView withProofPhotoCounts(StaffRetailShipmentView view) {
        if (proofs == null || view.history() == null) return view;
        Map<String, Integer> counts = proofs.countsByHistory(view.id());
        if (counts.isEmpty()) return view;
        return view.withHistory(view.history().stream().map(entry -> entry.id() == null || !counts.containsKey(entry.id())
            ? entry : entry.withProofPhotoCount(counts.get(entry.id()))).toList());
    }
    /**
     * Live GHTK is on and GHTK does not have this order yet (Session 2026-12-11): the simulated number is not a GHTK
     * label, so Staff do not see it as one.
     */
    private boolean awaitingGhtk(RetailShipment shipment) {
        return ghtk != null && ghtk.handles(shipment) && !shipment.isLiveGhtk();
    }

    @Transactional(isolation = Isolation.READ_COMMITTED)
    public StaffRetailShipmentTransitionResult transition(CurrentAccountActor actor, String shipmentId,
                                                         RetailShipmentStatus nextStatus,
                                                         Integer expectedVersion, String note) {
        requireActiveStaffOrManager(actor);
        if (nextStatus == null) {
            throw new RetailConflictException("A next shipment status is required");
        }
        if (expectedVersion == null) {
            throw new RetailConflictException("The current shipment version is required");
        }
        // Staff only packs; GHTK records the pickup and the delivery (webhook and status job, Session 2026-12-12).
        if (nextStatus != RetailShipmentStatus.READY_FOR_CARRIER) {
            throw new RetailConflictException("Bước này do GHTK cập nhật.");
        }
        RetailShipment shipment = shipments.lockById(shipmentId)
            .orElseThrow(() -> new RetailNotFoundException("Retail shipment does not exist"));
        if (!actor.activeLocationIds().contains(shipment.getLocationId())) {
            throw new RetailAccessDeniedException("Shipment is outside the assigned location");
        }
        if (shipment.getVersion() != expectedVersion) {
            throw new RetailConflictException("The shipment changed; refresh before retrying");
        }
        try {
            // FR-08-079: the packing of a GHTK order creates the GHTK order; a refusal keeps it PREPARING.
            if (!shipment.isShopDelivery()) packAtGhtk(shipment, actor.accountId(), actorLabel(actor));
            else shipment.advanceTo(nextStatus, actor.accountId(), actorLabel(actor), note);
        } catch (IllegalStateException ex) {
            throw new RetailConflictException(ex.getMessage());
        }
        shipment.getBranchOrder().syncShipmentFulfilmentState(shipment.getStatus());
        // Flush before projecting the optimistic version and generated update timestamp.
        shipments.flush();
        return new StaffRetailShipmentTransitionResult(shipment.getId(), shipment.getStatus(),
            shipment.getVersion(), shipment.getUpdatedAt());
    }

    private void packAtGhtk(RetailShipment shipment, Long actorId, String label) {
        if (ghtk == null) throw new RetailIntegrationUnavailableException("GHTK chưa được cấu hình đủ để tạo đơn.");
        ghtk.createAtPacking(shipment, actorId, label);
    }

    private void requireActiveStaffOrManager(CurrentAccountActor actor) {
        if (actor == null || actor.accountId() == null) {
            throw new RetailUnauthorizedException("An authenticated staff actor is required");
        }
        if (actor.status() != ActorStatus.ACTIVE
            || (actor.role() != ActorRole.STAFF && actor.role() != ActorRole.MANAGER)) {
            throw new RetailAccessDeniedException("Only active Staff or Manager can manage retail shipments");
        }
        if (actor.activeLocationIds().isEmpty()) {
            throw new RetailAccessDeniedException("No assigned branch location for this actor");
        }
    }

    private static String actorLabel(CurrentAccountActor actor) {
        return (actor.role() == ActorRole.MANAGER ? "MANAGER" : "STAFF") + "#" + actor.accountId();
    }

    static StaffRetailShipmentSummary summary(RetailShipment shipment) {
        return summary(shipment, null);
    }

    static StaffRetailShipmentSummary summary(RetailShipment shipment, Long viewerId) {
        return summary(shipment, viewerId, false);
    }

    static StaffRetailShipmentSummary summary(RetailShipment shipment, Long viewerId, boolean awaitingGhtk) {
        return new StaffRetailShipmentSummary(shipment.getId(), shipment.getBranchOrder().getId(),
            shipment.getBranchOrderIdentifier(), shipment.getLocationId(), awaitingGhtk ? null : shipment.getMockTrackingNumber(),
            shipment.getStatus(), shipment.getVersion(), shipment.getRecipientName(),
            shipment.getProvinceName(), shipment.getDistrictName(), shipment.getWardName(),
            shipment.getCreatedAt(), shipment.getUpdatedAt(), orderCode(shipment),
            shipment.getBranchOrder().getPayableAmount().stripTrailingZeros().toPlainString(),
            shipment.getBranchOrder().getItems().stream().mapToInt(item -> item.getQuantity()).sum(),
            shipment.getFulfilmentMethod(), shopDelivery(shipment, viewerId), ghtk(shipment));
    }

    /** Live GHTK facts (Session 2026-12-11, FR-08-085); null when the shipment never went to GHTK. */
    static GhtkShipmentFacts ghtk(RetailShipment shipment) {
        if (!shipment.isLiveGhtk() && shipment.getGhtkCreationState() == null) return null;
        return new GhtkShipmentFacts(shipment.isLiveGhtk(), shipment.getGhtkLabel(), shipment.getGhtkStatusCode(),
            shipment.getGhtkReasonCode(), shipment.getGhtkStatusAt(), shipment.getGhtkSyncedAt(),
            shipment.getGhtkCreationState(), shipment.getGhtkCreationError(), shipment.getGhtkEstimatedPick(),
            shipment.getGhtkEstimatedDelivery());
    }

    /** Shop delivery facts (Session 2026-12-09); null for a GHTK shipment. */
    static ShopDeliveryFacts shopDelivery(RetailShipment shipment, Long viewerId) {
        if (!shipment.isShopDelivery()) return null;
        return new ShopDeliveryFacts(shipment.getBranchOrder().getDeliveryWindow(), shipment.getShipperName(),
            shipment.getShipperPhone(), viewerId != null && viewerId.equals(shipment.getShipperAccountId()),
            shipment.getAppointmentDate(),
            shipment.getAppointmentSlot() == null ? null : shipment.getAppointmentSlot().name(),
            shipment.getFailedAttempts(), shipment.getCustomerReschedules(), shipment.getReceiverName());
    }

    private static String orderCode(RetailShipment shipment) {
        return RetailOrderCodes.of(shipment.getBranchOrder().getId(), shipment.getGroupedCheckout().getCreatedAt());
    }

    static StaffRetailShipmentView view(RetailShipment shipment) {
        return view(shipment, null);
    }

    static StaffRetailShipmentView view(RetailShipment shipment, Long viewerId) {
        return view(shipment, viewerId, false);
    }

    static StaffRetailShipmentView view(RetailShipment shipment, Long viewerId, boolean awaitingGhtk) {
        List<StaffRetailShipmentView.HistoryEntry> history = shipment.getHistory().stream()
            .map(entry -> new StaffRetailShipmentView.HistoryEntry(entry.getStatus(), entry.getActorId(),
                entry.getActorLabel(), entry.getNote(), entry.getCreatedAt(), entry.getPreviousStatus(),
                entry.getAction(), entry.getReason(), entry.getAttemptNumber(), entry.getAppointmentDate(),
                entry.getAppointmentSlot() == null ? null : entry.getAppointmentSlot().name(), entry.getId(), 0))
            .toList();
        return new StaffRetailShipmentView(shipment.getId(), shipment.getBranchOrder().getId(),
            shipment.getBranchOrderIdentifier(), shipment.getLocationId(), shipment.getFulfilmentMethod(),
            awaitingGhtk ? null : shipment.getMockTrackingNumber(), shipment.getStatus(), shipment.getVersion(),
            shipment.getRecipientName(), shipment.getRecipientPhone(), shipment.getRecipientAddress(),
            shipment.getProvinceName(), shipment.getDistrictName(), shipment.getWardName(),
            shipment.getCreatedAt(), shipment.getUpdatedAt(), history, orderCode(shipment),
            shopDelivery(shipment, viewerId), ghtk(shipment));
    }
}
