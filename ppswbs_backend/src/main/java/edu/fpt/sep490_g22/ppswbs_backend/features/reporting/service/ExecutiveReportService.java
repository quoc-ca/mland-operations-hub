package edu.fpt.sep490_g22.ppswbs_backend.features.reporting.service;

import edu.fpt.sep490_g22.ppswbs_backend.features.reporting.dto.ExecutiveReportDtos.BranchKpi;
import edu.fpt.sep490_g22.ppswbs_backend.features.reporting.dto.ExecutiveReportDtos.ExecutiveReportResponse;
import edu.fpt.sep490_g22.ppswbs_backend.features.reporting.dto.ExecutiveReportDtos.KpiValues;
import edu.fpt.sep490_g22.ppswbs_backend.features.reporting.dto.ExecutiveReportDtos.ReportScope;
import edu.fpt.sep490_g22.ppswbs_backend.features.reporting.dto.ExecutiveReportDtos.SourceQuality;
import edu.fpt.sep490_g22.ppswbs_backend.features.reporting.service.ReportSourceQuality.OverallStatus;
import edu.fpt.sep490_g22.ppswbs_backend.features.reporting.service.ReportSourceQuality.SourceStatus;
import edu.fpt.sep490_g22.ppswbs_backend.features.reporting.source.ReportingSourcePort;
import edu.fpt.sep490_g22.ppswbs_backend.features.reporting.source.ReportingSourcePort.CustomOrderBranchRevenue;
import edu.fpt.sep490_g22.ppswbs_backend.features.reporting.source.ReportingSourcePort.CustomOrderRevenue;
import edu.fpt.sep490_g22.ppswbs_backend.features.reporting.source.ReportingSourcePort.RetailBranchRevenue;
import edu.fpt.sep490_g22.ppswbs_backend.features.reporting.source.ReportingSourcePort.SessionCapacity;
import edu.fpt.sep490_g22.ppswbs_backend.features.reporting.source.ReportingSourcePort.WorkshopRevenue;
import lombok.extern.slf4j.Slf4j;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.stereotype.Service;

import java.math.BigInteger;
import java.time.Clock;
import java.time.Instant;
import java.time.LocalDate;
import java.util.ArrayList;
import java.util.HashMap;
import java.util.List;
import java.util.Map;
import java.util.function.Supplier;

/**
 * Composes the six FE-10 KPIs per branch and in total (FR-002, FR-010; custom orders FR-039). Each source is read on its own: a failing
 * source makes only its own values null and the view PARTIAL (FR-012, FR-013); unknown is never shown as zero.
 * Viewing is read-only (FR-015).
 */
@Slf4j
@Service
public class ExecutiveReportService {

    private final ReportingSourcePort sources;
    private final ReportingPeriodResolver periods;
    private final Clock clock;

    @Autowired
    public ExecutiveReportService(ReportingSourcePort sources, ReportingPeriodResolver periods) {
        this(sources, periods, Clock.systemUTC());
    }

    ExecutiveReportService(ReportingSourcePort sources, ReportingPeriodResolver periods, Clock clock) {
        this.sources = sources;
        this.periods = periods;
        this.clock = clock;
    }

    public ExecutiveReportResponse report(String periodType, LocalDate anchorDate, List<Long> locationIds) {
        var period = periods.resolve(periodType, anchorDate);
        Instant from = period.startAt();
        Instant to = period.endAt();
        String asOf = Instant.now(clock).toString();

        Read<List<RetailBranchRevenue>> retail = read("RETAIL", () -> sources.retailRevenue(locationIds, from, to));
        Read<WorkshopRevenue> workshop = read("WORKSHOP_REVENUE", () -> sources.workshopRevenue(locationIds, from, to));
        Read<CustomOrderRevenue> custom = read("CUSTOM_ORDER", () -> sources.customOrderRevenue(locationIds, from, to));
        Read<List<SessionCapacity>> sessions = read("WORKSHOP_CAPACITY", () -> sources.completedSessions(locationIds, from, to));
        Map<Long, String> names = namesOf(locationIds);

        Map<Long, BigInteger> retailRevenue = new HashMap<>();
        Map<Long, Long> paidOrders = new HashMap<>();
        Map<Long, BigInteger> refundAmount = new HashMap<>();
        Map<Long, Long> refundCount = new HashMap<>();
        long nonVndRetail = 0;
        if (retail.ok()) {
            for (var row : retail.value()) {
                if (!"VND".equals(row.currency())) { nonVndRetail += row.paidOrderCount(); continue; }
                retailRevenue.merge(row.locationId(), row.revenue(), BigInteger::add);
                paidOrders.merge(row.locationId(), row.paidOrderCount(), Long::sum);
                refundAmount.merge(row.locationId(), row.refundAmount() == null ? BigInteger.ZERO : row.refundAmount(), BigInteger::add);
                refundCount.merge(row.locationId(), row.refundCount(), Long::sum);
            }
        }
        Map<Long, BigInteger> workshopRevenue = new HashMap<>();
        if (workshop.ok()) {
            workshop.value().branches().forEach(row -> workshopRevenue.merge(row.locationId(), row.revenue(), BigInteger::add));
        }
        Map<Long, long[]> capacity = new HashMap<>();
        if (sessions.ok()) {
            sessions.value().forEach(row -> capacity.merge(row.locationId(), new long[]{row.checkedIn(), row.capacity()},
                (a, b) -> new long[]{a[0] + b[0], a[1] + b[1]}));
        }
        // FR-039 (Session 2026-12-22): custom-made ring orders are the third revenue source.
        Map<Long, CustomOrderBranchRevenue> customOrders = new HashMap<>();
        if (custom.ok()) custom.value().branches().forEach(row -> customOrders.put(row.locationId(), row));
        CustomOrderBranchRevenue noCustomOrders = new CustomOrderBranchRevenue(0, BigInteger.ZERO, 0, BigInteger.ZERO, 0);
        CustomOrderBranchRevenue customTotal = !custom.ok() ? null : customOrders.values().stream().reduce(noCustomOrders,
            (a, b) -> new CustomOrderBranchRevenue(0, a.revenue().add(b.revenue()), a.paidOrderCount() + b.paidOrderCount(),
                a.refundAmount().add(b.refundAmount()), a.refundCount() + b.refundCount()));

        List<BranchKpi> branches = new ArrayList<>();
        for (Long id : locationIds) {
            branches.add(new BranchKpi(id, names.getOrDefault(id, "Chi nhánh #" + id), "VND", values(
                retail.ok() ? retailRevenue.getOrDefault(id, BigInteger.ZERO) : null,
                workshop.ok() ? workshopRevenue.getOrDefault(id, BigInteger.ZERO) : null,
                retail.ok() ? paidOrders.getOrDefault(id, 0L) : null,
                sessions.ok() ? capacity.getOrDefault(id, new long[]{0, 0}) : null,
                retail.ok() ? refundAmount.getOrDefault(id, BigInteger.ZERO) : null,
                retail.ok() ? refundCount.getOrDefault(id, 0L) : null,
                custom.ok() ? customOrders.getOrDefault(id, noCustomOrders) : null)));
        }
        KpiValues totals = values(
            retail.ok() ? retailRevenue.values().stream().reduce(BigInteger.ZERO, BigInteger::add) : null,
            workshop.ok() ? workshopRevenue.values().stream().reduce(BigInteger.ZERO, BigInteger::add) : null,
            retail.ok() ? paidOrders.values().stream().mapToLong(Long::longValue).sum() : null,
            sessions.ok() ? capacity.values().stream().reduce(new long[]{0, 0}, (a, b) -> new long[]{a[0] + b[0], a[1] + b[1]}) : null,
            retail.ok() ? refundAmount.values().stream().reduce(BigInteger.ZERO, BigInteger::add) : null,
            retail.ok() ? refundCount.values().stream().mapToLong(Long::longValue).sum() : null,
            customTotal);

        String retailReason = !retail.ok() ? "SOURCE_UNAVAILABLE" : nonVndRetail > 0 ? "NON_VND_EXCLUDED" : null;
        String workshopReason = !workshop.ok() ? "SOURCE_UNAVAILABLE"
            : workshop.value().nonVndFolios() > 0 ? "NON_VND_EXCLUDED"
            : workshop.value().unresolvedFolios() > 0 ? "WORKSHOP_LOCATION_UNRESOLVED" : null;
        String customReason = !custom.ok() ? "SOURCE_UNAVAILABLE"
            : custom.value().nonVndOrders() > 0 ? "NON_VND_EXCLUDED"
            : custom.value().unresolvedOrders() > 0 ? "CUSTOM_LOCATION_UNRESOLVED" : null;
        String sessionReason = sessions.ok() ? null : "SOURCE_UNAVAILABLE";

        SourceStatus retailStatus = status(retail, retail.ok() && !retail.value().isEmpty());
        SourceStatus workshopStatus = status(workshop, workshop.ok() && !workshop.value().branches().isEmpty());
        SourceStatus customStatus = status(custom, custom.ok() && !custom.value().branches().isEmpty());
        SourceStatus sessionStatus = status(sessions, sessions.ok() && !sessions.value().isEmpty());
        boolean attendanceKnown = sessions.ok() && capacity.values().stream().anyMatch(v -> v[0] > 0);
        SourceStatus attendanceStatus = !sessions.ok() ? SourceStatus.UNAVAILABLE : attendanceKnown ? SourceStatus.COMPLETE : SourceStatus.EMPTY;

        List<SourceQuality> quality = List.of(
            new SourceQuality("RETAIL", retailStatus.name(), asOf, retailReason),
            new SourceQuality("WORKSHOP_REVENUE", workshopStatus.name(), asOf, workshopReason),
            new SourceQuality("CUSTOM_ORDER", customStatus.name(), asOf, customReason),
            new SourceQuality("WORKSHOP_CAPACITY", sessionStatus.name(), asOf, sessionReason),
            new SourceQuality("ATTENDANCE", attendanceStatus.name(), asOf, sessionReason));

        OverallStatus overall = ReportSourceQuality.overall(List.of(retailStatus, workshopStatus, customStatus, sessionStatus));
        if (overall == OverallStatus.UNAVAILABLE) throw ReportingException.sourcesUnavailable();
        boolean partialFacts = retailReason != null || workshopReason != null || customReason != null;
        String status = overall == OverallStatus.PARTIAL || partialFacts ? "PARTIAL" : overall.name();

        var scope = new ReportScope(period.periodType(), from.toString(), to.toString(),
            ReportingPeriodResolver.BUSINESS_ZONE.getId(), locationIds);
        return new ExecutiveReportResponse(scope, status, "VND", totals, branches, quality, asOf, false);
    }

    /** {@code custom} null means the custom-order source could not be read: its values and the total are null. */
    private static KpiValues values(BigInteger retail, BigInteger workshop, Long paidOrders, long[] attendance,
                                    BigInteger refunds, Long refundCount, CustomOrderBranchRevenue custom) {
        Long checkedIn = attendance == null ? null : attendance[0];
        Long capacity = attendance == null ? null : attendance[1];
        Double utilization = attendance == null || attendance[1] == 0 ? null : attendance[0] * 100.0 / attendance[1];
        BigInteger customRevenue = custom == null ? null : custom.revenue();
        return new KpiValues(ReportingMoney.vnd(retail), ReportingMoney.vnd(workshop),
            ReportingMoney.sumVnd(retail, workshop, customRevenue),
            paidOrders, checkedIn, capacity, utilization, ReportingMoney.vnd(refunds), refundCount,
            ReportingMoney.vnd(customRevenue), custom == null ? null : custom.paidOrderCount(),
            custom == null ? null : ReportingMoney.vnd(custom.refundAmount()), custom == null ? null : custom.refundCount());
    }

    private static SourceStatus status(Read<?> read, boolean hasFacts) {
        if (!read.ok()) return SourceStatus.UNAVAILABLE;
        return hasFacts ? SourceStatus.COMPLETE : SourceStatus.EMPTY;
    }

    private Map<Long, String> namesOf(List<Long> locationIds) {
        try {
            return sources.branchNames(locationIds);
        } catch (RuntimeException ex) {
            log.warn("FE-10 branch names unavailable: {}", ex.getClass().getSimpleName());
            return Map.of();
        }
    }

    private static <T> Read<T> read(String source, Supplier<T> query) {
        try {
            return new Read<>(query.get(), true);
        } catch (RuntimeException ex) {
            log.warn("FE-10 source {} unavailable: {}", source, ex.getClass().getSimpleName());
            return new Read<>(null, false);
        }
    }

    private record Read<T>(T value, boolean ok) { }
}
