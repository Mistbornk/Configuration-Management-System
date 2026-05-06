package com.cloudnative.identity.dto;

import java.util.List;

public record AuthProfileResponse(
        AuthenticatedUserResponse user,
        List<UserRoleResponse> roles
) {
}
