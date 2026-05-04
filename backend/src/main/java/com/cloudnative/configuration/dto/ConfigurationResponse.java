package com.cloudnative.configuration.dto;

import com.cloudnative.configuration.Configuration;
import com.cloudnative.configuration.ConfigurationFormat;
import com.cloudnative.configuration.ConfigurationKind;
import com.cloudnative.configuration.ConfigurationStatus;
import com.fasterxml.jackson.databind.JsonNode;

import java.time.LocalDateTime;
import java.util.UUID;

public record ConfigurationResponse(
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
        LocalDateTime updatedAt
) {
    public static ConfigurationResponse from(Configuration configuration) {
        return new ConfigurationResponse(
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
                configuration.getUpdatedAt()
        );
    }
}
