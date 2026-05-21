package com.cloudnative.changerequest.dto;

public record ChangeRequestDiffResponse(
        String key,
        String before,
        String after,
        boolean beforeDeleted,
        boolean afterDeleted
) {
}
