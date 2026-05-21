package com.cloudnative.changerequest.dto;

import com.cloudnative.changerequest.ChangeRequestStatus;
import com.cloudnative.changerequest.ChangeRequestTargetKind;

import java.time.LocalDateTime;
import java.util.List;
import java.util.UUID;

public record ChangeRequestDetailResponse(
        UUID id,
        ChangeRequestTargetKind targetKind,
        ChangeRequestStatus status,
        String title,
        String reason,
        String action,
        UUID requesterId,
        String requesterName,
        UUID approverId,
        String approverName,
        LocalDateTime createdAt,
        LocalDateTime reviewedAt,
        String targetLabel,
        UUID sessionId,
        List<ChangeRequestDiffResponse> diffs,
        List<CommentResponse> comments
) {
}
