package edu.fpt.sep490_g22.ppswbs_backend.features.homepagebanners.service;

import com.fasterxml.jackson.core.JsonProcessingException;
import com.fasterxml.jackson.databind.ObjectMapper;
import edu.fpt.sep490_g22.ppswbs_backend.features.accountmanagement.facade.AccountFacade;
import edu.fpt.sep490_g22.ppswbs_backend.features.accountmanagement.facade.ActorRole;
import edu.fpt.sep490_g22.ppswbs_backend.features.accountmanagement.facade.ActorStatus;
import edu.fpt.sep490_g22.ppswbs_backend.features.accountmanagement.facade.CurrentAccountActor;
import edu.fpt.sep490_g22.ppswbs_backend.features.homepagebanners.dao.HomepageBannerAuditRepository;
import edu.fpt.sep490_g22.ppswbs_backend.features.homepagebanners.dao.HomepageBannerIdempotencyRepository;
import edu.fpt.sep490_g22.ppswbs_backend.features.homepagebanners.dao.HomepageBannerSetRepository;
import edu.fpt.sep490_g22.ppswbs_backend.features.homepagebanners.dao.HomepageBannerSlideRepository;
import edu.fpt.sep490_g22.ppswbs_backend.features.homepagebanners.dto.BannerStudioDtos.*;
import edu.fpt.sep490_g22.ppswbs_backend.features.homepagebanners.entity.BannerAuditEventType;
import edu.fpt.sep490_g22.ppswbs_backend.features.homepagebanners.entity.BannerAuditOutcome;
import edu.fpt.sep490_g22.ppswbs_backend.features.homepagebanners.entity.BannerWorkspaceRole;
import edu.fpt.sep490_g22.ppswbs_backend.features.homepagebanners.entity.HomepageBannerAuditEvent;
import edu.fpt.sep490_g22.ppswbs_backend.features.homepagebanners.entity.HomepageBannerIdempotencyRecord;
import edu.fpt.sep490_g22.ppswbs_backend.features.homepagebanners.entity.HomepageBannerSet;
import edu.fpt.sep490_g22.ppswbs_backend.features.homepagebanners.entity.HomepageBannerSlide;
import edu.fpt.sep490_g22.ppswbs_backend.features.productmanagement.facade.CatalogueSalesFacade;
import edu.fpt.sep490_g22.ppswbs_backend.features.productmanagement.facade.SharedMediaException;
import edu.fpt.sep490_g22.ppswbs_backend.features.productmanagement.facade.SharedMediaFacade;
import edu.fpt.sep490_g22.ppswbs_backend.features.workshopoperations.facade.WorkshopOperationsFacade;
import org.springframework.stereotype.Service;
import org.springframework.transaction.PlatformTransactionManager;
import org.springframework.transaction.TransactionDefinition;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.transaction.support.TransactionSynchronization;
import org.springframework.transaction.support.TransactionSynchronizationManager;
import org.springframework.transaction.support.TransactionTemplate;

import java.nio.charset.StandardCharsets;
import java.security.MessageDigest;
import java.security.NoSuchAlgorithmException;
import java.time.Instant;
import java.util.ArrayList;
import java.util.Comparator;
import java.util.HashSet;
import java.util.HexFormat;
import java.util.List;
import java.util.Optional;
import java.util.Set;
import java.util.UUID;
import java.util.stream.Collectors;

@Service
public class BannerStudioService {

    public static final String OWNER_MODULE = "homepagebanners";
    public static final String DRAFT_REF = "DRAFT";
    public static final String PUBLISHED_REF = "PUBLISHED";

    private static final String ACTION_SAVE_DRAFT = "SAVE_DRAFT";
    private static final String ACTION_DISCARD_DRAFT = "DISCARD_DRAFT";
    private static final String ACTION_PUBLISH_DRAFT = "PUBLISH_DRAFT";

    private final HomepageBannerSetRepository setRepository;
    private final HomepageBannerSlideRepository slideRepository;
    private final HomepageBannerAuditRepository auditRepository;
    private final HomepageBannerIdempotencyRepository idempotencyRepository;
    private final BannerValidationService validationService;
    private final SharedMediaFacade sharedMediaFacade;
    private final CatalogueSalesFacade catalogueSalesFacade;
    private final WorkshopOperationsFacade workshopOperationsFacade;
    private final AccountFacade accountFacade;
    private final ObjectMapper objectMapper;
    private final TransactionTemplate transactionTemplate;
    private final TransactionTemplate requiresNewTransaction;

    public BannerStudioService(
            HomepageBannerSetRepository setRepository,
            HomepageBannerSlideRepository slideRepository,
            HomepageBannerAuditRepository auditRepository,
            HomepageBannerIdempotencyRepository idempotencyRepository,
            BannerValidationService validationService,
            SharedMediaFacade sharedMediaFacade,
            CatalogueSalesFacade catalogueSalesFacade,
            WorkshopOperationsFacade workshopOperationsFacade,
            AccountFacade accountFacade,
            ObjectMapper objectMapper,
            PlatformTransactionManager transactionManager) {
        this.setRepository = setRepository;
        this.slideRepository = slideRepository;
        this.auditRepository = auditRepository;
        this.idempotencyRepository = idempotencyRepository;
        this.validationService = validationService;
        this.sharedMediaFacade = sharedMediaFacade;
        this.catalogueSalesFacade = catalogueSalesFacade;
        this.workshopOperationsFacade = workshopOperationsFacade;
        this.accountFacade = accountFacade;
        this.objectMapper = objectMapper;
        this.transactionTemplate = new TransactionTemplate(transactionManager);
        this.requiresNewTransaction = new TransactionTemplate(transactionManager);
        this.requiresNewTransaction.setPropagationBehavior(TransactionDefinition.PROPAGATION_REQUIRES_NEW);
    }

    @Transactional(readOnly = true)
    public BannerStudioStateResponse loadStudio(CurrentAccountActor actor) {
        String actorId = requireManager(actor);
        return buildStudioState(actorId);
    }

    public BannerMediaUploadResponse uploadDraftMedia(
            CurrentAccountActor actor,
            UUID commandId,
            String contentType,
            byte[] bytes) {
        String actorId = requireManager(actor);
        if (commandId == null) {
            throw new HomepageBannerException(HomepageBannerErrorCode.BANNER_VALIDATION_FAILED,
                    "Idempotency-Key must be a valid UUID.");
        }

        // Pre-check draft lock before external storage upload
        setRepository.findByWorkspaceRole(BannerWorkspaceRole.DRAFT).ifPresent(draftSet -> {
            if (draftSet.getDraftOwnerId() != null && !draftSet.getDraftOwnerId().equals(actorId)) {
                throw new HomepageBannerException(HomepageBannerErrorCode.BANNER_DRAFT_LOCKED_BY_OTHER,
                        "Draft is currently locked by " + safeOwnerName(draftSet) + ".");
            }
        });

        SharedMediaFacade.UploadResult uploaded;
        try {
            uploaded = sharedMediaFacade.upload(actorId, commandId, contentType, bytes);
        } catch (SharedMediaException ex) {
            throw mapMediaException(ex);
        }

        return transactionTemplate.execute(status -> {
            HomepageBannerSet draftSet = getOrCreateSetForUpdate(BannerWorkspaceRole.DRAFT);
            if (draftSet.getDraftOwnerId() == null) {
                draftSet.setDraftOwnerId(actorId);
                draftSet.setDraftOwnerName(resolveActorName(actor));
                draftSet.setUpdatedBy(actorId);
                setRepository.save(draftSet);
            } else if (!draftSet.getDraftOwnerId().equals(actorId)) {
                throw new HomepageBannerException(HomepageBannerErrorCode.BANNER_DRAFT_LOCKED_BY_OTHER,
                        "Draft is currently locked by " + safeOwnerName(draftSet) + ".");
            }
            try {
                sharedMediaFacade.attachOwned(actorId, OWNER_MODULE, DRAFT_REF, uploaded.mediaId());
            } catch (SharedMediaException ex) {
                throw mapMediaException(ex);
            }
            return new BannerMediaUploadResponse(uploaded.mediaId(), uploaded.contentType(), uploaded.byteCount());
        });
    }

    public SharedMediaFacade.Content openStudioMedia(CurrentAccountActor actor, UUID mediaId) {
        requireManager(actor);
        try {
            return sharedMediaFacade.open(OWNER_MODULE, DRAFT_REF, mediaId);
        } catch (SharedMediaException notInDraft) {
            try {
                return sharedMediaFacade.open(OWNER_MODULE, PUBLISHED_REF, mediaId);
            } catch (SharedMediaException ex) {
                throw mapMediaException(ex);
            }
        }
    }

    @Transactional
    public BannerStudioStateResponse saveDraft(
            CurrentAccountActor actor,
            String idempotencyKey,
            long expectedVersion,
            SaveBannerDraftRequest request) {
        String actorId = requireManager(actor);
        String key = requireIdempotencyKey(idempotencyKey);
        String digest = sha256(expectedVersion + ":" + toJson(request));

        Optional<BannerStudioStateResponse> replay = findReplay(actorId, ACTION_SAVE_DRAFT, key, digest);
        if (replay.isPresent()) {
            return replay.get();
        }

        validationService.validateForDraft(request.slides());

        HomepageBannerSet draftSet = getOrCreateSetForUpdate(BannerWorkspaceRole.DRAFT);
        boolean wasEmpty = draftSet.getDraftOwnerId() == null;
        if (!wasEmpty && !draftSet.getDraftOwnerId().equals(actorId)) {
            throw new HomepageBannerException(HomepageBannerErrorCode.BANNER_DRAFT_LOCKED_BY_OTHER,
                    "Draft is currently locked by " + safeOwnerName(draftSet) + ".");
        }
        if (draftSet.getVersion() != expectedVersion) {
            throw new HomepageBannerException(HomepageBannerErrorCode.BANNER_VERSION_CONFLICT,
                    "Draft version mismatch. Expected " + draftSet.getVersion() + " but got " + expectedVersion + ".");
        }

        List<HomepageBannerSlide> existingSlides = slideRepository.findByBannerSetIdOrderByDisplayOrderAsc(draftSet.getId());
        Set<UUID> oldMediaIds = collectMediaIds(existingSlides);

        List<StudioBannerSlide> sortedInput = request.slides().stream()
                .sorted(Comparator.comparingInt(StudioBannerSlide::displayOrder))
                .toList();
        Set<UUID> newMediaIds = new HashSet<>();
        for (StudioBannerSlide s : sortedInput) {
            if (s.primaryMediaId() != null) {
                newMediaIds.add(s.primaryMediaId());
            }
            if (s.phoneMediaId() != null) {
                newMediaIds.add(s.phoneMediaId());
            }
        }

        for (UUID mediaId : newMediaIds) {
            if (!oldMediaIds.contains(mediaId)) {
                try {
                    sharedMediaFacade.attachOwned(actorId, OWNER_MODULE, DRAFT_REF, mediaId);
                } catch (SharedMediaException ex) {
                    throw mapMediaException(ex);
                }
            }
        }

        slideRepository.deleteByBannerSetId(draftSet.getId());
        List<HomepageBannerSlide> toSave = new ArrayList<>();
        for (int i = 0; i < sortedInput.size(); i++) {
            StudioBannerSlide dto = sortedInput.get(i);
            toSave.add(HomepageBannerSlide.builder()
                    .bannerSetId(draftSet.getId())
                    .slideKey(dto.slideKey().trim())
                    .displayOrder(i)
                    .active(dto.active())
                    .primaryMediaId(dto.primaryMediaId())
                    .phoneMediaId(dto.phoneMediaId())
                    .scrimOpacity(dto.scrimOpacity())
                    .layoutMode(dto.layoutMode())
                    .gridConfigJson(toJson(dto.gridConfig()))
                    .contentJson(toJson(dto.content()))
                    .build());
        }
        slideRepository.saveAll(toSave);

        if (wasEmpty) {
            draftSet.setDraftOwnerId(actorId);
            draftSet.setDraftOwnerName(resolveActorName(actor));
        }
        draftSet.setUpdatedBy(actorId);
        draftSet = setRepository.saveAndFlush(draftSet);

        for (UUID oldId : oldMediaIds) {
            if (!newMediaIds.contains(oldId)) {
                releaseQuietly(DRAFT_REF, oldId);
            }
        }

        auditRepository.save(HomepageBannerAuditEvent.builder()
                .eventType(wasEmpty ? BannerAuditEventType.DRAFT_CREATED : BannerAuditEventType.DRAFT_SAVED)
                .actorId(actorId)
                .slideCount((int) sortedInput.stream().filter(StudioBannerSlide::active).count())
                .outcome(BannerAuditOutcome.SUCCESS)
                .summary("Saved " + sortedInput.size() + " draft slide(s).")
                .build());

        BannerStudioStateResponse response = buildStudioState(actorId);
        saveIdempotency(actorId, ACTION_SAVE_DRAFT, key, digest, 200, response);
        return response;
    }

    @Transactional
    public BannerStudioStateResponse discardDraft(
            CurrentAccountActor actor,
            String idempotencyKey,
            long expectedVersion) {
        String actorId = requireManager(actor);
        String key = requireIdempotencyKey(idempotencyKey);
        String digest = sha256("DISCARD:" + expectedVersion);

        Optional<BannerStudioStateResponse> replay = findReplay(actorId, ACTION_DISCARD_DRAFT, key, digest);
        if (replay.isPresent()) {
            return replay.get();
        }

        HomepageBannerSet draftSet = setRepository.findByWorkspaceRoleForUpdate(BannerWorkspaceRole.DRAFT)
                .orElseThrow(() -> new HomepageBannerException(HomepageBannerErrorCode.BANNER_VERSION_CONFLICT,
                        "No active draft exists to discard."));
        if (draftSet.getDraftOwnerId() == null) {
            throw new HomepageBannerException(HomepageBannerErrorCode.BANNER_VERSION_CONFLICT,
                    "No active draft exists to discard.");
        }
        if (!draftSet.getDraftOwnerId().equals(actorId)) {
            throw new HomepageBannerException(HomepageBannerErrorCode.BANNER_DRAFT_LOCKED_BY_OTHER,
                    "Draft is currently locked by " + safeOwnerName(draftSet) + ".");
        }
        if (draftSet.getVersion() != expectedVersion) {
            throw new HomepageBannerException(HomepageBannerErrorCode.BANNER_VERSION_CONFLICT,
                    "Draft version mismatch. Expected " + draftSet.getVersion() + " but got " + expectedVersion + ".");
        }

        List<HomepageBannerSlide> draftSlides = slideRepository.findByBannerSetIdOrderByDisplayOrderAsc(draftSet.getId());
        Set<UUID> draftMediaIds = collectMediaIds(draftSlides);

        slideRepository.deleteByBannerSetId(draftSet.getId());
        draftSet.setDraftOwnerId(null);
        draftSet.setDraftOwnerName(null);
        draftSet.setUpdatedBy(actorId);
        setRepository.saveAndFlush(draftSet);

        for (UUID mediaId : draftMediaIds) {
            releaseQuietly(DRAFT_REF, mediaId);
        }

        auditRepository.save(HomepageBannerAuditEvent.builder()
                .eventType(BannerAuditEventType.DRAFT_DISCARDED)
                .actorId(actorId)
                .slideCount(draftSlides.size())
                .outcome(BannerAuditOutcome.SUCCESS)
                .summary("Discarded active banner draft.")
                .build());

        BannerStudioStateResponse response = buildStudioState(actorId);
        saveIdempotency(actorId, ACTION_DISCARD_DRAFT, key, digest, 200, response);
        return response;
    }

    @Transactional
    public BannerStudioStateResponse publishDraft(
            CurrentAccountActor actor,
            String idempotencyKey,
            long expectedVersion) {
        String actorId = requireManager(actor);
        String key = requireIdempotencyKey(idempotencyKey);
        String digest = sha256("PUBLISH:" + expectedVersion);

        Optional<BannerStudioStateResponse> replay = findReplay(actorId, ACTION_PUBLISH_DRAFT, key, digest);
        if (replay.isPresent()) {
            return replay.get();
        }

        HomepageBannerSet draftSet = setRepository.findByWorkspaceRoleForUpdate(BannerWorkspaceRole.DRAFT)
                .orElseThrow(() -> new HomepageBannerException(HomepageBannerErrorCode.BANNER_VERSION_CONFLICT,
                        "No active draft exists to publish."));
        if (draftSet.getDraftOwnerId() == null) {
            throw new HomepageBannerException(HomepageBannerErrorCode.BANNER_VERSION_CONFLICT,
                    "No active draft exists to publish.");
        }
        if (!draftSet.getDraftOwnerId().equals(actorId)) {
            throw new HomepageBannerException(HomepageBannerErrorCode.BANNER_DRAFT_LOCKED_BY_OTHER,
                    "Draft is currently locked by " + safeOwnerName(draftSet) + ".");
        }
        if (draftSet.getVersion() != expectedVersion) {
            throw new HomepageBannerException(HomepageBannerErrorCode.BANNER_VERSION_CONFLICT,
                    "Draft version mismatch. Expected " + draftSet.getVersion() + " but got " + expectedVersion + ".");
        }

        HomepageBannerSet publishedSet = getOrCreateSetForUpdate(BannerWorkspaceRole.PUBLISHED);
        List<HomepageBannerSlide> draftSlideEntities = slideRepository.findByBannerSetIdOrderByDisplayOrderAsc(draftSet.getId());
        List<StudioBannerSlide> draftDtos = draftSlideEntities.stream()
                .map(e -> toStudioSlide(e, Set.of(), Set.of()))
                .toList();

        List<CatalogueSalesFacade.PublishedProductRef> products = catalogueSalesFacade.listPublishedProducts();
        List<WorkshopOperationsFacade.PublishedPackageRef> packages = workshopOperationsFacade.listPublishedPackages();
        Set<String> productIds = products.stream().map(CatalogueSalesFacade.PublishedProductRef::productId).collect(Collectors.toSet());
        Set<String> packageIds = packages.stream().map(WorkshopOperationsFacade.PublishedPackageRef::packageId).collect(Collectors.toSet());

        try {
            validationService.validateForPublish(draftDtos, productIds, packageIds);
        } catch (HomepageBannerException ex) {
            recordRejectedPublish(actorId, draftDtos.size(), ex.getMessage());
            throw ex;
        }

        List<HomepageBannerSlide> priorPublished = slideRepository.findByBannerSetIdOrderByDisplayOrderAsc(publishedSet.getId());
        Set<UUID> priorPublishedMedia = collectMediaIds(priorPublished);
        Set<UUID> draftMedia = collectMediaIds(draftSlideEntities);
        Set<UUID> newPublishedMedia = collectMediaIds(draftSlideEntities.stream().filter(HomepageBannerSlide::isActive).toList());

        for (UUID mediaId : newPublishedMedia) {
            if (!priorPublishedMedia.contains(mediaId)) {
                try {
                    sharedMediaFacade.attachOwned(actorId, OWNER_MODULE, PUBLISHED_REF, mediaId);
                } catch (SharedMediaException ex) {
                    throw mapMediaException(ex);
                }
            }
        }

        slideRepository.deleteByBannerSetId(publishedSet.getId());
        List<HomepageBannerSlide> promoted = new ArrayList<>();
        int order = 0;
        for (HomepageBannerSlide src : draftSlideEntities) {
            promoted.add(HomepageBannerSlide.builder()
                    .bannerSetId(publishedSet.getId())
                    .slideKey(src.getSlideKey())
                    .displayOrder(order++)
                    .active(src.isActive())
                    .primaryMediaId(src.getPrimaryMediaId())
                    .phoneMediaId(src.getPhoneMediaId())
                    .scrimOpacity(src.getScrimOpacity())
                    .layoutMode(src.getLayoutMode())
                    .gridConfigJson(src.getGridConfigJson())
                    .contentJson(src.getContentJson())
                    .build());
        }
        slideRepository.saveAll(promoted);

        long nextRevision = publishedSet.getPublishedRevision() + 1L;
        publishedSet.setPublishedRevision(nextRevision);
        publishedSet.setUpdatedBy(actorId);
        setRepository.saveAndFlush(publishedSet);

        slideRepository.deleteByBannerSetId(draftSet.getId());
        draftSet.setDraftOwnerId(null);
        draftSet.setDraftOwnerName(null);
        draftSet.setPublishedRevision(nextRevision);
        draftSet.setUpdatedBy(actorId);
        setRepository.saveAndFlush(draftSet);

        for (UUID mediaId : draftMedia) {
            releaseQuietly(DRAFT_REF, mediaId);
        }
        for (UUID mediaId : priorPublishedMedia) {
            if (!newPublishedMedia.contains(mediaId)) {
                releaseQuietly(PUBLISHED_REF, mediaId);
            }
        }

        int activeCount = (int) promoted.stream().filter(HomepageBannerSlide::isActive).count();
        auditRepository.save(HomepageBannerAuditEvent.builder()
                .eventType(BannerAuditEventType.BANNER_PUBLISHED)
                .actorId(actorId)
                .publishedRevision(nextRevision)
                .slideCount(activeCount)
                .outcome(BannerAuditOutcome.SUCCESS)
                .summary("Published revision " + nextRevision + " with " + activeCount + " active slide(s).")
                .build());

        BannerStudioStateResponse response = buildStudioState(actorId);
        saveIdempotency(actorId, ACTION_PUBLISH_DRAFT, key, digest, 200, response);
        return response;
    }

    private BannerStudioStateResponse buildStudioState(String actorId) {
        Optional<HomepageBannerSet> draftOpt = setRepository.findByWorkspaceRole(BannerWorkspaceRole.DRAFT);
        Optional<HomepageBannerSet> pubOpt = setRepository.findByWorkspaceRole(BannerWorkspaceRole.PUBLISHED);

        List<CatalogueSalesFacade.PublishedProductRef> products = catalogueSalesFacade.listPublishedProducts();
        List<WorkshopOperationsFacade.PublishedPackageRef> packages = workshopOperationsFacade.listPublishedPackages();
        Set<String> productIds = products.stream().map(CatalogueSalesFacade.PublishedProductRef::productId).collect(Collectors.toSet());
        Set<String> packageIds = packages.stream().map(WorkshopOperationsFacade.PublishedPackageRef::packageId).collect(Collectors.toSet());

        boolean hasDraft = draftOpt.map(s -> s.getDraftOwnerId() != null).orElse(false);
        String draftOwnerId = draftOpt.map(HomepageBannerSet::getDraftOwnerId).orElse(null);
        String draftOwnerName = draftOpt.map(HomepageBannerSet::getDraftOwnerName).orElse(null);
        boolean editableByCaller = !hasDraft || actorId.equals(draftOwnerId);
        long draftVersion = draftOpt.map(HomepageBannerSet::getVersion).orElse(0L);
        long publishedRevision = pubOpt.map(HomepageBannerSet::getPublishedRevision).orElse(0L);

        List<StudioBannerSlide> draftSlides = draftOpt
                .map(s -> slideRepository.findByBannerSetIdOrderByDisplayOrderAsc(s.getId()).stream()
                        .map(e -> toStudioSlide(e, productIds, packageIds))
                        .toList())
                .orElse(List.of());

        List<StudioBannerSlide> publishedSlides = pubOpt
                .map(s -> slideRepository.findByBannerSetIdOrderByDisplayOrderAsc(s.getId()).stream()
                        .map(e -> toStudioSlide(e, productIds, packageIds))
                        .toList())
                .orElse(List.of());

        List<StudioBannerSlide> inspectionTarget = hasDraft ? draftSlides : publishedSlides;
        List<String> staleWarnings = validationService.collectStaleWarnings(inspectionTarget, productIds, packageIds);

        return new BannerStudioStateResponse(
                hasDraft,
                draftOwnerId,
                draftOwnerName,
                editableByCaller,
                draftVersion,
                publishedRevision,
                draftSlides,
                publishedSlides,
                staleWarnings,
                new CtaAllowlistPayload(BannerValidationService.ALLOWLISTED_PAGES, products, packages)
        );
    }

    private StudioBannerSlide toStudioSlide(
            HomepageBannerSlide entity,
            Set<String> productIds,
            Set<String> packageIds) {
        SlideGridConfig gridConfig = fromJson(entity.getGridConfigJson(), SlideGridConfig.class);
        SlideContentConfig content = fromJson(entity.getContentJson(), SlideContentConfig.class);
        if (content != null && content.ctaGroup() != null && content.ctaGroup().buttons() != null) {
            List<CtaButtonConfig> resolvedButtons = content.ctaGroup().buttons().stream()
                    .map(btn -> {
                        String path = validationService.resolveCtaPath(btn.targetType(), btn.targetRef(), productIds, packageIds);
                        return new CtaButtonConfig(
                                btn.labelVi(),
                                btn.labelEn(),
                                btn.targetType(),
                                btn.targetRef(),
                                path,
                                path != null
                        );
                    })
                    .toList();
            content = new SlideContentConfig(
                    content.eyebrow(),
                    content.heading(),
                    content.description(),
                    new CtaGroupConfig(content.ctaGroup().align(), content.ctaGroup().fontSizePx(), resolvedButtons),
                    content.deviceStyleOverrides()
            );
        }
        return new StudioBannerSlide(
                entity.getSlideKey(),
                entity.getDisplayOrder(),
                entity.isActive(),
                entity.getPrimaryMediaId(),
                entity.getPhoneMediaId(),
                entity.getScrimOpacity(),
                entity.getLayoutMode(),
                gridConfig,
                content
        );
    }

    private HomepageBannerSet getOrCreateSetForUpdate(BannerWorkspaceRole role) {
        return setRepository.findByWorkspaceRoleForUpdate(role)
                .orElseGet(() -> setRepository.saveAndFlush(HomepageBannerSet.builder()
                        .workspaceRole(role)
                        .version(0L)
                        .publishedRevision(0L)
                        .updatedAt(Instant.now())
                        .build()));
    }

    private void recordRejectedPublish(String actorId, int slideCount, String summary) {
        requiresNewTransaction.executeWithoutResult(status -> auditRepository.save(HomepageBannerAuditEvent.builder()
                .eventType(BannerAuditEventType.PUBLISH_REJECTED)
                .actorId(actorId)
                .slideCount(slideCount)
                .outcome(BannerAuditOutcome.DENIED)
                .summary(summary != null && summary.length() > 490 ? summary.substring(0, 490) : summary)
                .build()));
    }

    private Optional<BannerStudioStateResponse> findReplay(
            String actorId, String action, String idempotencyKey, String digest) {
        Optional<HomepageBannerIdempotencyRecord> existing =
                idempotencyRepository.findByActorIdAndActionAndIdempotencyKey(actorId, action, idempotencyKey);
        if (existing.isEmpty()) {
            return Optional.empty();
        }
        HomepageBannerIdempotencyRecord record = existing.get();
        if (!record.getRequestDigest().equals(digest)) {
            throw new HomepageBannerException(HomepageBannerErrorCode.BANNER_VERSION_CONFLICT,
                    "Idempotency-Key was already used with a different request payload.");
        }
        return Optional.of(fromJson(record.getResponseJson(), BannerStudioStateResponse.class));
    }

    private void saveIdempotency(
            String actorId, String action, String idempotencyKey, String digest, int status, BannerStudioStateResponse body) {
        idempotencyRepository.save(HomepageBannerIdempotencyRecord.builder()
                .actorId(actorId)
                .action(action)
                .idempotencyKey(idempotencyKey)
                .requestDigest(digest)
                .responseStatus(status)
                .responseJson(toJson(body))
                .build());
    }

    private void releaseQuietly(String ownerRef, UUID mediaId) {
        Runnable releaseTask = () -> {
            try {
                requiresNewTransaction.executeWithoutResult(
                        status -> sharedMediaFacade.release(OWNER_MODULE, ownerRef, mediaId));
            } catch (RuntimeException ignored) {
            }
        };
        if (TransactionSynchronizationManager.isSynchronizationActive()) {
            TransactionSynchronizationManager.registerSynchronization(new TransactionSynchronization() {
                @Override
                public void afterCommit() {
                    releaseTask.run();
                }
            });
        } else {
            releaseTask.run();
        }
    }

    private static Set<UUID> collectMediaIds(List<HomepageBannerSlide> slides) {
        Set<UUID> ids = new HashSet<>();
        for (HomepageBannerSlide s : slides) {
            if (s.getPrimaryMediaId() != null) {
                ids.add(s.getPrimaryMediaId());
            }
            if (s.getPhoneMediaId() != null) {
                ids.add(s.getPhoneMediaId());
            }
        }
        return ids;
    }

    private String resolveActorName(CurrentAccountActor actor) {
        return accountFacade.findAccountFullName(actor.accountId())
                .filter(name -> !name.isBlank())
                .orElse("Manager #" + actor.accountId());
    }

    private static String safeOwnerName(HomepageBannerSet draftSet) {
        return draftSet.getDraftOwnerName() != null && !draftSet.getDraftOwnerName().isBlank()
                ? draftSet.getDraftOwnerName()
                : "Manager #" + draftSet.getDraftOwnerId();
    }

    private static String requireManager(CurrentAccountActor actor) {
        if (actor == null || actor.accountId() == null
                || actor.status() != ActorStatus.ACTIVE
                || actor.role() != ActorRole.MANAGER) {
            throw new HomepageBannerException(HomepageBannerErrorCode.BANNER_ACCESS_DENIED,
                    "Active Manager authorization is required.");
        }
        return actor.accountId().toString();
    }

    private static String requireIdempotencyKey(String key) {
        if (key == null || key.isBlank() || key.trim().length() < 8 || key.trim().length() > 128) {
            throw new HomepageBannerException(HomepageBannerErrorCode.BANNER_VALIDATION_FAILED,
                    "Idempotency-Key header must be between 8 and 128 characters.");
        }
        return key.trim();
    }

    private static HomepageBannerException mapMediaException(SharedMediaException ex) {
        return switch (ex.reason()) {
            case INVALID_MEDIA, MEDIA_TOO_LARGE -> new HomepageBannerException(
                    HomepageBannerErrorCode.BANNER_MEDIA_INVALID,
                    "Uploaded image must be JPEG/PNG/WebP within size limits.");
            case IDEMPOTENCY_CONFLICT -> new HomepageBannerException(
                    HomepageBannerErrorCode.BANNER_VERSION_CONFLICT,
                    "Idempotency-Key was already used with a different image.");
            case NOT_FOUND, DEPENDENCY_UNAVAILABLE -> new HomepageBannerException(
                    HomepageBannerErrorCode.BANNER_MEDIA_NOT_FOUND,
                    "Requested banner media was not found.");
        };
    }

    private String toJson(Object value) {
        try {
            return objectMapper.writeValueAsString(value);
        } catch (JsonProcessingException e) {
            throw new IllegalStateException("Failed to serialize banner JSON", e);
        }
    }

    private <T> T fromJson(String json, Class<T> type) {
        try {
            return objectMapper.readValue(json, type);
        } catch (JsonProcessingException e) {
            throw new IllegalStateException("Failed to deserialize banner JSON", e);
        }
    }

    private static String sha256(String input) {
        try {
            byte[] digest = MessageDigest.getInstance("SHA-256").digest(input.getBytes(StandardCharsets.UTF_8));
            return HexFormat.of().formatHex(digest);
        } catch (NoSuchAlgorithmException e) {
            throw new IllegalStateException(e);
        }
    }
}
