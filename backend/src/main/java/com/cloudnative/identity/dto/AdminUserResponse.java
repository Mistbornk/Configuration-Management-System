package com.cloudnative.identity.dto;

import java.util.List;

public record AdminUserResponse(
        AuthenticatedUserResponse user,
        List<UserRoleResponse> roles
) {
}
