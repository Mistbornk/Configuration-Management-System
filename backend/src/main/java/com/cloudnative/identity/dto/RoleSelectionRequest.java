package com.cloudnative.identity.dto;

import com.cloudnative.identity.role.UserRole;
import jakarta.validation.constraints.NotNull;

import java.util.UUID;

public record RoleSelectionRequest(
        @NotNull(message = "role is required")
        UserRole role,

        UUID projectId,

        UUID scopeId
) {
}
