package edu.fpt.sep490_g22.ppswbs_backend.common;

import jakarta.validation.Validation;
import jakarta.validation.Validator;
import org.junit.jupiter.api.Test;

import static org.assertj.core.api.Assertions.assertThat;

/** The server accepts the same email shape as the web forms (contactValidation.js). */
class ContactEmailTest {

    record Holder(@ContactEmail String email) {
    }

    private final Validator validator = Validation.buildDefaultValidatorFactory().getValidator();

    private boolean accepts(String email) {
        return validator.validate(new Holder(email)).isEmpty();
    }

    @Test
    void acceptsAddressesTheFormAccepts() {
        assertThat(accepts("buyer@example.com")).isTrue();
        assertThat(accepts("a.b+tag@mail.example.co")).isTrue();
        assertThat(accepts(null)).isTrue();
    }

    @Test
    void refusesAddressesTheFormRefuses() {
        assertThat(accepts("a@localhost")).isFalse();
        assertThat(accepts("a@b.c")).isFalse();
        assertThat(accepts("no-at-sign.example.com")).isFalse();
        assertThat(accepts("two words@example.com")).isFalse();
        assertThat(accepts("a@@example.com")).isFalse();
    }
}
