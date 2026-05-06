package com.cloudnative.project;

import com.cloudnative.project.dto.ProjectCreateRequest;
import com.cloudnative.project.dto.ProjectResponse;
import com.cloudnative.project.dto.ProjectScopeConfigResponse;
import com.cloudnative.project.dto.ProjectTemplateSelectionRequest;
import jakarta.validation.Valid;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.GetMapping;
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

    public ProjectController(ProjectCompositionService projectCompositionService) {
        this.projectCompositionService = projectCompositionService;
    }

    @GetMapping
    public List<ProjectResponse> findAll() {
        return projectCompositionService.findAll();
    }

    @PostMapping
    public ResponseEntity<ProjectResponse> create(@Valid @RequestBody ProjectCreateRequest request) {
        return ResponseEntity
                .status(HttpStatus.CREATED)
                .body(projectCompositionService.create(request));
    }

    @GetMapping("/{id}")
    public ProjectResponse findById(@PathVariable UUID id) {
        return projectCompositionService.findById(id);
    }

    @GetMapping("/{projectId}/scopes/{scopeId}/config")
    public ProjectScopeConfigResponse findScopeConfig(
            @PathVariable UUID projectId,
            @PathVariable UUID scopeId
    ) {
        return projectCompositionService.findScopeConfig(projectId, scopeId);
    }

    @PutMapping("/{id}/templates")
    public ProjectResponse updateTemplates(
            @PathVariable UUID id,
            @RequestBody ProjectTemplateSelectionRequest request
    ) {
        return projectCompositionService.updateTemplates(id, request);
    }
}
