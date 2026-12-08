package edu.fpt.sep490_g22.ppswbs_backend.features.accountmanagement.service;

import com.fasterxml.jackson.databind.ObjectMapper;
import edu.fpt.sep490_g22.ppswbs_backend.features.accountmanagement.dto.response.ErrorResponse;
import edu.fpt.sep490_g22.ppswbs_backend.features.accountmanagement.facade.AccountFacade;
import edu.fpt.sep490_g22.ppswbs_backend.features.accountmanagement.facade.ActorRole;
import edu.fpt.sep490_g22.ppswbs_backend.features.accountmanagement.facade.ActorStatus;
import edu.fpt.sep490_g22.ppswbs_backend.features.accountmanagement.facade.CurrentAccountActor;
import jakarta.servlet.FilterChain;
import jakarta.servlet.ServletException;
import jakarta.servlet.http.HttpServletRequest;
import jakarta.servlet.http.HttpServletResponse;
import lombok.RequiredArgsConstructor;
import lombok.extern.slf4j.Slf4j;
import org.springframework.boot.autoconfigure.security.SecurityProperties;
import org.springframework.core.annotation.Order;
import org.springframework.http.HttpHeaders;
import org.springframework.http.HttpStatus;
import org.springframework.http.MediaType;
import org.springframework.security.authentication.UsernamePasswordAuthenticationToken;
import org.springframework.security.core.authority.SimpleGrantedAuthority;
import org.springframework.security.core.context.SecurityContextHolder;
import org.springframework.boot.web.servlet.FilterRegistrationBean;
import org.springframework.context.annotation.Bean;
import org.springframework.stereotype.Component;
import org.springframework.web.filter.OncePerRequestFilter;

import java.io.IOException;
import java.time.Instant;
import java.util.List;
import java.util.Locale;
import java.util.Optional;
import java.util.UUID;

@Component("identityGateFilter")
@RequiredArgsConstructor
@Slf4j
public class IdentityGateFilter extends OncePerRequestFilter {

    @Bean
    public FilterRegistrationBean<IdentityGateFilter> identityGateFilterRegistration(IdentityGateFilter filter) {
        FilterRegistrationBean<IdentityGateFilter> registration = new FilterRegistrationBean<>(filter);
        registration.setEnabled(false);
        return registration;
    }

    private final TokenVerificationService tokenVerificationService;
    private final AccountFacade accountFacade;
    private final ObjectMapper objectMapper;

    @Override
    protected boolean shouldNotFilter(HttpServletRequest request) {
        String path = normalizedRequestPath(request);
        if ("GET".equalsIgnoreCase(request.getMethod())
                && (path.startsWith("/api/v1/addresses/") || path.startsWith("/api/v1/administrative-divisions/"))) {
            return true;
        }
        if ("OPTIONS".equalsIgnoreCase(request.getMethod())) {
            return true;
        }

        // Package discovery is part of the public guest booking journey. These
        // two routes expose only branch/session availability; accepting a
        // package or creating a booking remains protected by its own endpoint
        // rules and is deliberately not covered by this bypass.
        if ("GET".equalsIgnoreCase(request.getMethod())
                && path.matches("/api/v1/workshop-packages/[^/]+/(locations|sessions)")) {
            return true;
        }

        // 003.2 FR-075: public read of the booking settings.
        if ("GET".equalsIgnoreCase(request.getMethod()) && "/api/v1/workshop-booking-settings".equals(path)) {
            return true;
        }

        if ("GET".equalsIgnoreCase(request.getMethod())
                && "/api/v1/integrations/payments/vnpay/events".equals(path)) {
            return true;
        }
        // Dev-only payment simulator page opened by a customer's phone camera; the
        // controller exists only when
        // payment-simulator.enabled=true, otherwise this path is a 404.
        if (("GET".equalsIgnoreCase(request.getMethod()) || "POST".equalsIgnoreCase(request.getMethod()))
                && path.matches("/api/v1/integrations/payments/simulator/[^/]+")) {
            return true;
        }
        // 003.1 FR-031, FR-045, FR-047, FR-048: the group booking journey is open to a
        // Guest (contract
        // `security: [{}, {bearerAuth: []}]`). Without a bearer the request skips the
        // gate and each service
        // authorizes it (contact proof, Magic-Link token); with a bearer the Member is
        // still verified here.
        boolean guestGroupRoute = "POST".equalsIgnoreCase(request.getMethod())
                && ("/api/v1/workshop-cart-quotes".equals(path)
                        || "/api/v1/workshop-booking-groups".equals(path)
                        || path.matches(
                                "/api/v1/workshop-booking-groups/[^/]+/(payment-attempts|pending-hold-release|confirmation-deliveries)"));
        if (guestGroupRoute && request.getHeader(HttpHeaders.AUTHORIZATION) == null) {
            return true;
        }
        // Guest-only routes (contract `security: [{}]`): group lookup by group code and
        // one contact proof, and the
        // Magic-Link exchange whose single-use token is the credential.
        if ("POST".equalsIgnoreCase(request.getMethod())
                && ("/api/v1/workshop-booking-group-lookups".equals(path)
                        || "/api/v1/workshop-booking-group-magic-links/exchanges".equals(path))) {
            return true;
        }
        // 003.1 FR-041 (decision 2026-11-13): a Guest buyer proves authority with an
        // OTP sent to the booking's
        // contact email, not a bearer. Booking authorizes each request; a request with
        // a bearer is still verified.
        boolean guestRecipientRoute = ("POST".equalsIgnoreCase(request.getMethod())
                && path.matches("/api/v1/workshop-booking-groups/[^/]+/buyer-verifications(/[^/]+/confirmations)?"))
                || ("PUT".equalsIgnoreCase(request.getMethod())
                        && path.matches("/api/v1/workshop-tickets/[^/]+/recipient"))
                // 003.1 FR-041d–FR-041f (2026-11-30): duplicate check, resend and revoke.
                || ("POST".equalsIgnoreCase(request.getMethod())
                        && path.matches("/api/v1/workshop-tickets/[^/]+/recipient/(checks|resends|revocations)"))
                || ("POST".equalsIgnoreCase(request.getMethod())
                        && path.matches("/api/v1/workshop-tickets/[^/]+/cancellations"))
                || ("POST".equalsIgnoreCase(request.getMethod())
                        && path.matches("/api/v1/workshop-booking-groups/[^/]+/cancellations"))
                || ("POST".equalsIgnoreCase(request.getMethod())
                        && path.matches("/api/v1/workshop-tickets/[^/]+/mland-remedy/answers"))
                || ("GET".equalsIgnoreCase(request.getMethod())
                        && path.matches("/api/v1/workshop-tickets/[^/]+/mland-remedy"))
                || ("POST".equalsIgnoreCase(request.getMethod())
                        && path.matches("/api/v1/workshop-booking-groups/[^/]+/ticket-changes"))
                || ("POST".equalsIgnoreCase(request.getMethod())
                        && path.matches("/api/v1/workshop-tickets/[^/]+/changes"))
                || ("POST".equalsIgnoreCase(request.getMethod())
                        && path.matches("/api/v1/workshop-tickets/[^/]+/folio-lookups"))
                || ("POST".equalsIgnoreCase(request.getMethod())
                        && path.matches("/api/v1/workshop-tickets/[^/]+/change-option-lookups"));
        if (guestRecipientRoute && request.getHeader(HttpHeaders.AUTHORIZATION) == null)
            return true;
        // 003.3 FR-040: the refund-account link token is the credential; the service
        // checks it, its state and expiry.
        if ("POST".equalsIgnoreCase(request.getMethod()) && path.matches("/api/v1/refund-account-links/[^/]+")
                && request.getHeader(HttpHeaders.AUTHORIZATION) == null) {
            return true;
        }
        if ("POST".equalsIgnoreCase(request.getMethod())
                && "/api/v1/review-eligibility/lookup".equals(path)) {
            return true;
        }
        // Public review reads stay open, EXCEPT the Member's own list of reviewable
        // sources: it needs the signed-in actor.
        // Skipping the identity step for it left the request with no actor, so it
        // answered 401 even for a signed-in
        // Member, and the app then signed that Member out.
        if ("GET".equalsIgnoreCase(request.getMethod())
                && path.startsWith("/api/v1/reviews")
                && !"/api/v1/reviews/eligible-sources".equals(path)
                && request.getHeader(HttpHeaders.AUTHORIZATION) == null) {
            return true;
        }
        boolean reviewWriteGuestRoute = ("POST".equalsIgnoreCase(request.getMethod()) && "/api/v1/reviews".equals(path))
                || ("PATCH".equalsIgnoreCase(request.getMethod()) && path.matches("/api/v1/reviews/[^/]+"));
        if (reviewWriteGuestRoute && request.getHeader(HttpHeaders.AUTHORIZATION) == null) {
            return true;
        }
        if ("GET".equalsIgnoreCase(request.getMethod()) && path.startsWith("/api/v1/workshop-design-options")) {
            return true;
        }
        // Feature-012 Phase 11 Public Suggested-Model Image
        if ("GET".equalsIgnoreCase(request.getMethod())
                && path.matches("/api/v1/workshop-design-models/[^/]+/image")) {
            return true;
        }
        // Feature-016 Public Homepage Banners & Published Media
        if ("GET".equalsIgnoreCase(request.getMethod())
                && ("/api/v1/homepage-banners".equals(path)
                        || path.matches("/api/v1/homepage-banners/media/[^/]+"))) {
            return true;
        }

        // Feature-001 R-INV Internal Account Invitation public secret exchange
        if ("POST".equalsIgnoreCase(request.getMethod())
                && "/api/v1/internal-account-invitations/exchanges".equals(path)) {
            return true;
        }
        if (path.startsWith("/api/v1/workshop-designs") && request.getHeader(HttpHeaders.AUTHORIZATION) == null) {
            return true;
        }
        if (path.startsWith("/api/v1/ai-support") && request.getHeader(HttpHeaders.AUTHORIZATION) == null) {
            return true;
        }
        if (path.startsWith("/api/v1/design-requests") && request.getHeader(HttpHeaders.AUTHORIZATION) == null) {
            return true;
        }
        return !path.startsWith("/api/");
    }

    /**
     * FR-053: all a pending Account may do is bootstrap, read its own Account/Profile and finish its invitation.
     */
    private boolean isPendingSetupRoute(HttpServletRequest request) {
        String path = normalizedRequestPath(request);
        String method = request.getMethod().toUpperCase(Locale.ROOT);
        return switch (path) {
            case "/api/v1/accounts/me" -> "PUT".equals(method) || "GET".equals(method);
            case "/api/v1/accounts/me/profile" -> "GET".equals(method);
            case "/api/v1/internal-account-invitations/completions" -> "POST".equals(method);
            default -> false;
        };
    }

    /**
     * Produces an application-relative path for route policy checks. A filter
     * sees the context path and may also see a trailing slash, whereas Spring
     * MVC maps both shapes to the same public discovery controller method.
     */
    private String normalizedRequestPath(HttpServletRequest request) {
        String path = request.getRequestURI();
        String contextPath = request.getContextPath();
        if (contextPath != null && !contextPath.isBlank() && path.startsWith(contextPath)) {
            path = path.substring(contextPath.length());
        }
        int matrixParameterStart = path.indexOf(';');
        if (matrixParameterStart >= 0) {
            path = path.substring(0, matrixParameterStart);
        }
        return path.length() > 1 ? path.replaceFirst("/+$", "") : path;
    }

    @Override
    protected void doFilterInternal(
            HttpServletRequest request,
            HttpServletResponse response,
            FilterChain filterChain) throws ServletException, IOException {
        String correlationId = resolveCorrelationId(request);
        response.setHeader("X-Correlation-Id", correlationId);

        String authHeader = request.getHeader(HttpHeaders.AUTHORIZATION);
        String token = null;
        if (authHeader != null && authHeader.startsWith("Bearer ")) {
            token = authHeader.substring(7).trim();
        } else if (request.getParameter("token") != null && !request.getParameter("token").isBlank()) {
            token = request.getParameter("token").trim();
        }

        boolean isAiSupportMessage = "POST".equalsIgnoreCase(request.getMethod())
                && "/api/v1/ai-support/messages".equals(request.getRequestURI());

        if (token == null || token.isEmpty()) {
            if (isAiSupportMessage && authHeader == null) {
                // Anonymous Guest access allowed for Basic AI Support
                filterChain.doFilter(request, response);
                return;
            }
            writeError(response, HttpStatus.UNAUTHORIZED, "MISSING_BEARER_TOKEN",
                    "Bearer authentication token is required", correlationId);
            return;
        }

        VerifiedIdentity identity;
        try {
            identity = tokenVerificationService.verify(token);
        } catch (TokenExpiredException ex) {
            writeError(response, HttpStatus.UNAUTHORIZED, "TOKEN_EXPIRED", ex.getMessage(), correlationId);
            return;
        } catch (TokenRevokedException ex) {
            writeError(response, HttpStatus.UNAUTHORIZED, "TOKEN_REVOKED", ex.getMessage(), correlationId);
            return;
        } catch (InvalidTokenException ex) {
            writeError(response, HttpStatus.UNAUTHORIZED, "INVALID_TOKEN", ex.getMessage(), correlationId);
            return;
        } catch (Exception ex) {
            log.error("Identity verification failure correlationId={}: {}", correlationId, ex.getMessage(), ex);
            writeError(response, HttpStatus.SERVICE_UNAVAILABLE, "SERVICE_UNAVAILABLE",
                    "Identity provider is temporarily unavailable", correlationId);
            return;
        }

        Optional<CurrentAccountActor> actorOpt = accountFacade.resolveActor(identity.uid(), identity.emailVerified());
        if (actorOpt.isPresent()) {
            CurrentAccountActor actor = actorOpt.get();
            if (actor.status() == ActorStatus.SUSPENDED) {
                writeError(response, HttpStatus.FORBIDDEN, "ACCOUNT_SUSPENDED", "Account has been suspended",
                        correlationId);
                return;
            }

            if (actor.status() == ActorStatus.PENDING_SETUP && !isPendingSetupRoute(request)) {
                writeError(response, HttpStatus.FORBIDDEN, "ACCOUNT_PENDING_SETUP",
                        "Account setup has not been completed", correlationId);
                return;
            }

            UsernamePasswordAuthenticationToken authentication = new UsernamePasswordAuthenticationToken(
                    actor,
                    token,
                    List.of(new SimpleGrantedAuthority("ROLE_" + actor.role().name())));
            authentication.setDetails(identity.toFacade());
            SecurityContextHolder.getContext().setAuthentication(authentication);
            request.setAttribute("currentAccountActor", actor);
            request.setAttribute("verifiedIdentity", identity.toFacade());
        } else {
            String path = request.getRequestURI();

            String method = request.getMethod();
            if ("/api/v1/accounts/me".equals(path) && "PUT".equalsIgnoreCase(method)) {
                // Allow bootstrap for new identity
                CurrentAccountActor bootstrapActor = new CurrentAccountActor(
                        null,
                        ActorRole.MEMBER,
                        ActorStatus.ACTIVE,
                        identity.emailVerified(),
                        List.of());
                UsernamePasswordAuthenticationToken authentication = new UsernamePasswordAuthenticationToken(
                        bootstrapActor,
                        token,
                        List.of(new SimpleGrantedAuthority("ROLE_MEMBER")));
                authentication.setDetails(identity.toFacade());
                SecurityContextHolder.getContext().setAuthentication(authentication);
                request.setAttribute("currentAccountActor", bootstrapActor);
                request.setAttribute("verifiedIdentity", identity.toFacade());
            } else {
                writeError(response, HttpStatus.UNAUTHORIZED, "ACCOUNT_NOT_FOUND",
                        "Account not found for verified identity. Please bootstrap account first.", correlationId);
                return;
            }
        }

        filterChain.doFilter(request, response);
    }

    private void writeError(
            HttpServletResponse response,
            HttpStatus status,
            String code,
            String message,
            String correlationId) throws IOException {
        response.setStatus(status.value());
        response.setContentType(MediaType.APPLICATION_JSON_VALUE);
        response.setCharacterEncoding("UTF-8");

        ErrorResponse errorResponse = ErrorResponse.builder()
                .code(code)
                .message(message)
                .correlationId(correlationId)
                .timestamp(Instant.now())
                .build();

        response.getWriter().write(objectMapper.writeValueAsString(errorResponse));
    }

    private String resolveCorrelationId(HttpServletRequest request) {
        String header = request.getHeader("X-Correlation-Id");
        return (header != null && !header.isBlank()) ? header.trim() : UUID.randomUUID().toString();
    }
}
