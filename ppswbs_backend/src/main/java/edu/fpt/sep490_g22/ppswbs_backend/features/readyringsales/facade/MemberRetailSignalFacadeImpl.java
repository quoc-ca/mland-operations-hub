package edu.fpt.sep490_g22.ppswbs_backend.features.readyringsales.facade;

import edu.fpt.sep490_g22.ppswbs_backend.features.readyringsales.dao.MemberRetailSignalRepository;
import edu.fpt.sep490_g22.ppswbs_backend.features.readyringsales.entity.PaymentState;
import org.springframework.data.domain.PageRequest;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.time.Instant;
import java.util.List;
import java.util.Objects;

/** FE-08 implementation of {@link MemberRetailSignalFacade} (015 T008). Package-private: callers use the interface. */
@Service
class MemberRetailSignalFacadeImpl implements MemberRetailSignalFacade {

    private final MemberRetailSignalRepository signals;

    MemberRetailSignalFacadeImpl(MemberRetailSignalRepository signals) {
        this.signals = signals;
    }

    @Override
    @Transactional(readOnly = true)
    public List<PurchasedLine> paidLinesSince(long memberAccountId, Instant since) {
        Objects.requireNonNull(since, "since");
        return signals.findPaidLines(memberAccountId, PaymentState.PAID, since).stream()
                .map(row -> new PurchasedLine(row.getVariantId(), row.getPaidAt()))
                .toList();
    }

    @Override
    @Transactional(readOnly = true)
    public List<Long> purchasedVariantIds(long memberAccountId) {
        return List.copyOf(signals.findPurchasedVariantIds(memberAccountId, PaymentState.PAID));
    }

    @Override
    @Transactional(readOnly = true)
    public List<CartLineSignal> currentCartLines(long memberAccountId) {
        return signals.findCartLines(memberAccountId).stream()
                .map(row -> new CartLineSignal(row.getVariantId(), row.getAddedAt()))
                .toList();
    }

    @Override
    @Transactional(readOnly = true)
    public List<VariantSales> bestSellingVariants(Instant since, int limit) {
        Objects.requireNonNull(since, "since");
        if (limit < 1) {
            throw new IllegalArgumentException("limit must be at least 1");
        }
        return signals.findBestSelling(PaymentState.PAID, since, PageRequest.of(0, limit)).stream()
                .map(row -> new VariantSales(row.getVariantId(), row.getQuantity()))
                .toList();
    }
}
