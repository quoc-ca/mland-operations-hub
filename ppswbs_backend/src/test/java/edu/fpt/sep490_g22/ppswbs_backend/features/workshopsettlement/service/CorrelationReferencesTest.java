package edu.fpt.sep490_g22.ppswbs_backend.features.workshopsettlement.service;

import org.junit.jupiter.api.Test;

import static org.assertj.core.api.Assertions.assertThat;

class CorrelationReferencesTest {

    @Test
    void keepsATrimmedValueUpToTheColumnSize() {
        assertThat(CorrelationReferences.normalize("  req-1  ")).isEqualTo("req-1");
        String longest = "x".repeat(128);
        assertThat(CorrelationReferences.normalize(longest)).isEqualTo(longest);
    }

    @Test
    void replacesAMissingBlankOrTooLongValue() {
        assertThat(CorrelationReferences.normalize(null)).startsWith("CORR-");
        assertThat(CorrelationReferences.normalize("   ")).startsWith("CORR-");
        assertThat(CorrelationReferences.normalize("x".repeat(129))).startsWith("CORR-").hasSizeLessThanOrEqualTo(128);
    }
}
