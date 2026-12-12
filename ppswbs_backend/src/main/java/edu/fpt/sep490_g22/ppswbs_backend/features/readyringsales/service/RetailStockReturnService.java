package edu.fpt.sep490_g22.ppswbs_backend.features.readyringsales.service;

import edu.fpt.sep490_g22.ppswbs_backend.features.productmanagement.facade.BranchVariant;
import edu.fpt.sep490_g22.ppswbs_backend.features.productmanagement.facade.CatalogueSalesException;
import edu.fpt.sep490_g22.ppswbs_backend.features.productmanagement.facade.CatalogueSalesFacade;
import edu.fpt.sep490_g22.ppswbs_backend.features.readyringsales.entity.RetailOrder;
import lombok.RequiredArgsConstructor;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Propagation;
import org.springframework.transaction.annotation.Transactional;

import java.math.BigInteger;
import java.nio.charset.StandardCharsets;
import java.util.List;
import java.util.Map;
import java.util.UUID;

/**
 * Puts the goods of a cancelled paid branch order back on sale at its branch (FR-08-069, FR-08-073). The sale was
 * recorded in FE-02 when the order was paid; this adds the same quantities back through
 * {@link CatalogueSalesFacade#recordReturnedSale}, once per order × size × branch, so a repeated call changes nothing.
 * The hold rows stay SETTLED.
 */
@Service
@RequiredArgsConstructor
public class RetailStockReturnService {
    private final CatalogueSalesFacade catalogue;

    @Transactional(propagation = Propagation.MANDATORY)
    public void returnStock(RetailOrder order) {
        if (!order.isCancelledAfterPayment()) {
            throw new IllegalStateException("Only a paid branch order cancelled after payment returns its goods");
        }
        Map<BranchVariant, Integer> quantities = RetailBranchOrderKeys.quantities(order);
        List<BranchVariant> keys = quantities.keySet().stream().sorted().toList();
        if (keys.isEmpty()) return;
        try {
            catalogue.withLockedHistoricalBranchContext(order.getGroupedCheckout().getId(), keys, context -> {
                for (BranchVariant key : keys) {
                    catalogue.recordReturnedSale(operationRef(order.getId(), key), key.variantId(), key.locationId(),
                        BigInteger.valueOf(quantities.get(key)));
                }
                return null;
            });
        } catch (CatalogueSalesException ex) {
            if (ex.reason() == CatalogueSalesException.Reason.DEPENDENCY_UNAVAILABLE) {
                throw new RetailIntegrationUnavailableException("Product stock is unavailable; try again");
            }
            throw new RetailConflictException("RETAIL_STOCK_RETURN_REFUSED",
                "Không trả được hàng về kho của chi nhánh; báo Quản lý kiểm tra sản phẩm.");
        }
    }

    static UUID operationRef(String orderId, BranchVariant key) {
        return UUID.nameUUIDFromBytes(("retail-returned:" + orderId + ":" + key.variantId() + ":" + key.locationId())
            .getBytes(StandardCharsets.UTF_8));
    }
}
