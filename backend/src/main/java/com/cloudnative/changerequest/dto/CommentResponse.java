package com.cloudnative.changerequest.dto;

import com.cloudnative.changerequest.ChangeRequestCommentType;

import java.time.LocalDateTime;
import java.util.UUID;

public record CommentResponse(
        UUID id,
        ChangeRequestCommentType eventType,
        String body,
        UUID authorId,
        String authorName,
        LocalDateTime createdAt
) {
}
