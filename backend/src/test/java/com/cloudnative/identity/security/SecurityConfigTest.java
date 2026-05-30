package com.cloudnative.identity.security;

import com.cloudnative.configuration.ConfigurationController;
import com.cloudnative.configuration.ConfigurationService;
import com.cloudnative.identity.auth.AuthController;
import com.cloudnative.identity.auth.AuthService;
import com.cloudnative.identity.dto.AuthResponse;
import com.cloudnative.identity.dto.AuthenticatedUserResponse;
import com.cloudnative.identity.user.UserAccountRepository;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.autoconfigure.web.servlet.WebMvcTest;
import org.springframework.context.annotation.Import;
import org.springframework.boot.test.mock.mockito.MockBean;
import org.springframework.test.web.servlet.MockMvc;

import java.time.LocalDateTime;
import java.util.List;
import java.util.UUID;

import static org.assertj.core.api.Assertions.assertThat;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.Mockito.when;
import static org.springframework.http.MediaType.APPLICATION_JSON;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.post;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

@WebMvcTest({AuthController.class, ConfigurationController.class})
@Import(SecurityConfig.class)
class SecurityConfigTest {

    @Autowired
    private MockMvc mockMvc;

    @MockBean
    private AuthService authService;

    @MockBean
    private ConfigurationService configurationService;

    @MockBean
    private JwtTokenService jwtTokenService;

    @MockBean
    private UserAccountRepository userAccountRepository;

    @MockBean
    private RoleGuard roleGuard;

    @Test
    void allowsAnonymousRegisterRequests() throws Exception {
        when(authService.register(any())).thenReturn(new AuthResponse(
                new AuthenticatedUserResponse(
                        UUID.fromString("aaaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaaaa"),
                        "alice",
                        true,
                        LocalDateTime.of(2026, 5, 6, 12, 0),
                        null
                ),
                List.of(),
                "token-alice"
        ));

        mockMvc.perform(post("/api/auth/register")
                        .contentType(APPLICATION_JSON)
                        .content("""
                                {
                                  "username": "alice",
                                  "password": "password123",
                                  "roleSelections": []
                                }
                                """))
                .andExpect(status().isCreated())
                .andExpect(jsonPath("$.token").value("token-alice"));
    }

    @Test
    void allowsAnonymousLoginRequests() throws Exception {
        when(authService.login(any())).thenReturn(new AuthResponse(
                new AuthenticatedUserResponse(
                        UUID.fromString("aaaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaaaa"),
                        "alice",
                        true,
                        LocalDateTime.of(2026, 5, 6, 12, 0),
                        LocalDateTime.of(2026, 5, 6, 12, 5)
                ),
                List.of(),
                "token-alice"
        ));

        mockMvc.perform(post("/api/auth/login")
                        .contentType(APPLICATION_JSON)
                        .content("""
                                {
                                  "username": "alice",
                                  "password": "password123"
                                }
                                """))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.token").value("token-alice"));
    }

    @Test
    void requiresAuthenticationForProtectedAuthEndpoints() throws Exception {
        mockMvc.perform(get("/api/auth/me"))
                .andExpect(status().isUnauthorized());

        mockMvc.perform(get("/api/auth/role-options"))
                .andExpect(status().isUnauthorized());
    }

    @Test
    void requiresAuthenticationForConfigurationEndpoints() throws Exception {
        when(configurationService.findAll()).thenReturn(List.of());

        mockMvc.perform(get("/api/configurations"))
                .andExpect(status().isUnauthorized());
    }

    @Test
    void allowsAnonymousActuatorEndpointsThroughSecurityFilter() throws Exception {
        mockMvc.perform(get("/actuator/health"))
                .andExpect(result -> assertThat(result.getResponse().getStatus()).isNotEqualTo(401));

        mockMvc.perform(get("/actuator/health/readiness"))
                .andExpect(result -> assertThat(result.getResponse().getStatus()).isNotEqualTo(401));

        mockMvc.perform(get("/actuator/prometheus"))
                .andExpect(result -> assertThat(result.getResponse().getStatus()).isNotEqualTo(401));
    }
}
