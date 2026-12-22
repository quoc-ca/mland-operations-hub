package edu.fpt.sep490_g22.ppswbs_backend.features.readyringsales.service;

import edu.fpt.sep490_g22.ppswbs_backend.features.readyringsales.dao.RetailOrderRepository;
import lombok.RequiredArgsConstructor;
import lombok.extern.slf4j.Slf4j;
import org.springframework.boot.autoconfigure.condition.ConditionalOnProperty;
import org.springframework.data.domain.PageRequest;
import org.springframework.scheduling.annotation.Scheduled;
import org.springframework.stereotype.Component;

/**
 * FR-08-074, T109: sends the FE-06 earn of delivered or picked-up orders and the restoration of orders cancelled after
 * payment, each in its own transaction after the change has committed, and retries what is still PENDING. It needs no
 * payment gateway, so it also runs on the local profile; switch it off with {@code retail.benefit-outcomes.enabled=false}.
 */
@Component
@ConditionalOnProperty(name = "retail.benefit-outcomes.enabled", havingValue = "true", matchIfMissing = true)
@RequiredArgsConstructor
@Slf4j
public class RetailBenefitOutcomeJob {
    private final RetailOrderRepository orders;
    private final RetailBenefitOutcomeService outcomes;

    @Scheduled(fixedDelayString = "${retail.benefit-outcomes.delay-ms:15000}")
    public void process() {
        for (String orderId : orders.findBenefitOutcomesPending(PageRequest.of(0, 100))) {
            try {
                outcomes.process(orderId);
            } catch (RuntimeException exception) {
                log.warn("Retail benefit outcome deferred for order {} ({})", orderId, exception.getClass().getSimpleName());
            }
        }
    }
}
