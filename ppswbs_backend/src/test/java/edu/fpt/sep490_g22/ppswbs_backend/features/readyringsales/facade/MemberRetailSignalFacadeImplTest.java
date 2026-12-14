package edu.fpt.sep490_g22.ppswbs_backend.features.readyringsales.facade;

import edu.fpt.sep490_g22.ppswbs_backend.features.readyringsales.dao.MemberRetailSignalRepository;
import edu.fpt.sep490_g22.ppswbs_backend.features.readyringsales.entity.PaymentState;
import org.junit.jupiter.api.Test;
import org.mockito.ArgumentCaptor;
import org.springframework.data.domain.Pageable;

import java.time.Instant;
import java.util.List;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.ArgumentMatchers.eq;
import static org.mockito.Mockito.mock;
import static org.mockito.Mockito.verify;
import static org.mockito.Mockito.verifyNoInteractions;
import static org.mockito.Mockito.when;

/** 015 T008 (unit): mapping and argument rules of {@link MemberRetailSignalFacadeImpl}; the JPQL is covered by the MySQL IT. */
class MemberRetailSignalFacadeImplTest {

    private static final Instant SINCE = Instant.parse("2026-09-02T00:00:00Z");

    private final MemberRetailSignalRepository repository = mock(MemberRetailSignalRepository.class);
    private final MemberRetailSignalFacade facade = new MemberRetailSignalFacadeImpl(repository);

    record Paid(Long variantId, Instant paidAt) implements MemberRetailSignalRepository.PaidLineView {
        @Override public Long getVariantId() { return variantId; }
        @Override public Instant getPaidAt() { return paidAt; }
    }

    record Cart(Long variantId, Instant addedAt) implements MemberRetailSignalRepository.CartLineView {
        @Override public Long getVariantId() { return variantId; }
        @Override public Instant getAddedAt() { return addedAt; }
    }

    record Sold(Long variantId, Long quantity) implements MemberRetailSignalRepository.VariantSalesView {
        @Override public Long getVariantId() { return variantId; }
        @Override public Long getQuantity() { return quantity; }
    }

    @Test
    void paidLinesUseThePaidStateAndKeepTheRepositoryOrder() {
        Instant first = Instant.parse("2026-10-01T01:00:00Z");
        Instant second = Instant.parse("2026-11-01T01:00:00Z");
        when(repository.findPaidLines(7L, PaymentState.PAID, SINCE))
                .thenReturn(List.of(new Paid(11L, first), new Paid(12L, second)));

        assertThat(facade.paidLinesSince(7L, SINCE)).containsExactly(
                new MemberRetailSignalFacade.PurchasedLine(11L, first),
                new MemberRetailSignalFacade.PurchasedLine(12L, second));
    }

    /** 015 T041: the exclusion read uses the paid state and passes no time bound. */
    @Test
    void purchasedVariantIdsUseThePaidStateAndKeepTheRepositoryOrder() {
        when(repository.findPurchasedVariantIds(7L, PaymentState.PAID)).thenReturn(List.of(11L, 12L));

        assertThat(facade.purchasedVariantIds(7L)).containsExactly(11L, 12L);
        assertThat(facade.purchasedVariantIds(8L)).isEmpty();
        verify(repository).findPurchasedVariantIds(7L, PaymentState.PAID);
    }

    @Test
    void cartLinesAreMappedWithTheirAddedTime() {
        Instant added = Instant.parse("2026-11-30T10:00:00Z");
        when(repository.findCartLines(7L)).thenReturn(List.of(new Cart(21L, added)));

        assertThat(facade.currentCartLines(7L))
                .containsExactly(new MemberRetailSignalFacade.CartLineSignal(21L, added));
        assertThat(facade.currentCartLines(8L)).isEmpty();
    }

    @Test
    void bestSellersAskForTheFirstPageOfTheLimit() {
        when(repository.findBestSelling(eq(PaymentState.PAID), eq(SINCE), any(Pageable.class)))
                .thenReturn(List.of(new Sold(31L, 6L), new Sold(32L, 3L)));

        assertThat(facade.bestSellingVariants(SINCE, 8)).containsExactly(
                new MemberRetailSignalFacade.VariantSales(31L, 6L),
                new MemberRetailSignalFacade.VariantSales(32L, 3L));

        ArgumentCaptor<Pageable> page = ArgumentCaptor.forClass(Pageable.class);
        verify(repository).findBestSelling(eq(PaymentState.PAID), eq(SINCE), page.capture());
        assertThat(page.getValue().getPageNumber()).isZero();
        assertThat(page.getValue().getPageSize()).isEqualTo(8);
    }

    @Test
    void invalidArgumentsAreRejectedBeforeAnyQuery() {
        assertThatThrownBy(() -> facade.bestSellingVariants(SINCE, 0)).isInstanceOf(IllegalArgumentException.class);
        assertThatThrownBy(() -> facade.bestSellingVariants(null, 8)).isInstanceOf(NullPointerException.class);
        assertThatThrownBy(() -> facade.paidLinesSince(7L, null)).isInstanceOf(NullPointerException.class);
        verifyNoInteractions(repository);
    }
}
