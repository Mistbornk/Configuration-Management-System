package com.cloudnative.project;

import com.cloudnative.identity.role.ScopeRepository;
import com.cloudnative.project.dto.OverrideResponse;
import com.cloudnative.project.dto.OverrideUpsertRequest;
import com.cloudnative.versioning.ChangeSessionType;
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

    @Transactional
    public OverrideResponse upsert(
            UUID projectId,
            UUID scopeId,
            String configKey,
            OverrideUpsertRequest request,
            UUID actorId
    ) {
        validateScope(projectId, scopeId);

        Optional<ConfigurationOverride> existing =
                overrideRepository.findByProjectIdAndScopeIdAndConfigKey(projectId, scopeId, configKey);

        JsonNode beforeValue = existing.map(ConfigurationOverride::getValue).orElse(null);
        boolean beforeDeleted = existing.map(ConfigurationOverride::isDeleted).orElse(false);

        ConfigurationOverride override;
        if (existing.isPresent()) {
            override = existing.get();
            override.setValue(request.value());
        } else {
            override = overrideRepository.save(
                    new ConfigurationOverride(projectId, scopeId, configKey, request.value(), actorId));
        }

        var session = versionHistoryService.createSession(
                ChangeSessionType.direct,
                actorId,
                null,
                "Override: " + configKey,
                request.notes()
        );

        versionHistoryService.recordOverrideChange(
                session.getId(),
                projectId,
                scopeId,
                configKey,
                beforeValue,
                request.value(),
                beforeDeleted,
                false
        );

        return OverrideResponse.from(override);
    }

    @Transactional
    public OverrideResponse delete(
            UUID projectId,
            UUID scopeId,
            String configKey,
            String notes,
            UUID actorId
    ) {
        validateScope(projectId, scopeId);

        ConfigurationOverride override =
                overrideRepository.findByProjectIdAndScopeIdAndConfigKey(projectId, scopeId, configKey)
                        .orElseThrow(() -> new ResponseStatusException(NOT_FOUND, "Override not found"));

        JsonNode beforeValue = override.getValue();
        override.markDeleted();

        var session = versionHistoryService.createSession(
                ChangeSessionType.direct,
                actorId,
                null,
                "Delete override: " + configKey,
                notes
        );

        versionHistoryService.recordOverrideChange(
                session.getId(),
                projectId,
                scopeId,
                configKey,
                beforeValue,
                null,
                false,
                true
        );

        return OverrideResponse.from(override);
    }

    private void validateScope(UUID projectId, UUID scopeId) {
        if (!scopeRepository.existsByIdAndProjectId(scopeId, projectId)) {
            throw new ResponseStatusException(NOT_FOUND, "Project scope not found");
        }
    }
}
