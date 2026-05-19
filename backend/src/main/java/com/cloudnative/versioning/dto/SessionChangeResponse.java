package com.cloudnative.versioning.dto;

import com.fasterxml.jackson.databind.JsonNode;

import java.util.UUID;

public record SessionChangeResponse(
        String key,
        String project,
        String site,
        String env,
        JsonNode before,
        JsonNode after,
        boolean beforeDeleted,
        boolean afterDeleted,
        boolean stillApplied,
        UUID supersededBy
) {
}
