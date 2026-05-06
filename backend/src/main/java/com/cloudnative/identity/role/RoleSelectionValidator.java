package com.cloudnative.identity.role;

import com.cloudnative.identity.dto.RoleSelectionRequest;
import org.springframework.stereotype.Component;
import org.springframework.web.server.ResponseStatusException;

import java.util.ArrayList;
import java.util.HashSet;
import java.util.List;
import java.util.Set;
import java.util.UUID;

import static org.springframework.http.HttpStatus.BAD_REQUEST;

@Component
public class RoleSelectionValidator {
    private final ProjectRepository projectRepository;
    private final ScopeRepository scopeRepository;

    public RoleSelectionValidator(ProjectRepository projectRepository, ScopeRepository scopeRepository) {
        this.projectRepository = projectRepository;
        this.scopeRepository = scopeRepository;
    }

    public List<ResolvedRoleSelection> validateAndResolve(List<RoleSelectionRequest> roleSelections) {
        if (roleSelections == null || roleSelections.isEmpty()) {
            return List.of();
        }

        Set<String> seen = new HashSet<>();
        List<ResolvedRoleSelection> resolvedSelections = new ArrayList<>();

        for (RoleSelectionRequest selection : roleSelections) {
            UUID projectId = selection.projectId();
            UUID scopeId = selection.scopeId();

            if (projectId != null && !projectRepository.existsById(projectId)) {
                throw new ResponseStatusException(BAD_REQUEST, "projectId does not exist");
            }

            if (scopeId != null) {
                Scope scope = scopeRepository.findById(scopeId)
                        .orElseThrow(() -> new ResponseStatusException(BAD_REQUEST, "scopeId does not exist"));

                if (projectId == null) {
                    projectId = scope.getProjectId();
                } else if (!scope.getProjectId().equals(projectId)) {
                    throw new ResponseStatusException(BAD_REQUEST, "scopeId does not belong to the provided projectId");
                }
            }

            String selectionKey = selection.role() + ":" + projectId + ":" + scopeId;
            if (!seen.add(selectionKey)) {
                throw new ResponseStatusException(BAD_REQUEST, "duplicate role selection is not allowed");
            }

            resolvedSelections.add(new ResolvedRoleSelection(selection.role(), projectId, scopeId));
        }

        return resolvedSelections;
    }

    public record ResolvedRoleSelection(
            UserRole role,
            UUID projectId,
            UUID scopeId
    ) {
    }
}
