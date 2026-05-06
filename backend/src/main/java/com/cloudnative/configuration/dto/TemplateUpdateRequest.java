package com.cloudnative.configuration.dto;

import com.cloudnative.configuration.ConfigurationFormat;
import com.cloudnative.configuration.ConfigurationStatus;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.Size;

import java.util.UUID;

public record TemplateUpdateRequest(
        @NotBlank(message = "name is required")
        @Size(max = 255, message = "name must be at most 255 characters")
        String name,

        @NotNull(message = "format is required")
        ConfigurationFormat format,

        @NotBlank(message = "rawContent is required")
        String rawContent,

        @NotNull(message = "templateTypeId is required")
        UUID templateTypeId,

        @NotNull(message = "status is required")
        ConfigurationStatus status
) {
}
