package com.cloudnative.configuration.dto;

import com.cloudnative.configuration.TemplateType;

import java.time.LocalDateTime;
import java.util.UUID;

public record TemplateTypeResponse(
        UUID id,
        String code,
        String name,
        String description,
        LocalDateTime createdAt
) {
    public static TemplateTypeResponse from(TemplateType templateType) {
        if (templateType == null) {
            return null;
        }

        return new TemplateTypeResponse(
                templateType.getId(),
                templateType.getCode(),
                templateType.getName(),
                templateType.getDescription(),
                templateType.getCreatedAt()
        );
    }
}
