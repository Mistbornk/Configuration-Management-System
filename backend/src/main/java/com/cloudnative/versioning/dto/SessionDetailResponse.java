package com.cloudnative.versioning.dto;

import com.cloudnative.versioning.ChangeSessionType;

import java.time.LocalDateTime;
import java.util.List;
import java.util.UUID;

public record SessionDetailResponse(
        UUID id,
        ChangeSessionType type,
        String title,
        String notes,
        UUID actorId,
        String actorName,
        UUID crId,
        LocalDateTime createdAt,
        boolean stillApplied,
        UUID supersededBy,
        String resourceKind,
        UUID resourceId,
        Integer versionFrom,
        Integer versionTo,
        List<SessionChangeResponse> changes,
        boolean templateDeleted
) {
}
