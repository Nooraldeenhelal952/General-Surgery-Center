package com.general.surgerycenter.config;

import jakarta.servlet.http.HttpServletRequest;
import jakarta.servlet.http.HttpServletResponse;
import org.springframework.context.annotation.Bean;
import org.springframework.context.annotation.Configuration;
import org.springframework.security.authentication.AuthenticationManager;
import org.springframework.security.config.annotation.authentication.builders.AuthenticationManagerBuilder;
import org.springframework.security.config.annotation.method.configuration.EnableMethodSecurity;
import org.springframework.security.config.annotation.web.builders.HttpSecurity;
import org.springframework.security.config.annotation.web.configuration.EnableWebSecurity;
import org.springframework.security.config.http.SessionCreationPolicy;
import org.springframework.security.core.userdetails.UserDetailsService;
import org.springframework.security.crypto.bcrypt.BCryptPasswordEncoder;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.security.web.SecurityFilterChain;
import org.springframework.security.web.context.HttpSessionSecurityContextRepository;
import org.springframework.security.web.context.SecurityContextRepository;

@Configuration
@EnableWebSecurity
@EnableMethodSecurity
public class SecurityConfig {

    private final UserDetailsService userDetailsService;

    public SecurityConfig(UserDetailsService userDetailsService) {
        this.userDetailsService = userDetailsService;
    }

    @Bean
    public PasswordEncoder passwordEncoder() {
        return new BCryptPasswordEncoder();
    }

    @Bean
    public AuthenticationManager authenticationManager(HttpSecurity http) throws Exception {
        AuthenticationManagerBuilder authBuilder = http.getSharedObject(AuthenticationManagerBuilder.class);
        authBuilder.userDetailsService(userDetailsService)
                .passwordEncoder(passwordEncoder());
        return authBuilder.build();
    }

    @Bean
    public SecurityContextRepository securityContextRepository() {
        return new HttpSessionSecurityContextRepository();
    }

    @Bean
    public SecurityFilterChain securityFilterChain(HttpSecurity http,
                                                   SecurityContextRepository securityContextRepository) throws Exception {
        http
                .csrf(csrf -> csrf.disable())
                .securityContext(securityContext -> securityContext
                        .securityContextRepository(securityContextRepository)
                )
                .authorizeHttpRequests(auth -> auth

                        // ========== Public ==========
                        .requestMatchers(
                                "/api/users/login",
                                "/api/users/logout",
                                "/index.html",
                                "/",
                                "/css/**",
                                "/js/**",
                                "/images/**",
                                "/vendor/**",     // 👈 عشان الأيقونات والملفات المحملة
                                "/favicon.ico",
                                "/error",
                                "/manifest.json",
                                "/*.png",
                                "/*.ico",
                                "/*.svg",
                                "/*.webmanifest",
                                "/.well-known/**"
                        ).permitAll()

                        // ========== Swagger / Actuator ==========
                        .requestMatchers(
                                "/swagger-ui/**",
                                "/swagger-ui.html",
                                "/v3/api-docs/**",
                                "/actuator/health",
                                "/actuator/info"
                        ).permitAll()

                        // Remaining actuator endpoints: admin only
                        .requestMatchers("/actuator/**")
                        .hasRole("ADMIN")

                        // ========== صفحات HTML (بناءً على الفولدرات الجديدة) ==========
                        .requestMatchers("/admin/**").hasRole("ADMIN")
                        .requestMatchers("/accountant/**").hasAnyRole("ADMIN", "ACCOUNTANT")
                        .requestMatchers("/storekeeper/**").hasAnyRole("ADMIN", "STOREKEEPER")
                        .requestMatchers("/reception/**").hasAnyRole("ADMIN", "RECEPTIONIST")

                        // ========== API: Reception ==========
                        .requestMatchers("/api/reception/staff/**")
                        .hasAnyRole("ADMIN", "RECEPTIONIST")

                        .requestMatchers(
                                "/api/reception/surgeries/**",
                                "/api/reception/patient-invoices/**"
                        ).hasAnyRole("ADMIN", "RECEPTIONIST", "ACCOUNTANT")

                        // ========== API: Accountant ==========
                        .requestMatchers("/api/accountant/**")
                        .hasAnyRole("ADMIN", "ACCOUNTANT")

                        // ========== ✨ API: Storekeeper (المخزن) ==========
                        .requestMatchers("/api/purchase-invoices/**")
                        .hasAnyRole("ADMIN", "STOREKEEPER")

                        .requestMatchers("/api/export-invoices/**")
                        .hasAnyRole("ADMIN", "STOREKEEPER")

                        .requestMatchers("/api/free-sales/**")
                        .hasAnyRole("ADMIN", "STOREKEEPER")

                        .requestMatchers("/api/item-batches/**")
                        .hasAnyRole("ADMIN", "STOREKEEPER")

                        .requestMatchers("/api/items/**")
                        .hasAnyRole("ADMIN", "STOREKEEPER")

                        .requestMatchers("/api/customers/**")
                        .hasAnyRole("ADMIN", "STOREKEEPER")

                        .requestMatchers("/api/equipments/**")
                        .hasAnyRole("ADMIN", "STOREKEEPER")

                        .requestMatchers("/api/alerts/**")
                        .hasAnyRole("ADMIN", "STOREKEEPER")

                        .requestMatchers(
                                "/api/categories/**",
                                "/api/types/**",
                                "/api/unit-types/**"
                        ).hasAnyRole("ADMIN", "STOREKEEPER")

                        // ========== ✨ API: Inventory ==========
                        .requestMatchers("/api/inventory/reports/**")
                        .hasAnyRole("ADMIN", "STOREKEEPER", "ACCOUNTANT")

                        .requestMatchers("/api/inventory/**")
                        .hasAnyRole("ADMIN", "STOREKEEPER", "ACCOUNTANT")

                        // ========== API: Read-Only (من قبل) ==========
                        .requestMatchers("/api/admin/patients/**")
                        .hasAnyRole("ADMIN", "RECEPTIONIST")

                        .requestMatchers(
                                "/api/admin/doctors/active",
                                "/api/admin/doctors/get-all",
                                "/api/admin/doctors/search",
                                "/api/admin/doctors/get-by-id",
                                "/api/admin/doctors/available-anesthesiologists"
                        ).hasAnyRole("ADMIN", "RECEPTIONIST")

                        .requestMatchers(
                                "/api/admin/specializations/get-all",
                                "/api/admin/specializations/active",
                                "/api/admin/specializations/search"
                        ).hasAnyRole("ADMIN", "RECEPTIONIST")

                        .requestMatchers(
                                "/api/admin/rooms/get-all",
                                "/api/admin/rooms/get-by-id",
                                "/api/admin/rooms/available",
                                "/api/admin/rooms/by-class",
                                "/api/admin/rooms/search",
                                "/api/admin/rooms/available-recovery/**"
                        ).hasAnyRole("ADMIN", "RECEPTIONIST")

                        .requestMatchers(
                                "/api/admin/rooms/update/**",
                                "/api/admin/rooms/mark-preparing/**",
                                "/api/admin/rooms/mark-available/**",
                                "/api/admin/rooms/mark-occupied/**"
                        ).hasAnyRole("ADMIN", "RECEPTIONIST")

                        .requestMatchers(
                                "/api/admin/surgery-types/get-all",
                                "/api/admin/surgery-types/get-by-id",
                                "/api/admin/surgery-types/by-specialization",
                                "/api/admin/surgery-types/anesthesia-types",
                                "/api/admin/surgery-types/surgical-types"
                        ).hasAnyRole("ADMIN", "RECEPTIONIST")

                        // ========== ✨ API: Admin Only (catch-all) ==========
                        .requestMatchers("/api/admin/**").hasRole("ADMIN")

                        // ========== Fallback ==========
                        .anyRequest().authenticated()
                )
                .sessionManagement(session -> session
                        .sessionCreationPolicy(SessionCreationPolicy.ALWAYS)
                )
                .formLogin(form -> form.disable())
                .httpBasic(basic -> basic.disable())

                .exceptionHandling(ex -> ex
                        .authenticationEntryPoint((request, response, authException) -> {
                            if (isHtmlRequest(request)) {
                                response.sendRedirect("/index.html");
                            } else {
                                response.setStatus(HttpServletResponse.SC_UNAUTHORIZED);
                                response.setContentType("application/json;charset=UTF-8");
                                response.getWriter().write(
                                        "{\"error\":\"Unauthorized\",\"message\":\"يجب تسجيل الدخول أولاً\"}"
                                );
                            }
                        })
                        .accessDeniedHandler((request, response, accessDeniedException) -> {
                            if (isHtmlRequest(request)) {
                                response.sendRedirect("/index.html");
                            } else {
                                response.setStatus(HttpServletResponse.SC_FORBIDDEN);
                                response.setContentType("application/json;charset=UTF-8");
                                response.getWriter().write(
                                        "{\"error\":\"Forbidden\",\"message\":\"ليس لديك صلاحية للوصول\"}"
                                );
                            }
                        })
                )

                .logout(logout -> logout
                        .logoutUrl("/api/users/logout")
                        .logoutSuccessUrl("/index.html")
                        .deleteCookies("JSESSIONID")
                        .invalidateHttpSession(true)
                        .clearAuthentication(true)
                        .permitAll()
                );

        return http.build();
    }

    private boolean isHtmlRequest(HttpServletRequest request) {
        String accept = request.getHeader("Accept");
        if (accept != null && accept.contains("text/html")) {
            return true;
        }
        String uri = request.getRequestURI();
        if (uri != null && !uri.startsWith("/api/") && uri.endsWith(".html")) {
            return true;
        }
        String fetchMode = request.getHeader("Sec-Fetch-Mode");
        if ("navigate".equalsIgnoreCase(fetchMode)) {
            return true;
        }
        return false;
    }
}