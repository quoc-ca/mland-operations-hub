package edu.fpt.sep490_g22.ppswbs_backend.features.readyringsales.service;

import edu.fpt.sep490_g22.ppswbs_backend.features.accountmanagement.facade.ActorRole;
import edu.fpt.sep490_g22.ppswbs_backend.features.accountmanagement.facade.ActorStatus;
import edu.fpt.sep490_g22.ppswbs_backend.features.accountmanagement.facade.CurrentAccountActor;
import edu.fpt.sep490_g22.ppswbs_backend.features.readyringsales.entity.RetailShipmentStatus;
import edu.fpt.sep490_g22.ppswbs_backend.features.readyringsales.facade.CarrierShipmentDtos;
import edu.fpt.sep490_g22.ppswbs_backend.features.readyringsales.facade.CustomShipmentCarrierPort;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Isolation;
import org.springframework.transaction.annotation.Transactional;

import java.util.Comparator;
import java.util.List;

/**
 * The simulated GHTK partner portal (Session 2026-11-20). Since Session 2026-12-12 it serves only the custom-order
 * shipments ({@link CustomShipmentCarrierPort}; from spec 004 v2.3 only the GHTK ones created before 2026-12-12): retail GHTK orders are created at GHTK when Staff pack them
 * and move by GHTK's webhook and the status job (FR-08-079 to FR-08-086), so the portal neither lists nor moves them.
 * An active account with role CARRIER (FE-01) records the courier's two steps: collected ("Đã lấy hàng") and
 * delivered ("Giao thành công").
 */
@Service
public class CarrierShipmentService {

    private static final int MAX_PAGE_SIZE = 200;

    private final CustomShipmentCarrierPort customShipmentCarrier;

    @Autowired
    public CarrierShipmentService(@Autowired(required = false) CustomShipmentCarrierPort customShipmentCarrier) {
        this.customShipmentCarrier = customShipmentCarrier;
    }

    @Transactional(readOnly = true, isolation = Isolation.READ_COMMITTED)
    public CarrierShipmentDtos.Page list(CurrentAccountActor actor, RetailShipmentStatus status, int page, int size) {
        requireCarrier(actor);
        int pageSize = Math.min(Math.max(size, 1), MAX_PAGE_SIZE);
        int pageNumber = Math.max(page, 0);
        List<CarrierShipmentDtos.Shipment> all = customShipmentCarrier == null ? List.of() : customShipmentCarrier.listForCarrier()
            .stream()
            .filter(item -> status == null || status.name().equalsIgnoreCase(item.status()))
            .sorted(Comparator.comparing(CarrierShipmentDtos.Shipment::createdAt, Comparator.nullsLast(Comparator.reverseOrder())))
            .toList();
        int from = Math.min(pageNumber * pageSize, all.size());
        List<CarrierShipmentDtos.Shipment> items = all.subList(from, Math.min(from + pageSize, all.size()));
        int totalPages = Math.max((int) Math.ceil((double) all.size() / pageSize), 1);
        return new CarrierShipmentDtos.Page(items, pageNumber, pageSize, all.size(), totalPages);
    }

    @Transactional(isolation = Isolation.READ_COMMITTED)
    public CarrierShipmentDtos.TransitionResult transition(CurrentAccountActor actor, String shipmentId, String action,
                                                           Integer expectedVersion) {
        requireCarrier(actor);
        if (customShipmentCarrier == null || shipmentId == null || !customShipmentCarrier.isCustomShipment(shipmentId)) {
            // A retail GHTK shipment is moved by GHTK only (Session 2026-12-12); the portal does not know it.
            throw new RetailNotFoundException("Shipment does not exist");
        }
        return customShipmentCarrier.transitionCustomShipment(shipmentId, action, expectedVersion);
    }

    static boolean isActiveCarrier(CurrentAccountActor actor) {
        return actor != null && actor.accountId() != null && actor.status() == ActorStatus.ACTIVE
            && actor.role() == ActorRole.CARRIER;
    }

    private static void requireCarrier(CurrentAccountActor actor) {
        if (actor == null || actor.accountId() == null) {
            throw new RetailUnauthorizedException("An authenticated GHTK partner account is required");
        }
        if (!isActiveCarrier(actor)) {
            throw new RetailAccessDeniedException("Only an active GHTK partner account can use the courier portal");
        }
    }
}
