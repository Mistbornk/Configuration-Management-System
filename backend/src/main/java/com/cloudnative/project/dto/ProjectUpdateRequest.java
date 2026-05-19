package com.cloudnative.project.dto;

import jakarta.validation.constraints.Size;

public record ProjectUpdateRequest(
        @Size(max = 100, message = "projectCode must be at most 100 characters")
        String projectCode,

        @Size(max = 255, message = "projectName must be at most 255 characters")
        String projectName
) {
}
