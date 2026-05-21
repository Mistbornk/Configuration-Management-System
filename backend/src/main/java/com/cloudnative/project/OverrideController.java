package com.cloudnative.project;

import com.cloudnative.project.dto.OverrideResponse;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;

import java.util.List;
import java.util.UUID;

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
}
