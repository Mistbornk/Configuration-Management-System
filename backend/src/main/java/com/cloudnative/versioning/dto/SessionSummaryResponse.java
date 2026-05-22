package com.cloudnative.versioning.dto;

import com.cloudnative.versioning.ChangeSessionType;

import java.time.LocalDateTime;
import java.util.List;
import java.util.UUID;

public record SessionSummaryResponse(
        UUID id,
        ChangeSessionType type,
        String title,
        UUID actorId,
        String actorName,
        UUID crId,
        LocalDateTime createdAt,
        int changeCount,
        List<String> scopes,
        boolean templateDeleted
) {
}
