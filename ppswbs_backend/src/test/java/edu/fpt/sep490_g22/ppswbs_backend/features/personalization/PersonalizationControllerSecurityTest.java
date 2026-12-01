package edu.fpt.sep490_g22.ppswbs_backend.features.personalization;

import edu.fpt.sep490_g22.ppswbs_backend.features.accountmanagement.facade.AccountFacade;
import edu.fpt.sep490_g22.ppswbs_backend.features.accountmanagement.facade.AccountSummary;
import edu.fpt.sep490_g22.ppswbs_backend.features.accountmanagement.facade.ActorRole;
import edu.fpt.sep490_g22.ppswbs_backend.features.accountmanagement.facade.ActorStatus;
import edu.fpt.sep490_g22.ppswbs_backend.features.accountmanagement.facade.CurrentAccountActor;
import edu.fpt.sep490_g22.ppswbs_backend.features.accountmanagement.service.InvalidTokenException;
import edu.fpt.sep490_g22.ppswbs_backend.features.accountmanagement.service.TokenVerificationService;
import edu.fpt.sep490_g22.ppswbs_backend.features.accountmanagement.service.VerifiedIdentity;
import edu.fpt.sep490_g22.ppswbs_backend.features.personalization.dao.MemberPersonalizationSettingRepository;
import edu.fpt.sep490_g22.ppswbs_backend.features.personalization.dao.MemberProductViewRepository;
import edu.fpt.sep490_g22.ppswbs_backend.features.personalization.dao.PersonalizationAuditEventRepository;
import edu.fpt.sep490_g22.ppswbs_backend.features.productmanagement.facade.CatalogueSalesFacade;
import org.junit.jupiter.api.AfterEach;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.params.ParameterizedTest;
import org.junit.jupiter.params.provider.ValueSource;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.autoconfigure.web.servlet.AutoConfigureMockMvc;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.http.HttpHeaders;
import org.springframework.test.context.ActiveProfiles;
import org.springframework.test.context.bean.override.mockito.MockitoBean;
import org.springframework.test.context.bean.override.mockito.MockitoSpyBean;
import org.springframework.test.web.servlet.MockMvc;
import org.springframework.test.web.servlet.RequestBuilder;
import org.springframework.test.web.servlet.request.MockHttpServletRequestBuilder;

import java.time.Instant;
import java.util.List;
import java.util.Map;
import java.util.Optional;
import java.util.concurrent.ThreadLocalRandom;

import static org.assertj.core.api.Assertions.assertThat;
import static org.hamcrest.Matchers.containsString;
import static org.mockito.Mockito.when;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.delete;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.post;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.put;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.header;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

/**
 * 015 T009/T013/T015/T021 access rules on the real security chain (identity filter of 001, shared chain, module advice) and the
 * real {@code PersonalizationController}, with mocked token verification and actor lookup and the disposable MySQL
 * test database. Account IDs are random high values; their rows are deleted after each test.
 */
@SpringBootTest
@AutoConfigureMockMvc
@ActiveProfiles("personalization-mysql-test")
class PersonalizationControllerSecurityTest {

    static final String SETTINGS = "/api/v1/members/me/personalization-settings";
    static final String VIEWS = "/api/v1/members/me/product-views";
    static final String RECOMMENDATIONS = "/api/v1/members/me/product-recommendations";
    static final String INTERESTS = "/api/v1/members/me/category-interests";

    @Autowired private MockMvc mvc;
    @Autowired private MemberPersonalizationSettingRepository settings;
    @Autowired private PersonalizationAuditEventRepository audits;
    @Autowired private MemberProductViewRepository views;

    @MockitoBean private TokenVerificationService tokens;
    @MockitoBean private AccountFacade accounts;
    /** Not stubbed here; declared as in {@code PersonalizationControllerTest} so both classes share one context. */
    @MockitoSpyBean private CatalogueSalesFacade catalogue;

    private Map<String, Long> ids;

    @BeforeEach
    void actors() {
        long base = ThreadLocalRandom.current().nextLong(9_000_000_000L, 9_900_000_000L);
        ids = Map.of("member", base, "other", base + 1, "staff", base + 2, "manager", base + 3, "carrier", base + 4,
                "admin", base + 5, "suspended", base + 6, "pending", base + 7);
        actor("member", ActorRole.MEMBER, ActorStatus.ACTIVE);
        actor("other", ActorRole.MEMBER, ActorStatus.ACTIVE);
        actor("staff", ActorRole.STAFF, ActorStatus.ACTIVE);
        actor("manager", ActorRole.MANAGER, ActorStatus.ACTIVE);
        actor("carrier", ActorRole.CARRIER, ActorStatus.ACTIVE);
        actor("admin", ActorRole.ADMIN, ActorStatus.ACTIVE);
        actor("suspended", ActorRole.MEMBER, ActorStatus.SUSPENDED);
        actor("pending", ActorRole.MEMBER, ActorStatus.PENDING_SETUP);
    }

    @AfterEach
    void cleanUp() {
        for (long id : ids.values()) {
            settings.findById(id).ifPresent(settings::delete);
            audits.deleteAll(audits.findByMemberAccountIdOrderByIdAsc(id));
        }
    }

    private void actor(String token, ActorRole role, ActorStatus status) {
        long accountId = ids.get(token);
        String uid = "uid-personalization-" + token;
        when(tokens.verify(token)).thenReturn(new VerifiedIdentity(uid, token + "@example.test", true, Instant.now()));
        when(accounts.resolveActor(uid, true)).thenReturn(Optional.of(
                new CurrentAccountActor(accountId, role, status, true, List.of())));
        when(accounts.resolveAccount(uid)).thenReturn(Optional.of(new AccountSummary(
                accountId, role, status, token + "@example.test", Instant.now(), Instant.now())));
    }

    private static List<MockHttpServletRequestBuilder> allRoutes() {
        return List.of(
                get(SETTINGS),
                put(SETTINGS).contentType("application/json").content("{\"state\":\"ON\"}"),
                post(VIEWS).contentType("application/json").content("{\"productId\":\"1\"}"),
                delete(VIEWS),
                get(RECOMMENDATIONS),
                get(INTERESTS));
    }

    /** All six routes are implemented (T013, T015, T021; category-interests added 2026-12-01). */
    private static List<MockHttpServletRequestBuilder> implementedRoutes() {
        return allRoutes();
    }

    @Test
    void everyRouteWithoutABearerIs401() throws Exception {
        for (RequestBuilder route : allRoutes()) {
            mvc.perform(route)
                    .andExpect(status().isUnauthorized())
                    .andExpect(jsonPath("$.code").value("MISSING_BEARER_TOKEN"))
                    .andExpect(jsonPath("$.correlationId").isNotEmpty());
        }
    }

    @Test
    void aBadBearerIs401() throws Exception {
        when(tokens.verify("bad")).thenThrow(new InvalidTokenException("bad"));
        mvc.perform(get(SETTINGS).header(HttpHeaders.AUTHORIZATION, "Bearer bad"))
                .andExpect(status().isUnauthorized())
                .andExpect(jsonPath("$.code").value("INVALID_TOKEN"));
    }

    @ParameterizedTest
    @ValueSource(strings = {"staff", "manager", "carrier", "admin"})
    void internalAccountsAreRefusedWithTheTypedCodeAndNothingIsWritten(String token) throws Exception {
        for (MockHttpServletRequestBuilder route : implementedRoutes()) {
            mvc.perform(route.header(HttpHeaders.AUTHORIZATION, "Bearer " + token))
                    .andExpect(status().isForbidden())
                    .andExpect(jsonPath("$.code").value("PERSONALIZATION_MEMBER_REQUIRED"))
                    .andExpect(jsonPath("$.message").isNotEmpty())
                    .andExpect(jsonPath("$.correlationId").isNotEmpty())
                    .andExpect(jsonPath("$.timestamp").isNotEmpty())
                    .andExpect(jsonPath("$.fieldErrors").doesNotExist())
                    .andExpect(header().string(HttpHeaders.CACHE_CONTROL, containsString("no-store")));
        }
        assertThat(settings.findById(ids.get(token))).isEmpty();
        assertThat(audits.findByMemberAccountIdOrderByIdAsc(ids.get(token))).isEmpty();
        assertThat(views.findByMemberAccountIdAndViewedAtAfterOrderByViewedAtDesc(ids.get(token), Instant.EPOCH))
                .isEmpty();
    }

    @Test
    void inactiveMembersAreRefusedBeforeReachingTheModule() throws Exception {
        for (String route : List.of(SETTINGS, RECOMMENDATIONS)) {
            mvc.perform(get(route).header(HttpHeaders.AUTHORIZATION, "Bearer suspended"))
                    .andExpect(status().isForbidden())
                    .andExpect(jsonPath("$.code").value("ACCOUNT_SUSPENDED"));
            mvc.perform(get(route).header(HttpHeaders.AUTHORIZATION, "Bearer pending"))
                    .andExpect(status().isForbidden())
                    .andExpect(jsonPath("$.code").value("ACCOUNT_PENDING_SETUP"));
        }
        for (String token : List.of("suspended", "pending")) {
            mvc.perform(post(VIEWS).header(HttpHeaders.AUTHORIZATION, "Bearer " + token)
                            .contentType("application/json").content("{\"productId\":\"1\"}"))
                    .andExpect(status().isForbidden());
            assertThat(views.findByMemberAccountIdAndViewedAtAfterOrderByViewedAtDesc(ids.get(token), Instant.EPOCH))
                    .isEmpty();
        }
    }

    @Test
    void anActiveMemberOnlyReadsAndChangesTheirOwnSetting() throws Exception {
        String otherId = Long.toString(ids.get("other"));
        // A member ID in the query string is ignored: the actor comes from the verified token.
        mvc.perform(put(SETTINGS).param("memberAccountId", otherId)
                        .header(HttpHeaders.AUTHORIZATION, "Bearer member")
                        .contentType("application/json").content("{\"state\":\"ON\"}"))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.state").value("ON"));
        // A member ID in the body is an unknown field and is refused.
        mvc.perform(put(SETTINGS).header(HttpHeaders.AUTHORIZATION, "Bearer member")
                        .contentType("application/json")
                        .content("{\"state\":\"OFF\",\"memberAccountId\":\"" + otherId + "\"}"))
                .andExpect(status().isBadRequest())
                .andExpect(jsonPath("$.code").value("VALIDATION_FAILED"));

        assertThat(settings.findById(ids.get("member"))).isPresent();
        assertThat(settings.findById(ids.get("other"))).isEmpty();
        mvc.perform(get(SETTINGS).header(HttpHeaders.AUTHORIZATION, "Bearer other"))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.state").value("NOT_ANSWERED"));
        mvc.perform(get(SETTINGS).header(HttpHeaders.AUTHORIZATION, "Bearer member"))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.state").value("ON"));
    }
}
