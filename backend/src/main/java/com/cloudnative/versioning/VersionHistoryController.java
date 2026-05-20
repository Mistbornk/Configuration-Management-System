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
        return versionHistoryService.listSessions();
    }

    @GetMapping("/sessions/{id}")
    public SessionDetailResponse getSession(@PathVariable UUID id) {
        return versionHistoryService.getSessionDetail(id);
    }

    @PostMapping("/sessions/{id}/rollback")
    public RollbackResponse rollback(
            @AuthenticationPrincipal AuthenticatedUser authenticatedUser,
            @PathVariable UUID id,
            @RequestBody(required = false) RollbackRequest request
    ) {
        String notes = request == null ? null : request.notes();
        UUID newSessionId = versionHistoryService.rollback(
                id,
                roleGuard.requireWriterOrAdmin(authenticatedUser),
                notes
        );
        return new RollbackResponse(newSessionId);
    }

    @PostMapping("/sessions/{id}/restore")
    public RestoreResponse restore(
            @AuthenticationPrincipal AuthenticatedUser authenticatedUser,
            @PathVariable UUID id,
            @RequestBody(required = false) RestoreRequest request
    ) {
        VersionHistoryService.RestoreResult result = versionHistoryService.restoreSessionState(
                id, request == null ? null : request.target(),
                roleGuard.requireWriterOrAdmin(authenticatedUser),
                request == null ? null : request.notes());
        return new RestoreResponse(result.newSessionId(), result.changed(), result.message());
    }
}
