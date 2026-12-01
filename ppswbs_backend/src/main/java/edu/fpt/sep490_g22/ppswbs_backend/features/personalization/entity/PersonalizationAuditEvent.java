package edu.fpt.sep490_g22.ppswbs_backend.features.personalization.entity;

import jakarta.persistence.Column;
import jakarta.persistence.Entity;
import jakarta.persistence.GeneratedValue;
import jakarta.persistence.GenerationType;
import jakarta.persistence.Id;
import jakarta.persistence.Table;
import lombok.AccessLevel;
import lombok.Getter;
import lombok.NoArgsConstructor;

import java.time.Instant;
import java.util.Objects;

/**
 * Append-only record of a setting change or a history deletion (FR-025). Never holds product ids.
 * Retention is TBD (research R8): rows are not purged.
 */
@Entity
@Table(name = "personalization_audit_events")
@Getter
@NoArgsConstructor(access = AccessLevel.PROTECTED)
public class PersonalizationAuditEvent {

    public static final String SETTING_CHANGED = "SETTING_CHANGED";
    public static final String VIEW_HISTORY_DELETED = "VIEW_HISTORY_DELETED";

    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;

    @Column(name = "member_account_id", nullable = false, updatable = false)
    private Long memberAccountId;

    @Column(name = "action", nullable = false, updatable = false, length = 32)
    private String action;

    @Column(name = "from_state", updatable = false, length = 16)
    private String fromState;

    @Column(name = "to_state", updatable = false, length = 16)
    private String toState;

    @Column(name = "deleted_count", updatable = false)
    private Integer deletedCount;

    @Column(name = "correlation_id", updatable = false, length = 64)
    private String correlationId;

    @Column(name = "occurred_at", nullable = false, updatable = false)
    private Instant occurredAt;

    public static PersonalizationAuditEvent settingChanged(long memberAccountId, PersonalizationState from,
                                                           PersonalizationState to, String correlationId,
                                                           Instant occurredAt) {
        PersonalizationAuditEvent event = base(memberAccountId, SETTING_CHANGED, correlationId, occurredAt);
        event.fromState = Objects.requireNonNull(from, "from").name();
        event.toState = Objects.requireNonNull(to, "to").name();
        return event;
    }

    public static PersonalizationAuditEvent historyDeleted(long memberAccountId, int deletedCount,
                                                           String correlationId, Instant occurredAt) {
        if (deletedCount < 0) {
            throw new IllegalArgumentException("deletedCount must not be negative");
        }
        PersonalizationAuditEvent event = base(memberAccountId, VIEW_HISTORY_DELETED, correlationId, occurredAt);
        event.deletedCount = deletedCount;
        return event;
    }

    private static PersonalizationAuditEvent base(long memberAccountId, String action, String correlationId,
                                                  Instant occurredAt) {
        PersonalizationAuditEvent event = new PersonalizationAuditEvent();
        event.memberAccountId = memberAccountId;
        event.action = action;
        event.correlationId = correlationId;
        event.occurredAt = Objects.requireNonNull(occurredAt, "occurredAt");
        return event;
    }
}
