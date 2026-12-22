package edu.fpt.sep490_g22.ppswbs_backend.features.workshopbooking;

import com.fasterxml.jackson.databind.JsonNode;
import com.fasterxml.jackson.databind.ObjectMapper;
import edu.fpt.sep490_g22.ppswbs_backend.features.accountmanagement.facade.AccountFacade;
import edu.fpt.sep490_g22.ppswbs_backend.features.accountmanagement.facade.AccountSummary;
import edu.fpt.sep490_g22.ppswbs_backend.features.accountmanagement.facade.ActorRole;
import edu.fpt.sep490_g22.ppswbs_backend.features.accountmanagement.facade.ActorStatus;
import edu.fpt.sep490_g22.ppswbs_backend.features.accountmanagement.facade.CurrentAccountActor;
import edu.fpt.sep490_g22.ppswbs_backend.features.accountmanagement.service.TokenVerificationService;
import edu.fpt.sep490_g22.ppswbs_backend.features.accountmanagement.service.VerifiedIdentity;
import edu.fpt.sep490_g22.ppswbs_backend.features.loyaltypromotion.dao.PromotionProgramRepository;
import edu.fpt.sep490_g22.ppswbs_backend.features.loyaltypromotion.dao.PromotionRevisionRepository;
import edu.fpt.sep490_g22.ppswbs_backend.features.loyaltypromotion.dao.PromotionTargetRepository;
import edu.fpt.sep490_g22.ppswbs_backend.features.loyaltypromotion.dto.PromotionUsageDtos;
import edu.fpt.sep490_g22.ppswbs_backend.features.loyaltypromotion.entity.ProgramKind;
import edu.fpt.sep490_g22.ppswbs_backend.features.loyaltypromotion.entity.PromotionProgram;
import edu.fpt.sep490_g22.ppswbs_backend.features.loyaltypromotion.entity.PromotionRevision;
import edu.fpt.sep490_g22.ppswbs_backend.features.loyaltypromotion.entity.PromotionTarget;
import edu.fpt.sep490_g22.ppswbs_backend.features.loyaltypromotion.facade.BenefitResult;
import edu.fpt.sep490_g22.ppswbs_backend.features.loyaltypromotion.facade.ComponentState;
import edu.fpt.sep490_g22.ppswbs_backend.features.loyaltypromotion.facade.EarnState;
import edu.fpt.sep490_g22.ppswbs_backend.features.loyaltypromotion.facade.LoyaltyFacade;
import edu.fpt.sep490_g22.ppswbs_backend.features.loyaltypromotion.facade.SourceKind;
import edu.fpt.sep490_g22.ppswbs_backend.features.loyaltypromotion.facade.TargetDimension;
import edu.fpt.sep490_g22.ppswbs_backend.features.loyaltypromotion.facade.TargetScope;
import edu.fpt.sep490_g22.ppswbs_backend.features.loyaltypromotion.service.LoyaltyCalculator.DiscountTerms;
import edu.fpt.sep490_g22.ppswbs_backend.features.loyaltypromotion.service.PromotionUsageQueryService;
import edu.fpt.sep490_g22.ppswbs_backend.features.loyaltypromotion.support.LoyaltyTestSupport;
import edu.fpt.sep490_g22.ppswbs_backend.features.workshopbooking.dao.BookingGroupRepository;
import edu.fpt.sep490_g22.ppswbs_backend.features.workshopbooking.entity.BookingGroup;
import edu.fpt.sep490_g22.ppswbs_backend.features.workshopbooking.entity.BookingStatus;
import edu.fpt.sep490_g22.ppswbs_backend.features.workshopbooking.service.GroupConfirmationService;
import edu.fpt.sep490_g22.ppswbs_backend.features.workshopoperations.PackageAvailabilityFixture;
import edu.fpt.sep490_g22.ppswbs_backend.features.workshopoperations.dao.WorkshopLocationRepository;
import edu.fpt.sep490_g22.ppswbs_backend.features.workshopoperations.dao.WorkshopPackageRepository;
import edu.fpt.sep490_g22.ppswbs_backend.features.workshopoperations.dao.WorkshopSessionRepository;
import edu.fpt.sep490_g22.ppswbs_backend.features.workshopoperations.dao.WorkshopSlotRepository;
import edu.fpt.sep490_g22.ppswbs_backend.features.workshopoperations.entity.CheckInOpeningSource;
import edu.fpt.sep490_g22.ppswbs_backend.features.workshopoperations.entity.SessionState;
import edu.fpt.sep490_g22.ppswbs_backend.features.workshopoperations.entity.WorkshopLocation;
import edu.fpt.sep490_g22.ppswbs_backend.features.workshopoperations.entity.WorkshopPackage;
import edu.fpt.sep490_g22.ppswbs_backend.features.workshopoperations.entity.WorkshopPackageState;
import edu.fpt.sep490_g22.ppswbs_backend.features.workshopoperations.entity.WorkshopSession;
import edu.fpt.sep490_g22.ppswbs_backend.features.workshopoperations.entity.WorkshopSlot;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.DisplayName;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.autoconfigure.web.servlet.AutoConfigureMockMvc;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.boot.test.mock.mockito.MockBean;
import org.springframework.http.MediaType;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.test.context.ActiveProfiles;
import org.springframework.test.context.TestPropertySource;
import org.springframework.test.web.servlet.MockMvc;
import org.springframework.test.web.servlet.MvcResult;
import org.springframework.test.web.servlet.request.MockHttpServletRequestBuilder;
import org.springframework.transaction.support.TransactionTemplate;

import java.math.BigInteger;
import java.time.Duration;
import java.time.Instant;
import java.time.LocalTime;
import java.time.ZoneId;
import java.time.temporal.ChronoUnit;
import java.util.List;
import java.util.Optional;
import java.util.UUID;

import static org.assertj.core.api.Assertions.assertThat;
import static org.junit.jupiter.api.Assumptions.assumeTrue;
import static org.mockito.Mockito.when;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.post;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

/**
 * Loyalty through the real group booking path on MySQL: a Member voucher is held when the group is created, consumed
 * once when the deposit confirms the group (also when the same evidence arrives twice at once), released when the hold
 * runs out unpaid, and a paused programme keeps the usage of the groups that confirmed. This replaces the loyalty
 * integration tests that seeded the removed single bookings.
 */
@SpringBootTest
@AutoConfigureMockMvc
@ActiveProfiles("workshopoperations-mysql-test")
@TestPropertySource(properties = {"workshop.booking.auth.allow-test-tokens=true"})
class GroupLoyaltyOutcomeMySqlIT {

    private static final ObjectMapper JSON = new ObjectMapper();
    private static final long MEMBER_ID = 8_200L;
    private static final String BEARER = "Bearer test-uid:member";

    @Autowired private MockMvc mockMvc;
    @Autowired private JdbcTemplate jdbc;
    @Autowired private TransactionTemplate tx;
    @Autowired private GroupConfirmationService confirmation;
    @Autowired private LoyaltyFacade loyalty;
    @Autowired private PromotionUsageQueryService usage;
    @Autowired private BookingGroupRepository groups;
    @Autowired private WorkshopLocationRepository locations;
    @Autowired private WorkshopSlotRepository slots;
    @Autowired private WorkshopPackageRepository packages;
    @Autowired private WorkshopSessionRepository sessions;
    @Autowired private PromotionProgramRepository programs;
    @Autowired private PromotionRevisionRepository revisions;
    @Autowired private PromotionTargetRepository targets;

    @MockBean private AccountFacade accountFacade;
    @MockBean private TokenVerificationService tokenVerificationService;

    private WorkshopLocation location;
    private int hourOffset;

    @BeforeEach
    void setUp() throws Exception {
        try (var connection = jdbc.getDataSource().getConnection()) {
            assumeTrue(connection.getMetaData().getDatabaseProductName().toLowerCase().contains("mysql"),
                    "GroupLoyaltyOutcomeMySqlIT requires real MySQL evidence");
        }
        jdbc.execute("SET FOREIGN_KEY_CHECKS = 0");
        for (String table : List.of("loyalty_accepted_benefit_part", "loyalty_accepted_benefit", "loyalty_audit", "promotion_member_program",
                "promotion_revision_target", "promotion_revision", "promotion_program",
                "late_payment_reviews", "booking_group_notification_intents", "group_payment_attempts",
                "booking_group_magic_links", "ticket_price_snapshots", "ticket_bookings",
                "booking_group_line_sessions", "booking_group_lines", "booking_groups", "workshop_cart_quotes",
                "booking_idempotency_records", "booking_audit_evidence", "facade_command_idempotency_records",
                "ticket_session_entitlements", "attendance_tickets", "capacity_holds", "operations_audit_events",
                "workshop_sessions", "workshop_slots", "workshop_locations")) {
            jdbc.execute("TRUNCATE TABLE " + table);
        }
        jdbc.execute("DELETE FROM workshop_packages");
        jdbc.execute("SET FOREIGN_KEY_CHECKS = 1");
        location = locations.save(WorkshopLocation.builder().code("LOC-LOY").displayName("Loyalty Hub")
                .addressSnapshot("1 Loy St").active(true).build());
        hourOffset = 0;
        when(accountFacade.resolveAccount("member")).thenReturn(Optional.of(new AccountSummary(MEMBER_ID,
                ActorRole.MEMBER, ActorStatus.ACTIVE, "member@example.com", Instant.now(), Instant.now())));
        when(accountFacade.getAccountStatus(MEMBER_ID)).thenReturn(Optional.of(ActorStatus.ACTIVE));
        when(tokenVerificationService.verify("test-uid:member")).thenReturn(
                new VerifiedIdentity("member", "member@example.com", true, Instant.now()));
        when(accountFacade.resolveActor("member", true)).thenReturn(Optional.of(new CurrentAccountActor(
                MEMBER_ID, ActorRole.MEMBER, ActorStatus.ACTIVE, true, List.of())));
    }

    @Test
    @DisplayName("a voucher is held at group creation and consumed once when the deposit confirms the group")
    void confirmationConsumesTheVoucherOnce() throws Exception {
        Booked booked = voucherGroup();
        assertThat(result(booked.code()).voucherState()).isEqualTo(ComponentState.HELD);
        assertThat(report(booked.voucher()).heldCount()).isEqualTo("1");

        confirmation.confirmPaidGroup(booked.code(), booked.payable(), "ipn-" + booked.code(), "op-" + booked.code(), "corr");

        assertThat(groups.findByGroupCode(booked.code()).orElseThrow().getGroupStatus()).isEqualTo(BookingStatus.CONFIRMED);
        assertThat(result(booked.code()).voucherState()).isEqualTo(ComponentState.CONSUMED);
        PromotionUsageDtos.ProgramUsage report = report(booked.voucher());
        assertThat(report.consumedCount()).isEqualTo("1");
        assertThat(report.heldCount()).isEqualTo("0");
        assertThat(report.committedDiscountAmount()).isEqualTo("100000");
    }

    @Test
    @DisplayName("the same payment evidence delivered twice at once consumes the voucher once")
    void duplicateEvidenceConsumesOnce() throws Exception {
        Booked booked = voucherGroup();

        var outcomes = LoyaltyTestSupport.concurrently(
                () -> confirmation.confirmPaidGroup(booked.code(), booked.payable(), "ipn-" + booked.code(), "op-a-" + booked.code(), "corr-a"),
                () -> confirmation.confirmPaidGroup(booked.code(), booked.payable(), "ipn-" + booked.code(), "op-b-" + booked.code(), "corr-b"));

        assertThat(outcomes).as("neither delivery may fail the other").allSatisfy(o -> assertThat(o.failure()).isNull());
        assertThat(groups.findByGroupCode(booked.code()).orElseThrow().getGroupStatus()).isEqualTo(BookingStatus.CONFIRMED);
        assertThat(result(booked.code()).voucherState()).isEqualTo(ComponentState.CONSUMED);
        assertThat(report(booked.voucher()).consumedCount()).isEqualTo("1");
    }

    @Test
    @DisplayName("a hold that runs out unpaid releases the voucher and closes the earn")
    void unpaidExpiryReleasesTheVoucher() throws Exception {
        Booked booked = voucherGroup();
        BookingGroup stored = groups.findByGroupCode(booked.code()).orElseThrow();
        stored.setHoldExpiresAt(Instant.now().minusSeconds(30));
        stored.setPaymentDeadlineAt(Instant.now().minusSeconds(150));
        groups.saveAndFlush(stored);

        tx.executeWithoutResult(status -> confirmation.releaseExpiredGroup(booked.code(), "op-exp-" + booked.code(), "corr"));

        assertThat(groups.findByGroupCode(booked.code()).orElseThrow().getGroupStatus()).isEqualTo(BookingStatus.EXPIRED);
        BenefitResult result = result(booked.code());
        assertThat(result.voucherState()).isEqualTo(ComponentState.RELEASED);
        assertThat(result.earnState()).isEqualTo(EarnState.INELIGIBLE);
        PromotionUsageDtos.ProgramUsage report = report(booked.voucher());
        assertThat(report.consumedCount()).isEqualTo("0");
        assertThat(report.heldCount()).isEqualTo("0");
    }

    @Test
    @DisplayName("a paused programme keeps the usage of the groups that confirmed")
    void pausedProgrammeKeepsConfirmedUsage() throws Exception {
        Booked booked = voucherGroup();
        confirmation.confirmPaidGroup(booked.code(), booked.payable(), "ipn-" + booked.code(), "op-" + booked.code(), "corr");

        tx.executeWithoutResult(status -> programs.findByCodeKey(booked.voucher()).orElseThrow().pause());

        PromotionUsageDtos.ProgramUsage report = report(booked.voucher());
        assertThat(report.consumedCount()).isEqualTo("1");
        assertThat(report.committedDiscountAmount()).isEqualTo("100000");
    }

    // ---- helpers ----

    private record Booked(String code, String voucher, long payable) {
    }

    /** 2 x 200,000 with a 100,000 voucher: the group pays 300,000. */
    private Booked voucherGroup() throws Exception {
        Long pkg = packageOf(200_000);
        WorkshopSession session = session(10);
        String voucher = voucher(pkg, session, 100_000);
        JsonNode quote = post("/api/v1/workshop-cart-quotes", "{\"lines\":[{\"packageId\":" + pkg + ",\"sessionReferences\":[\""
                + session.getReference() + "\"],\"participantCount\":2}],\"benefitSelection\":{\"choice\":\"VOUCHER\","
                + "\"voucherCode\":\"" + voucher + "\"}}", null);
        JsonNode group = post("/api/v1/workshop-booking-groups", "{\"quoteRef\":\"" + quote.get("quoteRef").asText()
                + "\",\"contactEmail\":\"loyalty.buyer@example.com\",\"contactPhone\":\"+84900000000\"}",
                "loy-key-" + UUID.randomUUID());
        return new Booked(group.get("groupCode").asText(), voucher, quote.get("groupCollectionVnd").asLong());
    }

    private JsonNode post(String url, String body, String idempotencyKey) throws Exception {
        MockHttpServletRequestBuilder request = org.springframework.test.web.servlet.request.MockMvcRequestBuilders.post(url)
                .header("Authorization", BEARER).contentType(MediaType.APPLICATION_JSON).content(body);
        if (idempotencyKey != null) request.header("Idempotency-Key", idempotencyKey);
        MvcResult result = mockMvc.perform(request).andExpect(status().isCreated()).andReturn();
        return JSON.readTree(result.getResponse().getContentAsString());
    }

    private BenefitResult result(String groupCode) {
        return loyalty.findBenefitResult(SourceKind.WORKSHOP, groupCode);
    }

    private PromotionUsageDtos.ProgramUsage report(String voucherCode) {
        return (PromotionUsageDtos.ProgramUsage) usage.usage(programs.findByCodeKey(voucherCode).orElseThrow().getId());
    }

    private Long packageOf(long price) {
        Long packageId = packages.save(WorkshopPackage.builder().name("Loyalty package " + price + "-" + UUID.randomUUID())
                .description("fixture").publicPrice(price).minParticipants(1).maxParticipants(10)
                .requiredSessionCount(1).sameLocationRequired(true).minimumSameDaySlotGap(0)
                .state(WorkshopPackageState.PUBLISHED).build()).getId();
        PackageAvailabilityFixture.activateEverywhere(jdbc, packageId);
        return packageId;
    }

    private WorkshopSession session(int daysAhead) {
        Instant start = Instant.now().plus(Duration.ofDays(daysAhead)).plus(hourOffset++, ChronoUnit.HOURS)
                .truncatedTo(ChronoUnit.MINUTES);
        ZoneId zone = ZoneId.of("Asia/Ho_Chi_Minh");
        LocalTime startTime = start.atZone(zone).toLocalTime();
        WorkshopSlot slot = slots.save(WorkshopSlot.builder().reference(UUID.randomUUID().toString()).location(location)
                .label("Slot").startTime(startTime).endTime(startTime.plusHours(1)).active(true).build());
        return sessions.save(WorkshopSession.builder().reference(UUID.randomUUID().toString()).location(location)
                .slot(slot).workshopDate(start.atZone(zone).toLocalDate()).scheduledStartAt(start)
                .scheduledEndAt(start.plus(Duration.ofHours(1))).checkInOpensAt(start.minus(Duration.ofMinutes(30)))
                .checkInOpeningSource(CheckInOpeningSource.DEFAULT).capacity(10).state(SessionState.PUBLISHED).build());
    }

    /** A fixed workshop voucher on the package and the session's date. */
    private String voucher(Long packageId, WorkshopSession session, long amount) {
        String code = "WK" + UUID.randomUUID().toString().replace("-", "").substring(0, 10).toUpperCase();
        Instant now = Instant.now().truncatedTo(ChronoUnit.MICROS);
        tx.executeWithoutResult(status -> {
            PromotionProgram program = programs.saveAndFlush(
                    PromotionProgram.voucher(TargetScope.WORKSHOP, code, code, 10, 1, now, 1L));
            PromotionRevision revision = revisions.saveAndFlush(PromotionRevision.create(program.getId(), 1,
                    ProgramKind.VOUCHER, "Loyalty IT voucher", now.minus(1, ChronoUnit.DAYS), now.plus(60, ChronoUnit.DAYS),
                    DiscountTerms.fixed(BigInteger.valueOf(amount), BigInteger.valueOf(amount), BigInteger.ZERO), true,
                    now, 1L));
            targets.save(PromotionTarget.create(revision.getId(), TargetScope.WORKSHOP, TargetDimension.PACKAGE,
                    Long.toString(packageId)));
            targets.save(PromotionTarget.create(revision.getId(), TargetScope.WORKSHOP, TargetDimension.WORKSHOP_DATE,
                    session.getWorkshopDate().toString()));
            program.pointToRevision(revision.getId());
        });
        return code;
    }
}
