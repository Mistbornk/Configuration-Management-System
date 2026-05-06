package com.cloudnative.identity.dto;

import com.cloudnative.identity.role.UserRole;
import com.cloudnative.identity.role.UserRoleAssignment;

import java.util.UUID;

public record UserRoleResponse(
        UserRole role,
        UUID projectId,
        UUID scopeId
) {
    public static UserRoleResponse from(UserRoleAssignment assignment) {
        return new UserRoleResponse(
                assignment.getRole(),
                assignment.getProjectId(),
                assignment.getScopeId()
        );
    }
}
