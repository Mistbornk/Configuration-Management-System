package com.cloudnative.project.dto;

import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.Size;

import java.util.List;
import java.util.UUID;

public record ProjectCloneRequest(
        @NotBlank(message = "projectCode is required")
        @Size(max = 100, message = "projectCode must be at most 100 characters")
        String projectCode,

        @NotBlank(message = "projectName is required")
        @Size(max = 255, message = "projectName must be at most 255 characters")
        String projectName,

        @NotNull(message = "sourceScopeId is required")
        UUID sourceScopeId,

        List<UUID> templateSelections
) {
}
