package com.cloudnative.identity.auth;

import com.cloudnative.identity.dto.AuthProfileResponse;
import com.cloudnative.identity.dto.AuthResponse;
import com.cloudnative.identity.dto.AdminUserResponse;
import com.cloudnative.identity.dto.LoginRequest;
import com.cloudnative.identity.dto.RegisterRequest;
import com.cloudnative.identity.dto.RoleOptionsResponse;
import com.cloudnative.identity.dto.UpdateRolesRequest;
import com.cloudnative.identity.security.AuthenticatedUser;
import jakarta.validation.Valid;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.PutMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;
import org.springframework.web.server.ResponseStatusException;

import java.util.List;
import java.util.UUID;

import static org.springframework.http.HttpStatus.UNAUTHORIZED;

@RestController
@RequestMapping("/api/auth")
public class AuthController {
    private final AuthService authService;

    public AuthController(AuthService authService) {
        this.authService = authService;
    }

    @PostMapping("/register")
    public ResponseEntity<AuthResponse> register(@Valid @RequestBody RegisterRequest request) {
        AuthResponse response = authService.register(request);
        return ResponseEntity.status(HttpStatus.CREATED).body(response);
    }

    @PostMapping("/login")
    public AuthResponse login(@Valid @RequestBody LoginRequest request) {
        return authService.login(request);
    }

    @GetMapping("/me")
    public AuthProfileResponse me(@AuthenticationPrincipal AuthenticatedUser authenticatedUser) {
        if (authenticatedUser == null) {
            throw new ResponseStatusException(UNAUTHORIZED, "missing authentication");
        }

        return authService.findCurrentUser(authenticatedUser.userId());
    }

    @PutMapping("/me/roles")
    public AuthProfileResponse updateMyRoles(
            @AuthenticationPrincipal AuthenticatedUser authenticatedUser,
            @Valid @RequestBody UpdateRolesRequest request
    ) {
        if (authenticatedUser == null) {
            throw new ResponseStatusException(UNAUTHORIZED, "missing authentication");
        }

        return authService.updateCurrentUserRoles(authenticatedUser.userId(), request);
    }

    @GetMapping("/role-options")
    public RoleOptionsResponse roleOptions(@AuthenticationPrincipal AuthenticatedUser authenticatedUser) {
        if (authenticatedUser == null) {
            throw new ResponseStatusException(UNAUTHORIZED, "missing authentication");
        }

        var profile = authService.findCurrentUser(authenticatedUser.userId());
        boolean admin = profile.roles().stream().anyMatch(role -> role.role() == com.cloudnative.identity.role.UserRole.admin);
        return admin ? authService.roleOptions() : new RoleOptionsResponse(List.of(), List.of(), List.of());
    }

    @GetMapping("/admin/users")
    public List<AdminUserResponse> listAdminUsers(@AuthenticationPrincipal AuthenticatedUser authenticatedUser) {
        if (authenticatedUser == null) {
            throw new ResponseStatusException(UNAUTHORIZED, "missing authentication");
        }

        return authService.listAdminUsers(authenticatedUser.userId());
    }

    @PutMapping("/admin/users/{userId}/roles")
    public AdminUserResponse updateUserRolesAsAdmin(
            @AuthenticationPrincipal AuthenticatedUser authenticatedUser,
            @PathVariable UUID userId,
            @Valid @RequestBody UpdateRolesRequest request
    ) {
        if (authenticatedUser == null) {
            throw new ResponseStatusException(UNAUTHORIZED, "missing authentication");
        }

        return authService.updateUserRolesAsAdmin(authenticatedUser.userId(), userId, request);
    }
}
