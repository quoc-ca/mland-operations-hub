package edu.fpt.sep490_g22.ppswbs_backend.features.personalization.service;

import edu.fpt.sep490_g22.ppswbs_backend.features.accountmanagement.facade.ActorContext;
import edu.fpt.sep490_g22.ppswbs_backend.features.accountmanagement.facade.ActorRole;
import edu.fpt.sep490_g22.ppswbs_backend.features.accountmanagement.facade.ActorStatus;
import edu.fpt.sep490_g22.ppswbs_backend.features.accountmanagement.facade.CurrentAccountActor;
import org.springframework.stereotype.Component;

/**
 * Derives the Member of a personalization request from the verified actor of 001 (015 T009, FR-022, FR-024,
 * design/workflows.md). The Member is never taken from the client. Only an account with role {@code MEMBER} and status
 * {@code ACTIVE} passes; every other actor, a missing actor or an actor without an account ID is refused with
 * {@link PersonalizationErrorCode#PERSONALIZATION_MEMBER_REQUIRED} (403). Missing or invalid credentials never reach
 * here: the shared identity filter answers 401 first, and SUSPENDED / PENDING_SETUP accounts are answered 403 there.
 */
@Component
public class PersonalizationActorResolver {

    /** Account ID of the current ACTIVE Member. */
    public long requireActiveMember() {
        CurrentAccountActor actor = ActorContext.getCurrentActor()
                .orElseThrow(PersonalizationActorResolver::memberRequired);
        if (actor.accountId() == null || actor.role() != ActorRole.MEMBER || actor.status() != ActorStatus.ACTIVE) {
            throw memberRequired();
        }
        return actor.accountId();
    }

    private static PersonalizationException memberRequired() {
        return new PersonalizationException(PersonalizationErrorCode.PERSONALIZATION_MEMBER_REQUIRED);
    }
}
