package edu.fpt.sep490_g22.ppswbs_backend.features.personalization;

import edu.fpt.sep490_g22.ppswbs_backend.features.personalization.dao.MemberPersonalizationSettingRepository;
import edu.fpt.sep490_g22.ppswbs_backend.features.personalization.dao.MemberProductViewRepository;
import edu.fpt.sep490_g22.ppswbs_backend.features.personalization.dao.PersonalizationAuditEventRepository;
import edu.fpt.sep490_g22.ppswbs_backend.features.personalization.entity.MemberPersonalizationSetting;
import edu.fpt.sep490_g22.ppswbs_backend.features.personalization.entity.MemberProductView;
import edu.fpt.sep490_g22.ppswbs_backend.features.personalization.entity.PersonalizationAuditEvent;
import edu.fpt.sep490_g22.ppswbs_backend.features.personalization.entity.PersonalizationState;
import edu.fpt.sep490_g22.ppswbs_backend.features.personalization.service.PersonalizationSettingService;
import edu.fpt.sep490_g22.ppswbs_backend.features.personalization.service.ProductViewService;
import org.junit.jupiter.api.AfterEach;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.test.context.ActiveProfiles;
import org.springframework.test.context.bean.override.mockito.MockitoSpyBean;
import org.springframework.transaction.IllegalTransactionStateException;
import org.springframework.transaction.support.TransactionTemplate;

import java.time.Instant;
import java.time.temporal.ChronoUnit;
import java.util.ArrayList;
import java.util.List;
import java.util.concurrent.Callable;
import java.util.concurrent.CountDownLatch;
import java.util.concurrent.ExecutorService;
import java.util.concurrent.Executors;
import java.util.concurrent.Future;
import java.util.concurrent.ThreadLocalRandom;
import java.util.concurrent.TimeUnit;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.Mockito.doThrow;
import static org.mockito.Mockito.reset;

/**
 * 015 T010/T011/T013 evidence on the disposable MySQL test database (profile personalization-mysql-test): parallel
 * first answers keep one row with consistent audit, a failed audit rolls the setting back (WF-02 failure 2), the lock
 * helper needs a caller transaction, and history deletion removes only the Member's views, keeps the setting and is
 * audited with its count (WF-04). Members are random high IDs and their rows are deleted after each test.
 */
@SpringBootTest(webEnvironment = SpringBootTest.WebEnvironment.NONE)
@ActiveProfiles("personalization-mysql-test")
class PersonalizationSettingMySqlIT {

    @Autowired private PersonalizationSettingService service;
    @Autowired private ProductViewService viewService;
    @Autowired private MemberPersonalizationSettingRepository settings;
    @Autowired private MemberProductViewRepository views;
    @Autowired private TransactionTemplate transaction;
    @MockitoSpyBean private PersonalizationAuditEventRepository audits;

    private final List<Long> members = new ArrayList<>();

    private long newMember() {
        long id = ThreadLocalRandom.current().nextLong(9_000_000_000L, 9_900_000_000L);
        members.add(id);
        return id;
    }

    @AfterEach
    void cleanUp() {
        reset(audits);
        for (long member : members) {
            views.deleteAll(views.findByMemberAccountIdAndViewedAtAfterOrderByViewedAtDesc(member, Instant.EPOCH));
            settings.deleteById(member);
            audits.deleteAll(audits.findByMemberAccountIdOrderByIdAsc(member));
        }
    }

    @Test
    void parallelFirstAnswersKeepOneRowAndAuditOnlyRealChanges() throws Exception {
        long member = newMember();
        int threads = 6;
        CountDownLatch start = new CountDownLatch(1);
        ExecutorService pool = Executors.newFixedThreadPool(threads);
        try {
            List<Future<PersonalizationSettingService.Setting>> results = new ArrayList<>();
            for (int i = 0; i < threads; i++) {
                PersonalizationState requested = i % 2 == 0 ? PersonalizationState.ON : PersonalizationState.OFF;
                Callable<PersonalizationSettingService.Setting> call = () -> {
                    start.await();
                    return service.update(member, requested);
                };
                results.add(pool.submit(call));
            }
            start.countDown();
            for (Future<PersonalizationSettingService.Setting> result : results) {
                assertThat(result.get(60, TimeUnit.SECONDS).state()).isIn(PersonalizationState.ON,
                        PersonalizationState.OFF);
            }
        } finally {
            pool.shutdownNow();
        }

        assertThat(settings.findById(member)).isPresent();
        PersonalizationState finalState = settings.findById(member).orElseThrow().getState();
        List<PersonalizationAuditEvent> trail = audits.findByMemberAccountIdOrderByIdAsc(member);
        // Exactly one creation; every later event is a real change chained from the previous state.
        assertThat(trail).isNotEmpty();
        assertThat(trail.getFirst().getFromState()).isEqualTo("NOT_ANSWERED");
        assertThat(trail).filteredOn(e -> "NOT_ANSWERED".equals(e.getFromState())).hasSize(1);
        for (int i = 1; i < trail.size(); i++) {
            assertThat(trail.get(i).getFromState()).isEqualTo(trail.get(i - 1).getToState());
            assertThat(trail.get(i).getToState()).isNotEqualTo(trail.get(i).getFromState());
        }
        assertThat(trail.getLast().getToState()).isEqualTo(finalState.name());
    }

    @Test
    void anUpdateWaitsForAnUncommittedFirstAnswerAndThenChangesItsRow() throws Exception {
        long member = newMember();
        CountDownLatch inserted = new CountDownLatch(1);
        CountDownLatch commit = new CountDownLatch(1);
        ExecutorService pool = Executors.newFixedThreadPool(2);
        try {
            // A racing first answer, inserted but not yet committed.
            Future<?> first = pool.submit(() -> transaction.executeWithoutResult(status -> {
                settings.saveAndFlush(MemberPersonalizationSetting.answer(member, PersonalizationState.OFF,
                        Instant.now().truncatedTo(ChronoUnit.MICROS)));
                inserted.countDown();
                try {
                    commit.await(30, TimeUnit.SECONDS);
                } catch (InterruptedException interrupted) {
                    Thread.currentThread().interrupt();
                }
            }));
            assertThat(inserted.await(30, TimeUnit.SECONDS)).isTrue();
            Future<PersonalizationSettingService.Setting> second =
                    pool.submit(() -> service.update(member, PersonalizationState.ON));

            Thread.sleep(1_000);
            assertThat(second.isDone()).as("blocked by the uncommitted row").isFalse();
            commit.countDown();
            first.get(30, TimeUnit.SECONDS);

            assertThat(second.get(30, TimeUnit.SECONDS).state()).isEqualTo(PersonalizationState.ON);
        } finally {
            commit.countDown();
            pool.shutdownNow();
        }
        assertThat(settings.findById(member).orElseThrow().getState()).isEqualTo(PersonalizationState.ON);
        assertThat(audits.findByMemberAccountIdOrderByIdAsc(member))
                .extracting(PersonalizationAuditEvent::getFromState, PersonalizationAuditEvent::getToState)
                .containsExactly(org.assertj.core.groups.Tuple.tuple("OFF", "ON"));
    }

    @Test
    void aFailedAuditRollsTheSettingBack() {
        long member = newMember();
        doThrow(new IllegalStateException("audit down")).when(audits).save(any(PersonalizationAuditEvent.class));

        assertThatThrownBy(() -> service.update(member, PersonalizationState.ON))
                .isInstanceOf(IllegalStateException.class);

        reset(audits);
        assertThat(settings.findById(member)).isEmpty();
        assertThat(service.read(member).state()).isEqualTo(PersonalizationState.NOT_ANSWERED);
    }

    @Test
    void lockOrNullNeedsTheCallersTransaction() {
        assertThatThrownBy(() -> service.lockOrNull(newMember()))
                .isInstanceOf(IllegalTransactionStateException.class);
    }

    @Test
    void deleteAllRemovesOnlyOwnViewsKeepsTheSettingAndAuditsTheCount() {
        long member = newMember();
        long other = newMember();
        service.update(member, PersonalizationState.ON);
        Instant now = Instant.now().truncatedTo(ChronoUnit.MICROS);
        views.saveAll(List.of(
                MemberProductView.of(member, 11L, now.minus(1, ChronoUnit.DAYS)),
                MemberProductView.of(member, 12L, now),
                MemberProductView.of(other, 11L, now)));

        assertThat(viewService.deleteAll(member)).isEqualTo(2);
        assertThat(viewService.deleteAll(member)).isZero();

        assertThat(views.findByMemberAccountIdAndViewedAtAfterOrderByViewedAtDesc(member, Instant.EPOCH)).isEmpty();
        assertThat(views.findByMemberAccountIdAndViewedAtAfterOrderByViewedAtDesc(other, Instant.EPOCH)).hasSize(1);
        assertThat(service.read(member).state()).isEqualTo(PersonalizationState.ON);
        List<PersonalizationAuditEvent> deletions = audits.findByMemberAccountIdOrderByIdAsc(member).stream()
                .filter(e -> PersonalizationAuditEvent.VIEW_HISTORY_DELETED.equals(e.getAction()))
                .toList();
        assertThat(deletions).extracting(PersonalizationAuditEvent::getDeletedCount).containsExactly(2, 0);
        assertThat(deletions).allSatisfy(e -> {
            assertThat(e.getFromState()).isNull();
            assertThat(e.getToState()).isNull();
        });
        assertThat(audits.findByMemberAccountIdOrderByIdAsc(other)).isEmpty();
    }

    @Test
    void deleteAllWorksForAMemberWhoNeverAnswered() {
        long member = newMember();

        assertThat(viewService.deleteAll(member)).isZero();

        assertThat(settings.findById(member)).isEmpty();
        assertThat(audits.findByMemberAccountIdOrderByIdAsc(member))
                .extracting(PersonalizationAuditEvent::getAction)
                .containsExactly(PersonalizationAuditEvent.VIEW_HISTORY_DELETED);
    }
}
