package com.cloudnative.configuration;

import com.cloudnative.configuration.dto.ConfigurationCreateRequest;
import com.cloudnative.configuration.dto.TemplateCreateRequest;
import com.cloudnative.configuration.dto.ConfigurationUpdateRequest;
import com.cloudnative.configuration.dto.TemplateUpdateRequest;
import com.cloudnative.project.ProjectConfigurationSourceRepository;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.server.ResponseStatusException;

import java.util.List;
import java.util.UUID;

import static org.springframework.http.HttpStatus.BAD_REQUEST;
import static org.springframework.http.HttpStatus.CONFLICT;
import static org.springframework.http.HttpStatus.NOT_FOUND;

@Service
public class JpaConfigurationService implements ConfigurationService {
    private final ConfigurationRepository configurationRepository;
    private final ConfigurationContentParser configurationContentParser;
    private final TemplateTypeRepository templateTypeRepository;
    private final ProjectConfigurationSourceRepository projectConfigurationSourceRepository;

    public JpaConfigurationService(
            ConfigurationRepository configurationRepository,
            ConfigurationContentParser configurationContentParser,
            TemplateTypeRepository templateTypeRepository,
            ProjectConfigurationSourceRepository projectConfigurationSourceRepository
    ) {
        this.configurationRepository = configurationRepository;
        this.configurationContentParser = configurationContentParser;
        this.templateTypeRepository = templateTypeRepository;
        this.projectConfigurationSourceRepository = projectConfigurationSourceRepository;
    }

    @Override
    @Transactional
    public Configuration create(ConfigurationCreateRequest request) {
        Configuration configuration = new Configuration(
                request.name(),
                request.format(),
                request.rawContent(),
                configurationContentParser.parse(request.format(), request.rawContent()),
                ConfigurationKind.configuration,
                request.status(),
                request.createdBy()
        );

        return configurationRepository.save(configuration);
    }

    @Override
    @Transactional(readOnly = true)
    public List<Configuration> findAll() {
        return configurationRepository.findByKindOrderByUpdatedAtDesc(ConfigurationKind.configuration);
    }

    @Override
    @Transactional(readOnly = true)
    public Configuration findById(UUID id) {
        return configurationRepository.findByIdAndKind(id, ConfigurationKind.configuration)
                .orElseThrow(() -> new ResponseStatusException(NOT_FOUND, "Configuration not found"));
    }

    @Override
    @Transactional
    public Configuration createTemplate(TemplateCreateRequest request) {
        if (request.format() == ConfigurationFormat.properties) {
            throw new ResponseStatusException(BAD_REQUEST, "Template format must be yaml or json");
        }

        TemplateType templateType = templateTypeRepository.findById(request.templateTypeId())
                .orElseThrow(() -> new ResponseStatusException(BAD_REQUEST, "templateTypeId does not exist"));

        Configuration configuration = new Configuration(
                request.name(),
                request.format(),
                request.rawContent(),
                configurationContentParser.parse(request.format(), request.rawContent()),
                ConfigurationKind.template,
                templateType,
                ConfigurationStatus.draft,
                request.createdBy()
        );

        return configurationRepository.save(configuration);
    }

    @Override
    @Transactional(readOnly = true)
    public List<Configuration> findTemplates() {
        return configurationRepository.findByKindOrderByUpdatedAtDesc(ConfigurationKind.template);
    }

    @Override
    @Transactional(readOnly = true)
    public Configuration findTemplateById(UUID id) {
        return configurationRepository.findByIdAndKind(id, ConfigurationKind.template)
                .orElseThrow(() -> new ResponseStatusException(NOT_FOUND, "Template not found"));
    }

    @Override
    @Transactional
    public Configuration updateTemplate(UUID id, TemplateUpdateRequest request) {
        if (request.format() == ConfigurationFormat.properties) {
            throw new ResponseStatusException(BAD_REQUEST, "Template format must be yaml or json");
        }

        Configuration template = findTemplateById(id);
        TemplateType templateType = templateTypeRepository.findById(request.templateTypeId())
                .orElseThrow(() -> new ResponseStatusException(BAD_REQUEST, "templateTypeId does not exist"));

        template.updateTemplate(
                request.name(),
                request.format(),
                request.rawContent(),
                configurationContentParser.parse(request.format(), request.rawContent()),
                templateType,
                request.status()
        );

        return template;
    }

    @Override
    @Transactional
    public void deleteTemplate(UUID id) {
        Configuration template = findTemplateById(id);
        if (projectConfigurationSourceRepository.existsByTemplateConfigId(id)) {
            throw new ResponseStatusException(CONFLICT, "Template is used by one or more projects");
        }

        configurationRepository.delete(template);
    }

    @Override
    @Transactional
    public Configuration update(UUID id, ConfigurationUpdateRequest request) {
        Configuration configuration = findById(id);
        configuration.update(
                request.name(),
                request.format(),
                request.rawContent(),
                configurationContentParser.parse(request.format(), request.rawContent()),
                request.status()
        );

        return configuration;
    }

    @Override
    @Transactional
    public Configuration archive(UUID id) {
        Configuration configuration = findById(id);
        configuration.archive();
        return configuration;
    }
}
