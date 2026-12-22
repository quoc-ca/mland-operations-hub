package edu.fpt.sep490_g22.ppswbs_backend.features.personalization;

import edu.fpt.sep490_g22.ppswbs_backend.features.accountmanagement.facade.ActorRole;
import edu.fpt.sep490_g22.ppswbs_backend.features.accountmanagement.facade.ActorStatus;
import edu.fpt.sep490_g22.ppswbs_backend.features.accountmanagement.facade.CurrentAccountActor;
import edu.fpt.sep490_g22.ppswbs_backend.features.personalization.service.PersonalizationActorResolver;
import edu.fpt.sep490_g22.ppswbs_backend.features.personalization.service.PersonalizationErrorCode;
import edu.fpt.sep490_g22.ppswbs_backend.features.personalization.service.PersonalizationException;
import org.junit.jupiter.api.AfterEach;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.params.ParameterizedTest;
import org.junit.jupiter.params.provider.EnumSource;
import org.springframework.security.authentication.UsernamePasswordAuthenticationToken;
import org.springframework.security.core.authority.SimpleGrantedAuthority;
import org.springframework.security.core.context.SecurityContextHolder;

import java.util.List;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;

/** 015 T009 (unit): only an ACTIVE MEMBER actor passes {@link PersonalizationActorResolver} (FR-022, FR-024). */
class PersonalizationActorResolverTest {

    private final PersonalizationActorResolver resolver = new PersonalizationActorResolver();

    @AfterEach
    void clearContext() {
        SecurityContextHolder.clearContext();
    }

    private static void signIn(Long accountId, ActorRole role, ActorStatus status) {
        CurrentAccountActor actor = new CurrentAccountActor(accountId, role, status, true, List.of());
        SecurityContextHolder.getContext().setAuthentication(new UsernamePasswordAuthenticationToken(actor, "token",
                List.of(new SimpleGrantedAuthority("ROLE_" + role.name()))));
    }

    private void assertMemberRequired() {
        assertThatThrownBy(resolver::requireActiveMember).isInstanceOfSatisfying(PersonalizationException.class,
                error -> assertThat(error.code()).isEqualTo(PersonalizationErrorCode.PERSONALIZATION_MEMBER_REQUIRED));
    }

    @Test
    void anActiveMemberGivesItsOwnAccountId() {
        signIn(42L, ActorRole.MEMBER, ActorStatus.ACTIVE);
        assertThat(resolver.requireActiveMember()).isEqualTo(42L);
    }

    @ParameterizedTest
    @EnumSource(value = ActorRole.class, names = "MEMBER", mode = EnumSource.Mode.EXCLUDE)
    void everyOtherRoleIsRefused(ActorRole role) {
        signIn(7L, role, ActorStatus.ACTIVE);
        assertMemberRequired();
    }

    @ParameterizedTest
    @EnumSource(value = ActorStatus.class, names = "ACTIVE", mode = EnumSource.Mode.EXCLUDE)
    void aMemberThatIsNotActiveIsRefused(ActorStatus status) {
        signIn(7L, ActorRole.MEMBER, status);
        assertMemberRequired();
    }

    @Test
    void noActorOrAnActorWithoutAccountIsRefused() {
        assertMemberRequired();
        SecurityContextHolder.getContext().setAuthentication(
                new UsernamePasswordAuthenticationToken("not-an-actor", "token", List.of()));
        assertMemberRequired();
        signIn(null, ActorRole.MEMBER, ActorStatus.ACTIVE);
        assertMemberRequired();
    }
}
