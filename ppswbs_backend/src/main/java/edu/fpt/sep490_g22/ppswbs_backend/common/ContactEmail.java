package edu.fpt.sep490_g22.ppswbs_backend.common;

import jakarta.validation.Constraint;
import jakarta.validation.Payload;
import jakarta.validation.ReportAsSingleViolation;
import jakarta.validation.constraints.Email;
import jakarta.validation.constraints.Pattern;

import java.lang.annotation.Documented;
import java.lang.annotation.ElementType;
import java.lang.annotation.Retention;
import java.lang.annotation.RetentionPolicy;
import java.lang.annotation.Target;

/**
 * An email address as the web forms accept it: a well-formed address whose domain has a dot and a last label of at
 * least two characters. The web form checks {@code ^[^\s@]+@[^\s@]+\.[^\s@]{2,}$}; checking the same shape here keeps
 * a direct API call from storing an address the form would have refused (for example {@code a@localhost}).
 * {@code null} passes, so combine it with {@code @NotBlank} where the address is required.
 */
@Documented
@Email
@Pattern(regexp = "^[^\\s@]+@[^\\s@]+\\.[^\\s@]{2,}$")
@ReportAsSingleViolation
@Constraint(validatedBy = {})
@Retention(RetentionPolicy.RUNTIME)
@Target({ElementType.FIELD, ElementType.PARAMETER, ElementType.RECORD_COMPONENT, ElementType.METHOD})
public @interface ContactEmail {

    String message() default "must be a well-formed email address";

    Class<?>[] groups() default {};

    Class<? extends Payload>[] payload() default {};
}
