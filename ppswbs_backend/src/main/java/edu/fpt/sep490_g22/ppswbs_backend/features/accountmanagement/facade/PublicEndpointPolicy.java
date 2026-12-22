package edu.fpt.sep490_g22.ppswbs_backend.features.accountmanagement.facade;

import jakarta.servlet.http.HttpServletRequest;
import org.springframework.http.HttpHeaders;
import org.springframework.http.HttpMethod;
import org.springframework.security.web.util.matcher.AntPathRequestMatcher;
import org.springframework.security.web.util.matcher.RequestMatcher;

import java.util.List;
import java.util.stream.Stream;

/**
 * Pure stateless policy declaring public and guest-optional-bearer endpoints shared by
 * {@code SecurityConfiguration} and {@code IdentityGateFilter} (R-SEC-SYNC, T140).
 *
 * <p>Uses exact {@link AntPathRequestMatcher} instances directly on {@link HttpServletRequest}
 * to guarantee 100% parity between Spring Security authorization and {@code IdentityGateFilter}
 * bypass logic. Pure utility class (no {@code @Component}) so {@code @WebMvcTest} slices and
 * one-way {@code configuration -> accountmanagement.facade} dependencies remain intact.
 */
public final class PublicEndpointPolicy {

    private static final RequestMatcher OPTIONS_PREFLIGHT =
            new AntPathRequestMatcher("/**", HttpMethod.OPTIONS.name());

    private static final List<RequestMatcher> ALWAYS_PUBLIC = List.of(
            new AntPathRequestMatcher("/error"),
            new AntPathRequestMatcher("/api/v1/addresses/**", HttpMethod.GET.name()),
            new AntPathRequestMatcher("/api/v1/administrative-divisions/**", HttpMethod.GET.name()),
            new AntPathRequestMatcher("/api/v1/workshop-packages/*/locations", HttpMethod.GET.name()),
            new AntPathRequestMatcher("/api/v1/workshop-packages/*/sessions", HttpMethod.GET.name()),
            new AntPathRequestMatcher("/api/v1/workshop-packages", HttpMethod.GET.name()),
            new AntPathRequestMatcher("/api/v1/workshop-packages/*", HttpMethod.GET.name()),
            new AntPathRequestMatcher("/api/v1/workshop-booking-settings", HttpMethod.GET.name()),
            new AntPathRequestMatcher("/api/v1/workshop-booking-group-lookups", HttpMethod.POST.name()),
            new AntPathRequestMatcher("/api/v1/workshop-booking-group-magic-links/exchanges", HttpMethod.POST.name()),
            new AntPathRequestMatcher("/api/v1/integrations/payments/simulator/*"),
            new AntPathRequestMatcher("/payment/vnpay/return", HttpMethod.GET.name()),
            new AntPathRequestMatcher("/api/v1/workshop-design-options/**", HttpMethod.GET.name()),
            new AntPathRequestMatcher("/api/v1/workshop-design-models/*/image", HttpMethod.GET.name()),
            new AntPathRequestMatcher("/api/v1/homepage-banners", HttpMethod.GET.name()),
            new AntPathRequestMatcher("/api/v1/homepage-banners/media/*", HttpMethod.GET.name()),
            new AntPathRequestMatcher("/api/v1/internal-account-invitations/exchanges", HttpMethod.POST.name()));

    private static final List<RequestMatcher> GUEST_OPTIONAL_BEARER = List.of(
            new AntPathRequestMatcher("/api/v1/ai-support/messages", HttpMethod.POST.name()),
            new AntPathRequestMatcher("/api/v1/ai-support/quota", HttpMethod.GET.name()),
            new AntPathRequestMatcher("/api/v1/workshop-cart-quotes", HttpMethod.POST.name()),
            new AntPathRequestMatcher("/api/v1/workshop-booking-groups", HttpMethod.POST.name()),
            new AntPathRequestMatcher("/api/v1/workshop-booking-groups/*/payment-attempts", HttpMethod.POST.name()),
            new AntPathRequestMatcher("/api/v1/workshop-booking-groups/*/pending-hold-release", HttpMethod.POST.name()),
            new AntPathRequestMatcher("/api/v1/workshop-booking-groups/*/confirmation-deliveries", HttpMethod.POST.name()),
            new AntPathRequestMatcher("/api/v1/workshop-booking-groups/*/buyer-verifications", HttpMethod.POST.name()),
            new AntPathRequestMatcher("/api/v1/workshop-booking-groups/*/buyer-verifications/*/confirmations", HttpMethod.POST.name()),
            new AntPathRequestMatcher("/api/v1/workshop-tickets/*/recipient", HttpMethod.PUT.name()),
            new AntPathRequestMatcher("/api/v1/workshop-tickets/*/recipient/checks", HttpMethod.POST.name()),
            new AntPathRequestMatcher("/api/v1/workshop-tickets/*/recipient/resends", HttpMethod.POST.name()),
            new AntPathRequestMatcher("/api/v1/workshop-tickets/*/recipient/revocations", HttpMethod.POST.name()),
            new AntPathRequestMatcher("/api/v1/workshop-tickets/*/cancellations", HttpMethod.POST.name()),
            new AntPathRequestMatcher("/api/v1/workshop-booking-groups/*/cancellations", HttpMethod.POST.name()),
            new AntPathRequestMatcher("/api/v1/workshop-tickets/*/mland-remedy/answers", HttpMethod.POST.name()),
            new AntPathRequestMatcher("/api/v1/workshop-tickets/*/mland-remedy", HttpMethod.GET.name()),
            new AntPathRequestMatcher("/api/v1/workshop-booking-groups/*/ticket-changes", HttpMethod.POST.name()),
            new AntPathRequestMatcher("/api/v1/workshop-tickets/*/changes", HttpMethod.POST.name()),
            new AntPathRequestMatcher("/api/v1/refund-account-links/*", HttpMethod.POST.name()),
            new AntPathRequestMatcher("/api/v1/refund-account-links/*", HttpMethod.GET.name()),
            new AntPathRequestMatcher("/api/v1/workshop-tickets/*/folio-lookups", HttpMethod.POST.name()),
            new AntPathRequestMatcher("/api/v1/workshop-tickets/*/change-option-lookups", HttpMethod.POST.name()),
            new AntPathRequestMatcher("/api/v1/reviews/**", HttpMethod.GET.name()));

    private PublicEndpointPolicy() {
    }

    /**
     * All matchers that {@code SecurityConfiguration} should {@code permitAll()} (CORS preflight,
     * always-public routes, and guest-optional-bearer routes).
     */
    public static RequestMatcher[] permitAllMatchers() {
        return Stream.concat(
                        Stream.of(OPTIONS_PREFLIGHT),
                        Stream.concat(ALWAYS_PUBLIC.stream(), GUEST_OPTIONAL_BEARER.stream()))
                .toArray(RequestMatcher[]::new);
    }

    /**
     * Determines whether {@code IdentityGateFilter} should bypass bearer verification for this request.
     * Preflight {@code OPTIONS} and {@code ALWAYS_PUBLIC} routes always bypass; {@code GUEST_OPTIONAL_BEARER}
     * routes bypass only when the {@code Authorization} header is absent.
     */
    public static boolean shouldBypassIdentityGate(HttpServletRequest request) {
        if (OPTIONS_PREFLIGHT.matches(request)) {
            return true;
        }
        if (matchesAny(ALWAYS_PUBLIC, request)) {
            return true;
        }
        if (request.getHeader(HttpHeaders.AUTHORIZATION) == null
                && matchesAny(GUEST_OPTIONAL_BEARER, request)) {
            return true;
        }
        return false;
    }

    private static boolean matchesAny(List<RequestMatcher> matchers, HttpServletRequest request) {
        for (RequestMatcher matcher : matchers) {
            if (matcher.matches(request)) {
                return true;
            }
        }
        return false;
    }
}
