package com.cloudnative.project.dto;

import com.cloudnative.project.ConfigurationOverride;
import com.fasterxml.jackson.databind.JsonNode;

import java.time.LocalDateTime;
import java.util.UUID;

public record OverrideResponse(
        UUID id,
        UUID projectId,
        UUID scopeId,
        UUID templateId,
        String configKey,
        JsonNode value,
        boolean isDeleted,
        UUID createdBy,
        LocalDateTime createdAt
) {
    public static OverrideResponse from(ConfigurationOverride override) {
        return new OverrideResponse(
                override.getId(),
                override.getProjectId(),
                override.getScopeId(),
                override.getTemplateConfigId(),
                override.getConfigKey(),
                override.getValue(),
                override.isDeleted(),
                override.getCreatedBy(),
                override.getCreatedAt()
        );
    }
}
