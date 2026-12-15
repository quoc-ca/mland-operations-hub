package edu.fpt.sep490_g22.ppswbs_backend.features.personalization.entity;

import jakarta.persistence.Column;
import jakarta.persistence.Entity;
import jakarta.persistence.EnumType;
import jakarta.persistence.Enumerated;
import jakarta.persistence.Id;
import jakarta.persistence.Table;
import jakarta.persistence.Version;
import lombok.AccessLevel;
import lombok.Getter;
import lombok.NoArgsConstructor;

import java.time.Instant;
import java.util.Objects;

/**
 * Answered personalization choice of one Member. The row is also the per-Member lock taken by every
 * personalization write (research R5).
 */
@Entity
@Table(name = "member_personalization_settings")
@Getter
@NoArgsConstructor(access = AccessLevel.PROTECTED)
public class MemberPersonalizationSetting {

    @Id
    @Column(name = "member_account_id", nullable = false, updatable = false)
    private Long memberAccountId;

    @Enumerated(EnumType.STRING)
    @Column(name = "state", nullable = false, length = 16)
    private PersonalizationState state;

    @Column(name = "changed_at", nullable = false)
    private Instant changedAt;

    @Version
    @Column(name = "version", nullable = false)
    private Long version;

    public static MemberPersonalizationSetting answer(long memberAccountId, PersonalizationState state, Instant now) {
        requireAnswer(state);
        MemberPersonalizationSetting setting = new MemberPersonalizationSetting();
        setting.memberAccountId = memberAccountId;
        setting.state = state;
        setting.changedAt = Objects.requireNonNull(now, "now");
        return setting;
    }

    /** Applies a new choice. Returns {@code false} and changes nothing when the state is unchanged. */
    public boolean change(PersonalizationState newState, Instant now) {
        requireAnswer(newState);
        if (state == newState) {
            return false;
        }
        state = newState;
        changedAt = Objects.requireNonNull(now, "now");
        return true;
    }

    public boolean isOn() {
        return state == PersonalizationState.ON;
    }

    private static void requireAnswer(PersonalizationState state) {
        if (state != PersonalizationState.ON && state != PersonalizationState.OFF) {
            throw new IllegalArgumentException("Only ON or OFF can be stored");
        }
    }
}
