package edu.fpt.sep490_g22.ppswbs_backend.features.reporting.dto;
import java.util.List;
public final class ExecutiveReportDtos {
    private ExecutiveReportDtos() { }
    /**
     * {@code retailRefundAmount}/{@code retailRefundCount}: FE-08 retail refund requests created in the period (FR-08-078).
     * {@code customOrder*}: FE-04 custom-made ring orders (FR-039, Session 2026-12-22); {@code totalRevenue} is retail plus
     * workshop plus custom-order revenue.
     */
    public record KpiValues(String retailRevenue, String workshopRevenue, String totalRevenue, Long paidRetailOrderCount, Long checkedInParticipants, Long completedSessionCapacity, Double workshopUtilizationPercent,
                            String retailRefundAmount, Long retailRefundCount,
                            String customOrderRevenue, Long paidCustomOrderCount, String customOrderRefundAmount, Long customOrderRefundCount) {
        public KpiValues(String retailRevenue, String workshopRevenue, String totalRevenue, Long paidRetailOrderCount, Long checkedInParticipants, Long completedSessionCapacity, Double workshopUtilizationPercent) {
            this(retailRevenue, workshopRevenue, totalRevenue, paidRetailOrderCount, checkedInParticipants, completedSessionCapacity, workshopUtilizationPercent, null, null, null, null, null, null);
        }
    }
    public record BranchKpi(Long locationId, String branchName, String currency, KpiValues values) { }
    public record SourceQuality(String source, String status, String asOf, String safeReasonCode) { }
    public record ReportScope(String periodType, String startAt, String endAt, String timezone, List<Long> locationIds) { }
    public record ExecutiveReportResponse(ReportScope scope, String status, String currency, KpiValues totals, List<BranchKpi> branches, List<SourceQuality> quality, String lastUpdatedAt, boolean developmentDemo) { }
}
