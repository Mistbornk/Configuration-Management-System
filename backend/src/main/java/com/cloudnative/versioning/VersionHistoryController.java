package com.cloudnative.versioning;

import com.cloudnative.identity.security.RoleGuard;
import com.cloudnative.versioning.dto.SessionDetailResponse;
import com.cloudnative.versioning.dto.SessionSummaryResponse;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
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

    private boolean canRead(UUID id) {
        var scopes = versionHistoryService.sessionScopes(id);
        return scopes.isEmpty() ? roleGuard.canRead(null, null)
                : scopes.stream().allMatch(scope -> roleGuard.canRead(scope.getProjectId(), scope.getScopeId()));
    }
}
