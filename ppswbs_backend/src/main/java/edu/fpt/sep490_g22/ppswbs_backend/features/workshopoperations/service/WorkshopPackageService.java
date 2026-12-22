package edu.fpt.sep490_g22.ppswbs_backend.features.workshopoperations.service;

import com.fasterxml.jackson.core.JsonProcessingException;
import com.fasterxml.jackson.databind.ObjectMapper;
import edu.fpt.sep490_g22.ppswbs_backend.features.productmanagement.facade.SharedMediaException;
import edu.fpt.sep490_g22.ppswbs_backend.features.productmanagement.facade.SharedMediaFacade;
import edu.fpt.sep490_g22.ppswbs_backend.features.workshopoperations.dao.OperationsAuditEventRepository;
import edu.fpt.sep490_g22.ppswbs_backend.features.workshopoperations.dao.WorkshopPackageRepository;
import edu.fpt.sep490_g22.ppswbs_backend.features.workshopoperations.dto.PackageLifecycleTargetState;
import edu.fpt.sep490_g22.ppswbs_backend.features.workshopoperations.dto.PackageRequest;
import edu.fpt.sep490_g22.ppswbs_backend.features.workshopoperations.dto.PackageResponse;
import edu.fpt.sep490_g22.ppswbs_backend.features.workshopoperations.entity.OperationsAuditEvent;
import edu.fpt.sep490_g22.ppswbs_backend.features.workshopoperations.entity.WorkshopPackage;
import edu.fpt.sep490_g22.ppswbs_backend.features.workshopoperations.entity.WorkshopPackageState;
import lombok.RequiredArgsConstructor;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;
import java.util.Objects;
import java.util.Optional;
import java.util.UUID;

@Service
@RequiredArgsConstructor
public class WorkshopPackageService {

    private final WorkshopPackageRepository packageRepository;
    private final OperationsAuditEventRepository auditRepository;
    private final ObjectMapper objectMapper;
    private final SharedMediaFacade sharedMedia;
    private final edu.fpt.sep490_g22.ppswbs_backend.features.workshopoperations.dao.WorkshopPackageLocationAvailabilityRepository availabilityRepository;
    private final edu.fpt.sep490_g22.ppswbs_backend.features.workshopoperations.dao.WorkshopLocationRepository locationRepository;

    private static final String MEDIA_OWNER = "workshopoperations";
    /** Stored when maxParticipants is omitted (the column is NOT NULL): no per-booking maximum (owner, 2026-12-01), so it never binds. */
    static final int UNLIMITED_PARTICIPANTS = Integer.MAX_VALUE;

    @Transactional
    public PackageResponse createDraft(PackageRequest request, Long actorId, String correlationReference) {
        WorkshopPackage created = packageRepository.save(toEntity(request, WorkshopPackageState.DRAFT));
        changeImage(created, request.getImageMediaId(), actorId);
        recordAudit("WORKSHOP_PACKAGE_CREATED", actorId, created.getId(), created.getState(), correlationReference);
        return toResponse(created);
    }

    @Transactional(readOnly = true)
    public List<PackageResponse> listPublished() {
        return packageRepository.findByStateOrderByIdAsc(WorkshopPackageState.PUBLISHED).stream()
                .map(WorkshopPackageService::toResponse)
                .toList();
    }

    @Transactional(readOnly = true)
    public List<PackageResponse> listForManagement(
            edu.fpt.sep490_g22.ppswbs_backend.features.workshopoperations.dto.WorkshopPackageState state) {
        List<WorkshopPackage> packages = state == null
                ? packageRepository.findAllByOrderByIdAsc()
                : packageRepository.findByStateOrderByIdAsc(WorkshopPackageState.valueOf(state.name()));
        return packages.stream().map(WorkshopPackageService::toResponse).toList();
    }

    @Transactional(readOnly = true)
    public PackageResponse getPublished(Long packageId) {
        WorkshopPackage workshopPackage = packageRepository.findById(packageId)
                .filter(candidate -> candidate.getState() == WorkshopPackageState.PUBLISHED)
                .orElseThrow(() -> new WorkshopNotFoundException("Workshop Package not found"));
        return toResponse(workshopPackage);
    }

    /** Public cover image: a PUBLISHED Package only (FR-073). Not transactional, the provider is called outside. */
    public SharedMediaFacade.Content openPublishedImage(Long packageId) {
        return openImage(packageRepository.findById(packageId)
                .filter(candidate -> candidate.getState() == WorkshopPackageState.PUBLISHED));
    }

    /** Manager preview of the cover image in any lifecycle state; the caller has authorized the Manager. */
    public SharedMediaFacade.Content openManagedImage(Long packageId) {
        return openImage(packageRepository.findById(packageId));
    }

    private SharedMediaFacade.Content openImage(Optional<WorkshopPackage> found) {
        WorkshopPackage workshopPackage = found.filter(candidate -> candidate.getImageMediaId() != null)
                .orElseThrow(WorkshopPackageImageNotFoundException::new);
        try {
            return sharedMedia.open(MEDIA_OWNER, mediaRef(workshopPackage.getId()), workshopPackage.getImageMediaId());
        } catch (SharedMediaException failure) {
            if (failure.reason() == SharedMediaException.Reason.DEPENDENCY_UNAVAILABLE) {
                throw new WorkshopDependencyUnavailableException("Image storage is unavailable", failure);
            }
            throw new WorkshopPackageImageNotFoundException();
        }
    }

    /** Attaches the newly chosen image and releases the previous one in the caller's transaction (FR-073). */
    private void changeImage(WorkshopPackage workshopPackage, UUID chosen, Long actorId) {
        UUID current = workshopPackage.getImageMediaId();
        if (Objects.equals(current, chosen)) {
            return;
        }
        String ownerRef = mediaRef(workshopPackage.getId());
        try {
            if (chosen != null) {
                sharedMedia.attachOwned(String.valueOf(actorId), MEDIA_OWNER, ownerRef, chosen);
            }
            if (current != null) {
                sharedMedia.release(MEDIA_OWNER, ownerRef, current);
            }
        } catch (SharedMediaException failure) {
            throw new WorkshopPackageImageInvalidException(failure);
        }
        workshopPackage.setImageMediaId(chosen);
    }

    private static String mediaRef(Long packageId) {
        return "package:" + packageId;
    }

    @Transactional
    public PackageResponse updateProspectively(Long packageId, PackageRequest request, Long actorId,
                                               String correlationReference) {
        WorkshopPackage workshopPackage = packageRepository.findByIdWithLock(packageId)
                .orElseThrow(() -> new WorkshopNotFoundException("Workshop Package not found"));
        if (workshopPackage.getState() == WorkshopPackageState.RETIRED) {
            throw new WorkshopLifecycleException("Retired Workshop Package cannot be edited");
        }
        applyRequest(workshopPackage, request);
        changeImage(workshopPackage, request.getImageMediaId(), actorId);
        WorkshopPackage saved = packageRepository.save(workshopPackage);
        recordAudit("WORKSHOP_PACKAGE_UPDATED", actorId, saved.getId(), saved.getState(), correlationReference);
        return toResponse(saved);
    }

    @Transactional
    public PackageResponse transition(Long packageId, PackageLifecycleTargetState targetState, Long actorId,
                                      String correlationReference) {
        WorkshopPackage workshopPackage = packageRepository.findByIdWithLock(packageId)
                .orElseThrow(() -> new WorkshopNotFoundException("Workshop Package not found"));
        WorkshopPackageState target = WorkshopPackageState.valueOf(targetState.name());
        boolean validTransition = (workshopPackage.getState() == WorkshopPackageState.DRAFT
                && target == WorkshopPackageState.PUBLISHED)
                || (workshopPackage.getState() == WorkshopPackageState.PUBLISHED
                && target == WorkshopPackageState.RETIRED);
        if (!validTransition) {
            throw new WorkshopLifecycleException("Workshop Package lifecycle transition is not allowed");
        }
        if (target == WorkshopPackageState.PUBLISHED) {
            requireSellable(workshopPackage);
        }

        workshopPackage.setState(target);
        WorkshopPackage saved = packageRepository.save(workshopPackage);
        recordAudit("WORKSHOP_PACKAGE_" + target.name(), actorId, saved.getId(), saved.getState(), correlationReference);
        return toResponse(saved);
    }

    /**
     * A Package is published only when it can be sold somewhere: it has a name and description and at least one
     * ACTIVE Package x Location pair at a location that is itself active (FR-037, FR-039).
     */
    private void requireSellable(WorkshopPackage workshopPackage) {
        if (workshopPackage.getName() == null || workshopPackage.getName().isBlank()
                || workshopPackage.getDescription() == null || workshopPackage.getDescription().isBlank()) {
            throw new WorkshopLifecycleException("Workshop Package needs a name and a description before it is published");
        }
        boolean soldSomewhere = availabilityRepository.findByPackageId(workshopPackage.getId()).stream()
                .filter(pair -> pair.isActive())
                .anyMatch(pair -> locationRepository.findById(pair.getLocationId())
                        .map(location -> location.isActive()).orElse(false));
        if (!soldSomewhere) {
            throw new WorkshopLifecycleException(
                    "Workshop Package must be active at one active location before it is published");
        }
    }

    private void recordAudit(String action, Long actorId, Long packageId, WorkshopPackageState state,
                             String correlationReference) {
        String correlationId = correlationReference == null || correlationReference.isBlank()
                ? UUID.randomUUID().toString()
                : correlationReference;
        Map<String, Object> metadata = new LinkedHashMap<>();
        metadata.put("packageId", packageId);
        metadata.put("state", state.name());
        try {
            auditRepository.save(OperationsAuditEvent.builder()
                    .actorId(actorId)
                    .action(action)
                    .outcome("SUCCESS")
                    .correlationId(correlationId)
                    .metadata(objectMapper.writeValueAsString(metadata))
                    .build());
        } catch (JsonProcessingException exception) {
            throw new IllegalStateException("Could not serialize safe Workshop Package audit metadata", exception);
        }
    }

    private static WorkshopPackage toEntity(PackageRequest request, WorkshopPackageState state) {
        WorkshopPackage entity = new WorkshopPackage();
        applyRequest(entity, request);
        entity.setState(state);
        return entity;
    }

    private static void applyRequest(WorkshopPackage entity, PackageRequest request) {
        if (request.getMinParticipants() != null && request.getMaxParticipants() != null
                && request.getMaxParticipants() < request.getMinParticipants()) {
            throw new WorkshopValidationException("maxParticipants must be greater than or equal to minParticipants");
        }
        // With one session there is no gap between sessions, so a working-day gap could never be met.
        if (request.getRequiredFoundryWorkingDaysBetweenSessions() != null
                && request.getRequiredFoundryWorkingDaysBetweenSessions() > 0
                && request.getRequiredSessionCount() != null && request.getRequiredSessionCount() < 2) {
            throw new WorkshopValidationException(
                    "requiredFoundryWorkingDaysBetweenSessions needs requiredSessionCount of at least 2");
        }
        entity.setName(request.getName());
        entity.setDescription(request.getDescription());
        entity.setPublicPrice(request.getPublicPrice());
        entity.setMinParticipants(request.getMinParticipants());
        entity.setMaxParticipants(request.getMaxParticipants() != null ? request.getMaxParticipants()
                : request.getMinParticipants() == null ? null
                : Math.max(request.getMinParticipants(), UNLIMITED_PARTICIPANTS));
        entity.setRequiredSessionCount(request.getRequiredSessionCount());
        entity.setSameLocationRequired(Boolean.TRUE.equals(request.getSameLocationRequired()));
        entity.setMinimumSameDaySlotGap(request.getMinimumSameDaySlotGap());
        entity.setRequiredFoundryWorkingDaysBetweenSessions(request.getRequiredFoundryWorkingDaysBetweenSessions());
    }

    private static PackageResponse toResponse(WorkshopPackage entity) {
        return PackageResponse.builder()
                .packageId(entity.getId())
                .name(entity.getName())
                .description(entity.getDescription())
                .publicPrice(entity.getPublicPrice())
                .minParticipants(entity.getMinParticipants())
                .maxParticipants(entity.getMaxParticipants())
                .requiredSessionCount(entity.getRequiredSessionCount())
                .sameLocationRequired(entity.isSameLocationRequired())
                .minimumSameDaySlotGap(entity.getMinimumSameDaySlotGap())
                .requiredFoundryWorkingDaysBetweenSessions(entity.getRequiredFoundryWorkingDaysBetweenSessions())
                .imageMediaId(entity.getImageMediaId())
                .state(edu.fpt.sep490_g22.ppswbs_backend.features.workshopoperations.dto.WorkshopPackageState
                        .valueOf(entity.getState().name()))
                .build();
    }
}
