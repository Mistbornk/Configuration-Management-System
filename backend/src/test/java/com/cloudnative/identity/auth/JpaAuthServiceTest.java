package com.cloudnative.identity.auth;

import com.cloudnative.identity.dto.AdminUserResponse;
import com.cloudnative.identity.dto.AuthProfileResponse;
import com.cloudnative.identity.dto.AuthResponse;
import com.cloudnative.identity.dto.LoginRequest;
import com.cloudnative.identity.dto.RegisterRequest;
import com.cloudnative.identity.dto.RoleSelectionRequest;
import com.cloudnative.identity.dto.UpdateRolesRequest;
import com.cloudnative.identity.role.ProjectRepository;
import com.cloudnative.identity.role.RoleSelectionValidator;
import com.cloudnative.identity.role.ScopeRepository;
import com.cloudnative.identity.role.UserRole;
import com.cloudnative.identity.role.UserRoleAssignment;
import com.cloudnative.identity.role.UserRoleAssignmentRepository;
import com.cloudnative.identity.security.JwtTokenService;
import com.cloudnative.identity.user.UserAccount;
import com.cloudnative.identity.user.UserAccountRepository;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.extension.ExtendWith;
import org.mockito.ArgumentCaptor;
import org.mockito.Mock;
import org.mockito.junit.jupiter.MockitoExtension;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.test.util.ReflectionTestUtils;
import org.springframework.web.server.ResponseStatusException;

import java.time.LocalDateTime;
import java.util.List;
import java.util.Optional;
import java.util.UUID;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.Mockito.verify;
import static org.mockito.Mockito.when;

@ExtendWith(MockitoExtension.class)
class JpaAuthServiceTest {

    private static final UUID USER_ID = UUID.fromString("aaaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaaaa");
    private static final UUID TARGET_USER_ID = UUID.fromString("bbbbbbbb-bbbb-bbbb-bbbb-bbbbbbbbbbbb");

    @Mock
    private UserAccountRepository userAccountRepository;

    @Mock
    private UserRoleAssignmentRepository userRoleAssignmentRepository;

    @Mock
    private RoleSelectionValidator roleSelectionValidator;

    @Mock
    private ProjectRepository projectRepository;

    @Mock
    private ScopeRepository scopeRepository;

    @Mock
    private PasswordEncoder passwordEncoder;

    @Mock
    private JwtTokenService jwtTokenService;

    private JpaAuthService service() {
        return new JpaAuthService(
                userAccountRepository,
                userRoleAssignmentRepository,
                roleSelectionValidator,
                projectRepository,
                scopeRepository,
                passwordEncoder,
                jwtTokenService
        );
    }

    @Test
    void registerRejectsShortPasswordForNonAdminUsers() {
        RegisterRequest request = new RegisterRequest("alice", "short", List.of());

        assertThatThrownBy(() -> service().register(request))
                .isInstanceOf(ResponseStatusException.class)
                .hasMessageContaining("password must be at least 8 characters");
    }

    @Test
    void registerRejectsWeakAdminPassword() {
        assertThatThrownBy(() -> service().register(new RegisterRequest("admin", "admin", List.of())))
                .isInstanceOf(ResponseStatusException.class).hasMessageContaining("password must");
    }

    @Test
    void registerCannotGrantAdminOrWriter() {
        for (var role : List.of(UserRole.admin, UserRole.writer, UserRole.approver)) {
            assertThatThrownBy(() -> service().register(new RegisterRequest("alice", "password123",
                    List.of(new RoleSelectionRequest(role, null, null)))))
                    .isInstanceOf(ResponseStatusException.class).hasMessageContaining("Registration only grants");
        }
    }

    @Test
    void readerCannotChangeOwnRoles() {
        assertThatThrownBy(() -> service().updateCurrentUserRoles(USER_ID,
                new UpdateRolesRequest(List.of(new RoleSelectionRequest(UserRole.admin, null, null)))))
                .isInstanceOf(ResponseStatusException.class).hasMessageContaining("admin role is required");
        org.mockito.Mockito.verifyNoInteractions(userAccountRepository);
    }

    @Test
    void registerDefaultsToReaderRoleWhenSelectionsAreEmpty() {
        RegisterRequest request = new RegisterRequest("  alice  ", "password123", List.of());
        UserAccount savedUser = user(USER_ID, "alice", true, null);

        when(userAccountRepository.existsByUsernameIgnoreCase("alice")).thenReturn(false);
        when(roleSelectionValidator.validateAndResolve(List.of())).thenReturn(List.of());
        when(passwordEncoder.encode("password123")).thenReturn("encoded-password");
        when(userAccountRepository.saveAndFlush(any(UserAccount.class))).thenReturn(savedUser);
        when(userRoleAssignmentRepository.saveAll(any())).thenAnswer(invocation -> invocation.getArgument(0));
        when(jwtTokenService.generateToken(USER_ID, "alice")).thenReturn("token-alice");

        AuthResponse response = service().register(request);

        assertThat(response.user().username()).isEqualTo("alice");
        assertThat(response.roles()).extracting(role -> role.role()).containsExactly(UserRole.reader);

        ArgumentCaptor<UserAccount> userCaptor = ArgumentCaptor.forClass(UserAccount.class);
        verify(userAccountRepository).saveAndFlush(userCaptor.capture());
        assertThat(userCaptor.getValue().getUsername()).isEqualTo("alice");
    }

    @Test
    void loginRejectsInactiveUser() {
        when(userAccountRepository.findByUsernameIgnoreCase("alice"))
                .thenReturn(Optional.of(user(USER_ID, "alice", false, null)));

        assertThatThrownBy(() -> service().login(new LoginRequest("alice", "password123")))
                .isInstanceOf(ResponseStatusException.class)
                .hasMessageContaining("user account is inactive");
    }

    @Test
    void loginRejectsWrongPassword() {
        UserAccount user = user(USER_ID, "alice", true, null);
        when(userAccountRepository.findByUsernameIgnoreCase("alice")).thenReturn(Optional.of(user));
        when(passwordEncoder.matches("wrong-password", "stored-hash")).thenReturn(false);

        assertThatThrownBy(() -> service().login(new LoginRequest("alice", "wrong-password")))
                .isInstanceOf(ResponseStatusException.class)
                .hasMessageContaining("invalid credentials");
    }

    @Test
    void loginUpdatesLastLoginAtAndReturnsToken() {
        UserAccount user = user(USER_ID, "alice", true, null);
        List<UserRoleAssignment> assignments = List.of(new UserRoleAssignment(user, UserRole.writer, null, null));

        when(userAccountRepository.findByUsernameIgnoreCase("alice")).thenReturn(Optional.of(user));
        when(passwordEncoder.matches("password123", "stored-hash")).thenReturn(true);
        when(userRoleAssignmentRepository.findAllByUserId(USER_ID)).thenReturn(assignments);
        when(jwtTokenService.generateToken(USER_ID, "alice")).thenReturn("token-alice");

        AuthResponse response = service().login(new LoginRequest("alice", "password123"));

        assertThat(response.token()).isEqualTo("token-alice");
        assertThat(response.roles()).extracting(role -> role.role()).containsExactly(UserRole.writer);
        assertThat(user.getLastLoginAt()).isNotNull();
    }

    @Test
    void findCurrentUserRejectsUnknownTokenSubject() {
        when(userAccountRepository.findById(USER_ID)).thenReturn(Optional.empty());

        assertThatThrownBy(() -> service().findCurrentUser(USER_ID))
                .isInstanceOf(ResponseStatusException.class)
                .hasMessageContaining("invalid token subject");
    }

    @Test
    void updateCurrentUserRolesReplacesAssignments() {
        when(userRoleAssignmentRepository.existsByUserIdAndRole(USER_ID, UserRole.admin)).thenReturn(true);
        UserAccount user = user(USER_ID, "alice", true, null);
        UpdateRolesRequest request = new UpdateRolesRequest(List.of(
                new RoleSelectionRequest(UserRole.writer, null, null)
        ));
        List<RoleSelectionValidator.ResolvedRoleSelection> resolvedSelections = List.of(
                new RoleSelectionValidator.ResolvedRoleSelection(UserRole.writer, null, null)
        );

        when(userAccountRepository.findById(USER_ID)).thenReturn(Optional.of(user));
        when(roleSelectionValidator.validateAndResolve(request.roleSelections())).thenReturn(resolvedSelections);
        when(userRoleAssignmentRepository.saveAll(any())).thenAnswer(invocation -> invocation.getArgument(0));
        when(userRoleAssignmentRepository.findLockedByRole(UserRole.admin)).thenReturn(List.of(
                new UserRoleAssignment(user, UserRole.admin, null, null),
                new UserRoleAssignment(user(TARGET_USER_ID, "bob", true, null), UserRole.admin, null, null)));

        AuthProfileResponse response = service().updateCurrentUserRoles(USER_ID, request);

        verify(userRoleAssignmentRepository).deleteAllByUserId(USER_ID);
        assertThat(response.roles()).extracting(role -> role.role()).containsExactly(UserRole.writer);
    }

    @Test
    void listAdminUsersRejectsNonAdminRequester() {
        when(userRoleAssignmentRepository.existsByUserIdAndRole(USER_ID, UserRole.admin)).thenReturn(false);

        assertThatThrownBy(() -> service().listAdminUsers(USER_ID))
                .isInstanceOf(ResponseStatusException.class)
                .hasMessageContaining("admin role is required");
    }

    @Test
    void listAdminUsersReturnsSortedUsersAndMappedRoles() {
        UserAccount bob = user(TARGET_USER_ID, "bob", true, null);
        UserAccount alice = user(USER_ID, "alice", true, null);
        List<UserRoleAssignment> assignments = List.of(
                new UserRoleAssignment(alice, UserRole.reader, null, null),
                new UserRoleAssignment(bob, UserRole.admin, null, null)
        );

        when(userRoleAssignmentRepository.existsByUserIdAndRole(USER_ID, UserRole.admin)).thenReturn(true);
        when(userAccountRepository.findAll()).thenReturn(List.of(bob, alice));
        when(userRoleAssignmentRepository.findAllOrderByUserIdAndCreatedAt()).thenReturn(assignments);

        List<AdminUserResponse> users = service().listAdminUsers(USER_ID);

        assertThat(users).extracting(user -> user.user().username()).containsExactly("alice", "bob");
        assertThat(users.get(0).roles()).extracting(role -> role.role()).containsExactly(UserRole.reader);
        assertThat(users.get(1).roles()).extracting(role -> role.role()).containsExactly(UserRole.admin);
    }

    @Test
    void updateUserRolesAsAdminRejectsNonAdminRequester() {
        when(userRoleAssignmentRepository.existsByUserIdAndRole(USER_ID, UserRole.admin)).thenReturn(false);

        assertThatThrownBy(() -> service().updateUserRolesAsAdmin(USER_ID, TARGET_USER_ID, new UpdateRolesRequest(List.of())))
                .isInstanceOf(ResponseStatusException.class)
                .hasMessageContaining("admin role is required");
    }

    @Test
    void updateUserRolesAsAdminRejectsMissingTargetUser() {
        when(userRoleAssignmentRepository.existsByUserIdAndRole(USER_ID, UserRole.admin)).thenReturn(true);
        when(userAccountRepository.findById(TARGET_USER_ID)).thenReturn(Optional.empty());

        assertThatThrownBy(() -> service().updateUserRolesAsAdmin(USER_ID, TARGET_USER_ID, new UpdateRolesRequest(List.of())))
                .isInstanceOf(ResponseStatusException.class)
                .hasMessageContaining("target user not found");
    }

    @Test
    void updateUserRolesAsAdminReplacesAssignmentsForTargetUser() {
        UserAccount targetUser = user(TARGET_USER_ID, "bob", true, null);
        UpdateRolesRequest request = new UpdateRolesRequest(List.of(
                new RoleSelectionRequest(UserRole.approver, null, null)
        ));
        List<RoleSelectionValidator.ResolvedRoleSelection> resolvedSelections = List.of(
                new RoleSelectionValidator.ResolvedRoleSelection(UserRole.approver, null, null)
        );

        when(userRoleAssignmentRepository.existsByUserIdAndRole(USER_ID, UserRole.admin)).thenReturn(true);
        when(userAccountRepository.findById(TARGET_USER_ID)).thenReturn(Optional.of(targetUser));
        when(roleSelectionValidator.validateAndResolve(request.roleSelections())).thenReturn(resolvedSelections);
        when(userRoleAssignmentRepository.saveAll(any())).thenAnswer(invocation -> invocation.getArgument(0));

        AdminUserResponse response = service().updateUserRolesAsAdmin(USER_ID, TARGET_USER_ID, request);

        verify(userRoleAssignmentRepository).deleteAllByUserId(TARGET_USER_ID);
        assertThat(response.user().username()).isEqualTo("bob");
        assertThat(response.roles()).extracting(role -> role.role()).containsExactly(UserRole.approver);
    }

    @Test
    void lastActiveAdminCannotBeDemoted() {
        UserAccount admin = user(USER_ID, "alice", true, null);
        UserAccount inactive = user(TARGET_USER_ID, "bob", false, null);
        UpdateRolesRequest request = new UpdateRolesRequest(List.of(new RoleSelectionRequest(UserRole.writer, null, null)));
        when(userRoleAssignmentRepository.existsByUserIdAndRole(USER_ID, UserRole.admin)).thenReturn(true);
        when(userAccountRepository.findById(USER_ID)).thenReturn(Optional.of(admin));
        when(roleSelectionValidator.validateAndResolve(any())).thenReturn(List.of(
                new RoleSelectionValidator.ResolvedRoleSelection(UserRole.writer, null, null)));
        when(userRoleAssignmentRepository.findLockedByRole(UserRole.admin)).thenReturn(List.of(
                new UserRoleAssignment(admin, UserRole.admin, null, null),
                new UserRoleAssignment(inactive, UserRole.admin, null, null)));

        assertThatThrownBy(() -> service().updateCurrentUserRoles(USER_ID, request))
                .isInstanceOf(ResponseStatusException.class).hasMessageContaining("409");
        assertThatThrownBy(() -> service().updateUserRolesAsAdmin(USER_ID, USER_ID, request))
                .isInstanceOf(ResponseStatusException.class).hasMessageContaining("409");
        verify(userRoleAssignmentRepository, org.mockito.Mockito.never()).deleteAllByUserId(any());
    }

    private UserAccount user(UUID id, String username, boolean active, LocalDateTime lastLoginAt) {
        UserAccount user = new UserAccount(username, "stored-hash");
        ReflectionTestUtils.setField(user, "id", id);
        ReflectionTestUtils.setField(user, "isActive", active);
        ReflectionTestUtils.setField(user, "lastLoginAt", lastLoginAt);
        ReflectionTestUtils.setField(user, "createdAt", LocalDateTime.of(2026, 5, 6, 12, 0));
        return user;
    }
}
