package com.cloudnative.identity.dto;

import com.cloudnative.identity.role.UserRole;

import java.util.List;

public record RoleOptionsResponse(
        List<UserRole> roles,
        List<RoleOptionProjectResponse> projects,
        List<RoleOptionScopeResponse> scopes
) {
}
