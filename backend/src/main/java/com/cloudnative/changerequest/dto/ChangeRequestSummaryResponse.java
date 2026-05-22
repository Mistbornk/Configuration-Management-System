package com.cloudnative.changerequest.dto;

import com.cloudnative.changerequest.ChangeRequestStatus;
import com.cloudnative.changerequest.ChangeRequestTargetKind;

import java.time.LocalDateTime;
import java.util.UUID;

public record ChangeRequestSummaryResponse(
        UUID id,
        ChangeRequestTargetKind targetKind,
        ChangeRequestStatus status,
        String title,
        UUID requesterId,
        String requesterName,
        LocalDateTime createdAt,
        String targetLabel,
        int changeCount
) {
}
