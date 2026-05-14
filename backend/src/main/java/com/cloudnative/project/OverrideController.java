package com.cloudnative.project;

import com.cloudnative.identity.security.AuthenticatedUser;
import com.cloudnative.project.dto.OverrideResponse;
import com.cloudnative.project.dto.OverrideUpsertRequest;
import jakarta.validation.Valid;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.web.bind.annotation.DeleteMapping;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PutMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.RestController;
import org.springframework.web.server.ResponseStatusException;

import java.util.List;
import java.util.UUID;

import static org.springframework.http.HttpStatus.UNAUTHORIZED;

@RestController
@RequestMapping("/api/projects/{projectId}/scopes/{scopeId}/overrides")
public class OverrideController {
    private final OverrideService overrideService;

    public OverrideController(OverrideService overrideService) {
        this.overrideService = overrideService;
    }

    @GetMapping
    public List<OverrideResponse> list(
            @PathVariable UUID projectId,
            @PathVariable UUID scopeId
    ) {
        return overrideService.listByScope(projectId, scopeId);
    }

    @PutMapping("/{key}")
    public OverrideResponse upsert(
            @AuthenticationPrincipal AuthenticatedUser authenticatedUser,
            @PathVariable UUID projectId,
            @PathVariable UUID scopeId,
            @PathVariable String key,
            @Valid @RequestBody OverrideUpsertRequest request
    ) {
        if (authenticatedUser == null) {
            throw new ResponseStatusException(UNAUTHORIZED, "missing authentication");
        }

        return overrideService.upsert(projectId, scopeId, key, request, authenticatedUser.userId());
    }

    @DeleteMapping("/{key}")
    public OverrideResponse delete(
            @AuthenticationPrincipal AuthenticatedUser authenticatedUser,
            @PathVariable UUID projectId,
            @PathVariable UUID scopeId,
            @PathVariable String key,
            @RequestParam(required = false) String notes
    ) {
        if (authenticatedUser == null) {
            throw new ResponseStatusException(UNAUTHORIZED, "missing authentication");
        }

        return overrideService.delete(projectId, scopeId, key, notes, authenticatedUser.userId());
    }
}
