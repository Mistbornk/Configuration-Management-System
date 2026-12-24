package com.cloudnative.changerequest;

import com.cloudnative.changerequest.dto.ChangeRequestCreateRequest;
import com.cloudnative.changerequest.dto.ChangeRequestDetailResponse;
import com.cloudnative.changerequest.dto.ChangeRequestSummaryResponse;
import com.cloudnative.changerequest.dto.CommentCreateRequest;
import com.cloudnative.changerequest.dto.DecisionRequest;
import com.cloudnative.identity.security.AuthenticatedUser;
import com.cloudnative.identity.security.RoleGuard;
import jakarta.validation.Valid;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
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
@RequestMapping("/api/change-requests")
public class ChangeRequestController {
    private final ChangeRequestService changeRequestService;
    private final RoleGuard roleGuard;

    public ChangeRequestController(ChangeRequestService changeRequestService, RoleGuard roleGuard) {
        this.changeRequestService = changeRequestService;
        this.roleGuard = roleGuard;
    }

    @PostMapping
    public ResponseEntity<ChangeRequestDetailResponse> open(
            @AuthenticationPrincipal AuthenticatedUser authenticatedUser,
            @Valid @RequestBody ChangeRequestCreateRequest request
    ) {
        roleGuard.requireAuthenticated(authenticatedUser);
        ChangeRequestService.Subject subject = changeRequestService.resolveSubject(request);
        UUID requesterId = roleGuard.requireWriterOrAdminFor(
                authenticatedUser, subject.projectId(), subject.scopeId());
        return ResponseEntity.status(HttpStatus.CREATED)
                .body(changeRequestService.open(request, requesterId));
    }

    @GetMapping
    public List<ChangeRequestSummaryResponse> list() {
        return changeRequestService.list().stream().filter(request -> canRead(request.id())).toList();
    }

    @GetMapping("/{id}")
    public ChangeRequestDetailResponse detail(@PathVariable UUID id) {
        roleGuard.requireRead(changeRequestService.findProjectId(id), changeRequestService.findScopeId(id));
        return changeRequestService.detail(id);
    }

    @PostMapping("/{id}/approve")
    public ChangeRequestDetailResponse approve(
            @AuthenticationPrincipal AuthenticatedUser authenticatedUser,
            @PathVariable UUID id,
            @RequestBody(required = false) DecisionRequest request
    ) {
        roleGuard.requireAuthenticated(authenticatedUser);
        UUID projectId = changeRequestService.findProjectId(id);
        UUID approverId = roleGuard.requireApproverOrAdminFor(authenticatedUser, projectId, changeRequestService.findScopeId(id));
        return changeRequestService.approve(id, approverId, request == null ? null : request.notes());
    }

    @PostMapping("/{id}/reject")
    public ChangeRequestDetailResponse reject(
            @AuthenticationPrincipal AuthenticatedUser authenticatedUser,
            @PathVariable UUID id,
            @RequestBody(required = false) DecisionRequest request
    ) {
        roleGuard.requireAuthenticated(authenticatedUser);
        UUID projectId = changeRequestService.findProjectId(id);
        UUID approverId = roleGuard.requireApproverOrAdminFor(authenticatedUser, projectId, changeRequestService.findScopeId(id));
        return changeRequestService.reject(id, approverId, request == null ? null : request.notes());
    }

    @PostMapping("/{id}/comments")
    public ChangeRequestDetailResponse comment(
            @AuthenticationPrincipal AuthenticatedUser authenticatedUser,
            @PathVariable UUID id,
            @Valid @RequestBody CommentCreateRequest request
    ) {
        roleGuard.requireAuthenticated(authenticatedUser);
        UUID projectId = changeRequestService.findProjectId(id);
        UUID authorId = roleGuard.requireWriterOrAdminFor(authenticatedUser, projectId, changeRequestService.findScopeId(id));
        return changeRequestService.comment(id, authorId, request.body());
    }
    private boolean canRead(UUID id) {
        return roleGuard.canRead(changeRequestService.findProjectId(id), changeRequestService.findScopeId(id));
    }
}
