package edu.fpt.sep490_g22.ppswbs_backend.features.ringdesignconfiguration.service;

import com.fasterxml.jackson.core.JsonProcessingException;
import com.fasterxml.jackson.databind.ObjectMapper;
import edu.fpt.sep490_g22.ppswbs_backend.features.accountmanagement.facade.AccountFacade;
import edu.fpt.sep490_g22.ppswbs_backend.features.accountmanagement.facade.ActorRole;
import edu.fpt.sep490_g22.ppswbs_backend.features.accountmanagement.facade.ActorStatus;
import edu.fpt.sep490_g22.ppswbs_backend.features.accountmanagement.facade.CurrentAccountActor;
import edu.fpt.sep490_g22.ppswbs_backend.features.productmanagement.facade.SharedMediaException;
import edu.fpt.sep490_g22.ppswbs_backend.features.productmanagement.facade.SharedMediaFacade;
import edu.fpt.sep490_g22.ppswbs_backend.features.ringdesignconfiguration.dao.RingAttachmentRepository;
import edu.fpt.sep490_g22.ppswbs_backend.features.ringdesignconfiguration.dao.RingCatalogueModelAuditRepository;
import edu.fpt.sep490_g22.ppswbs_backend.features.ringdesignconfiguration.dao.RingCatalogueModelRepository;
import edu.fpt.sep490_g22.ppswbs_backend.features.ringdesignconfiguration.dao.RingDesignRepository;
import edu.fpt.sep490_g22.ppswbs_backend.features.ringdesignconfiguration.dao.RingGemstoneRepository;
import edu.fpt.sep490_g22.ppswbs_backend.features.ringdesignconfiguration.dao.RingMaterialRepository;
import edu.fpt.sep490_g22.ppswbs_backend.features.ringdesignconfiguration.dao.RingShapeRepository;
import edu.fpt.sep490_g22.ppswbs_backend.features.ringdesignconfiguration.domain.DifficultyLevel;
import edu.fpt.sep490_g22.ppswbs_backend.features.ringdesignconfiguration.domain.RingCatalogueModel;
import edu.fpt.sep490_g22.ppswbs_backend.features.ringdesignconfiguration.domain.RingCatalogueModelAuditEvent;
import edu.fpt.sep490_g22.ppswbs_backend.features.ringdesignconfiguration.domain.RingModelAuditAction;
import edu.fpt.sep490_g22.ppswbs_backend.features.ringdesignconfiguration.domain.RingModelEditStatus;
import edu.fpt.sep490_g22.ppswbs_backend.features.ringdesignconfiguration.dto.AttachmentSelectionDto;
import edu.fpt.sep490_g22.ppswbs_backend.features.ringdesignconfiguration.dto.ComponentSelectionDto;
import edu.fpt.sep490_g22.ppswbs_backend.features.ringdesignconfiguration.dto.EvaluationResultDto;
import edu.fpt.sep490_g22.ppswbs_backend.features.ringdesignconfiguration.dto.ManagerRingModelDtos.*;
import edu.fpt.sep490_g22.ppswbs_backend.features.ringdesignconfiguration.dto.SaveDesignVersionRequest;
import edu.fpt.sep490_g22.ppswbs_backend.features.ringdesignconfiguration.rules.DesignOptionRulesPort;
import edu.fpt.sep490_g22.ppswbs_backend.features.workshopoperations.facade.WorkshopOperationsFacade;
import org.springframework.http.HttpStatus;
import org.springframework.stereotype.Service;
import org.springframework.transaction.PlatformTransactionManager;
import org.springframework.transaction.TransactionDefinition;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.transaction.support.TransactionSynchronization;
import org.springframework.transaction.support.TransactionSynchronizationManager;
import org.springframework.transaction.support.TransactionTemplate;

import java.math.BigDecimal;
import java.time.Instant;
import java.util.List;
import java.util.Set;
import java.util.UUID;
import java.util.stream.Collectors;

@Service
public class ManagerRingModelService {

    public static final String OWNER_MODULE = "ringdesignconfiguration";
    private static final String MODEL_REF_PREFIX = "model:";
    private static final String MODEL_DRAFT_REF_PREFIX = "model-draft:";
    private static final String STAGING_REF_PREFIX = "staging:";

    private static final Set<String> CANONICAL_PACKAGE_REFS = Set.of(
            "PKG-COUPLE-SILVER",
            "PKG-SIGNATURE-BRASS",
            "PKG-SILVER-CLAY",
            "PKG-WAX-CASTING"
    );

    private static final String DEFAULT_RING_SIZE = "8";
    private static final BigDecimal DEFAULT_THICKNESS_MM = new BigDecimal("1.8");
    private static final BigDecimal DEFAULT_BAND_WIDTH_MM = new BigDecimal("3.5");
    private static final int MAX_TOTAL_GEMSTONES = 10;

    private final RingCatalogueModelRepository modelRepository;
    private final RingCatalogueModelAuditRepository auditRepository;
    private final RingDesignRepository ringDesignRepository;
    private final RingMaterialRepository materialRepository;
    private final RingShapeRepository shapeRepository;
    private final RingGemstoneRepository gemstoneRepository;
    private final RingAttachmentRepository attachmentRepository;
    private final DesignOptionRulesPort designOptionRulesPort;
    private final SharedMediaFacade sharedMediaFacade;
    private final WorkshopOperationsFacade workshopOperationsFacade;
    private final AccountFacade accountFacade;
    private final RingModelSseService sseService;
    private final ObjectMapper objectMapper;
    private final TransactionTemplate transactionTemplate;
    private final TransactionTemplate requiresNewTransaction;

    public ManagerRingModelService(
            RingCatalogueModelRepository modelRepository,
            RingCatalogueModelAuditRepository auditRepository,
            RingDesignRepository ringDesignRepository,
            RingMaterialRepository materialRepository,
            RingShapeRepository shapeRepository,
            RingGemstoneRepository gemstoneRepository,
            RingAttachmentRepository attachmentRepository,
            DesignOptionRulesPort designOptionRulesPort,
            SharedMediaFacade sharedMediaFacade,
            WorkshopOperationsFacade workshopOperationsFacade,
            AccountFacade accountFacade,
            RingModelSseService sseService,
            ObjectMapper objectMapper,
            PlatformTransactionManager transactionManager) {
        this.modelRepository = modelRepository;
        this.auditRepository = auditRepository;
        this.ringDesignRepository = ringDesignRepository;
        this.materialRepository = materialRepository;
        this.shapeRepository = shapeRepository;
        this.gemstoneRepository = gemstoneRepository;
        this.attachmentRepository = attachmentRepository;
        this.designOptionRulesPort = designOptionRulesPort;
        this.sharedMediaFacade = sharedMediaFacade;
        this.workshopOperationsFacade = workshopOperationsFacade;
        this.accountFacade = accountFacade;
        this.sseService = sseService;
        this.objectMapper = objectMapper;
        this.transactionTemplate = new TransactionTemplate(transactionManager);
        this.requiresNewTransaction = new TransactionTemplate(transactionManager);
        this.requiresNewTransaction.setPropagationBehavior(TransactionDefinition.PROPAGATION_REQUIRES_NEW);
    }

    @Transactional(readOnly = true)
    public List<ManagerRingModelDto> listModels(CurrentAccountActor actor) {
        requireManager(actor);
        Set<String> publishedPackageIds = loadPublishedPackageIds();
        return modelRepository.findAllByOrderByIdAsc().stream()
                .map(model -> toDto(model, publishedPackageIds))
                .toList();
    }

    public RingModelMediaUploadResponse uploadModelMedia(
            CurrentAccountActor actor,
            UUID commandId,
            String contentType,
            byte[] bytes) {
        String actorId = requireManager(actor);
        if (commandId == null) {
            throw new RingDesignException(HttpStatus.BAD_REQUEST, "DESIGN_MODEL_VALIDATION_FAILED",
                    "Idempotency-Key must be a valid UUID.");
        }
        SharedMediaFacade.UploadResult uploaded;
        try {
            uploaded = sharedMediaFacade.upload(actorId, commandId, contentType, bytes);
        } catch (SharedMediaException ex) {
            throw mapMediaException(ex);
        }
        transactionTemplate.executeWithoutResult(status -> {
            try {
                sharedMediaFacade.attachOwned(actorId, OWNER_MODULE, STAGING_REF_PREFIX + actorId, uploaded.mediaId());
            } catch (SharedMediaException ex) {
                throw mapMediaException(ex);
            }
        });
        return new RingModelMediaUploadResponse(uploaded.mediaId(), uploaded.contentType(), uploaded.byteCount());
    }

    public SharedMediaFacade.Content previewModelMedia(CurrentAccountActor actor, UUID mediaId) {
        String actorId = requireManager(actor);
        try {
            return sharedMediaFacade.open(OWNER_MODULE, STAGING_REF_PREFIX + actorId, mediaId);
        } catch (SharedMediaException ignored) {
        }
        for (RingCatalogueModel model : modelRepository.findAllByOrderByIdAsc()) {
            if (mediaId.equals(model.getImageMediaId())) {
                try {
                    return sharedMediaFacade.open(OWNER_MODULE, MODEL_REF_PREFIX + model.getModelCode(), mediaId);
                } catch (SharedMediaException ignored) {
                }
            }
            UpdateRingModelRequest pending = parsePendingDraft(model.getPendingDraftJson());
            if (pending != null && mediaId.equals(pending.imageMediaId())) {
                try {
                    return sharedMediaFacade.open(OWNER_MODULE, MODEL_DRAFT_REF_PREFIX + model.getModelCode(), mediaId);
                } catch (SharedMediaException ignored) {
                }
            }
        }
        throw new RingDesignException(HttpStatus.NOT_FOUND, "DESIGN_MODEL_NOT_FOUND",
                "Requested ring model media was not found.");
    }

    public SharedMediaFacade.Content openPublicModelImage(String modelCode) {
        RingCatalogueModel model = modelRepository.findByModelCode(modelCode)
                .filter(m -> Boolean.TRUE.equals(m.getIsActive()) && m.getImageMediaId() != null)
                .orElseThrow(() -> new RingDesignException(HttpStatus.NOT_FOUND, "DESIGN_MODEL_NOT_FOUND",
                        "Public ring model image was not found."));
        try {
            return sharedMediaFacade.open(OWNER_MODULE, MODEL_REF_PREFIX + model.getModelCode(), model.getImageMediaId());
        } catch (SharedMediaException ex) {
            throw new RingDesignException(HttpStatus.NOT_FOUND, "DESIGN_MODEL_NOT_FOUND",
                    "Public ring model image was not found.");
        }
    }

    @Transactional
    public ManagerRingModelDto createModel(CurrentAccountActor actor, String idempotencyKey, CreateRingModelRequest request) {
        String actorId = requireManager(actor);
        requireIdempotencyKey(idempotencyKey);
        String code = request.modelCode().trim();
        if (modelRepository.findByModelCode(code).isPresent()) {
            throw RingDesignException.conflict("DESIGN_MODEL_CONFLICT",
                    "Model code already exists: " + code);
        }

        Set<String> publishedPackageIds = loadPublishedPackageIds();
        validateModelInputs(
                request.packageReference(),
                request.materialReference(),
                request.shapeReference(),
                request.defaultComponents(),
                publishedPackageIds
        );

        EvaluationResultDto evaluation = evaluateModel(
                request.packageReference(),
                request.materialReference(),
                request.shapeReference(),
                request.defaultComponents()
        );
        if (Boolean.TRUE.equals(request.active())) {
            enforceActivationGuards(request.imageMediaId(), evaluation);
        }

        if (request.imageMediaId() != null) {
            attachOwnedSafely(actorId, MODEL_REF_PREFIX + code, request.imageMediaId());
            releaseQuietly(STAGING_REF_PREFIX + actorId, request.imageMediaId());
        }

        RingCatalogueModel saved = modelRepository.save(RingCatalogueModel.builder()
                .modelCode(code)
                .packageReference(normalizeBlank(request.packageReference()))
                .name(request.name().trim())
                .description(request.description())
                .materialReference(request.materialReference().trim())
                .shapeReference(request.shapeReference().trim())
                .defaultComponents(toJson(request.defaultComponents()))
                .imageMediaId(request.imageMediaId())
                .isActive(Boolean.TRUE.equals(request.active()))
                .editStatus(RingModelEditStatus.IDLE)
                .build());

        recordAudit(code, RingModelAuditAction.CREATE, actorId, "SUCCESS",
                "Created ring model " + code + " (active=" + saved.getIsActive() + ")");
        return toDto(saved, publishedPackageIds);
    }

    @Transactional
    public ManagerRingModelDto acquireEditLock(CurrentAccountActor actor, String modelCode, String idempotencyKey) {
        String actorId = requireManager(actor);
        requireIdempotencyKey(idempotencyKey);
        RingCatalogueModel model = modelRepository.findByModelCodeForUpdate(modelCode)
                .orElseThrow(() -> new RingDesignException(HttpStatus.NOT_FOUND, "DESIGN_MODEL_NOT_FOUND",
                        "Ring model not found: " + modelCode));

        if (model.getEditStatus() == RingModelEditStatus.UPDATING && !actorId.equals(model.getLockedBy())) {
            throw RingDesignException.conflict("DESIGN_MODEL_LOCK_CONFLICT",
                    "Model is currently locked by " + safeLockedName(model));
        }

        model.setEditStatus(RingModelEditStatus.UPDATING);
        model.setLockedBy(actorId);
        model.setLockedByName(resolveActorName(actor));
        model.setLockedAt(Instant.now());
        RingCatalogueModel saved = modelRepository.save(model);

        recordAudit(modelCode, RingModelAuditAction.LOCK_ACQUIRED, actorId, "SUCCESS", "Acquired edit lock");
        sseService.broadcastLockEvent(toLockEvent(saved));
        return toDto(saved, loadPublishedPackageIds());
    }

    @Transactional
    public ManagerRingModelDto cancelEditLock(CurrentAccountActor actor, String modelCode, String idempotencyKey) {
        String actorId = requireManager(actor);
        requireIdempotencyKey(idempotencyKey);
        RingCatalogueModel model = modelRepository.findByModelCodeForUpdate(modelCode)
                .orElseThrow(() -> new RingDesignException(HttpStatus.NOT_FOUND, "DESIGN_MODEL_NOT_FOUND",
                        "Ring model not found: " + modelCode));

        requireCallerLock(model, actorId);

        UpdateRingModelRequest pending = parsePendingDraft(model.getPendingDraftJson());
        if (pending != null && pending.imageMediaId() != null && !pending.imageMediaId().equals(model.getImageMediaId())) {
            releaseQuietly(MODEL_DRAFT_REF_PREFIX + modelCode, pending.imageMediaId());
        }

        model.setEditStatus(RingModelEditStatus.IDLE);
        model.setLockedBy(null);
        model.setLockedByName(null);
        model.setLockedAt(null);
        model.setPendingDraftJson(null);
        RingCatalogueModel saved = modelRepository.save(model);

        recordAudit(modelCode, RingModelAuditAction.LOCK_CANCELLED, actorId, "SUCCESS", "Cancelled edit lock");
        sseService.broadcastLockEvent(toLockEvent(saved));
        return toDto(saved, loadPublishedPackageIds());
    }

    @Transactional
    public ManagerRingModelDto saveWorkingDraft(CurrentAccountActor actor, String modelCode, UpdateRingModelRequest request) {
        String actorId = requireManager(actor);
        RingCatalogueModel model = modelRepository.findByModelCodeForUpdate(modelCode)
                .orElseThrow(() -> new RingDesignException(HttpStatus.NOT_FOUND, "DESIGN_MODEL_NOT_FOUND",
                        "Ring model not found: " + modelCode));

        requireCallerLock(model, actorId);

        UpdateRingModelRequest previousPending = parsePendingDraft(model.getPendingDraftJson());
        if (request.imageMediaId() != null && !request.imageMediaId().equals(model.getImageMediaId())) {
            attachOwnedSafely(actorId, MODEL_DRAFT_REF_PREFIX + modelCode, request.imageMediaId());
            releaseQuietly(STAGING_REF_PREFIX + actorId, request.imageMediaId());
        }
        if (previousPending != null && previousPending.imageMediaId() != null
                && !previousPending.imageMediaId().equals(request.imageMediaId())
                && !previousPending.imageMediaId().equals(model.getImageMediaId())) {
            releaseQuietly(MODEL_DRAFT_REF_PREFIX + modelCode, previousPending.imageMediaId());
        }

        model.setPendingDraftJson(toJson(request));
        RingCatalogueModel saved = modelRepository.save(model);

        recordAudit(modelCode, RingModelAuditAction.DRAFT_SAVED, actorId, "SUCCESS", "Saved working draft");
        return toDto(saved, loadPublishedPackageIds());
    }

    @Transactional
    public ManagerRingModelDto commitUpdate(
            CurrentAccountActor actor,
            String modelCode,
            String idempotencyKey,
            UpdateRingModelRequest request) {
        String actorId = requireManager(actor);
        requireIdempotencyKey(idempotencyKey);
        RingCatalogueModel model = modelRepository.findByModelCodeForUpdate(modelCode)
                .orElseThrow(() -> new RingDesignException(HttpStatus.NOT_FOUND, "DESIGN_MODEL_NOT_FOUND",
                        "Ring model not found: " + modelCode));

        requireCallerLock(model, actorId);

        Set<String> publishedPackageIds = loadPublishedPackageIds();
        validateModelInputs(
                request.packageReference(),
                request.materialReference(),
                request.shapeReference(),
                request.defaultComponents(),
                publishedPackageIds
        );

        EvaluationResultDto evaluation = evaluateModel(
                request.packageReference(),
                request.materialReference(),
                request.shapeReference(),
                request.defaultComponents()
        );
        if (Boolean.TRUE.equals(request.active())) {
            enforceActivationGuards(request.imageMediaId(), evaluation);
        }

        UUID oldCommittedMedia = model.getImageMediaId();
        UUID newMedia = request.imageMediaId();
        if (newMedia != null && !newMedia.equals(oldCommittedMedia)) {
            attachOwnedSafely(actorId, MODEL_REF_PREFIX + modelCode, newMedia);
            releaseQuietly(MODEL_DRAFT_REF_PREFIX + modelCode, newMedia);
            releaseQuietly(STAGING_REF_PREFIX + actorId, newMedia);
        }
        if (oldCommittedMedia != null && !oldCommittedMedia.equals(newMedia)) {
            releaseQuietly(MODEL_REF_PREFIX + modelCode, oldCommittedMedia);
        }

        boolean wasActive = Boolean.TRUE.equals(model.getIsActive());
        boolean willBeActive = Boolean.TRUE.equals(request.active());

        model.setPackageReference(normalizeBlank(request.packageReference()));
        model.setName(request.name().trim());
        model.setDescription(request.description());
        model.setMaterialReference(request.materialReference().trim());
        model.setShapeReference(request.shapeReference().trim());
        model.setDefaultComponents(toJson(request.defaultComponents()));
        model.setImageMediaId(newMedia);
        model.setIsActive(willBeActive);
        model.setEditStatus(RingModelEditStatus.IDLE);
        model.setLockedBy(null);
        model.setLockedByName(null);
        model.setLockedAt(null);
        model.setPendingDraftJson(null);

        RingCatalogueModel saved = modelRepository.save(model);

        recordAudit(modelCode, RingModelAuditAction.UPDATED, actorId, "SUCCESS", "Committed ring model update");
        if (!wasActive && willBeActive) {
            recordAudit(modelCode, RingModelAuditAction.ACTIVATED, actorId, "SUCCESS", "Activated ring model");
        } else if (wasActive && !willBeActive) {
            recordAudit(modelCode, RingModelAuditAction.DEACTIVATED, actorId, "SUCCESS", "Deactivated ring model");
        }
        sseService.broadcastLockEvent(toLockEvent(saved));
        return toDto(saved, publishedPackageIds);
    }

    @Transactional
    public void hardDeleteModel(CurrentAccountActor actor, String modelCode, String idempotencyKey) {
        String actorId = requireManager(actor);
        requireIdempotencyKey(idempotencyKey);
        RingCatalogueModel model = modelRepository.findByModelCodeForUpdate(modelCode)
                .orElseThrow(() -> new RingDesignException(HttpStatus.NOT_FOUND, "DESIGN_MODEL_NOT_FOUND",
                        "Ring model not found: " + modelCode));

        if (model.getEditStatus() == RingModelEditStatus.UPDATING && !actorId.equals(model.getLockedBy())) {
            throw RingDesignException.conflict("DESIGN_MODEL_LOCK_CONFLICT",
                    "Model is currently locked by " + safeLockedName(model));
        }
        if (ringDesignRepository.existsBySourceModelReference(modelCode)) {
            throw RingDesignException.conflict("DESIGN_MODEL_CONFLICT",
                    "Cannot hard-delete model referenced by saved customer designs: " + modelCode);
        }

        if (model.getImageMediaId() != null) {
            releaseQuietly(MODEL_REF_PREFIX + modelCode, model.getImageMediaId());
        }
        UpdateRingModelRequest pending = parsePendingDraft(model.getPendingDraftJson());
        if (pending != null && pending.imageMediaId() != null) {
            releaseQuietly(MODEL_DRAFT_REF_PREFIX + modelCode, pending.imageMediaId());
        }

        boolean wasUpdating = model.getEditStatus() == RingModelEditStatus.UPDATING;
        modelRepository.delete(model);
        recordAudit(modelCode, RingModelAuditAction.HARD_DELETED, actorId, "SUCCESS", "Hard-deleted ring model");
        if (wasUpdating) {
            sseService.broadcastLockEvent(new RingModelLockEventDto(
                    modelCode, RingModelEditStatus.IDLE.name(), null, null, null));
        }
    }

    private void validateModelInputs(
            String packageReference,
            String materialReference,
            String shapeReference,
            DefaultComponentsPayload defaultComponents,
            Set<String> publishedPackageIds) {
        String pkg = normalizeBlank(packageReference);
        if (pkg != null && !CANONICAL_PACKAGE_REFS.contains(pkg) && !publishedPackageIds.contains(pkg)) {
            throw new RingDesignException(HttpStatus.UNPROCESSABLE_ENTITY, "DESIGN_MODEL_VALIDATION_FAILED",
                    "Unsupported or unpublished packageReference: " + pkg);
        }

        if (materialRepository.findByMaterialCode(materialReference.trim()).isEmpty()) {
            throw new RingDesignException(HttpStatus.UNPROCESSABLE_ENTITY, "DESIGN_MODEL_VALIDATION_FAILED",
                    "Unknown materialReference: " + materialReference);
        }
        if (shapeRepository.findByShapeCode(shapeReference.trim()).isEmpty()) {
            throw new RingDesignException(HttpStatus.UNPROCESSABLE_ENTITY, "DESIGN_MODEL_VALIDATION_FAILED",
                    "Unknown shapeReference: " + shapeReference);
        }

        if (defaultComponents != null && defaultComponents.components() != null) {
            int totalGemstones = 0;
            for (ComponentDefaultDto comp : defaultComponents.components()) {
                var gemstone = gemstoneRepository.findByGemstoneCode(comp.reference())
                        .orElseThrow(() -> new RingDesignException(HttpStatus.UNPROCESSABLE_ENTITY,
                                "DESIGN_MODEL_VALIDATION_FAILED", "Unknown gemstone reference: " + comp.reference()));
                if (comp.quantity() == null || comp.quantity() < 1 || comp.quantity() > gemstone.getMaxQuantity()) {
                    throw new RingDesignException(HttpStatus.UNPROCESSABLE_ENTITY,
                            "DESIGN_MODEL_VALIDATION_FAILED",
                            "Invalid quantity for gemstone " + comp.reference());
                }
                totalGemstones += comp.quantity();
            }
            if (totalGemstones > MAX_TOTAL_GEMSTONES) {
                throw new RingDesignException(HttpStatus.UNPROCESSABLE_ENTITY,
                        "DESIGN_MODEL_VALIDATION_FAILED",
                        "Total default gemstone quantity cannot exceed " + MAX_TOTAL_GEMSTONES);
            }
        }
        if (defaultComponents != null && defaultComponents.attachments() != null) {
            for (ComponentDefaultDto att : defaultComponents.attachments()) {
                var attachment = attachmentRepository.findByAttachmentCode(att.reference())
                        .orElseThrow(() -> new RingDesignException(HttpStatus.UNPROCESSABLE_ENTITY,
                                "DESIGN_MODEL_VALIDATION_FAILED", "Unknown attachment reference: " + att.reference()));
                if (att.quantity() == null || att.quantity() < 1 || att.quantity() > attachment.getMaxQuantity()) {
                    throw new RingDesignException(HttpStatus.UNPROCESSABLE_ENTITY,
                            "DESIGN_MODEL_VALIDATION_FAILED",
                            "Invalid quantity for attachment " + att.reference());
                }
            }
        }
    }

    private EvaluationResultDto evaluateModel(
            String packageReference,
            String materialReference,
            String shapeReference,
            DefaultComponentsPayload defaultComponents) {
        List<ComponentSelectionDto> components = defaultComponents != null && defaultComponents.components() != null
                ? defaultComponents.components().stream()
                .map(c -> ComponentSelectionDto.builder()
                        .reference(c.reference())
                        .quantity(c.quantity())
                        .placement(c.placement())
                        .build())
                .toList()
                : List.of();
        List<AttachmentSelectionDto> attachments = defaultComponents != null && defaultComponents.attachments() != null
                ? defaultComponents.attachments().stream()
                .map(a -> AttachmentSelectionDto.builder()
                        .reference(a.reference())
                        .quantity(a.quantity())
                        .placement(a.placement())
                        .build())
                .toList()
                : List.of();

        SaveDesignVersionRequest evalRequest = SaveDesignVersionRequest.builder()
                .packageReference(normalizeBlank(packageReference))
                .materialReference(materialReference.trim())
                .shapeReference(shapeReference.trim())
                .ringSize(DEFAULT_RING_SIZE)
                .thicknessMm(DEFAULT_THICKNESS_MM)
                .bandWidthMm(DEFAULT_BAND_WIDTH_MM)
                .components(components)
                .attachments(attachments)
                .build();

        return designOptionRulesPort.evaluate(evalRequest);
    }

    private void enforceActivationGuards(UUID imageMediaId, EvaluationResultDto evaluation) {
        if (imageMediaId == null) {
            throw new RingDesignException(HttpStatus.UNPROCESSABLE_ENTITY, "DESIGN_MODEL_ACTIVATION_INVALID",
                    "An uploaded imageMediaId is required before activating a suggested ring model.");
        }
        if (evaluation == null || evaluation.getDifficultyLevel() == null) {
            throw new RingDesignException(HttpStatus.UNPROCESSABLE_ENTITY, "DESIGN_MODEL_ACTIVATION_INVALID",
                    "Model must be fully scored by the active Admin difficulty policy before activation.");
        }
        if (evaluation.getDifficultyLevel() == DifficultyLevel.TOO_RISKY) {
            throw new RingDesignException(HttpStatus.UNPROCESSABLE_ENTITY, "DESIGN_MODEL_ACTIVATION_INVALID",
                    "Model exceeds the TOO_RISKY difficulty threshold and cannot be activated.");
        }
    }

    private ManagerRingModelDto toDto(RingCatalogueModel model, Set<String> publishedPackageIds) {
        DefaultComponentsPayload defaults = parseDefaultComponents(model.getDefaultComponents());
        UpdateRingModelRequest pendingDraft = parsePendingDraft(model.getPendingDraftJson());

        String difficultyScore = null;
        String difficultyLevel = null;
        String estimatedPrice = null;
        String recommendationCode = null;
        boolean selectable = false;
        String unavailableReason = null;

        try {
            EvaluationResultDto eval = evaluateModel(
                    model.getPackageReference(),
                    model.getMaterialReference(),
                    model.getShapeReference(),
                    defaults
            );
            difficultyScore = eval.getDifficultyScore();
            difficultyLevel = eval.getDifficultyLevel() != null ? eval.getDifficultyLevel().name() : null;
            estimatedPrice = eval.getEstimatedPrice();
            recommendationCode = eval.getRecommendationCode() != null ? eval.getRecommendationCode().name() : null;
            selectable = model.getImageMediaId() != null
                    && eval.getDifficultyLevel() != null
                    && eval.getDifficultyLevel() != DifficultyLevel.TOO_RISKY;
            if (!selectable) {
                unavailableReason = model.getImageMediaId() == null ? "IMAGE_REQUIRED" : "DIFFICULTY_TOO_RISKY";
            }
        } catch (RingDesignException ex) {
            unavailableReason = ex.getCode();
        }

        String pkg = normalizeBlank(model.getPackageReference());
        boolean stalePkg = pkg != null
                && !CANONICAL_PACKAGE_REFS.contains(pkg)
                && !publishedPackageIds.contains(pkg);

        return new ManagerRingModelDto(
                model.getModelCode(),
                pkg,
                model.getName(),
                model.getDescription(),
                model.getMaterialReference(),
                model.getShapeReference(),
                defaults,
                model.getImageMediaId(),
                Boolean.TRUE.equals(model.getIsActive()),
                model.getEditStatus() != null ? model.getEditStatus().name() : RingModelEditStatus.IDLE.name(),
                model.getLockedBy(),
                model.getLockedByName(),
                model.getLockedAt(),
                pendingDraft,
                difficultyScore,
                difficultyLevel,
                estimatedPrice,
                recommendationCode,
                selectable,
                unavailableReason,
                ringDesignRepository.existsBySourceModelReference(model.getModelCode()),
                stalePkg
        );
    }

    private RingModelLockEventDto toLockEvent(RingCatalogueModel model) {
        return new RingModelLockEventDto(
                model.getModelCode(),
                model.getEditStatus() != null ? model.getEditStatus().name() : RingModelEditStatus.IDLE.name(),
                model.getLockedBy(),
                model.getLockedByName(),
                model.getLockedAt()
        );
    }

    private void requireCallerLock(RingCatalogueModel model, String actorId) {
        if (model.getEditStatus() != RingModelEditStatus.UPDATING || !actorId.equals(model.getLockedBy())) {
            throw RingDesignException.conflict("DESIGN_MODEL_LOCK_CONFLICT",
                    "Model must be in UPDATING state locked by the calling Manager.");
        }
    }

    private String requireManager(CurrentAccountActor actor) {
        if (actor == null || actor.status() != ActorStatus.ACTIVE || actor.role() != ActorRole.MANAGER) {
            throw RingDesignException.forbidden("DESIGN_MODEL_MANAGEMENT_DENIED",
                    "Active MANAGER role is required to manage suggested ring models.");
        }
        return String.valueOf(actor.accountId());
    }

    private void requireIdempotencyKey(String key) {
        if (key == null || key.isBlank() || key.trim().length() < 8 || key.trim().length() > 128) {
            throw new RingDesignException(HttpStatus.BAD_REQUEST, "DESIGN_MODEL_VALIDATION_FAILED",
                    "Idempotency-Key header must be 8..128 characters.");
        }
    }

    private Set<String> loadPublishedPackageIds() {
        return workshopOperationsFacade.listPublishedPackages().stream()
                .map(WorkshopOperationsFacade.PublishedPackageRef::packageId)
                .collect(Collectors.toSet());
    }

    private String resolveActorName(CurrentAccountActor actor) {
        try {
            return accountFacade.findAccountFullName(actor.accountId())
                    .filter(name -> !name.isBlank())
                    .orElse("Manager #" + actor.accountId());
        } catch (RuntimeException ex) {
            return "Manager #" + actor.accountId();
        }
    }

    private String safeLockedName(RingCatalogueModel model) {
        return model.getLockedByName() != null && !model.getLockedByName().isBlank()
                ? model.getLockedByName()
                : "another Manager";
    }

    private void attachOwnedSafely(String actorId, String ref, UUID mediaId) {
        try {
            sharedMediaFacade.attachOwned(actorId, OWNER_MODULE, ref, mediaId);
        } catch (SharedMediaException ex) {
            throw mapMediaException(ex);
        }
    }

    private void releaseQuietly(String ref, UUID mediaId) {
        Runnable releaseTask = () -> {
            try {
                requiresNewTransaction.executeWithoutResult(
                        status -> sharedMediaFacade.release(OWNER_MODULE, ref, mediaId));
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

    private RingDesignException mapMediaException(SharedMediaException ex) {
        return switch (ex.reason()) {
            case INVALID_MEDIA, MEDIA_TOO_LARGE -> new RingDesignException(
                    HttpStatus.BAD_REQUEST, "DESIGN_MODEL_VALIDATION_FAILED", ex.getMessage());
            case IDEMPOTENCY_CONFLICT -> RingDesignException.conflict("DESIGN_MODEL_CONFLICT", ex.getMessage());
            case NOT_FOUND -> new RingDesignException(
                    HttpStatus.NOT_FOUND, "DESIGN_MODEL_NOT_FOUND", ex.getMessage());
            case DEPENDENCY_UNAVAILABLE -> RingDesignException.rulesUnavailable(ex.getMessage());
        };
    }

    private void recordAudit(String modelCode, RingModelAuditAction action, String actorId, String outcome, String summary) {
        auditRepository.save(RingCatalogueModelAuditEvent.builder()
                .modelCode(modelCode)
                .actionType(action)
                .actorId(actorId)
                .outcome(outcome)
                .summary(summary)
                .build());
    }

    private DefaultComponentsPayload parseDefaultComponents(String json) {
        if (json == null || json.isBlank()) {
            return new DefaultComponentsPayload(List.of(), List.of());
        }
        try {
            return objectMapper.readValue(json, DefaultComponentsPayload.class);
        } catch (JsonProcessingException ex) {
            return new DefaultComponentsPayload(List.of(), List.of());
        }
    }

    private UpdateRingModelRequest parsePendingDraft(String json) {
        if (json == null || json.isBlank()) {
            return null;
        }
        try {
            return objectMapper.readValue(json, UpdateRingModelRequest.class);
        } catch (JsonProcessingException ex) {
            return null;
        }
    }

    private String toJson(Object value) {
        if (value == null) {
            return null;
        }
        try {
            return objectMapper.writeValueAsString(value);
        } catch (JsonProcessingException ex) {
            throw new RingDesignException(HttpStatus.BAD_REQUEST, "DESIGN_MODEL_VALIDATION_FAILED",
                    "Invalid JSON payload.");
        }
    }

    private static String normalizeBlank(String value) {
        return value == null || value.isBlank() ? null : value.trim();
    }
}
