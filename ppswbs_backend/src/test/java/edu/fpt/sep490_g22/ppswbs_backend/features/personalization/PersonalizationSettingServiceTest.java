package edu.fpt.sep490_g22.ppswbs_backend.features.personalization;

import edu.fpt.sep490_g22.ppswbs_backend.features.personalization.dao.MemberPersonalizationSettingRepository;
import edu.fpt.sep490_g22.ppswbs_backend.features.personalization.entity.MemberPersonalizationSetting;
import edu.fpt.sep490_g22.ppswbs_backend.features.personalization.entity.PersonalizationState;
import edu.fpt.sep490_g22.ppswbs_backend.features.personalization.service.PersonalizationAuditService;
import edu.fpt.sep490_g22.ppswbs_backend.features.personalization.service.PersonalizationSettingService;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.extension.ExtendWith;
import org.mockito.Mock;
import org.mockito.junit.jupiter.MockitoExtension;
import org.springframework.beans.factory.ObjectProvider;
import org.springframework.dao.CannotAcquireLockException;
import org.springframework.dao.DataIntegrityViolationException;
import org.springframework.transaction.PlatformTransactionManager;
import org.springframework.transaction.TransactionStatus;

import java.time.Clock;
import java.time.Instant;
import java.time.ZoneOffset;
import java.util.Optional;
import java.util.function.Supplier;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.ArgumentMatchers.eq;
import static org.mockito.Mockito.lenient;
import static org.mockito.Mockito.mock;
import static org.mockito.Mockito.never;
import static org.mockito.Mockito.times;
import static org.mockito.Mockito.verify;
import static org.mockito.Mockito.verifyNoInteractions;
import static org.mockito.Mockito.when;

/**
 * 015 T010/T013 unit rules of {@link PersonalizationSettingService} (WF-01, WF-02): NOT_ANSWERED without a row, first
 * answer creates the row, same state is a no-op without audit, a real change is audited once with its from/to states,
 * and a concurrent first answer re-runs the transaction once. Locking and rollback on MySQL are in
 * {@code PersonalizationSettingMySqlIT}.
 */
@ExtendWith(MockitoExtension.class)
class PersonalizationSettingServiceTest {

    private static final long MEMBER = 42L;
    private static final Instant NOW = Instant.parse("2026-12-01T03:00:00.123456789Z");
    private static final Instant NOW_MICROS = Instant.parse("2026-12-01T03:00:00.123456Z");
    private static final Instant EARLIER = Instant.parse("2026-11-20T08:00:00Z");

    @Mock private MemberPersonalizationSettingRepository settings;
    @Mock private PersonalizationAuditService audit;
    @Mock private PlatformTransactionManager transactionManager;

    private PersonalizationSettingService service;

    @BeforeEach
    void setUp() {
        lenient().when(transactionManager.getTransaction(any())).thenReturn(mock(TransactionStatus.class));
        @SuppressWarnings("unchecked")
        ObjectProvider<Clock> clock = mock(ObjectProvider.class);
        when(clock.getIfAvailable(any())).thenReturn(Clock.fixed(NOW, ZoneOffset.UTC));
        service = new PersonalizationSettingService(settings, audit, transactionManager, clock);
    }

    @Test
    void readWithoutARowIsNotAnsweredWithoutChangedAt() {
        when(settings.findById(MEMBER)).thenReturn(Optional.empty());

        PersonalizationSettingService.Setting setting = service.read(MEMBER);

        assertThat(setting.state()).isEqualTo(PersonalizationState.NOT_ANSWERED);
        assertThat(setting.changedAt()).isNull();
    }

    @Test
    void readReturnsTheStoredStateAndTime() {
        when(settings.findById(MEMBER)).thenReturn(Optional.of(
                MemberPersonalizationSetting.answer(MEMBER, PersonalizationState.OFF, EARLIER)));

        assertThat(service.read(MEMBER)).isEqualTo(
                new PersonalizationSettingService.Setting(PersonalizationState.OFF, EARLIER));
    }

    @Test
    void firstAnswerCreatesTheRowAndAuditsFromNotAnswered() {
        when(settings.findForUpdate(MEMBER)).thenReturn(Optional.empty());
        when(settings.saveAndFlush(any())).thenAnswer(call -> call.getArgument(0));

        PersonalizationSettingService.Setting result = service.update(MEMBER, PersonalizationState.ON);

        assertThat(result).isEqualTo(new PersonalizationSettingService.Setting(PersonalizationState.ON, NOW_MICROS));
        verify(audit).settingChanged(MEMBER, PersonalizationState.NOT_ANSWERED, PersonalizationState.ON, NOW_MICROS);
        verify(transactionManager).commit(any());
    }

    @Test
    void sameStateIsANoOpWithoutAudit() {
        MemberPersonalizationSetting row = MemberPersonalizationSetting.answer(MEMBER, PersonalizationState.OFF, EARLIER);
        when(settings.findForUpdate(MEMBER)).thenReturn(Optional.of(row));

        PersonalizationSettingService.Setting result = service.update(MEMBER, PersonalizationState.OFF);

        assertThat(result).isEqualTo(new PersonalizationSettingService.Setting(PersonalizationState.OFF, EARLIER));
        verifyNoInteractions(audit);
        verify(settings, never()).saveAndFlush(any());
    }

    @Test
    void realChangeUpdatesTimeAndIsAuditedOnce() {
        MemberPersonalizationSetting row = MemberPersonalizationSetting.answer(MEMBER, PersonalizationState.ON, EARLIER);
        when(settings.findForUpdate(MEMBER)).thenReturn(Optional.of(row));

        PersonalizationSettingService.Setting result = service.update(MEMBER, PersonalizationState.OFF);

        assertThat(result).isEqualTo(new PersonalizationSettingService.Setting(PersonalizationState.OFF, NOW_MICROS));
        verify(audit, times(1)).settingChanged(MEMBER, PersonalizationState.ON, PersonalizationState.OFF, NOW_MICROS);
    }

    @Test
    void notAnsweredCannotBeChosen() {
        assertThatThrownBy(() -> service.update(MEMBER, PersonalizationState.NOT_ANSWERED))
                .isInstanceOf(IllegalArgumentException.class);
        verifyNoInteractions(settings, audit, transactionManager);
    }

    @Test
    void aConcurrentFirstAnswerReRunsOnceAndThenLocksTheWinnersRow() {
        MemberPersonalizationSetting winner = MemberPersonalizationSetting.answer(MEMBER, PersonalizationState.OFF,
                EARLIER);
        when(settings.findForUpdate(MEMBER)).thenReturn(Optional.empty(), Optional.of(winner));
        when(settings.saveAndFlush(any())).thenThrow(new DataIntegrityViolationException("duplicate key"));

        PersonalizationSettingService.Setting result = service.update(MEMBER, PersonalizationState.ON);

        assertThat(result.state()).isEqualTo(PersonalizationState.ON);
        verify(transactionManager).rollback(any());
        verify(transactionManager).commit(any());
        verify(audit).settingChanged(MEMBER, PersonalizationState.OFF, PersonalizationState.ON, NOW_MICROS);
        verify(audit, never()).settingChanged(eq(MEMBER), eq(PersonalizationState.NOT_ANSWERED), any(), any());
    }

    @Test
    void aDeadlockOnTheFirstAnswerIsAlsoReRun() {
        when(settings.findForUpdate(MEMBER)).thenReturn(Optional.empty());
        when(settings.saveAndFlush(any()))
                .thenThrow(new CannotAcquireLockException("deadlock"))
                .thenAnswer(call -> call.getArgument(0));

        assertThat(service.update(MEMBER, PersonalizationState.OFF).state()).isEqualTo(PersonalizationState.OFF);
        verify(audit, times(1)).settingChanged(MEMBER, PersonalizationState.NOT_ANSWERED, PersonalizationState.OFF,
                NOW_MICROS);
    }

    @Test
    void givesUpAfterTheSecondConflict() {
        when(settings.findForUpdate(MEMBER)).thenReturn(Optional.empty());
        Supplier<RuntimeException> conflict = () -> new DataIntegrityViolationException("duplicate key");
        when(settings.saveAndFlush(any())).thenThrow(conflict.get(), conflict.get());

        assertThatThrownBy(() -> service.update(MEMBER, PersonalizationState.ON))
                .isInstanceOf(DataIntegrityViolationException.class);
        verify(settings, times(2)).saveAndFlush(any());
        verify(transactionManager, times(2)).rollback(any());
        verifyNoInteractions(audit);
    }
}
