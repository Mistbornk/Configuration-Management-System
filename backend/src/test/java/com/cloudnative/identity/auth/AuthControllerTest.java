package com.cloudnative.identity.auth;

import com.cloudnative.identity.dto.AdminUserResponse;
import com.cloudnative.identity.dto.AuthProfileResponse;
import com.cloudnative.identity.dto.AuthResponse;
import com.cloudnative.identity.dto.AuthenticatedUserResponse;
import com.cloudnative.identity.dto.LoginRequest;
import com.cloudnative.identity.dto.RegisterRequest;
import com.cloudnative.identity.dto.RoleOptionsResponse;
import com.cloudnative.identity.dto.UpdateRolesRequest;
import com.cloudnative.identity.dto.UserRoleResponse;
import com.cloudnative.identity.role.UserRole;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.autoconfigure.web.servlet.AutoConfigureMockMvc;
import org.springframework.boot.test.autoconfigure.web.servlet.WebMvcTest;
import org.springframework.boot.test.context.TestConfiguration;
import org.springframework.context.annotation.Bean;
import org.springframework.context.annotation.Import;
import org.springframework.test.web.servlet.MockMvc;

import java.time.LocalDateTime;
import java.util.List;
import java.util.UUID;

import static org.springframework.http.MediaType.APPLICATION_JSON;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.post;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.put;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

@WebMvcTest(AuthController.class)
@Import(AuthControllerTest.TestConfig.class)
@AutoConfigureMockMvc(addFilters = false)
class AuthControllerTest {

    private static final UUID USER_ID = UUID.fromString("aaaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaaaa");
    private static final UUID TARGET_USER_ID = UUID.fromString("bbbbbbbb-bbbb-bbbb-bbbb-bbbbbbbbbbbb");

    @Autowired
    private MockMvc mockMvc;

    @Test
    void registersUser() throws Exception {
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
                .andExpect(jsonPath("$.user.username").value("alice"))
                .andExpect(jsonPath("$.roles[0].role").value("reader"))
                .andExpect(jsonPath("$.token").value("token-alice"));
    }

    @Test
    void rejectsInvalidRegisterRequest() throws Exception {
        mockMvc.perform(post("/api/auth/register")
                        .contentType(APPLICATION_JSON)
                        .content("""
                                {
                                  "username": "",
                                  "password": ""
                                }
                                """))
                .andExpect(status().isBadRequest());
    }

    @Test
    void logsInUser() throws Exception {
        mockMvc.perform(post("/api/auth/login")
                        .contentType(APPLICATION_JSON)
                        .content("""
                                {
                                  "username": "alice",
                                  "password": "password123"
                                }
                                """))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.user.username").value("alice"))
                .andExpect(jsonPath("$.token").value("token-alice"));
    }

    @Test
    void rejectsInvalidLoginRequest() throws Exception {
        mockMvc.perform(post("/api/auth/login")
                        .contentType(APPLICATION_JSON)
                        .content("""
                                {
                                  "username": "",
                                  "password": ""
                                }
                                """))
                .andExpect(status().isBadRequest());
    }

    @Test
    void returnsUnauthorizedForMeWithoutPrincipal() throws Exception {
        mockMvc.perform(get("/api/auth/me"))
                .andExpect(status().isUnauthorized());
    }

    @Test
    void returnsUnauthorizedForRoleUpdateWithoutPrincipal() throws Exception {
        mockMvc.perform(put("/api/auth/me/roles")
                        .contentType(APPLICATION_JSON)
                        .content("""
                                {
                                  "roleSelections": []
                                }
                                """))
                .andExpect(status().isUnauthorized());
    }

    @Test
    void returnsUnauthorizedForRoleOptionsWithoutPrincipal() throws Exception {
        mockMvc.perform(get("/api/auth/role-options"))
                .andExpect(status().isUnauthorized());
    }

    @Test
    void returnsUnauthorizedForAdminUserListWithoutPrincipal() throws Exception {
        mockMvc.perform(get("/api/auth/admin/users"))
                .andExpect(status().isUnauthorized());
    }

    @Test
    void returnsUnauthorizedForAdminRoleUpdateWithoutPrincipal() throws Exception {
        mockMvc.perform(put("/api/auth/admin/users/{userId}/roles", TARGET_USER_ID)
                        .contentType(APPLICATION_JSON)
                        .content("""
                                {
                                  "roleSelections": []
                                }
                                """))
                .andExpect(status().isUnauthorized());
    }

    @TestConfiguration
    static class TestConfig {
        @Bean
        AuthService authService() {
            return new StubAuthService();
        }
    }

    static class StubAuthService implements AuthService {
        @Override
        public AuthResponse register(RegisterRequest request) {
            return authResponse(request.username().trim());
        }

        @Override
        public AuthResponse login(LoginRequest request) {
            return authResponse(request.username().trim());
        }

        @Override
        public AuthProfileResponse findCurrentUser(UUID userId) {
            return new AuthProfileResponse(sampleUser("alice"), sampleRoles());
        }

        @Override
        public AuthProfileResponse updateCurrentUserRoles(UUID userId, UpdateRolesRequest request) {
            return new AuthProfileResponse(sampleUser("alice"), sampleRoles());
        }

        @Override
        public RoleOptionsResponse roleOptions() {
            return new RoleOptionsResponse(List.of(UserRole.values()), List.of(), List.of());
        }

        @Override
        public List<AdminUserResponse> listAdminUsers(UUID requesterId) {
            return List.of(new AdminUserResponse(sampleUser("alice"), sampleRoles()));
        }

        @Override
        public AdminUserResponse updateUserRolesAsAdmin(UUID requesterId, UUID targetUserId, UpdateRolesRequest request) {
            return new AdminUserResponse(sampleUser("bob"), sampleRoles());
        }

        private AuthResponse authResponse(String username) {
            return new AuthResponse(
                    sampleUser(username),
                    sampleRoles(),
                    "token-" + username
            );
        }

        private AuthenticatedUserResponse sampleUser(String username) {
            return new AuthenticatedUserResponse(
                    USER_ID,
                    username,
                    true,
                    LocalDateTime.of(2026, 5, 6, 10, 0),
                    LocalDateTime.of(2026, 5, 6, 10, 5)
            );
        }

        private List<UserRoleResponse> sampleRoles() {
            return List.of(new UserRoleResponse(UserRole.reader, null, null));
        }
    }
}
