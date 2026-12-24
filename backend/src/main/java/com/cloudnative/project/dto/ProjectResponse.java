package com.cloudnative.project.dto;

import com.cloudnative.configuration.dto.TemplateTypeResponse;

import java.time.LocalDateTime;
import java.util.List;
import java.util.UUID;

public record ProjectResponse(
        UUID id,
        String projectCode,
        String projectName,
        LocalDateTime createdAt,
        List<ProjectTemplateSelectionResponse> templates,
        /** Selections of the default scope, which scopes without their own selections inherit. */
        List<UUID> defaultTemplateIds,
        List<TemplateTypeResponse> missingTemplateTypes,
        List<ProjectScopeResponse> scopes
) {
}
