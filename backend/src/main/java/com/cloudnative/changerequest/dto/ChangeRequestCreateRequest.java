package com.cloudnative.changerequest.dto;

import com.cloudnative.changerequest.ChangeRequestTargetKind;
import com.cloudnative.configuration.ConfigurationFormat;
import com.cloudnative.configuration.ConfigurationStatus;
import com.cloudnative.versioning.RestoreTarget;
import com.fasterxml.jackson.databind.JsonNode;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.NotNull;

import java.util.List;
import java.util.UUID;

public record ChangeRequestCreateRequest(
        @NotNull ChangeRequestTargetKind targetKind,
        UUID projectId,
        UUID scopeId,
        UUID configurationId,
        @NotBlank String title,
        String reason,
        String action,
        TemplatePayload templatePayload,
        List<OverrideItem> items,
        Integer baseVersion,
        /** For restore: the change session and which side of it to return to. */
        UUID sourceSessionId,
        RestoreTarget restoreTarget,
        /** For selection: the proposed templates, and the ones the proposal was based on. */
        List<@NotNull UUID> templateSelections,
        List<@NotNull UUID> baseTemplateSelections
) {
    public ChangeRequestCreateRequest(ChangeRequestTargetKind targetKind, UUID projectId, UUID scopeId,
                                     UUID configurationId, String title, String reason, String action,
                                     TemplatePayload templatePayload, List<OverrideItem> items, Integer baseVersion) {
        this(targetKind, projectId, scopeId, configurationId, title, reason, action, templatePayload, items,
                baseVersion, null, null, null, null);
    }

    public ChangeRequestCreateRequest(ChangeRequestTargetKind targetKind, UUID projectId, UUID scopeId,
                                     UUID configurationId, String title, String reason, String action,
                                     TemplatePayload templatePayload, List<OverrideItem> items) {
        this(targetKind, projectId, scopeId, configurationId, title, reason, action, templatePayload, items, null);
    }
    public record TemplatePayload(
            String name,
            ConfigurationFormat format,
            String rawContent,
            UUID templateTypeId,
            ConfigurationStatus status
    ) {
    }

    public record OverrideItem(
            UUID templateId,
            String configKey,
            JsonNode value,
            boolean deleted
    ) {
    }
}
