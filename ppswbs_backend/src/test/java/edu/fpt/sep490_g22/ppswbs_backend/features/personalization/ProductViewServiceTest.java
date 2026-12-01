package edu.fpt.sep490_g22.ppswbs_backend.features.personalization;

import edu.fpt.sep490_g22.ppswbs_backend.features.personalization.dao.MemberProductViewRepository;
import edu.fpt.sep490_g22.ppswbs_backend.features.personalization.entity.MemberPersonalizationSetting;
import edu.fpt.sep490_g22.ppswbs_backend.features.personalization.entity.MemberProductView;
import edu.fpt.sep490_g22.ppswbs_backend.features.personalization.entity.PersonalizationState;
import edu.fpt.sep490_g22.ppswbs_backend.features.personalization.service.PersonalizationAuditService;
import edu.fpt.sep490_g22.ppswbs_backend.features.personalization.service.PersonalizationSettingService;
import edu.fpt.sep490_g22.ppswbs_backend.features.personalization.service.ProductViewRetentionJob;
import edu.fpt.sep490_g22.ppswbs_backend.features.personalization.service.ProductViewService;
import edu.fpt.sep490_g22.ppswbs_backend.features.productmanagement.facade.CatalogueSalesFacade;
import edu.fpt.sep490_g22.ppswbs_backend.features.productmanagement.facade.ProductCategoryRef;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.extension.ExtendWith;
import org.mockito.ArgumentCaptor;
import org.mockito.InOrder;
import org.mockito.Mock;
import org.mockito.junit.jupiter.MockitoExtension;
import org.springframework.beans.factory.ObjectProvider;
import org.springframework.dao.CannotAcquireLockException;
import org.springframework.transaction.PlatformTransactionManager;
import org.springframework.transaction.TransactionStatus;

import java.time.Clock;
import java.time.Instant;
import java.time.ZoneOffset;
import java.util.List;
import java.util.Map;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatCode;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.Mockito.inOrder;
import static org.mockito.Mockito.mock;
import static org.mockito.Mockito.never;
import static org.mockito.Mockito.verify;
import static org.mockito.Mockito.verifyNoInteractions;
import static org.mockito.Mockito.when;

/**
 * 015 T014/T016/T017 unit rules of view recording (WF-03) and the retention purge (WF-06): the lock is taken first,
 * nothing is stored unless the state is ON, the product is known and published and no record of it exists in the last
 * 30 minutes; the record holds only Member, product and time. Locking, parallel requests and the real purge on MySQL
 * are in {@code ProductViewMySqlIT}.
 */
@ExtendWith(MockitoExtension.class)
class ProductViewServiceTest {

    private static final long MEMBER = 42L;
    private static final long PRODUCT = 7L;
    private static final Instant NOW = Instant.parse("2026-12-01T03:00:00.123456789Z");
    private static final Instant NOW_MICROS = Instant.parse("2026-12-01T03:00:00.123456Z");
    private static final Instant EARLIER = Instant.parse("2026-11-20T08:00:00Z");

    @Mock private PersonalizationSettingService settings;
    @Mock private MemberProductViewRepository views;
    @Mock private PersonalizationAuditService audit;
    @Mock private CatalogueSalesFacade catalogue;

    private ProductViewService service;

    @BeforeEach
    void setUp() {
        service = new ProductViewService(settings, views, audit, catalogue, fixedClock());
    }

    @SuppressWarnings("unchecked")
    private static ObjectProvider<Clock> fixedClock() {
        ObjectProvider<Clock> clock = mock(ObjectProvider.class);
        when(clock.getIfAvailable(any())).thenReturn(Clock.fixed(NOW, ZoneOffset.UTC));
        return clock;
    }

    private void state(PersonalizationState state) {
        when(settings.lockOrNull(MEMBER)).thenReturn(MemberPersonalizationSetting.answer(MEMBER, state, EARLIER));
    }

    private void product(boolean published) {
        when(catalogue.categoriesOfProducts(List.of(PRODUCT))).thenReturn(Map.of(PRODUCT,
                new ProductCategoryRef(PRODUCT, 3L, "Nhẫn trơn", published)));
    }

    @Test
    void aMemberWhoNeverAnsweredStoresNothingAndTheCatalogueIsNotAsked() {
        when(settings.lockOrNull(MEMBER)).thenReturn(null);

        assertThat(service.record(MEMBER, PRODUCT)).isFalse();

        verifyNoInteractions(catalogue, views);
    }

    @Test
    void anOffMemberStoresNothingAndTheCatalogueIsNotAsked() {
        state(PersonalizationState.OFF);

        assertThat(service.record(MEMBER, PRODUCT)).isFalse();

        verifyNoInteractions(catalogue, views);
    }

    @Test
    void anUnknownProductStoresNothing() {
        state(PersonalizationState.ON);
        when(catalogue.categoriesOfProducts(List.of(PRODUCT))).thenReturn(Map.of());

        assertThat(service.record(MEMBER, PRODUCT)).isFalse();

        verifyNoInteractions(views);
    }

    @Test
    void anUnpublishedProductStoresNothing() {
        state(PersonalizationState.ON);
        product(false);

        assertThat(service.record(MEMBER, PRODUCT)).isFalse();

        verifyNoInteractions(views);
    }

    @Test
    void aRecordOfTheSameProductInTheLast30MinutesStopsANewOne() {
        state(PersonalizationState.ON);
        product(true);
        when(views.existsByMemberAccountIdAndProductIdAndViewedAtAfter(MEMBER, PRODUCT,
                NOW_MICROS.minusSeconds(30 * 60))).thenReturn(true);

        assertThat(service.record(MEMBER, PRODUCT)).isFalse();

        verify(views, never()).save(any());
    }

    @Test
    void anOnMemberViewingAPublishedProductStoresOnlyMemberProductAndTimeAfterTakingTheLock() {
        state(PersonalizationState.ON);
        product(true);

        assertThat(service.record(MEMBER, PRODUCT)).isTrue();

        ArgumentCaptor<MemberProductView> saved = ArgumentCaptor.forClass(MemberProductView.class);
        InOrder order = inOrder(settings, catalogue, views);
        order.verify(settings).lockOrNull(MEMBER);
        order.verify(catalogue).categoriesOfProducts(List.of(PRODUCT));
        order.verify(views).existsByMemberAccountIdAndProductIdAndViewedAtAfter(MEMBER, PRODUCT,
                NOW_MICROS.minusSeconds(30 * 60));
        order.verify(views).save(saved.capture());
        assertThat(saved.getValue().getMemberAccountId()).isEqualTo(MEMBER);
        assertThat(saved.getValue().getProductId()).isEqualTo(PRODUCT);
        assertThat(saved.getValue().getViewedAt()).isEqualTo(NOW_MICROS);
        verifyNoInteractions(audit);
    }

    @Test
    void theScheduledPurgeUsesA90DayCutoff() {
        PlatformTransactionManager transactions = mock(PlatformTransactionManager.class);
        when(transactions.getTransaction(any())).thenReturn(mock(TransactionStatus.class));
        when(views.deleteOlderThan(any())).thenReturn(3);
        ProductViewRetentionJob job = new ProductViewRetentionJob(views, transactions, fixedClock());

        job.purgeScheduled();

        verify(views).deleteOlderThan(NOW.minusSeconds(90L * 24 * 60 * 60));
    }

    @Test
    void aFailedScheduledPurgeIsLoggedAndNotThrown() {
        PlatformTransactionManager transactions = mock(PlatformTransactionManager.class);
        when(transactions.getTransaction(any())).thenReturn(mock(TransactionStatus.class));
        when(views.deleteOlderThan(any())).thenThrow(new CannotAcquireLockException("busy"));
        ProductViewRetentionJob job = new ProductViewRetentionJob(views, transactions, fixedClock());

        assertThatCode(job::purgeScheduled).doesNotThrowAnyException();

        verify(transactions).rollback(any());
        verify(transactions, never()).commit(any());
    }
}
