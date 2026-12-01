package edu.fpt.sep490_g22.ppswbs_backend.features.personalization.service;

import edu.fpt.sep490_g22.ppswbs_backend.features.personalization.dao.MemberProductViewRepository;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.beans.factory.ObjectProvider;
import org.springframework.scheduling.annotation.Scheduled;
import org.springframework.stereotype.Service;
import org.springframework.transaction.PlatformTransactionManager;
import org.springframework.transaction.support.TransactionTemplate;

import java.time.Clock;
import java.time.Duration;
import java.time.Instant;
import java.util.Objects;

/**
 * WF-06: deletes product-view records older than 90 days once a day (FR-023). The schedule is the
 * {@code personalization.view-retention.cron} property, default 03:15 every day; all jobs stop with
 * {@code app.scheduling.enabled=false}. The condition is on time only, so a failed run is made up by the next one and a
 * run on several instances at once only deletes the same rows twice. Logs the count, never an ID.
 */
@Service
public class ProductViewRetentionJob {

    /** Retention of view records (FR-023). */
    static final Duration RETENTION = Duration.ofDays(90);

    private static final Logger log = LoggerFactory.getLogger(ProductViewRetentionJob.class);

    private final MemberProductViewRepository views;
    private final TransactionTemplate transaction;
    private final Clock clock;

    public ProductViewRetentionJob(MemberProductViewRepository views, PlatformTransactionManager transactionManager,
                                   ObjectProvider<Clock> clock) {
        this.views = views;
        this.transaction = new TransactionTemplate(transactionManager);
        this.clock = clock.getIfAvailable(Clock::systemUTC);
    }

    @Scheduled(cron = "${personalization.view-retention.cron:0 15 3 * * *}")
    public void purgeScheduled() {
        try {
            purgeOlderThan(clock.instant().minus(RETENTION));
        } catch (RuntimeException failure) {
            log.error("Product-view retention purge failed; the next run deletes the remaining rows", failure);
        }
    }

    /**
     * Deletes every view record of every Member dated before {@code cutoff}, in one transaction.
     *
     * @return number of deleted records
     */
    public int purgeOlderThan(Instant cutoff) {
        Objects.requireNonNull(cutoff, "cutoff");
        Integer deleted = transaction.execute(status -> views.deleteOlderThan(cutoff));
        int count = deleted == null ? 0 : deleted;
        log.info("Product-view retention purge deleted {} record(s) older than {}", count, cutoff);
        return count;
    }
}
