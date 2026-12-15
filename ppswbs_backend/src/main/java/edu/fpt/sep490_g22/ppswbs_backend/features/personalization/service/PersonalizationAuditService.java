package edu.fpt.sep490_g22.ppswbs_backend.features.personalization.service;

import edu.fpt.sep490_g22.ppswbs_backend.common.CorrelationIdFilter;
import edu.fpt.sep490_g22.ppswbs_backend.features.personalization.dao.PersonalizationAuditEventRepository;
import edu.fpt.sep490_g22.ppswbs_backend.features.personalization.entity.PersonalizationAuditEvent;
import edu.fpt.sep490_g22.ppswbs_backend.features.personalization.entity.PersonalizationState;
import org.slf4j.MDC;
import org.springframework.beans.factory.ObjectProvider;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Propagation;
import org.springframework.transaction.annotation.Transactional;

import java.time.Clock;
import java.time.Instant;
import java.time.temporal.ChronoUnit;

/**
 * Audit trail of setting changes and history deletions (015 T012, FR-025, research R8). Every write joins the
 * caller's transaction, so a failed audit rolls the change back with it. Rows hold the Member, the action, the
 * states or the deleted count, the correlation ID and the time; never a product ID. Retention is TBD (R8): no purge.
 */
@Service
public class PersonalizationAuditService {

    private static final int CORRELATION_ID_MAX = 64;

    private final PersonalizationAuditEventRepository audits;
    private final Clock clock;

    public PersonalizationAuditService(PersonalizationAuditEventRepository audits, ObjectProvider<Clock> clock) {
        this.audits = audits;
        this.clock = clock.getIfAvailable(Clock::systemUTC);
    }

    /** One real change of the switch; {@code at} is the stored {@code changed_at} of the setting. */
    @Transactional(propagation = Propagation.MANDATORY)
    public void settingChanged(long memberAccountId, PersonalizationState from, PersonalizationState to, Instant at) {
        audits.save(PersonalizationAuditEvent.settingChanged(memberAccountId, from, to, correlationId(), at));
    }

    /** One confirmed "Delete viewing history", including a repeat that removed nothing. */
    @Transactional(propagation = Propagation.MANDATORY)
    public void historyDeleted(long memberAccountId, int deletedCount) {
        audits.save(PersonalizationAuditEvent.historyDeleted(memberAccountId, deletedCount, correlationId(),
                clock.instant().truncatedTo(ChronoUnit.MICROS)));
    }

    private static String correlationId() {
        String id = MDC.get(CorrelationIdFilter.MDC_KEY);
        return id == null || id.length() > CORRELATION_ID_MAX ? null : id;
    }
}
