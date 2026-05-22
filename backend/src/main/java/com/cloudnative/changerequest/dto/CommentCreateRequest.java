package com.cloudnative.changerequest.dto;

import jakarta.validation.constraints.NotBlank;

public record CommentCreateRequest(
        @NotBlank String body
) {
}
