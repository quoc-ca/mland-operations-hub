package edu.fpt.sep490_g22.ppswbs_backend.features.personalization;

import edu.fpt.sep490_g22.ppswbs_backend.features.personalization.dao.MemberPersonalizationSettingRepository;
import edu.fpt.sep490_g22.ppswbs_backend.features.personalization.dao.MemberProductViewRepository;
import edu.fpt.sep490_g22.ppswbs_backend.features.personalization.dao.PersonalizationAuditEventRepository;
import edu.fpt.sep490_g22.ppswbs_backend.features.personalization.entity.MemberPersonalizationSetting;
import edu.fpt.sep490_g22.ppswbs_backend.features.personalization.entity.MemberProductView;
import edu.fpt.sep490_g22.ppswbs_backend.features.personalization.entity.PersonalizationState;
import edu.fpt.sep490_g22.ppswbs_backend.features.personalization.service.PersonalizationSettingService;
import edu.fpt.sep490_g22.ppswbs_backend.features.personalization.service.ProductViewRetentionJob;
import edu.fpt.sep490_g22.ppswbs_backend.features.personalization.service.ProductViewService;
import edu.fpt.sep490_g22.ppswbs_backend.features.productmanagement.facade.CatalogueSalesFacade;
import edu.fpt.sep490_g22.ppswbs_backend.features.productmanagement.facade.ProductCategoryRef;
import org.junit.jupiter.api.AfterEach;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.test.context.ActiveProfiles;
import org.springframework.test.context.bean.override.mockito.MockitoSpyBean;
import org.springframework.transaction.support.TransactionTemplate;

import java.time.Duration;
import java.time.Instant;
import java.time.temporal.ChronoUnit;
import java.util.ArrayList;
import java.util.List;
import java.util.Map;
import java.util.concurrent.CountDownLatch;
import java.util.concurrent.ExecutorService;
import java.util.concurrent.Executors;
import java.util.concurrent.Future;
import java.util.concurrent.ThreadLocalRandom;
import java.util.concurrent.TimeUnit;

import static org.assertj.core.api.Assertions.assertThat;
import static org.mockito.Mockito.doReturn;
import static org.mockito.Mockito.reset;

/**
 * 015 T016/T017 evidence on the disposable MySQL test database (profile personalization-mysql-test): parallel views of
 * one product keep one row (research R5), nothing is stored when the state is not ON or the product is unknown or
 * unpublished, a recording waits for a concurrent switch to OFF and then stores nothing, the 30-minute window, and the
 * retention purge removes a 91-day-old row and keeps an 89-day-old one (WF-06).
 *
 * <p>Product publication comes from FE-02 through {@link CatalogueSalesFacade}; the spy answers "published" for the
 * random product IDs of a test and passes every other ID to the real facade, which reports it as unknown. Members and
 * products are random high IDs and their rows are deleted after each test.
 */
@SpringBootTest(webEnvironment = SpringBootTest.WebEnvironment.NONE)
@ActiveProfiles("personalization-mysql-test")
class ProductViewMySqlIT {

    @Autowired private ProductViewService service;
    @Autowired private ProductViewRetentionJob retention;
    @Autowired private PersonalizationSettingService settingService;
    @Autowired private MemberPersonalizationSettingRepository settings;
    @Autowired private MemberProductViewRepository views;
    @Autowired private PersonalizationAuditEventRepository audits;
    @Autowired private TransactionTemplate transaction;
    @MockitoSpyBean private CatalogueSalesFacade catalogue;

    private final List<Long> members = new ArrayList<>();

    private long newMember() {
        long id = ThreadLocalRandom.current().nextLong(9_000_000_000L, 9_900_000_000L);
        members.add(id);
        return id;
    }

    private long member(PersonalizationState state) {
        long member = newMember();
        settingService.update(member, state);
        return member;
    }

    private static long newProductId() {
        return ThreadLocalRandom.current().nextLong(8_000_000_000L, 8_900_000_000L);
    }

    private long product(boolean published) {
        long product = newProductId();
        doReturn(Map.of(product, new ProductCategoryRef(product, 1L, "Nhẫn thử", published)))
                .when(catalogue).categoriesOfProducts(List.of(product));
        return product;
    }

    private List<MemberProductView> viewsOf(long member) {
        return views.findByMemberAccountIdAndViewedAtAfterOrderByViewedAtDesc(member, Instant.EPOCH);
    }

    @AfterEach
    void cleanUp() {
        reset(catalogue);
        for (long member : members) {
            views.deleteAll(viewsOf(member));
            settings.findById(member).ifPresent(settings::delete);
            audits.deleteAll(audits.findByMemberAccountIdOrderByIdAsc(member));
        }
    }

    @Test
    void twoParallelViewsOfTheSameProductKeepOneRow() throws Exception {
        long member = member(PersonalizationState.ON);
        for (int round = 0; round < 5; round++) {
            long product = product(true);
            CountDownLatch start = new CountDownLatch(1);
            ExecutorService pool = Executors.newFixedThreadPool(2);
            try {
                List<Future<Boolean>> results = new ArrayList<>();
                for (int i = 0; i < 2; i++) {
                    results.add(pool.submit(() -> {
                        start.await();
                        return service.record(member, product);
                    }));
                }
                start.countDown();
                int stored = 0;
                for (Future<Boolean> result : results) {
                    stored += result.get(60, TimeUnit.SECONDS) ? 1 : 0;
                }
                assertThat(stored).as("round %d", round).isEqualTo(1);
            } finally {
                pool.shutdownNow();
            }
            assertThat(viewsOf(member)).filteredOn(v -> v.getProductId() == product).hasSize(1);
        }
        assertThat(viewsOf(member)).hasSize(5);
    }

    @Test
    void anOffOrUnansweredMemberStoresNothing() {
        long product = product(true);
        long off = member(PersonalizationState.OFF);
        long unanswered = newMember();

        assertThat(service.record(off, product)).isFalse();
        assertThat(service.record(unanswered, product)).isFalse();

        assertThat(viewsOf(off)).isEmpty();
        assertThat(viewsOf(unanswered)).isEmpty();
        assertThat(settings.findById(unanswered)).as("recording never answers for the Member").isEmpty();
    }

    @Test
    void anUnknownOrUnpublishedProductStoresNothing() {
        long member = member(PersonalizationState.ON);
        long unknown = newProductId();
        long hidden = product(false);

        assertThat(catalogue.categoriesOfProducts(List.of(unknown))).as("real facade").isEmpty();
        assertThat(service.record(member, unknown)).isFalse();
        assertThat(service.record(member, hidden)).isFalse();

        assertThat(viewsOf(member)).isEmpty();
    }

    @Test
    void onlyOneRecordPerProductInside30MinutesAndTheRecordHoldsOnlyMemberProductAndTime() {
        long member = member(PersonalizationState.ON);
        long recent = product(true);
        long older = product(true);
        Instant now = Instant.now().truncatedTo(ChronoUnit.MICROS);
        views.saveAll(List.of(
                MemberProductView.of(member, recent, now.minus(29, ChronoUnit.MINUTES)),
                MemberProductView.of(member, older, now.minus(31, ChronoUnit.MINUTES))));

        assertThat(service.record(member, recent)).isFalse();
        assertThat(service.record(member, older)).isTrue();
        assertThat(service.record(member, older)).isFalse();

        List<MemberProductView> stored = viewsOf(member);
        assertThat(stored).hasSize(3);
        MemberProductView newest = stored.getFirst();
        assertThat(newest.getProductId()).isEqualTo(older);
        assertThat(newest.getMemberAccountId()).isEqualTo(member);
        assertThat(Duration.between(newest.getViewedAt(), Instant.now()).abs()).isLessThan(Duration.ofMinutes(1));
        assertThat(audits.findByMemberAccountIdOrderByIdAsc(member)).as("only the opt-in is audited").hasSize(1);
    }

    @Test
    void aRecordingWaitsForAConcurrentSwitchToOffAndThenStoresNothing() throws Exception {
        long member = member(PersonalizationState.ON);
        long product = product(true);
        CountDownLatch switched = new CountDownLatch(1);
        CountDownLatch commit = new CountDownLatch(1);
        ExecutorService pool = Executors.newFixedThreadPool(2);
        try {
            // A switch to OFF that holds the Member's lock and has not committed yet.
            Future<?> off = pool.submit(() -> transaction.executeWithoutResult(status -> {
                MemberPersonalizationSetting row = settings.findForUpdate(member).orElseThrow();
                row.change(PersonalizationState.OFF, Instant.now().truncatedTo(ChronoUnit.MICROS));
                settings.saveAndFlush(row);
                switched.countDown();
                try {
                    commit.await(30, TimeUnit.SECONDS);
                } catch (InterruptedException interrupted) {
                    Thread.currentThread().interrupt();
                }
            }));
            assertThat(switched.await(30, TimeUnit.SECONDS)).isTrue();
            Future<Boolean> recording = pool.submit(() -> service.record(member, product));

            Thread.sleep(1_000);
            assertThat(recording.isDone()).as("blocked by the Member's lock").isFalse();
            commit.countDown();
            off.get(30, TimeUnit.SECONDS);

            assertThat(recording.get(30, TimeUnit.SECONDS)).isFalse();
        } finally {
            commit.countDown();
            pool.shutdownNow();
        }
        assertThat(viewsOf(member)).isEmpty();
    }

    @Test
    void thePurgeRemovesRowsOlderThan90DaysOfEveryMemberAndKeepsNewerOnes() {
        long member = newMember();
        long other = newMember();
        Instant now = Instant.now().truncatedTo(ChronoUnit.MICROS);
        views.saveAll(List.of(
                MemberProductView.of(member, 31L, now.minus(91, ChronoUnit.DAYS)),
                MemberProductView.of(member, 32L, now.minus(89, ChronoUnit.DAYS)),
                MemberProductView.of(other, 31L, now.minus(91, ChronoUnit.DAYS))));

        assertThat(retention.purgeOlderThan(now.minus(90, ChronoUnit.DAYS))).isGreaterThanOrEqualTo(2);

        assertThat(viewsOf(member)).extracting(MemberProductView::getProductId).containsExactly(32L);
        assertThat(viewsOf(other)).isEmpty();
        assertThat(retention.purgeOlderThan(now.minus(90, ChronoUnit.DAYS))).as("repeat is harmless").isZero();
        assertThat(viewsOf(member)).hasSize(1);
    }

    @Test
    void theScheduledEntryPointPurgesWithTheRealClock() {
        long member = newMember();
        Instant now = Instant.now().truncatedTo(ChronoUnit.MICROS);
        views.saveAll(List.of(
                MemberProductView.of(member, 41L, now.minus(91, ChronoUnit.DAYS)),
                MemberProductView.of(member, 42L, now.minus(1, ChronoUnit.DAYS))));

        retention.purgeScheduled();

        assertThat(viewsOf(member)).extracting(MemberProductView::getProductId).containsExactly(42L);
    }
}
