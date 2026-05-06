package com.cloudnative.project.dto;

import com.cloudnative.configuration.dto.TemplateTypeResponse;

import java.util.UUID;

public record ProjectTemplateSelectionResponse(
        UUID templateId,
        String templateName,
        TemplateTypeResponse templateType,
        Integer priority
) {
}
