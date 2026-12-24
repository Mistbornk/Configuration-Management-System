package com.cloudnative.identity.auth;

import com.cloudnative.identity.dto.AuthProfileResponse;
import com.cloudnative.identity.dto.AuthResponse;
import com.cloudnative.identity.dto.AuthenticatedUserResponse;
import com.cloudnative.identity.dto.AdminUserResponse;
import com.cloudnative.identity.dto.LoginRequest;
import com.cloudnative.identity.dto.RegisterRequest;
import com.cloudnative.identity.dto.RoleOptionProjectResponse;
import com.cloudnative.identity.dto.RoleOptionScopeResponse;
import com.cloudnative.identity.dto.RoleOptionsResponse;
import com.cloudnative.identity.dto.UpdateRolesRequest;
import com.cloudnative.identity.dto.UserRoleResponse;
import com.cloudnative.identity.role.ProjectRepository;
import com.cloudnative.identity.role.RoleSelectionValidator;
import com.cloudnative.identity.role.ScopeRepository;
import com.cloudnative.identity.role.UserRole;
import com.cloudnative.identity.role.UserRoleAssignment;
import com.cloudnative.identity.role.UserRoleAssignmentRepository;
import com.cloudnative.identity.security.JwtTokenService;
import com.cloudnative.identity.user.UserAccount;
import com.cloudnative.identity.user.UserAccountRepository;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.server.ResponseStatusException;

import java.time.LocalDateTime;
import java.util.HashMap;
import java.util.List;
import java.util.Map;
import java.util.UUID;

import static org.springframework.http.HttpStatus.BAD_REQUEST;
import static org.springframework.http.HttpStatus.CONFLICT;
import static org.springframework.http.HttpStatus.FORBIDDEN;
import static org.springframework.http.HttpStatus.NOT_FOUND;
import static org.springframework.http.HttpStatus.UNAUTHORIZED;

@Service
public class JpaAuthService implements AuthService {
    private final UserAccountRepository userAccountRepository;
    private final UserRoleAssignmentRepository userRoleAssignmentRepository;
    private final RoleSelectionValidator roleSelectionValidator;
    private final ProjectRepository projectRepository;
    private final ScopeRepository scopeRepository;
    private final PasswordEncoder passwordEncoder;
    private final JwtTokenService jwtTokenService;

    public JpaAuthService(
            UserAccountRepository userAccountRepository,
            UserRoleAssignmentRepository userRoleAssignmentRepository,
            RoleSelectionValidator roleSelectionValidator,
            ProjectRepository projectRepository,
            ScopeRepository scopeRepository,
            PasswordEncoder passwordEncoder,
            JwtTokenService jwtTokenService
    ) {
        this.userAccountRepository = userAccountRepository;
        this.userRoleAssignmentRepository = userRoleAssignmentRepository;
        this.roleSelectionValidator = roleSelectionValidator;
        this.projectRepository = projectRepository;
        this.scopeRepository = scopeRepository;
        this.passwordEncoder = passwordEncoder;
        this.jwtTokenService = jwtTokenService;
    }

    @Override
    @Transactional
    public AuthResponse register(RegisterRequest request) {
        if (request.roleSelections() != null && request.roleSelections().stream().anyMatch(
                role -> role.role() != UserRole.reader || role.projectId() != null || role.scopeId() != null)) {
            throw new ResponseStatusException(FORBIDDEN, "Registration only grants the reader role; ask an administrator for access");
        }
        String normalizedUsername = request.username().trim();
        ensurePasswordPolicy(normalizedUsername, request.password());

        if (userAccountRepository.existsByUsernameIgnoreCase(normalizedUsername)) {
            throw new ResponseStatusException(CONFLICT, "username already exists");
        }

        List<RoleSelectionValidator.ResolvedRoleSelection> resolvedSelections = ensureDefaultRoleSelections(
                roleSelectionValidator.validateAndResolve(request.roleSelections())
        );

        UserAccount userAccount = new UserAccount(
                normalizedUsername,
                passwordEncoder.encode(request.password())
        );

        UserAccount savedUser = userAccountRepository.saveAndFlush(userAccount);

        List<UserRoleAssignment> assignments = resolvedSelections.stream()
                .map(selection -> toAssignment(savedUser, selection))
                .toList();

        List<UserRoleAssignment> savedAssignments = userRoleAssignmentRepository.saveAll(assignments);

        String token = jwtTokenService.generateToken(savedUser.getId(), savedUser.getUsername());
        return toAuthResponse(savedUser, savedAssignments, token);
    }

    @Override
    @Transactional
    public AuthResponse login(LoginRequest request) {
        UserAccount userAccount = userAccountRepository.findByUsernameIgnoreCase(request.username().trim())
                .orElseThrow(() -> new ResponseStatusException(UNAUTHORIZED, "invalid credentials"));

        if (!userAccount.isActive()) {
            throw new ResponseStatusException(UNAUTHORIZED, "user account is inactive");
        }

        if (userAccount.getPasswordHash() == null || !passwordEncoder.matches(request.password(), userAccount.getPasswordHash())) {
            throw new ResponseStatusException(UNAUTHORIZED, "invalid credentials");
        }

        userAccount.updateLastLoginAt(LocalDateTime.now());

        List<UserRoleAssignment> assignments = userRoleAssignmentRepository.findAllByUserId(userAccount.getId());
        String token = jwtTokenService.generateToken(userAccount.getId(), userAccount.getUsername());

        return toAuthResponse(userAccount, assignments, token);
    }

    @Override
    @Transactional(readOnly = true)
    public AuthProfileResponse findCurrentUser(UUID userId) {
        UserAccount userAccount = userAccountRepository.findById(userId)
                .orElseThrow(() -> new ResponseStatusException(UNAUTHORIZED, "invalid token subject"));

        List<UserRoleAssignment> assignments = userRoleAssignmentRepository.findAllByUserId(userId);

        return new AuthProfileResponse(
                AuthenticatedUserResponse.from(userAccount),
                assignments.stream().map(UserRoleResponse::from).toList()
        );
    }

    @Override
    @Transactional
    public AuthProfileResponse updateCurrentUserRoles(UUID userId, UpdateRolesRequest request) {
        ensureAdmin(userId);
        UserAccount userAccount = userAccountRepository.findById(userId)
                .orElseThrow(() -> new ResponseStatusException(UNAUTHORIZED, "invalid token subject"));

        List<RoleSelectionValidator.ResolvedRoleSelection> resolvedSelections = ensureDefaultRoleSelections(
                roleSelectionValidator.validateAndResolve(request.roleSelections())
        );

        ensureAdminRemains(userId, resolvedSelections);
        userRoleAssignmentRepository.deleteAllByUserId(userId);

        List<UserRoleAssignment> savedAssignments = userRoleAssignmentRepository.saveAll(
                resolvedSelections.stream()
                        .map(selection -> toAssignment(userAccount, selection))
                        .toList()
        );

        return new AuthProfileResponse(
                AuthenticatedUserResponse.from(userAccount),
                savedAssignments.stream().map(UserRoleResponse::from).toList()
        );
    }

    @Override
    @Transactional(readOnly = true)
    public RoleOptionsResponse roleOptions() {
        return new RoleOptionsResponse(
                List.of(UserRole.values()),
                projectRepository.findAllByOrderByProjectNameAsc().stream()
                        .map(RoleOptionProjectResponse::from)
                        .toList(),
                scopeRepository.findAllByOrderByProjectIdAscIdAsc().stream()
                        .map(RoleOptionScopeResponse::from)
                        .toList()
        );
    }

    @Override
    @Transactional(readOnly = true)
    public List<AdminUserResponse> listAdminUsers(UUID requesterId) {
        ensureAdmin(requesterId);

        List<UserAccount> users = userAccountRepository.findAll().stream()
                .sorted((left, right) -> left.getUsername().compareToIgnoreCase(right.getUsername()))
                .toList();

        Map<UUID, List<UserRoleResponse>> rolesByUser = new HashMap<>();
        for (UserRoleAssignment assignment : userRoleAssignmentRepository.findAllOrderByUserIdAndCreatedAt()) {
            rolesByUser.computeIfAbsent(assignment.getUser().getId(), ignored -> new java.util.ArrayList<>())
                    .add(UserRoleResponse.from(assignment));
        }

        return users.stream()
                .map(userAccount -> new AdminUserResponse(
                        AuthenticatedUserResponse.from(userAccount),
                        rolesByUser.getOrDefault(userAccount.getId(), List.of())
                ))
                .toList();
    }

    @Override
    @Transactional
    public AdminUserResponse updateUserRolesAsAdmin(UUID requesterId, UUID targetUserId, UpdateRolesRequest request) {
        ensureAdmin(requesterId);

        UserAccount targetUser = userAccountRepository.findById(targetUserId)
                .orElseThrow(() -> new ResponseStatusException(NOT_FOUND, "target user not found"));

        List<RoleSelectionValidator.ResolvedRoleSelection> resolvedSelections = ensureDefaultRoleSelections(
                roleSelectionValidator.validateAndResolve(request.roleSelections())
        );

        ensureAdminRemains(targetUserId, resolvedSelections);
        userRoleAssignmentRepository.deleteAllByUserId(targetUserId);

        List<UserRoleAssignment> savedAssignments = userRoleAssignmentRepository.saveAll(
                resolvedSelections.stream()
                        .map(selection -> toAssignment(targetUser, selection))
                        .toList()
        );

        return new AdminUserResponse(
                AuthenticatedUserResponse.from(targetUser),
                savedAssignments.stream().map(UserRoleResponse::from).toList()
        );
    }

    private List<RoleSelectionValidator.ResolvedRoleSelection> ensureDefaultRoleSelections(
            List<RoleSelectionValidator.ResolvedRoleSelection> selections
    ) {
        if (!selections.isEmpty()) {
            return selections;
        }

        return List.of(new RoleSelectionValidator.ResolvedRoleSelection(UserRole.reader, null, null));
    }

    private UserRoleAssignment toAssignment(
            UserAccount userAccount,
            RoleSelectionValidator.ResolvedRoleSelection selection
    ) {
        return new UserRoleAssignment(
                userAccount,
                selection.role(),
                selection.projectId(),
                selection.scopeId()
        );
    }

    private AuthResponse toAuthResponse(UserAccount userAccount, List<UserRoleAssignment> assignments, String token) {
        return new AuthResponse(
                AuthenticatedUserResponse.from(userAccount),
                assignments.stream().map(UserRoleResponse::from).toList(),
                token
        );
    }

    private void ensureAdmin(UUID userId) {
        boolean isAdmin = userRoleAssignmentRepository.existsByUserIdAndRole(userId, UserRole.admin);
        if (!isAdmin) {
            throw new ResponseStatusException(FORBIDDEN, "admin role is required");
        }
    }

    private void ensureAdminRemains(UUID userId, List<RoleSelectionValidator.ResolvedRoleSelection> selections) {
        if (selections.stream().anyMatch(selection -> selection.role() == UserRole.admin)) {
            return;
        }
        if (!userRoleAssignmentRepository.existsByUserIdAndRole(userId, UserRole.admin)) {
            return;
        }
        boolean anotherAdmin = userRoleAssignmentRepository.findLockedByRole(UserRole.admin).stream()
                .map(UserRoleAssignment::getUser)
                .anyMatch(user -> user.isActive() && !user.getId().equals(userId));
        if (!anotherAdmin) {
            throw new ResponseStatusException(CONFLICT, "At least one active administrator must remain");
        }
    }

    private void ensurePasswordPolicy(String username, String password) {
        if (password == null || password.length() < 8) {
            throw new ResponseStatusException(BAD_REQUEST, "password must be at least 8 characters");
        }
    }

}
