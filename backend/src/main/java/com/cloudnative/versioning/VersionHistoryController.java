package com.cloudnative.versioning;

import com.cloudnative.identity.security.AuthenticatedUser;
import com.cloudnative.identity.security.RoleGuard;
import com.cloudnative.versioning.dto.RollbackRequest;
import com.cloudnative.versioning.dto.RollbackResponse;
import com.cloudnative.versioning.dto.RestoreRequest;
import com.cloudnative.versioning.dto.RestoreResponse;
import com.cloudnative.versioning.dto.SessionDetailResponse;
import com.cloudnative.versioning.dto.SessionSummaryResponse;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;

import java.util.List;
import java.util.UUID;

@RestController
@RequestMapping("/api/versions")
public class VersionHistoryController {
    private final VersionHistoryService versionHistoryService;
    private final RoleGuard roleGuard;

    public VersionHistoryController(VersionHistoryService versionHistoryService, RoleGuard roleGuard) {
        this.versionHistoryService = versionHistoryService;
        this.roleGuard = roleGuard;
    }

    @GetMapping("/sessions")
    public List<SessionSummaryResponse> listSessions() {
        return versionHistoryService.listSessions().stream().filter(session -> canRead(session.id())).toList();
    }

    @GetMapping("/sessions/{id}")
    public SessionDetailResponse getSession(@PathVariable UUID id) {
        if (!canRead(id)) throw new org.springframework.web.server.ResponseStatusException(org.springframework.http.HttpStatus.FORBIDDEN, "Session access required");
        return versionHistoryService.getSessionDetail(id);
    }

    @PostMapping("/sessions/{id}/rollback")
    public RollbackResponse rollback(
            @AuthenticationPrincipal AuthenticatedUser authenticatedUser,
            @PathVariable UUID id,
            @RequestBody(required = false) RollbackRequest request
    ) {
        UUID actorId = requireWriterForSession(authenticatedUser, id);
        String notes = request == null ? null : request.notes();
        UUID newSessionId = versionHistoryService.rollback(id, actorId, notes);
        return new RollbackResponse(newSessionId);
    }

    @PostMapping("/sessions/{id}/restore")
    public RestoreResponse restore(
            @AuthenticationPrincipal AuthenticatedUser authenticatedUser,
            @PathVariable UUID id,
            @RequestBody(required = false) RestoreRequest request
    ) {
        UUID actorId = requireWriterForSession(authenticatedUser, id);
        VersionHistoryService.RestoreResult result = versionHistoryService.restoreSessionState(
                id, request == null ? null : request.target(),
                actorId,
                request == null ? null : request.notes());
        return new RestoreResponse(result.newSessionId(), result.changed(), result.message());
    }

    // Sessions touching override rows must be gated per the projects those rows belong to.
    // Template-only sessions (no override rows) fall back to the global gate because templates are platform-wide.
    private UUID requireWriterForSession(AuthenticatedUser user, UUID sessionId) {
        UUID actorId = roleGuard.requireAuthenticated(user);
        var scopes = versionHistoryService.sessionScopes(sessionId);
        if (scopes.isEmpty()) {
            return roleGuard.requireWriterOrAdmin(user);
        }
        for (var scope : scopes) {
            roleGuard.requireWriterOrAdminFor(user, scope.getProjectId(), scope.getScopeId());
        }
        return actorId;
    }
    private boolean canRead(UUID id) {
        var scopes = versionHistoryService.sessionScopes(id);
        return scopes.isEmpty() ? roleGuard.canRead(null, null)
                : scopes.stream().allMatch(scope -> roleGuard.canRead(scope.getProjectId(), scope.getScopeId()));
    }
}
