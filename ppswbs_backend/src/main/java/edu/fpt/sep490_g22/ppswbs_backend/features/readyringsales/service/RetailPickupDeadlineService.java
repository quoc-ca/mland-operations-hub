package edu.fpt.sep490_g22.ppswbs_backend.features.readyringsales.service;

import edu.fpt.sep490_g22.ppswbs_backend.features.readyringsales.dao.RetailOrderRepository;
import edu.fpt.sep490_g22.ppswbs_backend.features.readyringsales.entity.PaymentState;
import edu.fpt.sep490_g22.ppswbs_backend.features.readyringsales.entity.RetailOrder;
import edu.fpt.sep490_g22.ppswbs_backend.features.readyringsales.entity.RetailRefundCause;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Isolation;
import org.springframework.transaction.annotation.Transactional;

import java.time.Clock;
import java.time.Instant;

/**
 * FR-08-069: a paid pickup order still not handed over at its deadline is cancelled ("Quá 72 giờ không đến nhận"),
 * its goods go back on sale at the branch at once and a goods-only refund request is created, all in one transaction.
 * The order row is locked first, so a handover racing the deadline either completes first or is refused after.
 */
@Service
public class RetailPickupDeadlineService {
    private final RetailOrderRepository orders;
    private final RetailRefundService refunds;
    private final RetailStockReturnService stock;
    private final Clock clock;

    @Autowired
    public RetailPickupDeadlineService(RetailOrderRepository orders, RetailRefundService refunds, RetailStockReturnService stock) {
        this(orders, refunds, stock, Clock.systemUTC());
    }

    RetailPickupDeadlineService(RetailOrderRepository orders, RetailRefundService refunds, RetailStockReturnService stock,
                                Clock clock) {
        this.orders = orders;
        this.refunds = refunds;
        this.stock = stock;
        this.clock = clock;
    }

    /** Cancels the order when it is still due; false (nothing changed) when it was handed over or already ended. */
    @Transactional(isolation = Isolation.READ_COMMITTED)
    public boolean expire(String orderId) {
        RetailOrder order = orders.lockOrder(orderId).orElse(null);
        Instant now = Instant.now(clock);
        if (order == null || order.getPickupDeadline() == null || now.isBefore(order.getPickupDeadline())
            || order.isCancelledAfterPayment() || order.getPaymentState() != PaymentState.PAID
            || "PICKED_UP".equals(order.getFulfilmentState())) {
            return false;
        }
        order.cancelAfterPayment(RetailRefundCause.PICKUP_NOT_COLLECTED, now);
        refunds.request(order, RetailRefundCause.PICKUP_NOT_COLLECTED, now);
        stock.returnStock(order);
        return true;
    }
}
