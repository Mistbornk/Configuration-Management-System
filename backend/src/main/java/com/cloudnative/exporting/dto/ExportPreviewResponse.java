package com.cloudnative.exporting.dto;

import com.cloudnative.exporting.ExportFormat;
import com.cloudnative.project.dto.ProjectScopeResponse;

import java.time.Instant;
import java.util.UUID;

public record ExportPreviewResponse(
        UUID projectId,
        String projectCode,
        String projectName,
        ProjectScopeResponse scope,
        ExportFormat format,
        String filename,
        String content,
        int keyCount,
        int overrideCount,
        boolean secretsMasked,
        Instant generatedAt
) {
}
