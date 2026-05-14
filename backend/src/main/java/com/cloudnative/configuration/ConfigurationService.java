package com.cloudnative.configuration;

import com.cloudnative.configuration.dto.ConfigurationCreateRequest;
import com.cloudnative.configuration.dto.TemplateCreateRequest;
import com.cloudnative.configuration.dto.ConfigurationUpdateRequest;
import com.cloudnative.configuration.dto.TemplateUpdateRequest;

import java.util.List;
import java.util.UUID;

public interface ConfigurationService {
    Configuration create(ConfigurationCreateRequest request);

    List<Configuration> findAll();

    Configuration findById(UUID id);

    Configuration createTemplate(TemplateCreateRequest request);

    List<Configuration> findTemplates();

    Configuration findTemplateById(UUID id);

    Configuration updateTemplate(UUID id, TemplateUpdateRequest request, UUID actorId);

    void deleteTemplate(UUID id);

    Configuration update(UUID id, ConfigurationUpdateRequest request);

    Configuration archive(UUID id);
}
