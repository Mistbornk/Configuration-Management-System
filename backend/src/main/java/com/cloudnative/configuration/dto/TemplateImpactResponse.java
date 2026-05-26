package com.cloudnative.configuration.dto;

import java.util.UUID;

public record TemplateImpactResponse(
        UUID projectId,
        String projectCode,
        String projectName,
        UUID scopeId,
        UUID siteId,
        String siteCode,
        String siteName,
        UUID environmentId,
        String environmentCode,
        String environmentName,
        Integer priority,
        boolean overridden,
        Integer overrideCount
) {
}
