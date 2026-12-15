package edu.fpt.sep490_g22.ppswbs_backend.features.productmanagement.service;

import java.text.Normalizer;
import java.util.Locale;

/**
 * Keyword match of the public product search (thinh 2026-12-01), letter by letter, ignoring case:
 *
 * <ul>
 *   <li>A letter typed plain matches every Vietnamese form of it: "va" matches "vàng", "văn", "vân"; "d" matches "đ".</li>
 *   <li>A letter typed with a mark keeps that mark: the letter shape (â, ă, ê, ô, ơ, ư, đ) must be the same, and a tone
 *       (grave, acute, hook, tilde, dot below), when typed, must be the same. "vàng" does not match "vầng"; "vă"
 *       matches "văn" and "vằng" but not "vàng".</li>
 *   <li>Any other character (digits, spaces, "%", "_") matches only itself.</li>
 * </ul>
 */
public final class VietnameseNameMatcher {

    private static final char NO_MARK = 0;
    private static final char STROKE = 'đ';

    private VietnameseNameMatcher() {
    }

    /** One letter split into its base letter, its shape mark (circumflex, breve, horn, stroke) and its tone mark. */
    private record Letter(int base, char shape, char tone) {

        boolean plain() {
            return shape == NO_MARK && tone == NO_MARK;
        }

        /** {@code this} is a typed letter; {@code other} is a letter of the name. */
        boolean admits(Letter other) {
            if (base != other.base) {
                return false;
            }
            if (plain()) {
                return true;
            }
            return shape == other.shape && (tone == NO_MARK || tone == other.tone);
        }
    }

    /** True when {@code name} contains {@code keyword} under the rules above; a blank keyword matches every name. */
    public static boolean matches(String name, String keyword) {
        if (keyword == null || keyword.isBlank()) {
            return true;
        }
        if (name == null) {
            return false;
        }
        Letter[] typed = letters(keyword);
        Letter[] text = letters(name);
        for (int start = 0; start + typed.length <= text.length; start++) {
            int i = 0;
            while (i < typed.length && typed[i].admits(text[start + i])) {
                i++;
            }
            if (i == typed.length) {
                return true;
            }
        }
        return false;
    }

    private static Letter[] letters(String text) {
        String composed = Normalizer.normalize(text, Normalizer.Form.NFC).toLowerCase(Locale.ROOT);
        return composed.codePoints().mapToObj(VietnameseNameMatcher::letter).toArray(Letter[]::new);
    }

    private static Letter letter(int codePoint) {
        if (codePoint == STROKE) {
            return new Letter('d', STROKE, NO_MARK);
        }
        String decomposed = Normalizer.normalize(new String(Character.toChars(codePoint)), Normalizer.Form.NFD);
        int base = decomposed.codePointAt(0);
        char shape = NO_MARK;
        char tone = NO_MARK;
        for (int i = Character.charCount(base); i < decomposed.length(); i++) {
            char mark = decomposed.charAt(i);
            switch (mark) {
                case '\u0302', '\u0306', '\u031B' -> shape = mark;                    // circumflex, breve, horn
                case '\u0300', '\u0301', '\u0309', '\u0303', '\u0323' -> tone = mark; // grave, acute, hook, tilde, dot
                default -> {
                    return new Letter(codePoint, NO_MARK, NO_MARK);           // any other mark: exact character
                }
            }
        }
        return new Letter(base, shape, tone);
    }
}
