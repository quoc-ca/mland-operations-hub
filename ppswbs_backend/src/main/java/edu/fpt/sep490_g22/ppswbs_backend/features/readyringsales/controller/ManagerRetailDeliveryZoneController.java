package edu.fpt.sep490_g22.ppswbs_backend.features.readyringsales.controller;

import edu.fpt.sep490_g22.ppswbs_backend.features.accountmanagement.facade.CurrentAccountActor;
import edu.fpt.sep490_g22.ppswbs_backend.features.readyringsales.dto.RetailDeliveryZoneDtos;
import edu.fpt.sep490_g22.ppswbs_backend.features.readyringsales.service.RetailDeliveryZoneService;
import jakarta.servlet.http.HttpServletRequest;
import jakarta.validation.Valid;
import lombok.RequiredArgsConstructor;
import org.springframework.http.MediaType;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PutMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RestController;

/** Manager "Vùng giao nội thành" of an assigned branch (FR-08-054). */
@RestController
@RequiredArgsConstructor
public class ManagerRetailDeliveryZoneController {
    private final RetailDeliveryZoneService zones;

    @GetMapping(value = "/api/v1/manager/retail-delivery-zones/{locationId}", produces = MediaType.APPLICATION_JSON_VALUE)
    public RetailDeliveryZoneDtos.DeliveryZoneView view(HttpServletRequest request, @PathVariable Long locationId) {
        return zones.view(actor(request), locationId);
    }

    @PutMapping(value = "/api/v1/manager/retail-delivery-zones/{locationId}", produces = MediaType.APPLICATION_JSON_VALUE)
    public RetailDeliveryZoneDtos.DeliveryZoneView save(HttpServletRequest request, @PathVariable Long locationId,
                                                        @Valid @RequestBody RetailDeliveryZoneDtos.SaveDeliveryZoneRequest body) {
        return zones.save(actor(request), locationId, body);
    }

    private CurrentAccountActor actor(HttpServletRequest request) {
        Object value = request.getAttribute("currentAccountActor");
        return value instanceof CurrentAccountActor actor ? actor : null;
    }
}
