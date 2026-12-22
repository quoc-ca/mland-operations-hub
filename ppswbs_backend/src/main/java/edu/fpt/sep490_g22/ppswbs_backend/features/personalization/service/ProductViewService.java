package edu.fpt.sep490_g22.ppswbs_backend.features.personalization.service;

import edu.fpt.sep490_g22.ppswbs_backend.features.personalization.dao.MemberProductViewRepository;
import edu.fpt.sep490_g22.ppswbs_backend.features.personalization.entity.MemberPersonalizationSetting;
import edu.fpt.sep490_g22.ppswbs_backend.features.personalization.entity.MemberProductView;
import edu.fpt.sep490_g22.ppswbs_backend.features.personalization.entity.PersonalizationState;
import edu.fpt.sep490_g22.ppswbs_backend.features.productmanagement.facade.CatalogueSalesFacade;
import edu.fpt.sep490_g22.ppswbs_backend.features.productmanagement.facade.ProductCategoryRef;
import org.springframework.beans.factory.ObjectProvider;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Isolation;
import org.springframework.transaction.annotation.Transactional;

import java.time.Clock;
import java.time.Duration;
import java.time.Instant;
import java.time.temporal.ChronoUnit;
import java.util.List;

/**
 * Product-view records of a Member (015). T014: {@link #record} (WF-03, FR-013–017). T011: {@link #deleteAll}
 * (WF-04, FR-021).
 */
@Service
public class ProductViewService {

    /** At most one record per Member and product inside this window (FR-015). */
    static final Duration DEDUPE_WINDOW = Duration.ofMinutes(30);

    private final PersonalizationSettingService settings;
    private final MemberProductViewRepository views;
    private final PersonalizationAuditService audit;
    private final CatalogueSalesFacade catalogue;
    private final Clock clock;

    public ProductViewService(PersonalizationSettingService settings, MemberProductViewRepository views,
                              PersonalizationAuditService audit, CatalogueSalesFacade catalogue,
                              ObjectProvider<Clock> clock) {
        this.settings = settings;
        this.views = views;
        this.audit = audit;
        this.catalogue = catalogue;
        this.clock = clock.getIfAvailable(Clock::systemUTC);
    }

    /**
     * WF-03: stores one view when the Member's state is {@code ON}, the product is publicly visible and the same
     * product was not recorded in the last 30 minutes; otherwise stores nothing. The caller answers 204 either way.
     *
     * <p>The Member's setting row is locked first (research R5), so parallel tabs, a concurrent switch to {@code OFF}
     * and a concurrent history deletion are ordered one after the other. READ COMMITTED lets the 30-minute check of
     * the waiting request see the row the first request has just committed.
     *
     * @return true when a record was stored
     */
    @Transactional(isolation = Isolation.READ_COMMITTED)
    public boolean record(long memberAccountId, long productId) {
        MemberPersonalizationSetting setting = settings.lockOrNull(memberAccountId);
        if (setting == null || setting.getState() != PersonalizationState.ON) {
            return false;
        }
        ProductCategoryRef product = catalogue.categoriesOfProducts(List.of(productId)).get(productId);
        if (product == null || !product.published()) {
            return false;
        }
        Instant now = clock.instant().truncatedTo(ChronoUnit.MICROS);
        if (views.existsByMemberAccountIdAndProductIdAndViewedAtAfter(memberAccountId, productId,
                now.minus(DEDUPE_WINDOW))) {
            return false;
        }
        views.save(MemberProductView.of(memberAccountId, productId, now));
        return true;
    }

    /**
     * Permanently deletes every view record of the Member and audits the deletion with its count (FR-021, FR-025).
     * Takes the Member's setting lock when the row exists, so a concurrent recording is ordered before or after it.
     * Does not touch orders, cart or the setting state. Idempotent: a repeat deletes 0 rows and is audited again.
     *
     * @return number of deleted records
     */
    @Transactional
    public int deleteAll(long memberAccountId) {
        settings.lockOrNull(memberAccountId);
        int deleted = views.deleteAllOfMember(memberAccountId);
        audit.historyDeleted(memberAccountId, deleted);
        return deleted;
    }
}
