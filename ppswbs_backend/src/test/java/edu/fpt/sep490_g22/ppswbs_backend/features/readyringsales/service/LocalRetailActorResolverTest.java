package edu.fpt.sep490_g22.ppswbs_backend.features.readyringsales.service;

import jakarta.servlet.http.HttpServletRequest;
import org.junit.jupiter.api.Test;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;
import static org.mockito.Mockito.mock;
import static org.mockito.Mockito.when;

class LocalRetailActorResolverTest {

    private final LocalRetailActorResolver resolver = new LocalRetailActorResolver();

    @Test
    void resolvesAPositiveDebugAccountId() {
        HttpServletRequest request = requestWithAccountId("99");

        RetailMemberActor actor = resolver.requireActiveMember(request);

        assertThat(actor.accountId()).isEqualTo(99L);
    }

    @Test
    void rejectsAMissingDebugAccountId() {
        HttpServletRequest request = requestWithAccountId(null);

        assertThatThrownBy(() -> resolver.requireActiveMember(request))
            .isInstanceOf(RetailUnauthorizedException.class);
    }

    @Test
    void rejectsANonPositiveOrMalformedDebugAccountId() {
        assertThatThrownBy(() -> resolver.requireActiveMember(requestWithAccountId("0")))
            .isInstanceOf(RetailUnauthorizedException.class);
        assertThatThrownBy(() -> resolver.requireActiveMember(requestWithAccountId("not-a-number")))
            .isInstanceOf(RetailUnauthorizedException.class);
    }

    @Test
    void rejectsUnverifiedCurrentActorOnVerifiedMemberCheckButAllowsReadCheck() {
        HttpServletRequest request = mock(HttpServletRequest.class);
        when(request.getAttribute("currentAccountActor")).thenReturn(
            new edu.fpt.sep490_g22.ppswbs_backend.features.accountmanagement.facade.CurrentAccountActor(
                99L,
                edu.fpt.sep490_g22.ppswbs_backend.features.accountmanagement.facade.ActorRole.MEMBER,
                edu.fpt.sep490_g22.ppswbs_backend.features.accountmanagement.facade.ActorStatus.ACTIVE,
                false,
                java.util.List.of()
            )
        );

        assertThat(resolver.requireActiveMember(request).accountId()).isEqualTo(99L);
        assertThatThrownBy(() -> resolver.requireVerifiedMember(request))
            .isInstanceOfSatisfying(RetailAccessDeniedException.class, ex ->
                assertThat(ex.code()).isEqualTo("EMAIL_NOT_VERIFIED"));
    }

    private HttpServletRequest requestWithAccountId(String accountId) {
        HttpServletRequest request = mock(HttpServletRequest.class);
        when(request.getHeader(LocalRetailActorResolver.DEBUG_ACCOUNT_ID_HEADER)).thenReturn(accountId);
        return request;
    }
}
