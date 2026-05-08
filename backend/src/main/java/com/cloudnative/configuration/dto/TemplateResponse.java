package com.cloudnative.configuration.dto;

import com.cloudnative.configuration.Configuration;
import com.cloudnative.configuration.ConfigurationFormat;
import com.cloudnative.configuration.ConfigurationKind;
import com.cloudnative.configuration.ConfigurationStatus;
import com.fasterxml.jackson.databind.JsonNode;

import java.time.LocalDateTime;
import java.util.List;
import java.util.UUID;

public record TemplateResponse(
        UUID id,
        String name,
        ConfigurationFormat format,
        String rawContent,
        JsonNode parsedContent,
        ConfigurationKind kind,
        Integer version,
        ConfigurationStatus status,
        UUID createdBy,
        LocalDateTime createdAt,
        LocalDateTime updatedAt,
        TemplateTypeResponse templateType,
        List<String> keyPaths,
        TemplateKeyConsistencyResponse keyConsistency
) {
    public static TemplateResponse from(
            Configuration configuration,
            List<String> keyPaths,
            TemplateKeyConsistencyResponse keyConsistency
    ) {
        return new TemplateResponse(
                configuration.getId(),
                configuration.getName(),
                configuration.getFormat(),
                configuration.getRawContent(),
                configuration.getParsedContent(),
                configuration.getKind(),
                configuration.getVersion(),
                configuration.getStatus(),
                configuration.getCreatedBy(),
                configuration.getCreatedAt(),
                configuration.getUpdatedAt(),
                TemplateTypeResponse.from(configuration.getTemplateType()),
                keyPaths,
                keyConsistency
        );
    }
}
