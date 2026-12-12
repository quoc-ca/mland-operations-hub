package edu.fpt.sep490_g22.ppswbs_backend.features.ringdesignconfiguration.dao;

import edu.fpt.sep490_g22.ppswbs_backend.features.ringdesignconfiguration.domain.DifficultyLevel;
import edu.fpt.sep490_g22.ppswbs_backend.features.ringdesignconfiguration.domain.RingDifficultyTierRecommendation;
import org.springframework.data.jpa.repository.JpaRepository;

import java.util.List;

public interface RingDifficultyTierRecommendationRepository extends JpaRepository<RingDifficultyTierRecommendation, DifficultyLevel> {

    List<RingDifficultyTierRecommendation> findAllByOrderByDifficultyLevelAsc();
}
