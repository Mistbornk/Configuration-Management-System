package com.cloudnative.project.dto;

import com.fasterxml.jackson.databind.JsonNode;
import jakarta.validation.constraints.NotNull;

public record OverrideUpsertRequest(
        @NotNull JsonNode value,
        String notes
) {
}
