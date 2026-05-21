package com.cloudnative.identity.security;

import com.cloudnative.identity.role.UserRole;
import com.cloudnative.identity.role.UserRoleAssignmentRepository;
import org.springframework.stereotype.Component;
import org.springframework.web.server.ResponseStatusException;

import java.util.EnumSet;
import java.util.List;
import java.util.Set;
import java.util.UUID;

import static org.springframework.http.HttpStatus.FORBIDDEN;
import static org.springframework.http.HttpStatus.UNAUTHORIZED;

@Component
public class RoleGuard {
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
        if (!hasGlobalRole(userId, UserRole.writer, UserRole.admin)) {
            throw new ResponseStatusException(FORBIDDEN, "writer or admin role is required");
        }
        return userId;
    }

    public UUID requireApproverOrAdmin(AuthenticatedUser authenticatedUser) {
        UUID userId = requireAuthenticated(authenticatedUser);
        if (!hasGlobalRole(userId, UserRole.approver, UserRole.admin)) {
            throw new ResponseStatusException(FORBIDDEN, "approver or admin role is required");
        }
        return userId;
    }

    public UUID requireWriterOrAdminFor(AuthenticatedUser authenticatedUser, UUID projectId) {
        UUID userId = requireAuthenticated(authenticatedUser);
        if (!hasRoleCoveringProject(userId, projectId, UserRole.writer, UserRole.admin)) {
            throw new ResponseStatusException(FORBIDDEN, "writer or admin role for this project is required");
        }
        return userId;
    }

    public UUID requireApproverOrAdminFor(AuthenticatedUser authenticatedUser, UUID projectId) {
        UUID userId = requireAuthenticated(authenticatedUser);
        if (!hasRoleCoveringProject(userId, projectId, UserRole.approver, UserRole.admin)) {
            throw new ResponseStatusException(FORBIDDEN, "approver or admin role for this project is required");
        }
        return userId;
    }

    public boolean hasAnyRole(UUID userId, UserRole... roles) {
        for (UserRole role : roles) {
            if (userRoleAssignmentRepository.existsByUserIdAndRole(userId, role)) {
                return true;
            }
        }
        return false;
    }

    private boolean hasGlobalRole(UUID userId, UserRole... acceptedRoles) {
        Set<UserRole> accepted = EnumSet.copyOf(List.of(acceptedRoles));
        return userRoleAssignmentRepository.findAllByUserId(userId).stream().anyMatch(assignment -> {
            if (!accepted.contains(assignment.getRole())) return false;
            // admin is platform-level regardless of how the binding was stored
            if (assignment.getRole() == UserRole.admin) return true;
            return assignment.getProjectId() == null;
        });
    }

    private boolean hasRoleCoveringProject(UUID userId, UUID projectId, UserRole... acceptedRoles) {
        Set<UserRole> accepted = EnumSet.copyOf(List.of(acceptedRoles));
        return userRoleAssignmentRepository.findAllByUserId(userId).stream().anyMatch(assignment -> {
            if (!accepted.contains(assignment.getRole())) return false;
            if (assignment.getRole() == UserRole.admin) return true;
            UUID bindingProject = assignment.getProjectId();
            // global binding covers any project; project binding must match
            return bindingProject == null || bindingProject.equals(projectId);
        });
    }
}
