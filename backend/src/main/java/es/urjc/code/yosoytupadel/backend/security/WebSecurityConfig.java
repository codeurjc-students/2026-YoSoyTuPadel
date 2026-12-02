package es.urjc.code.yosoytupadel.backend.security;

import es.urjc.code.yosoytupadel.backend.security.jwt.JwtRequestFilter;
import jakarta.servlet.http.HttpServletResponse;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.context.annotation.Bean;
import org.springframework.context.annotation.Configuration;

import org.springframework.http.HttpMethod;
import org.springframework.security.authentication.AuthenticationManager;
import org.springframework.security.authentication.dao.DaoAuthenticationProvider;
import org.springframework.security.config.annotation.authentication.configuration.AuthenticationConfiguration;
import org.springframework.security.config.annotation.method.configuration.EnableMethodSecurity;
import org.springframework.security.config.annotation.web.builders.HttpSecurity;
import org.springframework.security.config.annotation.web.configuration.EnableWebSecurity;
import org.springframework.security.config.http.SessionCreationPolicy;
import org.springframework.security.crypto.bcrypt.BCryptPasswordEncoder;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.security.web.SecurityFilterChain;
import org.springframework.security.web.authentication.UsernamePasswordAuthenticationFilter;
import org.springframework.web.cors.CorsConfiguration;
import org.springframework.web.cors.UrlBasedCorsConfigurationSource;
import org.springframework.web.cors.CorsConfigurationSource;


import java.util.Arrays;
import java.util.List;


@Configuration
@EnableWebSecurity
@EnableMethodSecurity
public class WebSecurityConfig {

    @Autowired
    public RepositoryUserDetailsService userDetailService;

    @Autowired
    private JwtRequestFilter jwtRequestFilter;

    @Bean
    public PasswordEncoder passwordEncoder() {
        return new BCryptPasswordEncoder();
    }

    @Bean
    public DaoAuthenticationProvider authenticationProvider() {
        DaoAuthenticationProvider authProvider = new DaoAuthenticationProvider(userDetailService);
        authProvider.setPasswordEncoder(passwordEncoder());
        return authProvider;
    }

    @Bean
    public AuthenticationManager authenticationManager(AuthenticationConfiguration authConfig) throws Exception {
        return authConfig.getAuthenticationManager();
    }

    @Bean
    public CorsConfigurationSource corsConfigurationSource() {
        CorsConfiguration configuration = new CorsConfiguration();

        configuration.setAllowedOrigins(List.of("http://localhost:5173"));
        configuration.setAllowedMethods(Arrays.asList("GET", "POST", "PUT", "PATCH", "DELETE", "OPTIONS"));
        configuration.setAllowedHeaders(List.of("*"));
        configuration.setAllowCredentials(true);
        configuration.setMaxAge(3600L);

        UrlBasedCorsConfigurationSource source = new UrlBasedCorsConfigurationSource();
        source.registerCorsConfiguration("/**", configuration);
        return source;
    }


    @Bean
    public SecurityFilterChain filterChain(HttpSecurity http) throws Exception {
        http.authenticationProvider(authenticationProvider());

        http.cors(cors -> cors.configurationSource(corsConfigurationSource()));

        http.authorizeHttpRequests(authorize -> authorize

                // AUTH ENDPOINTS
                .requestMatchers("/v3/api-docs", "/v3/api-docs*/**", "/v3/api-docs.yaml", "/swagger-ui/**", "/swagger-ui.html").permitAll()
                .requestMatchers(HttpMethod.POST, "/api/v1/auth/login", "/api/v1/auth/refresh","/api/v1/auth/logout","/api/v1/users/new").permitAll()
                .requestMatchers("/", "/index.html", "/assets/**", "/images/**", "/vite.svg", "/*.ico", "/*.png").permitAll()
                .requestMatchers("/error").permitAll()
                .requestMatchers(HttpMethod.GET, "/api/v1/rackets").permitAll()
                .requestMatchers(HttpMethod.GET, "/api/v1/rackets/*/image").permitAll()
                .requestMatchers(HttpMethod.GET, "/api/v1/courts").permitAll()
                .requestMatchers(HttpMethod.GET, "/api/v1/users/coaches").permitAll()
                .requestMatchers(HttpMethod.GET, "/api/v1/users/coaches/*/image").permitAll()
                .requestMatchers(HttpMethod.GET, "/api/v1/users/coaches/*").hasAnyRole("USER", "ADMIN")
                .requestMatchers(HttpMethod.GET, "/api/v1/users/*/image").hasAnyRole("USER", "COACH", "ADMIN")


                // Rackets
                .requestMatchers(HttpMethod.GET, "/api/v1/rackets/**").hasAnyRole("USER", "ADMIN")
                .requestMatchers("/api/v1/rackets/**").hasRole("ADMIN")

                // Courts
                .requestMatchers(HttpMethod.GET, "/api/v1/courts/**").hasAnyRole("USER", "ADMIN")
                .requestMatchers("/api/v1/courts/**").hasRole("ADMIN")

                // Bookings
                .requestMatchers(HttpMethod.GET, "/api/v1/bookings").hasRole("ADMIN")
                .requestMatchers(HttpMethod.GET, "/api/v1/bookings/coach").hasRole("COACH")
                .requestMatchers(HttpMethod.GET, "/api/v1/bookings/*").hasAnyRole("USER", "ADMIN")
                .requestMatchers(HttpMethod.POST, "/api/v1/bookings").hasRole("USER")
                .requestMatchers(HttpMethod.PATCH, "/api/v1/bookings/*/evaluation").hasAnyRole("COACH", "ADMIN")
                .requestMatchers(HttpMethod.PATCH, "/api/v1/bookings/**").hasAnyRole("USER", "ADMIN", "COACH")
                .requestMatchers(HttpMethod.DELETE, "/api/v1/bookings/**").hasRole("ADMIN")

                // Users
                .requestMatchers(HttpMethod.GET, "/api/v1/users/availability").permitAll()
                .requestMatchers(HttpMethod.PATCH, "/api/v1/users/*/racket/*").hasRole("USER")
                .requestMatchers(HttpMethod.DELETE, "/api/v1/users/*/racket").hasRole("USER")
                .requestMatchers(HttpMethod.PATCH, "/api/v1/users/*/skill-level").hasAnyRole("COACH", "ADMIN")
                .requestMatchers(HttpMethod.GET, "/api/v1/users/me", "/api/v1/users/*/progression").authenticated()
                .requestMatchers(HttpMethod.GET, "/api/v1/users").hasRole("ADMIN")
                .requestMatchers(HttpMethod.GET, "/api/v1/users/*/bookings").hasAnyRole("USER", "ADMIN")
                .requestMatchers(HttpMethod.POST, "/api/v1/users/coaches").hasRole("ADMIN")
                .requestMatchers(HttpMethod.PUT, "/api/v1/users/*").hasAnyRole("USER", "COACH", "ADMIN")
                .requestMatchers(HttpMethod.PUT, "/api/v1/users/*/image").hasAnyRole("USER", "COACH", "ADMIN")
                .requestMatchers("/api/v1/users/**").hasAnyRole("USER", "ADMIN")

                // Blocks any other API route not covered above
                .requestMatchers("/api/**").authenticated()

                // Allows loading index.html for any GET route on the frontend (React Router)
                .requestMatchers(HttpMethod.GET, "/**").permitAll()

                .anyRequest().authenticated()
        );

        // Disable Form login Authentication
        http.formLogin(formLogin -> formLogin.disable());

        // Disable CSRF protection (it is difficult to implement in REST APIs)
        http.csrf(csrf -> csrf.disable());

        // Disable Basic Authentication
        http.httpBasic(httpBasic -> httpBasic.disable());

        // Stateless session
        http.sessionManagement(management -> management.sessionCreationPolicy(SessionCreationPolicy.STATELESS));

        // Return 401 when unauthenticated/expired JWT and 403 only when authenticated without permissions
        http.exceptionHandling(exception -> exception
                .authenticationEntryPoint((request, response, authException) ->
                        response.sendError(HttpServletResponse.SC_UNAUTHORIZED, "Unauthorized"))
                .accessDeniedHandler((request, response, accessDeniedException) ->
                        response.sendError(HttpServletResponse.SC_FORBIDDEN, "Forbidden"))
        );

        // Add JWT Token filter
        http.addFilterBefore(jwtRequestFilter, UsernamePasswordAuthenticationFilter.class);
        return http.build();
    }
}
