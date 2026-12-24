package com.cloudnative.project;

import com.cloudnative.identity.security.AuthenticatedUser;
import com.cloudnative.identity.security.RoleGuard;
import com.cloudnative.project.dto.ProjectCloneRequest;
import com.cloudnative.project.dto.ProjectCreateRequest;
import com.cloudnative.project.dto.ProjectResponse;
import com.cloudnative.project.dto.ProjectScopeConfigResponse;
import com.cloudnative.project.dto.ProjectScopeCreateRequest;
import com.cloudnative.project.dto.ProjectTemplateSelectionRequest;
import com.cloudnative.project.dto.ProjectUpdateRequest;
import jakarta.validation.Valid;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.web.bind.annotation.DeleteMapping;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PatchMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.PutMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;

import java.util.List;
import java.util.UUID;

@RestController
@RequestMapping("/api/projects")
public class ProjectController {
    private final ProjectCompositionService projectCompositionService;
    private final RoleGuard roleGuard;

    public ProjectController(ProjectCompositionService projectCompositionService, RoleGuard roleGuard) {
        this.projectCompositionService = projectCompositionService;
        this.roleGuard = roleGuard;
    }

    @GetMapping
    public List<ProjectResponse> findAll() {
        return projectCompositionService.findAll().stream()
                .filter(project -> roleGuard.canReadProject(project.id()))
                .map(this::visibleProject).toList();
    }

    @PostMapping
    public ResponseEntity<ProjectResponse> create(
            @AuthenticationPrincipal AuthenticatedUser authenticatedUser,
            @Valid @RequestBody ProjectCreateRequest request
    ) {
        roleGuard.requireWriterOrAdmin(authenticatedUser);
        return ResponseEntity
                .status(HttpStatus.CREATED)
                .body(projectCompositionService.create(request));
    }

    @GetMapping("/{id}")
    public ProjectResponse findById(@PathVariable UUID id) {
        if (!roleGuard.canReadProject(id)) roleGuard.requireRead(id, null);
        return visibleProject(projectCompositionService.findById(id));
    }

    @GetMapping("/{projectId}/scopes/{scopeId}/config")
    public ProjectScopeConfigResponse findScopeConfig(
            @PathVariable UUID projectId,
            @PathVariable UUID scopeId
    ) {
        roleGuard.requireRead(projectId, scopeId);
        return projectCompositionService.findScopeConfig(projectId, scopeId);
    }

    @PutMapping("/{id}/templates")
    public ProjectResponse updateTemplates(
            @AuthenticationPrincipal AuthenticatedUser authenticatedUser,
            @PathVariable UUID id,
            @RequestBody ProjectTemplateSelectionRequest request
    ) {
        roleGuard.requireWriterOrAdminFor(authenticatedUser, id);
        return projectCompositionService.updateTemplates(id, request);
    }

    @PatchMapping("/{id}")
    public ProjectResponse update(
            @AuthenticationPrincipal AuthenticatedUser authenticatedUser,
            @PathVariable UUID id,
            @Valid @RequestBody ProjectUpdateRequest request
    ) {
        roleGuard.requireWriterOrAdminFor(authenticatedUser, id);
        return projectCompositionService.update(id, request);
    }

    @DeleteMapping("/{id}")
    public ResponseEntity<Void> delete(
            @AuthenticationPrincipal AuthenticatedUser authenticatedUser,
            @PathVariable UUID id
    ) {
        roleGuard.requireWriterOrAdminFor(authenticatedUser, id);
        projectCompositionService.delete(id);
        return ResponseEntity.noContent().build();
    }

    @PostMapping("/{id}/clone")
    public ResponseEntity<ProjectResponse> clone(
            @AuthenticationPrincipal AuthenticatedUser authenticatedUser,
            @PathVariable UUID id,
            @Valid @RequestBody ProjectCloneRequest request
    ) {
        // Clone creates a brand-new project; require global writer/admin rather than scoping to the source.
        roleGuard.requireWriterOrAdmin(authenticatedUser);
        return ResponseEntity
                .status(HttpStatus.CREATED)
                .body(projectCompositionService.cloneProject(id, request));
    }

    @PostMapping("/{id}/scopes")
    public ResponseEntity<ProjectResponse> addScope(
            @AuthenticationPrincipal AuthenticatedUser authenticatedUser,
            @PathVariable UUID id,
            @Valid @RequestBody ProjectScopeCreateRequest request
    ) {
        roleGuard.requireWriterOrAdminFor(authenticatedUser, id);
        return ResponseEntity
                .status(HttpStatus.CREATED)
                .body(projectCompositionService.addScope(id, request));
    }

    @DeleteMapping("/{projectId}/scopes/{scopeId}")
    public ProjectResponse removeScope(
            @AuthenticationPrincipal AuthenticatedUser authenticatedUser,
            @PathVariable UUID projectId,
            @PathVariable UUID scopeId
    ) {
        roleGuard.requireWriterOrAdminFor(authenticatedUser, projectId);
        return projectCompositionService.removeScope(projectId, scopeId);
    }

    private ProjectResponse visibleProject(ProjectResponse project) {
        boolean entireProject = roleGuard.canRead(project.id(), null);
        return new ProjectResponse(project.id(), project.projectCode(), project.projectName(), project.createdAt(),
                entireProject ? project.templates() : List.of(),
                entireProject ? project.missingTemplateTypes() : List.of(),
                project.scopes().stream().filter(scope -> roleGuard.canRead(project.id(), scope.id())).toList());
    }
}
