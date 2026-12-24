package com.cloudnative.configuration;

import com.cloudnative.configuration.dto.TemplateCreateRequest;
import com.cloudnative.configuration.dto.TemplateImpactResponse;
import com.cloudnative.configuration.dto.TemplateResponse;
import com.cloudnative.identity.security.AuthenticatedUser;
import com.cloudnative.identity.security.RoleGuard;
import com.cloudnative.project.ProjectCompositionService;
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
@RequestMapping("/api/templates")
public class TemplateController {
    private final ConfigurationService configurationService;
    private final TemplateMetadataService templateMetadataService;
    private final ProjectCompositionService projectCompositionService;
    private final RoleGuard roleGuard;

    public TemplateController(
            ConfigurationService configurationService,
            TemplateMetadataService templateMetadataService,
            ProjectCompositionService projectCompositionService,
            RoleGuard roleGuard
    ) {
        this.configurationService = configurationService;
        this.templateMetadataService = templateMetadataService;
        this.projectCompositionService = projectCompositionService;
        this.roleGuard = roleGuard;
    }

    @PostMapping
    public ResponseEntity<TemplateResponse> create(
            @AuthenticationPrincipal AuthenticatedUser authenticatedUser,
            @Valid @RequestBody TemplateCreateRequest request
    ) {
        UUID actorId = roleGuard.requireWriterOrAdmin(authenticatedUser);
        TemplateResponse response = templateMetadataService.describe(configurationService.createTemplate(request, actorId));
        return ResponseEntity.status(HttpStatus.CREATED).body(response);
    }

    @GetMapping
    public List<TemplateResponse> findAll() {
        return configurationService.findTemplates().stream()
                .map(templateMetadataService::describe)
                .toList();
    }

    @GetMapping("/{id}")
    public TemplateResponse findById(@PathVariable UUID id) {
        return templateMetadataService.describe(configurationService.findTemplateById(id));
    }

    @GetMapping("/{id}/impact")
    public List<TemplateImpactResponse> findImpact(@PathVariable UUID id) {
        return projectCompositionService.findTemplateImpact(id).stream()
                .filter(impact -> roleGuard.canRead(impact.projectId(), impact.scopeId())).toList();
    }
}
