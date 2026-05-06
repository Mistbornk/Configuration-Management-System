package com.cloudnative.identity.dto;

import java.util.List;

public record AuthResponse(
        AuthenticatedUserResponse user,
        List<UserRoleResponse> roles,
        String token
) {
}
