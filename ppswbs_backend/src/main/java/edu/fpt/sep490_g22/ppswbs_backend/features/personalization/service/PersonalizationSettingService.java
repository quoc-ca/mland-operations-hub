package edu.fpt.sep490_g22.ppswbs_backend.features.personalization.service;

import edu.fpt.sep490_g22.ppswbs_backend.features.personalization.dao.MemberPersonalizationSettingRepository;
import edu.fpt.sep490_g22.ppswbs_backend.features.personalization.entity.MemberPersonalizationSetting;
import edu.fpt.sep490_g22.ppswbs_backend.features.personalization.entity.PersonalizationState;
import org.springframework.beans.factory.ObjectProvider;
import org.springframework.dao.DataIntegrityViolationException;
import org.springframework.dao.PessimisticLockingFailureException;
import org.springframework.stereotype.Service;
import org.springframework.transaction.PlatformTransactionManager;
import org.springframework.transaction.TransactionDefinition;
import org.springframework.transaction.annotation.Propagation;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.transaction.support.TransactionTemplate;

import java.time.Clock;
import java.time.Instant;
import java.time.temporal.ChronoUnit;
import java.util.Objects;

/**
 * Reads and changes the Member's personalization state (015 T010, WF-01, WF-02, FR-018–020c). No row means
 * {@code NOT_ANSWERED}; only {@code ON} and {@code OFF} are stored, and no call returns a Member to unanswered.
 *
 * <p>Every change locks the Member's row (research R5). The first answer creates the row; when two first answers
 * race, the loser fails on the primary key (a deadlock is handled the same way) and its whole transaction is run
 * once more, which then finds and locks the winner's committed row (WF-02 step 3). Repeating the current state writes nothing and
 * is not audited.
 */
@Service
public class PersonalizationSettingService {

    /** First run plus one re-run after a concurrent first answer. */
    static final int MAX_ATTEMPTS = 2;

    private final MemberPersonalizationSettingRepository settings;
    private final PersonalizationAuditService audit;
    private final TransactionTemplate transaction;
    private final Clock clock;

    public PersonalizationSettingService(MemberPersonalizationSettingRepository settings,
                                         PersonalizationAuditService audit,
                                         PlatformTransactionManager transactionManager,
                                         ObjectProvider<Clock> clock) {
        this.settings = settings;
        this.audit = audit;
        this.transaction = new TransactionTemplate(transactionManager);
        // READ COMMITTED: a locking read of a missing row takes no gap lock, so racing first answers wait on the
        // winner's insert and fail with a duplicate key instead of deadlocking; the re-run then sees the row.
        this.transaction.setIsolationLevel(TransactionDefinition.ISOLATION_READ_COMMITTED);
        this.clock = clock.getIfAvailable(Clock::systemUTC);
    }

    /** Current state of a Member; {@code changedAt} is null when {@code NOT_ANSWERED}. */
    public record Setting(PersonalizationState state, Instant changedAt) {
        public Setting {
            Objects.requireNonNull(state, "state");
        }

        static final Setting NOT_ANSWERED = new Setting(PersonalizationState.NOT_ANSWERED, null);

        static Setting of(MemberPersonalizationSetting row) {
            return new Setting(row.getState(), row.getChangedAt());
        }
    }

    /** WF-01: read only, no side effect. */
    @Transactional(readOnly = true)
    public Setting read(long memberAccountId) {
        return settings.findById(memberAccountId).map(Setting::of).orElse(Setting.NOT_ANSWERED);
    }

    /** WF-02: set {@code ON} or {@code OFF}; audited once per real change, in the same transaction. */
    public Setting update(long memberAccountId, PersonalizationState requested) {
        if (requested != PersonalizationState.ON && requested != PersonalizationState.OFF) {
            throw new IllegalArgumentException("Only ON or OFF can be chosen");
        }
        for (int attempt = 1; ; attempt++) {
            try {
                return transaction.execute(status -> apply(memberAccountId, requested));
            } catch (DataIntegrityViolationException | PessimisticLockingFailureException concurrentFirstAnswer) {
                if (attempt >= MAX_ATTEMPTS) {
                    throw concurrentFirstAnswer;
                }
            }
        }
    }

    /**
     * Locks the Member's row for the caller's transaction and returns it, or {@code null} when the Member has not
     * answered. Used by view recording and history deletion to serialize with setting changes (research R5).
     */
    @Transactional(propagation = Propagation.MANDATORY)
    public MemberPersonalizationSetting lockOrNull(long memberAccountId) {
        return settings.findForUpdate(memberAccountId).orElse(null);
    }

    private Setting apply(long memberAccountId, PersonalizationState requested) {
        Instant now = clock.instant().truncatedTo(ChronoUnit.MICROS);
        MemberPersonalizationSetting row = settings.findForUpdate(memberAccountId).orElse(null);
        if (row == null) {
            row = settings.saveAndFlush(MemberPersonalizationSetting.answer(memberAccountId, requested, now));
            audit.settingChanged(memberAccountId, PersonalizationState.NOT_ANSWERED, requested, now);
            return Setting.of(row);
        }
        PersonalizationState from = row.getState();
        if (row.change(requested, now)) {
            audit.settingChanged(memberAccountId, from, requested, now);
        }
        return Setting.of(row);
    }
}
