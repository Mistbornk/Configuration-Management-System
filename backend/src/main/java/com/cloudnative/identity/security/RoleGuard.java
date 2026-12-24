package com.cloudnative.identity.security;

import com.cloudnative.identity.role.UserRole;
import com.cloudnative.identity.role.UserRoleAssignmentRepository;
import org.springframework.stereotype.Component;
import org.springframework.web.server.ResponseStatusException;

import java.util.EnumSet;
import java.util.Set;
import java.util.UUID;
import org.springframework.security.core.context.SecurityContextHolder;

import static org.springframework.http.HttpStatus.FORBIDDEN;
import static org.springframework.http.HttpStatus.UNAUTHORIZED;

@Component
public class RoleGuard {
    private static final Set<UserRole> WRITER_OR_ADMIN = EnumSet.of(UserRole.writer, UserRole.admin);
    private static final Set<UserRole> APPROVER_OR_ADMIN = EnumSet.of(UserRole.approver, UserRole.admin);

    private final UserRoleAssignmentRepository userRoleAssignmentRepository;

    public RoleGuard(UserRoleAssignmentRepository userRoleAssignmentRepository) {
        this.userRoleAssignmentRepository = userRoleAssignmentRepository;
    }

    public UUID requireAuthenticated(AuthenticatedUser authenticatedUser) {
        if (authenticatedUser == null) {
            throw new ResponseStatusException(UNAUTHORIZED, "missing authentication");
        }
        return authenticatedUser.userId();
    }

    public UUID requireWriterOrAdmin(AuthenticatedUser authenticatedUser) {
        UUID userId = requireAuthenticated(authenticatedUser);
        if (!hasRoleCovering(userId, null, WRITER_OR_ADMIN)) {
            throw new ResponseStatusException(FORBIDDEN, "writer or admin role is required");
        }
        return userId;
    }

    public UUID requireApproverOrAdmin(AuthenticatedUser authenticatedUser) {
        UUID userId = requireAuthenticated(authenticatedUser);
        if (!hasRoleCovering(userId, null, APPROVER_OR_ADMIN)) {
            throw new ResponseStatusException(FORBIDDEN, "approver or admin role is required");
        }
        return userId;
    }

    public UUID requireWriterOrAdminFor(AuthenticatedUser authenticatedUser, UUID projectId) {
        return requireWriterOrAdminFor(authenticatedUser, projectId, null);
    }

    public UUID requireWriterOrAdminFor(AuthenticatedUser authenticatedUser, UUID projectId, UUID scopeId) {
        UUID userId = requireAuthenticated(authenticatedUser);
        if (!hasRoleCovering(userId, projectId, scopeId, WRITER_OR_ADMIN)) {
            throw new ResponseStatusException(FORBIDDEN, "writer or admin role for this project is required");
        }
        return userId;
    }

    public UUID requireApproverOrAdminFor(AuthenticatedUser authenticatedUser, UUID projectId) {
        return requireApproverOrAdminFor(authenticatedUser, projectId, null);
    }

    public UUID requireApproverOrAdminFor(AuthenticatedUser authenticatedUser, UUID projectId, UUID scopeId) {
        UUID userId = requireAuthenticated(authenticatedUser);
        if (!hasRoleCovering(userId, projectId, scopeId, APPROVER_OR_ADMIN)) {
            throw new ResponseStatusException(FORBIDDEN, "approver or admin role for this project is required");
        }
        return userId;
    }

    // A binding covers a request if its role is accepted AND its scope covers the requested project.
    // Admin role is treated as platform-wide regardless of binding scope.
    // A null `projectId` argument means "global check" — only project_id-null bindings cover it.
    private boolean hasRoleCovering(UUID userId, UUID projectId, Set<UserRole> acceptedRoles) {
        return hasRoleCovering(userId, projectId, null, acceptedRoles);
    }

    private boolean hasRoleCovering(UUID userId, UUID projectId, UUID scopeId, Set<UserRole> acceptedRoles) {
        return userRoleAssignmentRepository.findAllByUserId(userId).stream().anyMatch(assignment -> {
            if (!acceptedRoles.contains(assignment.getRole())) return false;
            if (assignment.getRole() == UserRole.admin) return true;
            UUID bindingProject = assignment.getProjectId();
            return (bindingProject == null || bindingProject.equals(projectId))
                    && (assignment.getScopeId() == null || assignment.getScopeId().equals(scopeId));
        });
    }

    public AuthenticatedUser currentUser() {
        var authentication = SecurityContextHolder.getContext().getAuthentication();
        return authentication != null && authentication.getPrincipal() instanceof AuthenticatedUser user ? user : null;
    }

    public boolean canRead(UUID projectId, UUID scopeId) {
        var user = currentUser();
        return user != null && hasRoleCovering(user.userId(), projectId, scopeId, EnumSet.allOf(UserRole.class));
    }

    public boolean canReadProject(UUID projectId) {
        var user = currentUser();
        return user != null && userRoleAssignmentRepository.findAllByUserId(user.userId()).stream().anyMatch(
                role -> role.getRole() == UserRole.admin || role.getProjectId() == null || projectId.equals(role.getProjectId()));
    }

    public void requireRead(UUID projectId, UUID scopeId) {
        requireAuthenticated(currentUser());
        if (!canRead(projectId, scopeId)) throw new ResponseStatusException(FORBIDDEN, "Access to this scope is required");
    }

    public boolean canReadSecrets() {
        var user = currentUser();
        return user != null && userRoleAssignmentRepository.existsByUserIdAndRole(user.userId(), UserRole.admin);
    }
}
