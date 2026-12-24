package com.cloudnative.configuration;

import com.cloudnative.configuration.dto.ConfigurationCreateRequest;
import com.cloudnative.configuration.dto.TemplateCreateRequest;
import com.cloudnative.configuration.dto.ConfigurationUpdateRequest;
import com.cloudnative.configuration.dto.TemplateUpdateRequest;
import com.cloudnative.project.ProjectConfigurationSourceRepository;
import com.cloudnative.versioning.VersionHistoryService;
import com.fasterxml.jackson.databind.JsonNode;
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
    private final VersionHistoryService versionHistoryService;

    public JpaConfigurationService(
            ConfigurationRepository configurationRepository,
            ConfigurationContentParser configurationContentParser,
            TemplateTypeRepository templateTypeRepository,
            ProjectConfigurationSourceRepository projectConfigurationSourceRepository,
            VersionHistoryService versionHistoryService
    ) {
        this.configurationRepository = configurationRepository;
        this.configurationContentParser = configurationContentParser;
        this.templateTypeRepository = templateTypeRepository;
        this.projectConfigurationSourceRepository = projectConfigurationSourceRepository;
        this.versionHistoryService = versionHistoryService;
    }

    @Override
    @Transactional
    public Configuration create(ConfigurationCreateRequest request, UUID actorId) {
        Configuration configuration = new Configuration(
                request.name(),
                request.format(),
                request.rawContent(),
                parseNewContent(request.format(), request.rawContent()),
                ConfigurationKind.configuration,
                request.status(),
                actorId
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
    public Configuration createTemplate(TemplateCreateRequest request, UUID actorId) {
        if (request.format() == ConfigurationFormat.properties) {
            throw new ResponseStatusException(BAD_REQUEST, "Template format must be yaml or json");
        }

        TemplateType templateType = templateTypeRepository.findById(request.templateTypeId())
                .orElseThrow(() -> new ResponseStatusException(BAD_REQUEST, "templateTypeId does not exist"));

        Configuration configuration = new Configuration(
                request.name(),
                request.format(),
                request.rawContent(),
                parseNewContent(request.format(), request.rawContent()),
                ConfigurationKind.template,
                templateType,
                ConfigurationStatus.draft,
                actorId
        );

        return configurationRepository.save(configuration);
    }

    @Override
    @Transactional(readOnly = true)
    public List<Configuration> findTemplates() {
        return configurationRepository.findByKindAndDeletedAtIsNullOrderByUpdatedAtDesc(
                ConfigurationKind.template);
    }

    @Override
    @Transactional(readOnly = true)
    public Configuration findTemplateById(UUID id) {
        return configurationRepository.findByIdAndKindAndDeletedAtIsNull(id, ConfigurationKind.template)
                .orElseThrow(() -> new ResponseStatusException(NOT_FOUND, "Template not found"));
    }

    @Override
    @Transactional
    public Configuration applyTemplateUpdate(
            UUID id,
            TemplateUpdateRequest request,
            UUID actorId,
            UUID sessionId
    ) {
        if (request.format() == ConfigurationFormat.properties) {
            throw new ResponseStatusException(BAD_REQUEST, "Template format must be yaml or json");
        }

        Configuration template = findTemplateById(id);
        TemplateType templateType = templateTypeRepository.findById(request.templateTypeId())
                .orElseThrow(() -> new ResponseStatusException(BAD_REQUEST, "templateTypeId does not exist"));

        JsonNode submitted = configurationContentParser.parse(request.format(), request.rawContent());
        JsonNode nextParsedContent =
                configurationContentParser.preserveSecrets(submitted.deepCopy(), template.getParsedContent());

        versionHistoryService.recordTemplateSnapshot(
                sessionId,
                template.getId(),
                template.getVersion(),
                template.getRawContent(),
                template.getParsedContent(),
                actorId
        );
        template.bumpVersion();

        template.updateTemplate(
                request.name(),
                request.format(),
                rawContentFor(request.format(), request.rawContent(), submitted, nextParsedContent),
                nextParsedContent,
                templateType,
                request.status()
        );

        return template;
    }

    @Override
    @Transactional
    public Configuration applyTemplateDelete(UUID id, UUID actorId, UUID sessionId) {
        Configuration template = findTemplateById(id);
        if (projectConfigurationSourceRepository.existsByTemplateConfigId(id)) {
            throw new ResponseStatusException(CONFLICT, "Template is used by one or more projects");
        }

        versionHistoryService.recordTemplateSnapshot(
                sessionId,
                template.getId(),
                template.getVersion(),
                template.getRawContent(),
                template.getParsedContent(),
                actorId
        );
        template.bumpVersion();
        template.markDeleted();

        return template;
    }

    @Override
    @Transactional
    public Configuration update(UUID id, ConfigurationUpdateRequest request) {
        Configuration configuration = findById(id);
        var parsed = configurationContentParser.parse(request.format(), request.rawContent());
        var preserved = configurationContentParser.preserveSecrets(parsed.deepCopy(), configuration.getParsedContent());
        configuration.update(
                request.name(),
                request.format(),
                rawContentFor(request.format(), request.rawContent(), parsed, preserved),
                preserved,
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

    /** New documents have no earlier version to restore secrets from, so placeholders are rejected. */
    private JsonNode parseNewContent(ConfigurationFormat format, String rawContent) {
        return configurationContentParser.preserveSecrets(
                configurationContentParser.parse(format, rawContent), null);
    }

    /** Keeps the author's comments and layout unless a masked value had to be filled in. */
    private String rawContentFor(
            ConfigurationFormat format,
            String rawContent,
            JsonNode submitted,
            JsonNode preserved
    ) {
        return submitted.equals(preserved) ? rawContent : configurationContentParser.serialize(format, preserved);
    }
}
