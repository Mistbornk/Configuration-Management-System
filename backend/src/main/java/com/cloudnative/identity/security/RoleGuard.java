package com.cloudnative.identity.security;

import com.cloudnative.identity.role.UserRole;
import com.cloudnative.identity.role.UserRoleAssignmentRepository;
import org.springframework.stereotype.Component;
import org.springframework.web.server.ResponseStatusException;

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
        if (!hasAnyRole(userId, UserRole.writer, UserRole.admin)) {
            throw new ResponseStatusException(FORBIDDEN, "writer or admin role is required");
        }
        return userId;
    }

    public UUID requireApproverOrAdmin(AuthenticatedUser authenticatedUser) {
        UUID userId = requireAuthenticated(authenticatedUser);
        if (!hasAnyRole(userId, UserRole.approver, UserRole.admin)) {
            throw new ResponseStatusException(FORBIDDEN, "approver or admin role is required");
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
}
