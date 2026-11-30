package edu.fpt.sep490_g22.ppswbs_backend.features.custommanufacturing.service;

import lombok.RequiredArgsConstructor;
import lombok.extern.slf4j.Slf4j;
import org.springframework.scheduling.annotation.Scheduled;
import org.springframework.stereotype.Component;

/**
 * Periodically cancels unpaid custom orders whose Manager-approved quote validity window (24-72h)
 * has elapsed in {@code Asia/Ho_Chi_Minh}.
 */
@Component
@RequiredArgsConstructor
@Slf4j
public class CustomOrderExpiryScheduler {

    private final CustomOrderService customOrderService;

    @Scheduled(fixedDelay = 60_000L, initialDelay = 30_000L)
    public void expireOverdueQuotes() {
        try {
            int expired = customOrderService.expireOverduePendingOrders();
            if (expired > 0) {
                log.info("Auto-cancelled {} overdue FULL_PAYMENT_PENDING custom order(s)", expired);
            }
        } catch (Exception ex) {
            log.warn("CustomOrderExpiryScheduler sweep failed: {}", ex.getMessage());
        }
    }
}
