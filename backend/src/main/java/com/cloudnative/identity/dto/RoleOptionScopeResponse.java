package com.cloudnative.identity.dto;

import com.cloudnative.identity.role.Scope;

import java.util.UUID;

public record RoleOptionScopeResponse(
        UUID id,
        UUID projectId
) {
    public static RoleOptionScopeResponse from(Scope scope) {
        return new RoleOptionScopeResponse(scope.getId(), scope.getProjectId());
    }
}
