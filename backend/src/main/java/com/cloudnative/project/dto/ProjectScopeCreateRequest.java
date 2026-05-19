package com.cloudnative.project.dto;

import jakarta.validation.constraints.NotNull;

import java.util.UUID;

public record ProjectScopeCreateRequest(
        @NotNull(message = "siteId is required")
        UUID siteId,

        @NotNull(message = "environmentId is required")
        UUID environmentId
) {
}
