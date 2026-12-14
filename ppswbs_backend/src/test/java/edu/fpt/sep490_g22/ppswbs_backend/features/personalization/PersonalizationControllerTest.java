package edu.fpt.sep490_g22.ppswbs_backend.features.personalization;

import com.fasterxml.jackson.databind.JsonNode;
import com.fasterxml.jackson.databind.ObjectMapper;
import edu.fpt.sep490_g22.ppswbs_backend.features.accountmanagement.facade.AccountFacade;
import edu.fpt.sep490_g22.ppswbs_backend.features.accountmanagement.facade.AccountSummary;
import edu.fpt.sep490_g22.ppswbs_backend.features.accountmanagement.facade.ActorRole;
import edu.fpt.sep490_g22.ppswbs_backend.features.accountmanagement.facade.ActorStatus;
import edu.fpt.sep490_g22.ppswbs_backend.features.accountmanagement.facade.CurrentAccountActor;
import edu.fpt.sep490_g22.ppswbs_backend.features.accountmanagement.service.TokenVerificationService;
import edu.fpt.sep490_g22.ppswbs_backend.features.accountmanagement.service.VerifiedIdentity;
import edu.fpt.sep490_g22.ppswbs_backend.features.personalization.dao.MemberPersonalizationSettingRepository;
import edu.fpt.sep490_g22.ppswbs_backend.features.personalization.dao.MemberProductViewRepository;
import edu.fpt.sep490_g22.ppswbs_backend.features.personalization.dao.PersonalizationAuditEventRepository;
import edu.fpt.sep490_g22.ppswbs_backend.features.personalization.entity.MemberProductView;
import edu.fpt.sep490_g22.ppswbs_backend.features.personalization.entity.PersonalizationAuditEvent;
import edu.fpt.sep490_g22.ppswbs_backend.features.productmanagement.facade.CatalogueSalesFacade;
import edu.fpt.sep490_g22.ppswbs_backend.features.productmanagement.facade.ProductCategoryRef;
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
import org.springframework.test.web.servlet.ResultActions;

import java.time.Instant;
import java.time.temporal.ChronoUnit;
import java.util.List;
import java.util.Optional;
import java.util.concurrent.ThreadLocalRandom;

import static org.assertj.core.api.Assertions.assertThat;
import static org.hamcrest.Matchers.containsString;
import static org.mockito.Mockito.doReturn;
import static org.mockito.Mockito.reset;
import static org.mockito.Mockito.when;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.delete;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.post;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.put;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.header;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

/**
 * 015 T013/T015 controller behaviour on the disposable MySQL test database (WF-01–WF-04): response shapes of the
 * contract, validation 400, no-op repeat without a second audit, view recording that always answers 204 and stores
 * one row only when ON, idempotent history deletion that keeps the setting, and audit rows without product data.
 * Same context as {@code PersonalizationControllerSecurityTest}.
 */
@SpringBootTest
@AutoConfigureMockMvc
@ActiveProfiles("personalization-mysql-test")
class PersonalizationControllerTest {

    private static final String SETTINGS = PersonalizationControllerSecurityTest.SETTINGS;
    private static final String VIEWS = PersonalizationControllerSecurityTest.VIEWS;
    private static final String RECOMMENDATIONS = PersonalizationControllerSecurityTest.RECOMMENDATIONS;
    private static final String BEARER = "Bearer member";

    @Autowired private MockMvc mvc;
    @Autowired private ObjectMapper json;
    @Autowired private MemberPersonalizationSettingRepository settings;
    @Autowired private MemberProductViewRepository views;
    @Autowired private PersonalizationAuditEventRepository audits;

    @MockitoBean private TokenVerificationService tokens;
    @MockitoBean private AccountFacade accounts;
    /** Answers "published" for the product of a view test; every other ID goes to the real facade (unknown). */
    @MockitoSpyBean private CatalogueSalesFacade catalogue;

    private long member;
    private long other;

    @BeforeEach
    void actor() {
        member = ThreadLocalRandom.current().nextLong(9_000_000_000L, 9_900_000_000L);
        other = member + 1;
        String uid = "uid-personalization-controller";
        when(tokens.verify("member")).thenReturn(new VerifiedIdentity(uid, "member@example.test", true, Instant.now()));
        when(accounts.resolveActor(uid, true)).thenReturn(Optional.of(
                new CurrentAccountActor(member, ActorRole.MEMBER, ActorStatus.ACTIVE, true, List.of())));
        when(accounts.resolveAccount(uid)).thenReturn(Optional.of(new AccountSummary(
                member, ActorRole.MEMBER, ActorStatus.ACTIVE, "member@example.test", Instant.now(), Instant.now())));
    }

    @AfterEach
    void cleanUp() {
        reset(catalogue);
        for (long id : List.of(member, other)) {
            views.deleteAll(views.findByMemberAccountIdAndViewedAtAfterOrderByViewedAtDesc(id, Instant.EPOCH));
            settings.findById(id).ifPresent(settings::delete);
            audits.deleteAll(audits.findByMemberAccountIdOrderByIdAsc(id));
        }
    }

    private ResultActions putState(String body) throws Exception {
        return mvc.perform(put(SETTINGS).header(HttpHeaders.AUTHORIZATION, BEARER)
                .contentType("application/json").content(body));
    }

    private JsonNode body(ResultActions result) throws Exception {
        return json.readTree(result.andReturn().getResponse().getContentAsString());
    }

    @Test
    void unansweredMemberReadsNotAnsweredWithNullChangedAt() throws Exception {
        mvc.perform(get(SETTINGS).header(HttpHeaders.AUTHORIZATION, BEARER))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.state").value("NOT_ANSWERED"))
                .andExpect(jsonPath("$.changedAt").value(org.hamcrest.Matchers.nullValue()))
                .andExpect(header().string(HttpHeaders.CACHE_CONTROL, containsString("no-store")));
        assertThat(audits.findByMemberAccountIdOrderByIdAsc(member)).isEmpty();
    }

    @Test
    void changesAreAuditedOncePerRealChangeAndARepeatIsANoOp() throws Exception {
        JsonNode on = body(putState("{\"state\":\"ON\"}")
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.state").value("ON"))
                .andExpect(header().string(HttpHeaders.CACHE_CONTROL, containsString("no-store"))));
        String changedAt = on.get("changedAt").asText();
        assertThat(Instant.parse(changedAt)).isBefore(Instant.now().plusSeconds(1));

        JsonNode repeat = body(putState("{\"state\":\"ON\"}").andExpect(status().isOk()));
        assertThat(repeat.get("state").asText()).isEqualTo("ON");
        assertThat(repeat.get("changedAt").asText()).isEqualTo(changedAt);

        putState("{\"state\":\"OFF\"}").andExpect(status().isOk()).andExpect(jsonPath("$.state").value("OFF"));
        mvc.perform(get(SETTINGS).header(HttpHeaders.AUTHORIZATION, BEARER))
                .andExpect(jsonPath("$.state").value("OFF"));

        List<PersonalizationAuditEvent> trail = audits.findByMemberAccountIdOrderByIdAsc(member);
        assertThat(trail).extracting(PersonalizationAuditEvent::getAction)
                .containsExactly(PersonalizationAuditEvent.SETTING_CHANGED, PersonalizationAuditEvent.SETTING_CHANGED);
        assertThat(trail).extracting(PersonalizationAuditEvent::getFromState).containsExactly("NOT_ANSWERED", "ON");
        assertThat(trail).extracting(PersonalizationAuditEvent::getToState).containsExactly("ON", "OFF");
        assertThat(trail).allSatisfy(e -> {
            assertThat(e.getCorrelationId()).isNotBlank();
            assertThat(e.getDeletedCount()).isNull();
        });
        assertThat(trail.getFirst().getOccurredAt()).isEqualTo(Instant.parse(changedAt));
    }

    @ParameterizedTest
    @ValueSource(strings = {
            "{}",
            "{\"state\":null}",
            "{\"state\":\"NOT_ANSWERED\"}",
            "{\"state\":\"on\"}",
            "{\"state\":1}",
            "{\"state\":\"ON\",\"extra\":true}",
            "{\"state\":",
            "[]"})
    void invalidBodiesAre400AndChangeNothing(String invalid) throws Exception {
        putState(invalid)
                .andExpect(status().isBadRequest())
                .andExpect(jsonPath("$.code").value("VALIDATION_FAILED"))
                .andExpect(jsonPath("$.correlationId").isNotEmpty())
                .andExpect(header().string(HttpHeaders.CACHE_CONTROL, containsString("no-store")));
        assertThat(settings.findById(member)).isEmpty();
        assertThat(audits.findByMemberAccountIdOrderByIdAsc(member)).isEmpty();
    }

    @Test
    void aMissingBodyIs400() throws Exception {
        mvc.perform(put(SETTINGS).header(HttpHeaders.AUTHORIZATION, BEARER).contentType("application/json"))
                .andExpect(status().isBadRequest())
                .andExpect(jsonPath("$.code").value("VALIDATION_FAILED"));
    }

    @Test
    void deleteViewsIsIdempotentKeepsTheSettingAndOnlyTouchesOwnViews() throws Exception {
        putState("{\"state\":\"ON\"}").andExpect(status().isOk());
        Instant now = Instant.now().truncatedTo(ChronoUnit.MICROS);
        views.saveAll(List.of(
                MemberProductView.of(member, 21L, now.minus(2, ChronoUnit.DAYS)),
                MemberProductView.of(member, 22L, now),
                MemberProductView.of(other, 21L, now)));

        for (int i = 0; i < 2; i++) {
            mvc.perform(delete(VIEWS).header(HttpHeaders.AUTHORIZATION, BEARER))
                    .andExpect(status().isNoContent())
                    .andExpect(header().string(HttpHeaders.CACHE_CONTROL, containsString("no-store")));
        }

        assertThat(views.findByMemberAccountIdAndViewedAtAfterOrderByViewedAtDesc(member, Instant.EPOCH)).isEmpty();
        assertThat(views.findByMemberAccountIdAndViewedAtAfterOrderByViewedAtDesc(other, Instant.EPOCH)).hasSize(1);
        mvc.perform(get(SETTINGS).header(HttpHeaders.AUTHORIZATION, BEARER))
                .andExpect(jsonPath("$.state").value("ON"));
        List<PersonalizationAuditEvent> deletions = audits.findByMemberAccountIdOrderByIdAsc(member).stream()
                .filter(e -> PersonalizationAuditEvent.VIEW_HISTORY_DELETED.equals(e.getAction()))
                .toList();
        assertThat(deletions).extracting(PersonalizationAuditEvent::getDeletedCount).containsExactly(2, 0);
        assertThat(deletions).allSatisfy(e -> assertThat(e.getCorrelationId()).isNotBlank());
    }

    private long publishedProduct() {
        long product = ThreadLocalRandom.current().nextLong(8_000_000_000L, 8_900_000_000L);
        doReturn(java.util.Map.of(product, new ProductCategoryRef(product, 1L, "Nhẫn thử", true)))
                .when(catalogue).categoriesOfProducts(List.of(product));
        return product;
    }

    private ResultActions postView(String body) throws Exception {
        return mvc.perform(post(VIEWS).header(HttpHeaders.AUTHORIZATION, BEARER)
                .contentType("application/json").content(body));
    }

    private List<MemberProductView> viewsOf(long id) {
        return views.findByMemberAccountIdAndViewedAtAfterOrderByViewedAtDesc(id, Instant.EPOCH);
    }

    @Test
    void anOnMemberViewIsStoredOnceAndARepeatInside30MinutesIsIgnoredBothWith204() throws Exception {
        long product = publishedProduct();
        putState("{\"state\":\"ON\"}").andExpect(status().isOk());

        for (int i = 0; i < 2; i++) {
            postView("{\"productId\":\"" + product + "\"}")
                    .andExpect(status().isNoContent())
                    .andExpect(header().string(HttpHeaders.CACHE_CONTROL, containsString("no-store")));
        }

        assertThat(viewsOf(member)).singleElement().satisfies(v -> {
            assertThat(v.getProductId()).isEqualTo(product);
            assertThat(v.getMemberAccountId()).isEqualTo(member);
        });
        assertThat(viewsOf(other)).isEmpty();
        assertThat(audits.findByMemberAccountIdOrderByIdAsc(member)).as("views are not audited").hasSize(1);
    }

    @Test
    void categoryInterestsAreEmptyUntilOnThenListTheViewedCategory() throws Exception {
        long product = publishedProduct();
        // The ranking reads the views' categories as a set of product IDs.
        doReturn(java.util.Map.of(product, new ProductCategoryRef(product, 1L, "Nhẫn thử", true)))
                .when(catalogue).categoriesOfProducts(java.util.Set.of(product));

        mvc.perform(get(PersonalizationControllerSecurityTest.INTERESTS).header(HttpHeaders.AUTHORIZATION, BEARER))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.categoryIds").isEmpty())
                .andExpect(jsonPath("$.bestSellerProductIds").isEmpty())
                .andExpect(header().string(HttpHeaders.CACHE_CONTROL, containsString("no-store")));

        putState("{\"state\":\"ON\"}").andExpect(status().isOk());
        postView("{\"productId\":\"" + product + "\"}").andExpect(status().isNoContent());

        mvc.perform(get(PersonalizationControllerSecurityTest.INTERESTS).header(HttpHeaders.AUTHORIZATION, BEARER))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.categoryIds[0]").value("1"))
                .andExpect(jsonPath("$.bestSellerProductIds").isArray());

        putState("{\"state\":\"OFF\"}").andExpect(status().isOk());
        mvc.perform(get(PersonalizationControllerSecurityTest.INTERESTS).header(HttpHeaders.AUTHORIZATION, BEARER))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.categoryIds").isEmpty());
    }

    @Test
    void unansweredAndOffMembersGet204AndNothingIsStored() throws Exception {
        long product = publishedProduct();

        postView("{\"productId\":\"" + product + "\"}").andExpect(status().isNoContent());
        assertThat(settings.findById(member)).as("recording never answers for the Member").isEmpty();

        putState("{\"state\":\"OFF\"}").andExpect(status().isOk());
        postView("{\"productId\":\"" + product + "\"}").andExpect(status().isNoContent());

        assertThat(viewsOf(member)).isEmpty();
    }

    @Test
    void recommendationsForANotOnMemberHaveTheContractShapeAndOnlyFallbackReasons() throws Exception {
        for (String state : List.of("NOT_ANSWERED", "OFF")) {
            if ("OFF".equals(state)) {
                putState("{\"state\":\"OFF\"}").andExpect(status().isOk());
            }
            JsonNode list = body(mvc.perform(get(RECOMMENDATIONS).header(HttpHeaders.AUTHORIZATION, BEARER))
                    .andExpect(status().isOk())
                    .andExpect(jsonPath("$.personalized").value(false))
                    .andExpect(jsonPath("$.items").isArray())
                    .andExpect(header().string(HttpHeaders.CACHE_CONTROL, containsString("no-store"))));
            assertThat(list.get("items").size()).isLessThanOrEqualTo(8);
            java.util.Set<String> seen = new java.util.HashSet<>();
            list.get("items").forEach(item -> {
                assertThat(item.get("product").get("id").asText()).matches("[1-9][0-9]*");
                assertThat(seen.add(item.get("product").get("id").asText())).as("no duplicate").isTrue();
                assertThat(item.get("product").get("canBuy").asBoolean()).isTrue();
                assertThat(item.get("reason").get("code").asText()).isIn("BEST_SELLER", "NEW_ARRIVAL");
                assertThat(item.get("reason").get("sourceProductId").isNull()).isTrue();
            });
        }
        assertThat(viewsOf(member)).isEmpty();
    }

    @Test
    void anOnMemberWhoViewedAProductGetsItsCategoryWithAViewedReason() throws Exception {
        // Use the first published, buyable product of the test catalogue, if any.
        JsonNode fallback = body(mvc.perform(get(RECOMMENDATIONS).header(HttpHeaders.AUTHORIZATION, BEARER))
                .andExpect(status().isOk()));
        org.junit.jupiter.api.Assumptions.assumeTrue(fallback.get("items").size() > 0,
                "test catalogue has no published, buyable product");
        JsonNode viewed = fallback.get("items").get(0).get("product");
        putState("{\"state\":\"ON\"}").andExpect(status().isOk());
        postView("{\"productId\":\"" + viewed.get("id").asText() + "\"}").andExpect(status().isNoContent());
        assertThat(viewsOf(member)).hasSize(1);

        JsonNode list = body(mvc.perform(get(RECOMMENDATIONS).header(HttpHeaders.AUTHORIZATION, BEARER))
                .andExpect(status().isOk()));

        String category = viewed.get("category").get("id").asText();
        JsonNode first = list.get("items").get(0);
        if (first.get("reason").get("code").asText().equals("VIEWED")) {
            assertThat(list.get("personalized").asBoolean()).isTrue();
            assertThat(first.get("product").get("category").get("id").asText()).isEqualTo(category);
            assertThat(first.get("reason").get("sourceProductId").asText()).isEqualTo(viewed.get("id").asText());
            assertThat(first.get("reason").get("sourceProductName").asText()).isNotBlank();
        } else {
            // The viewed product is the only one of its category: nothing personal to show (views do not exclude).
            assertThat(list.get("personalized").asBoolean()).isFalse();
        }

        // Deleting the history removes the personal reason on the next load.
        mvc.perform(delete(VIEWS).header(HttpHeaders.AUTHORIZATION, BEARER)).andExpect(status().isNoContent());
        mvc.perform(get(RECOMMENDATIONS).header(HttpHeaders.AUTHORIZATION, BEARER))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.personalized").value(false));
    }

    @ParameterizedTest
    @ValueSource(strings = {"8999999999999999999", "9223372036854775807", "9223372036854775808",
            "9999999999999999999"})
    void unknownProductsIncludingIdsAboveTheLongRangeAre204AndStoreNothing(String productId) throws Exception {
        putState("{\"state\":\"ON\"}").andExpect(status().isOk());

        postView("{\"productId\":\"" + productId + "\"}").andExpect(status().isNoContent());

        assertThat(viewsOf(member)).isEmpty();
    }

    @ParameterizedTest
    @ValueSource(strings = {
            "{}",
            "{\"productId\":null}",
            "{\"productId\":1}",
            "{\"productId\":\"0\"}",
            "{\"productId\":\"01\"}",
            "{\"productId\":\"-1\"}",
            "{\"productId\":\"1.5\"}",
            "{\"productId\":\"abc\"}",
            "{\"productId\":\"\"}",
            "{\"productId\":\"10000000000000000000\"}",
            "{\"productId\":\"1\",\"memberAccountId\":\"1\"}",
            "{\"productId\":",
            "[]"})
    void invalidViewBodiesAre400AndStoreNothing(String invalid) throws Exception {
        putState("{\"state\":\"ON\"}").andExpect(status().isOk());

        postView(invalid)
                .andExpect(status().isBadRequest())
                .andExpect(jsonPath("$.code").value("VALIDATION_FAILED"))
                .andExpect(jsonPath("$.correlationId").isNotEmpty());

        assertThat(viewsOf(member)).isEmpty();
    }
}
