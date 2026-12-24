package com.cloudnative.project;

import com.cloudnative.configuration.ConfigurationContentParser;
import com.cloudnative.identity.role.ScopeRepository;
import com.cloudnative.project.dto.OverrideResponse;
import com.cloudnative.versioning.VersionHistoryService;
import com.fasterxml.jackson.databind.JsonNode;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.server.ResponseStatusException;

import java.util.List;
import java.util.Optional;
import java.util.UUID;

import static org.springframework.http.HttpStatus.NOT_FOUND;

@Service
public class OverrideService {
    private final ConfigurationOverrideRepository overrideRepository;
    private final ScopeRepository scopeRepository;
    private final VersionHistoryService versionHistoryService;

    public OverrideService(
            ConfigurationOverrideRepository overrideRepository,
            ScopeRepository scopeRepository,
            VersionHistoryService versionHistoryService
    ) {
        this.overrideRepository = overrideRepository;
        this.scopeRepository = scopeRepository;
        this.versionHistoryService = versionHistoryService;
    }

    @Transactional(readOnly = true)
    public List<OverrideResponse> listByScope(UUID projectId, UUID scopeId) {
        validateScope(projectId, scopeId);
        return overrideRepository.findByProjectIdAndScopeIdAndIsDeletedFalse(projectId, scopeId)
                .stream()
                .map(OverrideResponse::from)
                .toList();
    }

    /**
     * Reads the value currently stored at a scope for a key. Used to compute the
     * "before" side of a change-request diff.
     */
    @Transactional(readOnly = true)
    public OverrideState currentState(UUID projectId, UUID scopeId, UUID templateId, String configKey) {
        return overrideRepository
                .findByProjectIdAndScopeIdAndTemplateConfigIdAndConfigKey(projectId, scopeId, templateId, configKey)
                .map(override -> new OverrideState(override.getValue(), override.isDeleted()))
                .orElse(new OverrideState(null, false));
    }

    /**
     * Applies one override change under an already-created change session (a
     * change request being approved) and records it to version history.
     */
    @SuppressWarnings("java:S107")
    @Transactional
    public void applyChange(
            UUID sessionId,
            UUID projectId,
            UUID scopeId,
            UUID templateId,
            String configKey,
            JsonNode value,
            boolean deleted,
            UUID actorId
    ) {
        validateScope(projectId, scopeId);

        scopeRepository.findLockedById(scopeId)
                .orElseThrow(() -> new ResponseStatusException(NOT_FOUND, "Project scope not found"));
        Optional<ConfigurationOverride> existing =
                overrideRepository.findByProjectIdAndScopeIdAndTemplateConfigIdAndConfigKey(
                        projectId, scopeId, templateId, configKey);
        JsonNode beforeValue = existing.map(ConfigurationOverride::getValue).orElse(null);
        boolean beforeDeleted = existing.map(ConfigurationOverride::isDeleted).orElse(false);

        if (!deleted && ConfigurationContentParser.containsMask(value)) {
            throw new ResponseStatusException(org.springframework.http.HttpStatus.BAD_REQUEST,
                    "Masked placeholders cannot be saved as overrides; provide a new value or keep the existing override");
        }

        if (deleted) {
            existing.ifPresent(ConfigurationOverride::markDeleted);
        } else if (existing.isPresent()) {
            existing.get().setValue(value);
        } else {
            overrideRepository.save(
                    new ConfigurationOverride(projectId, scopeId, templateId, configKey, value, actorId));
        }

        versionHistoryService.recordOverrideChange(
                sessionId,
                projectId,
                scopeId,
                templateId,
                configKey,
                beforeValue,
                deleted ? null : value,
                beforeDeleted,
                deleted
        );
    }

    public void validateScope(UUID projectId, UUID scopeId) {
        if (!scopeRepository.existsByIdAndProjectId(scopeId, projectId)) {
            throw new ResponseStatusException(NOT_FOUND, "Project scope not found");
        }
    }

    public record OverrideState(JsonNode value, boolean deleted) {
    }
}
