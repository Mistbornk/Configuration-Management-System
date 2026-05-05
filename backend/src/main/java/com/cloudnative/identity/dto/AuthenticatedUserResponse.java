package com.cloudnative.identity.dto;

import com.cloudnative.identity.user.UserAccount;

import java.time.LocalDateTime;
import java.util.UUID;

public record AuthenticatedUserResponse(
        UUID id,
        String username,
        boolean isActive,
        LocalDateTime createdAt,
        LocalDateTime lastLoginAt
) {
    public static AuthenticatedUserResponse from(UserAccount userAccount) {
        return new AuthenticatedUserResponse(
                userAccount.getId(),
                userAccount.getUsername(),
                userAccount.isActive(),
                userAccount.getCreatedAt(),
                userAccount.getLastLoginAt()
        );
    }
}
