package com.cloudnative.configuration;

import com.cloudnative.configuration.dto.TemplateTypeCreateRequest;
import com.cloudnative.configuration.dto.TemplateTypeResponse;
import com.cloudnative.configuration.dto.TemplateTypeUpdateRequest;
import com.cloudnative.identity.security.AuthenticatedUser;
import com.cloudnative.identity.security.RoleGuard;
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

import static org.springframework.http.HttpStatus.CONFLICT;
import static org.springframework.http.HttpStatus.NOT_FOUND;

@RestController
@RequestMapping("/api/template-types")
public class TemplateTypeController {
    private final TemplateTypeRepository templateTypeRepository;
    private final ConfigurationRepository configurationRepository;
    private final RoleGuard roleGuard;

    public TemplateTypeController(
            TemplateTypeRepository templateTypeRepository,
            ConfigurationRepository configurationRepository,
            RoleGuard roleGuard
    ) {
        this.templateTypeRepository = templateTypeRepository;
        this.configurationRepository = configurationRepository;
        this.roleGuard = roleGuard;
    }

    @GetMapping
    public List<TemplateTypeResponse> findAll() {
        return templateTypeRepository.findAllByOrderByNameAsc().stream()
                .map(TemplateTypeResponse::from)
                .toList();
    }

    @PostMapping
    public ResponseEntity<TemplateTypeResponse> create(
            @AuthenticationPrincipal AuthenticatedUser authenticatedUser,
            @Valid @RequestBody TemplateTypeCreateRequest request
    ) {
        roleGuard.requireWriterOrAdmin(authenticatedUser);
        if (templateTypeRepository.existsByCode(request.code())) {
            throw new ResponseStatusException(CONFLICT, "Template type code already exists");
        }
        if (templateTypeRepository.existsByNameIgnoreCase(request.name())) {
            throw new ResponseStatusException(CONFLICT, "Template type name already exists");
        }

        TemplateType created = templateTypeRepository.save(
                new TemplateType(request.code(), request.name(), request.description())
        );
        return ResponseEntity.status(HttpStatus.CREATED).body(TemplateTypeResponse.from(created));
    }

    @PutMapping("/{id}")
    public TemplateTypeResponse update(
            @AuthenticationPrincipal AuthenticatedUser authenticatedUser,
            @PathVariable UUID id,
            @Valid @RequestBody TemplateTypeUpdateRequest request
    ) {
        roleGuard.requireWriterOrAdmin(authenticatedUser);
        TemplateType templateType = templateTypeRepository.findById(id)
                .orElseThrow(() -> new ResponseStatusException(NOT_FOUND, "Template type not found"));
        if (templateTypeRepository.existsByNameIgnoreCaseAndIdNot(request.name(), id)) {
            throw new ResponseStatusException(CONFLICT, "Template type name already exists");
        }

        templateType.update(request.name(), request.description());
        return TemplateTypeResponse.from(templateTypeRepository.save(templateType));
    }

    @DeleteMapping("/{id}")
    public ResponseEntity<Void> delete(
            @AuthenticationPrincipal AuthenticatedUser authenticatedUser,
            @PathVariable UUID id
    ) {
        roleGuard.requireWriterOrAdmin(authenticatedUser);
        TemplateType templateType = templateTypeRepository.findById(id)
                .orElseThrow(() -> new ResponseStatusException(NOT_FOUND, "Template type not found"));

        boolean usedByTemplate = configurationRepository.existsByKindAndTemplateType_IdAndDeletedAtIsNull(
                ConfigurationKind.template,
                templateType.getId()
        );
        if (usedByTemplate) {
            throw new ResponseStatusException(CONFLICT, "Template type is used by templates");
        }

        templateTypeRepository.delete(templateType);
        return ResponseEntity.noContent().build();
    }
}
