package edu.fpt.sep490_g22.ppswbs_backend.features.productmanagement;

import edu.fpt.sep490_g22.ppswbs_backend.features.productmanagement.service.VietnameseNameMatcher;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.params.ParameterizedTest;
import org.junit.jupiter.params.provider.CsvSource;

import java.text.Normalizer;

import static org.assertj.core.api.Assertions.assertThat;

/** Letter rules of the public product search (thinh 2026-12-01). */
class VietnameseNameMatcherTest {

    @ParameterizedTest(name = "\"{1}\" in \"{0}\" -> {2}")
    @CsvSource({
            // plain letters match every form
            "vàng, va, true",
            "Nhẫn hoa văn, va, true",
            "Nhẫn vân búa, va, true",
            "Vầng trăng, vang, true",
            "Nhẫn đá quý, nhan da, true",
            "Nhẫn đá quý, NHAN DA QUY, true",
            // a typed tone must be there, with the same letter shape
            "vàng, vàng, true",
            "Vầng trăng, vàng, false",
            "vang, vàng, false",
            "Nhẫn VÀNG lớn, vàng, true",
            // a typed shape keeps the shape, any tone when none is typed
            "Nhẫn hoa văn, vă, true",
            "vằng, vă, true",
            "vàng, vă, false",
            "vầng, vâ, true",
            "vầng, vấ, false",
            // d and đ
            "Nhẫn đá, đá, true",
            "Nhẫn dá, đá, false",
            "Nhẫn đá, da, true",
            // other characters match only themselves
            "Nhẫn 50% bạc, 50%, true",
            "Nhẫn 50 bạc, 50%, false",
            "a_b bạc, a_b, true",
            "ab bạc, a_b, false",
            "Nhẫn bạc, bạc lớn, false",
    })
    void matchesLetterByLetter(String name, String keyword, boolean expected) {
        assertThat(VietnameseNameMatcher.matches(name, keyword)).isEqualTo(expected);
    }

    @Test
    void composedAndDecomposedTextMatchTheSame() {
        String decomposedKeyword = Normalizer.normalize("vàng", Normalizer.Form.NFD);
        String decomposedName = Normalizer.normalize("Nhẫn vàng", Normalizer.Form.NFD);
        assertThat(VietnameseNameMatcher.matches("Nhẫn vàng", decomposedKeyword)).isTrue();
        assertThat(VietnameseNameMatcher.matches(decomposedName, "vàng")).isTrue();
        assertThat(VietnameseNameMatcher.matches(decomposedName, "vầng")).isFalse();
    }

    @Test
    void blankKeywordMatchesAndMissingNameDoesNot() {
        assertThat(VietnameseNameMatcher.matches("bất kỳ", " ")).isTrue();
        assertThat(VietnameseNameMatcher.matches(null, "a")).isFalse();
    }
}
