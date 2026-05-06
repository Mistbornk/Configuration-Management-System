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
        List<TemplateTypeResponse> missingTemplateTypes,
        List<ProjectScopeResponse> scopes
) {
}
