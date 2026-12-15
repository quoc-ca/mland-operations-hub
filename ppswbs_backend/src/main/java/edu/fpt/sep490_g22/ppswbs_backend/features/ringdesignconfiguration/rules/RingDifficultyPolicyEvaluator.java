package edu.fpt.sep490_g22.ppswbs_backend.features.ringdesignconfiguration.rules;

import edu.fpt.sep490_g22.ppswbs_backend.features.ringdesignconfiguration.domain.DifficultyLevel;
import edu.fpt.sep490_g22.ppswbs_backend.features.ringdesignconfiguration.domain.OptionScoreKind;
import edu.fpt.sep490_g22.ppswbs_backend.features.ringdesignconfiguration.domain.RecommendationCode;
import org.springframework.stereotype.Component;

import java.math.BigDecimal;
import java.math.RoundingMode;
import java.util.Map;

/**
 * Pure, deterministic evaluator for workshop ring difficulty score, level classification,
 * and material-aware workshop recommendation under a given policy snapshot.
 */
@Component
public class RingDifficultyPolicyEvaluator {

    public static final String TOO_RISKY_NOTE =
            "Thiết kế vượt ngưỡng độ khó an toàn của workshop tự chế tác; vui lòng liên hệ tư vấn hoặc đặt chế tác riêng.";

    public record PolicySnapshot(
            String rulesVersion,
            BigDecimal engravingBonus,
            BigDecimal customImageBonusPerImage,
            BigDecimal multiSectorBonus,
            BigDecimal easyMax,
            BigDecimal mediumMax,
            BigDecimal hardMax,
            BigDecimal veryHardMax,
            Map<OptionKey, BigDecimal> optionScores
    ) {
        public BigDecimal scoreOf(OptionScoreKind kind, String reference) {
            if (reference == null) return null;
            return optionScores.get(new OptionKey(kind, reference));
        }

        public BigDecimal effectiveMultiSectorBonus() {
            return multiSectorBonus != null ? multiSectorBonus : new BigDecimal("0.2500");
        }
    }

    public record OptionKey(OptionScoreKind kind, String reference) {}

    public record RecommendationOutcome(
            DifficultyLevel difficultyLevel,
            RecommendationCode recommendationCode,
            String recommendedPackageReference,
            String materialDisclosure,
            String reason
    ) {}

    public DifficultyLevel classify(BigDecimal score, PolicySnapshot policy) {
        if (score.compareTo(policy.easyMax()) <= 0) {
            return DifficultyLevel.EASY;
        }
        if (score.compareTo(policy.mediumMax()) <= 0) {
            return DifficultyLevel.MEDIUM;
        }
        if (score.compareTo(policy.hardMax()) <= 0) {
            return DifficultyLevel.HARD;
        }
        if (score.compareTo(policy.veryHardMax()) <= 0) {
            return DifficultyLevel.VERY_HARD;
        }
        return DifficultyLevel.TOO_RISKY;
    }

    public RecommendationOutcome recommend(
            BigDecimal score,
            String materialReference,
            int totalGemstones,
            PolicySnapshot policy
    ) {
        DifficultyLevel level = classify(score, policy);
        if (level == DifficultyLevel.TOO_RISKY) {
            return new RecommendationOutcome(level, RecommendationCode.TOO_RISKY, null, null, TOO_RISKY_NOTE);
        }
        return new RecommendationOutcome(
                level,
                RecommendationCode.NO_MAPPED_PACKAGE,
                null,
                null,
                "Phân loại độ khó: " + level.name() + "."
        );
    }

    public BigDecimal roundScore(BigDecimal raw) {
        return raw.setScale(4, RoundingMode.HALF_UP);
    }
}
