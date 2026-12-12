package edu.fpt.sep490_g22.ppswbs_backend.configuration;

import org.springframework.context.annotation.Bean;
import org.springframework.context.annotation.Configuration;
import org.springframework.core.Ordered;
import org.springframework.core.annotation.Order;
import org.springframework.http.HttpMethod;
import org.springframework.security.config.annotation.web.builders.HttpSecurity;
import org.springframework.security.config.http.SessionCreationPolicy;
import org.springframework.security.web.SecurityFilterChain;
import org.springframework.security.web.util.matcher.AntPathRequestMatcher;
import org.springframework.security.web.util.matcher.OrRequestMatcher;
import org.springframework.security.web.util.matcher.RequestMatcher;

/**
 * Isolated security filter chain for pure server-to-server integration callbacks (FE-001 R-SEC-SYNC, T139).
 *
 * <p>Matches only {@code POST /api/v1/integrations/ghtk/shipment-updates} and
 * {@code GET /api/v1/integrations/payments/vnpay/events}. Runs before the main {@link SecurityConfiguration}
 * chain without {@code IdentityGateFilter}, CORS, or CSRF. Unmapped {@code /api/v1/integrations/**} paths
 * fall through to {@link SecurityConfiguration}.
 */
@Configuration(proxyBeanMethods = false)
public class IntegrationSecurityConfiguration {

    static final RequestMatcher SERVER_TO_SERVER_CALLBACKS = new OrRequestMatcher(
            new AntPathRequestMatcher("/api/v1/integrations/ghtk/shipment-updates", HttpMethod.POST.name()),
            new AntPathRequestMatcher("/api/v1/integrations/payments/vnpay/events", HttpMethod.GET.name()));

    @Bean
    @Order(Ordered.HIGHEST_PRECEDENCE + 30)
    SecurityFilterChain integrationCallbackSecurityFilterChain(HttpSecurity http) throws Exception {
        http.securityMatcher(SERVER_TO_SERVER_CALLBACKS)
                .cors(cors -> cors.disable())
                .csrf(csrf -> csrf.disable())
                .sessionManagement(session -> session.sessionCreationPolicy(SessionCreationPolicy.STATELESS))
                .authorizeHttpRequests(auth -> auth.anyRequest().permitAll());
        return http.build();
    }
}
