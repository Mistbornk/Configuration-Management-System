package com.cloudnative.project.dto;

import java.util.List;
import java.util.UUID;

public record ProjectScopeConfigResponse(
        UUID projectId,
        String projectCode,
        String projectName,
        ProjectScopeResponse scope,
        List<ProjectConfigSectionResponse> sections
) {
}
