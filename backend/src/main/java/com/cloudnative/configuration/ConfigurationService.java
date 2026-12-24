package com.cloudnative.configuration;

import com.cloudnative.configuration.dto.ConfigurationCreateRequest;
import com.cloudnative.configuration.dto.TemplateCreateRequest;
import com.cloudnative.configuration.dto.ConfigurationUpdateRequest;
import com.cloudnative.configuration.dto.TemplateUpdateRequest;

import java.util.List;
import java.util.UUID;

public interface ConfigurationService {
    Configuration create(ConfigurationCreateRequest request, UUID actorId);

    List<Configuration> findAll();

    Configuration findById(UUID id);

    Configuration createTemplate(TemplateCreateRequest request, UUID actorId);

    List<Configuration> findTemplates();

    Configuration findTemplateById(UUID id);

    /**
     * Applies a template content/metadata update under an existing change
     * session (an approved change request). Snapshots the prior version.
     */
    Configuration applyTemplateUpdate(UUID id, TemplateUpdateRequest request, UUID actorId, UUID sessionId);

    /**
     * Soft-deletes a template under an existing change session, keeping its
     * snapshots so the deletion stays visible in version history.
     */
    Configuration applyTemplateDelete(UUID id, UUID actorId, UUID sessionId);

    Configuration update(UUID id, ConfigurationUpdateRequest request);

    Configuration archive(UUID id);
}
