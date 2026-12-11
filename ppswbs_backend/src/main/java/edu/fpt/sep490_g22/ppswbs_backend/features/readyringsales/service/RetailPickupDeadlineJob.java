package edu.fpt.sep490_g22.ppswbs_backend.features.readyringsales.service;

import edu.fpt.sep490_g22.ppswbs_backend.features.readyringsales.dao.RetailOrderRepository;
import lombok.RequiredArgsConstructor;
import lombok.extern.slf4j.Slf4j;
import org.springframework.boot.autoconfigure.condition.ConditionalOnProperty;
import org.springframework.data.domain.PageRequest;
import org.springframework.scheduling.annotation.Scheduled;
import org.springframework.stereotype.Component;

import java.time.Instant;

/**
 * FR-08-069: bounded scan of paid pickup orders past their deadline; each order is locked and rechecked by
 * {@link RetailPickupDeadlineService}. It needs no payment gateway, so it also runs on the local profile; switch it off
 * with {@code retail.pickup-deadline.enabled=false}.
 */
@Component
@ConditionalOnProperty(name = "retail.pickup-deadline.enabled", havingValue = "true", matchIfMissing = true)
@RequiredArgsConstructor
@Slf4j
public class RetailPickupDeadlineJob {
    private final RetailOrderRepository orders;
    private final RetailPickupDeadlineService deadlines;

    @Scheduled(fixedDelayString = "${retail.pickup-deadline.delay-ms:60000}")
    public void process() {
        for (String orderId : orders.findPickupDeadlinePassed(Instant.now(), PageRequest.of(0, 100))) {
            try {
                deadlines.expire(orderId);
            } catch (RuntimeException exception) {
                log.warn("Retail pickup deadline deferred order {} ({})", orderId, exception.getClass().getSimpleName());
            }
        }
    }
}
