package com.cloudnative.exporting.dto;

import com.cloudnative.exporting.ExportFormat;
import jakarta.validation.constraints.NotNull;

import java.util.UUID;

public record ExportRequest(
        @NotNull UUID projectId,
        @NotNull UUID scopeId,
        ExportFormat format
) {
}
