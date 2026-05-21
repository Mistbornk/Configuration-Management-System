package com.cloudnative.configuration;

import com.cloudnative.configuration.dto.TemplateTypeCreateRequest;
import com.cloudnative.configuration.dto.TemplateTypeResponse;
import com.cloudnative.identity.security.AuthenticatedUser;
import com.cloudnative.identity.security.RoleGuard;
import jakarta.validation.Valid;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;
import org.springframework.web.server.ResponseStatusException;

import java.util.List;

import static org.springframework.http.HttpStatus.CONFLICT;

@RestController
@RequestMapping("/api/template-types")
public class TemplateTypeController {
    private final TemplateTypeRepository templateTypeRepository;
    private final RoleGuard roleGuard;

    public TemplateTypeController(TemplateTypeRepository templateTypeRepository, RoleGuard roleGuard) {
        this.templateTypeRepository = templateTypeRepository;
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

        TemplateType created = templateTypeRepository.save(
                new TemplateType(request.code(), request.name(), request.description())
        );
        return ResponseEntity.status(HttpStatus.CREATED).body(TemplateTypeResponse.from(created));
    }
}
