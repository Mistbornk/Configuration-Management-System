package com.cloudnative.project.dto;

import java.util.List;
import java.util.UUID;

public record ProjectTemplateSelectionRequest(
        List<UUID> templateSelections
) {
}
