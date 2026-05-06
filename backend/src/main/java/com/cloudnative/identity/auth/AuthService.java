package com.cloudnative.identity.auth;

import com.cloudnative.identity.dto.AuthProfileResponse;
import com.cloudnative.identity.dto.AuthResponse;
import com.cloudnative.identity.dto.AdminUserResponse;
import com.cloudnative.identity.dto.LoginRequest;
import com.cloudnative.identity.dto.RegisterRequest;
import com.cloudnative.identity.dto.RoleOptionsResponse;
import com.cloudnative.identity.dto.UpdateRolesRequest;

import java.util.List;
import java.util.UUID;

public interface AuthService {
    AuthResponse register(RegisterRequest request);

    AuthResponse login(LoginRequest request);

    AuthProfileResponse findCurrentUser(UUID userId);

    AuthProfileResponse updateCurrentUserRoles(UUID userId, UpdateRolesRequest request);

    RoleOptionsResponse roleOptions();

    List<AdminUserResponse> listAdminUsers(UUID requesterId);

    AdminUserResponse updateUserRolesAsAdmin(UUID requesterId, UUID targetUserId, UpdateRolesRequest request);
}
