package com.cloudnative.project.dto;

import com.cloudnative.configuration.ConfigurationFormat;
import com.cloudnative.configuration.ConfigurationStatus;
import com.cloudnative.configuration.dto.TemplateTypeResponse;
import com.fasterxml.jackson.databind.JsonNode;

import java.util.List;
import java.util.UUID;

public record ProjectConfigSectionResponse(
        UUID templateId,
        String templateName,
        Integer version,
        TemplateTypeResponse templateType,
        ConfigurationFormat format,
        ConfigurationStatus status,
        String rawContent,
        JsonNode parsedContent,
        List<String> keyPaths,
        Integer priority,
        List<OverrideResponse> overrides
) {
}
