package edu.fpt.sep490_g22.ppswbs_backend.features.ringdesignconfiguration.service;

import com.fasterxml.jackson.core.JsonProcessingException;
import com.fasterxml.jackson.databind.ObjectMapper;
import edu.fpt.sep490_g22.ppswbs_backend.features.accountmanagement.facade.ActorRole;
import edu.fpt.sep490_g22.ppswbs_backend.features.accountmanagement.facade.ActorStatus;
import edu.fpt.sep490_g22.ppswbs_backend.features.accountmanagement.facade.CurrentAccountActor;
import edu.fpt.sep490_g22.ppswbs_backend.features.ringdesignconfiguration.dao.RingDifficultyTierRecommendationAuditRepository;
import edu.fpt.sep490_g22.ppswbs_backend.features.ringdesignconfiguration.dao.RingDifficultyTierRecommendationRepository;
import edu.fpt.sep490_g22.ppswbs_backend.features.ringdesignconfiguration.domain.DifficultyLevel;
import edu.fpt.sep490_g22.ppswbs_backend.features.ringdesignconfiguration.domain.RecommendationCode;
import edu.fpt.sep490_g22.ppswbs_backend.features.ringdesignconfiguration.domain.RingDesignIdempotencyRecord;
import edu.fpt.sep490_g22.ppswbs_backend.features.ringdesignconfiguration.domain.RingDifficultyTierRecommendation;
import edu.fpt.sep490_g22.ppswbs_backend.features.ringdesignconfiguration.domain.RingDifficultyTierRecommendationAudit;
import edu.fpt.sep490_g22.ppswbs_backend.features.ringdesignconfiguration.dto.ManagerRingModelDtos.DifficultyTierMappingItem;
import edu.fpt.sep490_g22.ppswbs_backend.features.ringdesignconfiguration.dto.ManagerRingModelDtos.DifficultyTierRecommendationDto;
import edu.fpt.sep490_g22.ppswbs_backend.features.ringdesignconfiguration.dto.ManagerRingModelDtos.UpdateDifficultyTierRecommendationsRequest;
import edu.fpt.sep490_g22.ppswbs_backend.features.workshopoperations.facade.WorkshopOperationsFacade;
import edu.fpt.sep490_g22.ppswbs_backend.features.workshopoperations.facade.WorkshopOperationsFacade.PublishedPackageRef;
import lombok.RequiredArgsConstructor;
import org.springframework.http.HttpStatus;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.time.Instant;
import java.util.*;
import java.util.function.Function;
import java.util.stream.Collectors;

@Service
@RequiredArgsConstructor
public class ManagerDifficultyTierRecommendationService {

    public static final List<DifficultyLevel> CRAFTABLE_TIERS = List.of(
            DifficultyLevel.EASY,
            DifficultyLevel.MEDIUM,
            DifficultyLevel.HARD,
            DifficultyLevel.VERY_HARD
    );

    public static final String TOO_RISKY_NOTE =
            "Thiết kế vượt ngưỡng độ khó an toàn của workshop tự chế tác; vui lòng liên hệ tư vấn hoặc đặt chế tác riêng.";
    public static final String NO_MAPPED_PACKAGE_NOTE =
            "Mức độ khó này hiện chưa được gán gói workshop đang mở bán; vui lòng khám phá các gói workshop chung.";

    private final RingDifficultyTierRecommendationRepository recommendationRepository;
    private final RingDifficultyTierRecommendationAuditRepository auditRepository;
    private final WorkshopOperationsFacade workshopOperationsFacade;
    private final RingDesignIdempotencyService idempotencyService;
    private final ObjectMapper objectMapper;

    public record DynamicRecommendation(
            RecommendationCode recommendationCode,
            String packageReference,
            String packageUrl,
            String reason
    ) {
    }

    @Transactional(readOnly = true)
    public List<DifficultyTierRecommendationDto> getMappings(CurrentAccountActor actor) {
        requireManager(actor);
        Map<String, PublishedPackageRef> publishedById = loadPublishedById();
        Map<DifficultyLevel, RingDifficultyTierRecommendation> rows = loadRowsByTier();
        return CRAFTABLE_TIERS.stream()
                .map(tier -> toDto(tier, rows.get(tier), publishedById))
                .toList();
    }

    @Transactional
    public List<DifficultyTierRecommendationDto> updateMappings(
            CurrentAccountActor actor,
            String idempotencyKey,
            UpdateDifficultyTierRecommendationsRequest request
    ) {
        requireManager(actor);
        String actorId = canonicalAccountId(actor);
        if (idempotencyKey == null || idempotencyKey.isBlank()) {
            throw new RingDesignException(HttpStatus.BAD_REQUEST, "DESIGN_TIER_RECOMMENDATION_INVALID",
                    "Idempotency-Key header is required.");
        }

        Optional<RingDesignIdempotencyRecord> replay =
                idempotencyService.checkReplay(idempotencyKey, "UPDATE_TIER_RECOMMENDATIONS", actorId, request);
        if (replay.isPresent()) {
            return parseReplayList(replay.get().getResponseBody());
        }

        if (request == null || request.mappings() == null || request.mappings().size() != CRAFTABLE_TIERS.size()) {
            throw RingDesignException.businessInvalid("DESIGN_TIER_RECOMMENDATION_INVALID",
                    "Phải cấu hình đầy đủ cả 4 mức độ khó (EASY, MEDIUM, HARD, VERY_HARD).",
                    List.of("Expected exactly 4 craftable tiers."));
        }

        Map<String, PublishedPackageRef> publishedById = loadPublishedById();
        Map<DifficultyLevel, String> requestedByTier = new EnumMap<>(DifficultyLevel.class);
        List<String> errors = new ArrayList<>();

        for (DifficultyTierMappingItem item : request.mappings()) {
            if (item == null || item.difficultyLevel() == null) {
                errors.add("Thiếu difficultyLevel trong danh sách mapping.");
                continue;
            }
            if (item.difficultyLevel() == DifficultyLevel.TOO_RISKY) {
                errors.add("Không được phép gán gói workshop cho mức TOO_RISKY.");
                continue;
            }
            if (requestedByTier.containsKey(item.difficultyLevel())) {
                errors.add("Trùng lặp mức độ khó: " + item.difficultyLevel().name());
                continue;
            }
            String pkgRef = item.packageReference() != null ? item.packageReference().trim() : "";
            if (pkgRef.isEmpty()) {
                errors.add("Mức " + item.difficultyLevel().name() + " bắt buộc chọn một gói workshop.");
                continue;
            }
            if (!publishedById.containsKey(pkgRef)) {
                errors.add("Gói workshop '" + pkgRef + "' cho mức " + item.difficultyLevel().name()
                        + " không tồn tại hoặc chưa ở trạng thái PUBLISHED.");
                continue;
            }
            requestedByTier.put(item.difficultyLevel(), pkgRef);
        }

        for (DifficultyLevel tier : CRAFTABLE_TIERS) {
            if (!requestedByTier.containsKey(tier) && errors.isEmpty()) {
                errors.add("Thiếu cấu hình cho mức độ khó " + tier.name() + ".");
            }
        }

        if (!errors.isEmpty()) {
            throw RingDesignException.businessInvalid("DESIGN_TIER_RECOMMENDATION_INVALID",
                    "Cấu hình gợi ý gói workshop theo mức độ khó không hợp lệ.", errors);
        }

        Map<DifficultyLevel, RingDifficultyTierRecommendation> existingRows = loadRowsByTier();
        Map<String, String> previousSnapshot = new LinkedHashMap<>();
        for (DifficultyLevel tier : CRAFTABLE_TIERS) {
            RingDifficultyTierRecommendation existing = existingRows.get(tier);
            previousSnapshot.put(tier.name(), existing != null ? existing.getPackageReference() : null);
        }

        Instant now = Instant.now();
        Map<String, String> newSnapshot = new LinkedHashMap<>();
        List<RingDifficultyTierRecommendation> toSave = new ArrayList<>();
        for (DifficultyLevel tier : CRAFTABLE_TIERS) {
            String pkgRef = requestedByTier.get(tier);
            newSnapshot.put(tier.name(), pkgRef);
            RingDifficultyTierRecommendation row = existingRows.getOrDefault(
                    tier,
                    RingDifficultyTierRecommendation.builder().difficultyLevel(tier).build()
            );
            row.setPackageReference(pkgRef);
            row.setUpdatedBy(actorId);
            row.setUpdatedAt(now);
            toSave.add(row);
        }
        recommendationRepository.saveAll(toSave);

        auditRepository.save(RingDifficultyTierRecommendationAudit.builder()
                .actorReference(actorId)
                .correlationId(idempotencyKey)
                .previousMappingsJson(toJson(previousSnapshot))
                .newMappingsJson(toJson(newSnapshot))
                .createdAt(now)
                .build());

        Map<DifficultyLevel, RingDifficultyTierRecommendation> savedByTier = toSave.stream()
                .collect(Collectors.toMap(RingDifficultyTierRecommendation::getDifficultyLevel, Function.identity()));
        List<DifficultyTierRecommendationDto> result = CRAFTABLE_TIERS.stream()
                .map(tier -> toDto(tier, savedByTier.get(tier), publishedById))
                .toList();

        idempotencyService.record(idempotencyKey, "UPDATE_TIER_RECOMMENDATIONS", actorId, request, 200, result);
        return result;
    }

    @Transactional(readOnly = true)
    public DynamicRecommendation resolveRecommendation(DifficultyLevel level) {
        if (level == null || level == DifficultyLevel.TOO_RISKY) {
            return new DynamicRecommendation(RecommendationCode.TOO_RISKY, null, null, TOO_RISKY_NOTE);
        }
        Optional<RingDifficultyTierRecommendation> mappingOpt = recommendationRepository.findById(level);
        if (mappingOpt.isEmpty() || mappingOpt.get().getPackageReference() == null
                || mappingOpt.get().getPackageReference().isBlank()) {
            return new DynamicRecommendation(RecommendationCode.NO_MAPPED_PACKAGE, null, "/workshops", NO_MAPPED_PACKAGE_NOTE);
        }
        String pkgRef = mappingOpt.get().getPackageReference().trim();
        Map<String, PublishedPackageRef> publishedById = loadPublishedById();
        PublishedPackageRef pkg = publishedById.get(pkgRef);
        if (pkg == null) {
            return new DynamicRecommendation(RecommendationCode.NO_MAPPED_PACKAGE, null, "/workshops", NO_MAPPED_PACKAGE_NOTE);
        }
        String reason = (pkg.description() != null && !pkg.description().isBlank())
                ? pkg.description().trim()
                : "Gợi ý gói workshop phù hợp cho mức độ khó " + level.name() + ": " + pkg.name() + ".";
        return new DynamicRecommendation(
                RecommendationCode.TIER_MAPPED,
                pkg.packageId(),
                "/workshops/" + pkg.packageId(),
                reason
        );
    }

    private DifficultyTierRecommendationDto toDto(
            DifficultyLevel tier,
            RingDifficultyTierRecommendation row,
            Map<String, PublishedPackageRef> publishedById
    ) {
        String pkgRef = row != null ? row.getPackageReference() : null;
        if (pkgRef != null && pkgRef.isBlank()) {
            pkgRef = null;
        }
        PublishedPackageRef published = pkgRef != null ? publishedById.get(pkgRef) : null;
        boolean stale = pkgRef != null && published == null;
        return new DifficultyTierRecommendationDto(
                tier,
                pkgRef,
                published != null ? published.name() : null,
                stale,
                row != null ? row.getUpdatedAt() : null
        );
    }

    private Map<DifficultyLevel, RingDifficultyTierRecommendation> loadRowsByTier() {
        return recommendationRepository.findAllByOrderByDifficultyLevelAsc().stream()
                .collect(Collectors.toMap(RingDifficultyTierRecommendation::getDifficultyLevel, Function.identity()));
    }

    private Map<String, PublishedPackageRef> loadPublishedById() {
        return workshopOperationsFacade.listPublishedPackages().stream()
                .filter(p -> p.packageId() != null && !p.packageId().isBlank())
                .collect(Collectors.toMap(PublishedPackageRef::packageId, Function.identity(), (a, b) -> a));
    }

    private void requireManager(CurrentAccountActor actor) {
        if (actor == null || actor.status() != ActorStatus.ACTIVE || actor.role() != ActorRole.MANAGER) {
            throw RingDesignException.forbidden("DESIGN_MODEL_MANAGEMENT_DENIED",
                    "Active MANAGER role is required to manage workshop difficulty tier recommendations.");
        }
    }

    private String canonicalAccountId(CurrentAccountActor actor) {
        return String.valueOf(actor.accountId());
    }

    private String toJson(Object value) {
        try {
            return objectMapper.writeValueAsString(value);
        } catch (JsonProcessingException e) {
            throw new IllegalStateException("Failed to serialize tier recommendation payload", e);
        }
    }

    private List<DifficultyTierRecommendationDto> parseReplayList(String json) {
        try {
            return objectMapper.readValue(
                    json,
                    objectMapper.getTypeFactory().constructCollectionType(List.class, DifficultyTierRecommendationDto.class)
            );
        } catch (JsonProcessingException e) {
            throw new IllegalStateException("Failed to deserialize replayed tier recommendation response", e);
        }
    }
}
