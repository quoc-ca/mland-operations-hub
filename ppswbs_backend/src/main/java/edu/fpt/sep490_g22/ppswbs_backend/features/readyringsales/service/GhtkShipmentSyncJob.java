package edu.fpt.sep490_g22.ppswbs_backend.features.readyringsales.service;

import edu.fpt.sep490_g22.ppswbs_backend.features.readyringsales.dao.RetailShipmentRepository;
import edu.fpt.sep490_g22.ppswbs_backend.features.readyringsales.entity.RetailShipmentStatus;
import lombok.RequiredArgsConstructor;
import lombok.extern.slf4j.Slf4j;
import org.springframework.boot.autoconfigure.condition.ConditionalOnProperty;
import org.springframework.data.domain.PageRequest;
import org.springframework.scheduling.annotation.Scheduled;
import org.springframework.stereotype.Component;

/**
 * FR-08-084: reads GHTK's status of live shipments every 5 minutes, at most 100 per run, least recently read first.
 * It covers a missed webhook and local runs that GHTK cannot call; it also runs on the local profile and does nothing
 * without a GHTK token. Switch it off with {@code ghtk.shipment.sync-enabled=false}.
 */
@Component
@ConditionalOnProperty(name = "ghtk.shipment.sync-enabled", havingValue = "true", matchIfMissing = true)
@RequiredArgsConstructor
@Slf4j
public class GhtkShipmentSyncJob {
    private final RetailShipmentRepository shipments;
    private final GhtkShipmentService ghtk;
    private final GhtkQuoteProperties connection;
    private final GhtkShipmentProperties properties;

    @Scheduled(fixedDelayString = "${ghtk.shipment.sync-delay-ms:300000}", initialDelayString = "${ghtk.shipment.sync-delay-ms:300000}")
    public void process() {
        if (!properties.canRead(connection)) return;
        var ids = shipments.findLiveGhtkToRead(GhtkShipmentService.FOLLOWED, RetailShipmentStatus.PREPARING, PageRequest.of(0, 100));
        for (String id : ids) {
            try {
                ghtk.sync(id);
            } catch (RuntimeException exception) {
                log.warn("GHTK status read deferred for shipment {} ({})", id, exception.getClass().getSimpleName());
            }
        }
    }
}
