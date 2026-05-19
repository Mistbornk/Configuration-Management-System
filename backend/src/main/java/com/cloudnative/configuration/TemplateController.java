package com.cloudnative.configuration;

import com.cloudnative.configuration.dto.TemplateCreateRequest;
import com.cloudnative.configuration.dto.TemplateImpactResponse;
import com.cloudnative.configuration.dto.TemplateResponse;
import com.cloudnative.configuration.dto.TemplateUpdateRequest;
import com.cloudnative.identity.security.AuthenticatedUser;
import com.cloudnative.project.ProjectCompositionService;
import jakarta.validation.Valid;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.web.bind.annotation.DeleteMapping;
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
@RequestMapping("/api/templates")
public class TemplateController {
    private final ConfigurationService configurationService;
    private final TemplateMetadataService templateMetadataService;
    private final ProjectCompositionService projectCompositionService;

    public TemplateController(
            ConfigurationService configurationService,
            TemplateMetadataService templateMetadataService,
            ProjectCompositionService projectCompositionService
    ) {
        this.configurationService = configurationService;
        this.templateMetadataService = templateMetadataService;
        this.projectCompositionService = projectCompositionService;
    }

    @PostMapping
    public ResponseEntity<TemplateResponse> create(@Valid @RequestBody TemplateCreateRequest request) {
        TemplateResponse response = templateMetadataService.describe(configurationService.createTemplate(request));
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
        return projectCompositionService.findTemplateImpact(id);
    }

    @PutMapping("/{id}")
    public TemplateResponse update(
            @AuthenticationPrincipal AuthenticatedUser authenticatedUser,
            @PathVariable UUID id,
            @Valid @RequestBody TemplateUpdateRequest request
    ) {
        if (authenticatedUser == null) {
            throw new ResponseStatusException(UNAUTHORIZED, "missing authentication");
        }

        return templateMetadataService.describe(
                configurationService.updateTemplate(id, request, authenticatedUser.userId()));
    }

    @DeleteMapping("/{id}")
    public ResponseEntity<Void> delete(@PathVariable UUID id) {
        configurationService.deleteTemplate(id);
        return ResponseEntity.noContent().build();
    }
}
