package edu.fpt.sep490_g22.ppswbs_backend.features.ringdesignconfiguration.controller;

import edu.fpt.sep490_g22.ppswbs_backend.features.accountmanagement.facade.ActorContext;
import edu.fpt.sep490_g22.ppswbs_backend.features.accountmanagement.facade.CurrentAccountActor;
import edu.fpt.sep490_g22.ppswbs_backend.features.ringdesignconfiguration.dto.ManagerRingModelDtos.DifficultyTierRecommendationDto;
import edu.fpt.sep490_g22.ppswbs_backend.features.ringdesignconfiguration.dto.ManagerRingModelDtos.UpdateDifficultyTierRecommendationsRequest;
import edu.fpt.sep490_g22.ppswbs_backend.features.ringdesignconfiguration.service.ManagerDifficultyTierRecommendationService;
import jakarta.validation.Valid;
import lombok.RequiredArgsConstructor;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.*;

import java.util.List;

@RestController
@RequestMapping("/api/v1/manager/workshop-ring-difficulty-recommendations")
@RequiredArgsConstructor
public class ManagerDifficultyTierRecommendationController {

    private final ManagerDifficultyTierRecommendationService recommendationService;

    @GetMapping
    public ResponseEntity<List<DifficultyTierRecommendationDto>> getDifficultyTierRecommendations() {
        return ResponseEntity.ok(recommendationService.getMappings(currentActor()));
    }

    @PutMapping
    public ResponseEntity<List<DifficultyTierRecommendationDto>> updateDifficultyTierRecommendations(
            @RequestHeader("Idempotency-Key") String idempotencyKey,
            @Valid @RequestBody UpdateDifficultyTierRecommendationsRequest request) {
        return ResponseEntity.ok(recommendationService.updateMappings(currentActor(), idempotencyKey, request));
    }

    private CurrentAccountActor currentActor() {
        return ActorContext.getCurrentActor().orElse(null);
    }
}
