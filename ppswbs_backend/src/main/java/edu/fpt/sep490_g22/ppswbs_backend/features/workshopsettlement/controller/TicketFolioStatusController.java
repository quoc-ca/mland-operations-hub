package edu.fpt.sep490_g22.ppswbs_backend.features.workshopsettlement.controller;

import edu.fpt.sep490_g22.ppswbs_backend.features.accountmanagement.facade.CurrentAccountActor;
import edu.fpt.sep490_g22.ppswbs_backend.features.workshopsettlement.dto.TicketFolioDtos.FolioStatusRequest;
import edu.fpt.sep490_g22.ppswbs_backend.features.workshopsettlement.dto.TicketFolioDtos.FolioStatusResponse;
import edu.fpt.sep490_g22.ppswbs_backend.features.workshopsettlement.dto.WaitingCountResponse;
import edu.fpt.sep490_g22.ppswbs_backend.features.workshopsettlement.service.FolioWaitingCountService;
import edu.fpt.sep490_g22.ppswbs_backend.features.workshopsettlement.service.TicketFolioApiService;
import edu.fpt.sep490_g22.ppswbs_backend.features.workshopsettlement.service.WorkshopSettlementAuthorizationService;
import jakarta.validation.Valid;
import lombok.RequiredArgsConstructor;
import org.springframework.http.CacheControl;
import org.springframework.http.ResponseEntity;
import org.springframework.security.core.Authentication;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestParam;
import edu.fpt.sep490_g22.ppswbs_backend.features.workshopsettlement.dto.WaitingFolioDtos.WaitingFolioPage;
import org.springframework.web.bind.annotation.RestController;

/** Folio reads over many tickets: the lifecycle for the attendance roster badge, the waiting count for the rail. */
@RestController
@RequiredArgsConstructor
public class TicketFolioStatusController {

    private final TicketFolioApiService folioApi;
    private final FolioWaitingCountService waitingFolios;
    private final WorkshopSettlementAuthorizationService authorization;

    @PostMapping("/api/v1/workshop-ticket-folio-statuses")
    public ResponseEntity<FolioStatusResponse> read(@Valid @RequestBody FolioStatusRequest request,
                                                    Authentication authentication) {
        return ResponseEntity.ok().cacheControl(CacheControl.noStore())
                .body(folioApi.readFolioStatuses(request.ticketCodes(), actor(authentication)));
    }

    /** 003.3 FR-066: {"waiting": n}, the folios waiting for an operator; Staff (own scope) or Manager (every location). */
    @GetMapping("/api/v1/workshop-ticket-folios/waiting-count")
    public ResponseEntity<WaitingCountResponse> waitingCount(Authentication authentication) {
        CurrentAccountActor actor = authorization.requireManagerOrAnyStaff(actor(authentication));
        return ResponseEntity.ok().cacheControl(CacheControl.noStore())
                .body(new WaitingCountResponse(waitingFolios.countWaiting(actor)));
    }

    /** 003.3 FR-066a: one page of the folios the count above counts, filtered by work and location. */
    @GetMapping("/api/v1/workshop-ticket-folios/waiting")
    public ResponseEntity<WaitingFolioPage> waiting(@RequestParam(value = "work", required = false) String work,
                                                    @RequestParam(value = "locationId", required = false) Long locationId,
                                                    @RequestParam(value = "page", required = false, defaultValue = "0") int page,
                                                    Authentication authentication) {
        CurrentAccountActor actor = authorization.requireManagerOrAnyStaff(actor(authentication));
        return ResponseEntity.ok().cacheControl(CacheControl.noStore())
                .body(waitingFolios.listWaiting(actor, work, locationId, page));
    }

    private static CurrentAccountActor actor(Authentication authentication) {
        return authentication != null && authentication.getPrincipal() instanceof CurrentAccountActor resolved
                ? resolved : null;
    }
}
