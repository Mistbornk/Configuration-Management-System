package com.cloudnative.configuration;

import com.cloudnative.configuration.dto.ConfigurationCreateRequest;
import com.cloudnative.configuration.dto.ConfigurationUpdateRequest;
import com.cloudnative.configuration.dto.TemplateCreateRequest;
import com.cloudnative.configuration.dto.TemplateUpdateRequest;
import com.cloudnative.project.ProjectConfigurationSourceRepository;
import com.cloudnative.versioning.ChangeSession;
import com.cloudnative.versioning.ChangeSessionType;
import com.cloudnative.versioning.VersionHistoryService;
import com.fasterxml.jackson.databind.node.ObjectNode;
import com.fasterxml.jackson.databind.ObjectMapper;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.extension.ExtendWith;
import org.mockito.ArgumentCaptor;
import org.mockito.Mock;
import org.mockito.junit.jupiter.MockitoExtension;
import org.springframework.web.server.ResponseStatusException;

import java.util.List;
import java.util.Optional;
import java.util.UUID;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.Mockito.verify;
import static org.mockito.Mockito.times;
import static org.mockito.Mockito.when;

@ExtendWith(MockitoExtension.class)
class JpaConfigurationServiceTest {
    @Mock
    private ConfigurationRepository configurationRepository;

    @Mock
    private TemplateTypeRepository templateTypeRepository;

    @Mock
    private ProjectConfigurationSourceRepository projectConfigurationSourceRepository;

    @Mock
    private VersionHistoryService versionHistoryService;

    private static final UUID TEMPLATE_TYPE_ID = UUID.fromString("772d56f8-e28b-4a5a-8c1c-35c6dfc5180a");

    private final ConfigurationContentParser configurationContentParser =
            new ConfigurationContentParser(new ObjectMapper());

    private JpaConfigurationService service() {
        return new JpaConfigurationService(
                configurationRepository,
                configurationContentParser,
                templateTypeRepository,
                projectConfigurationSourceRepository,
                versionHistoryService
        );
    }

    private TemplateType templateType() {
        return new TemplateType("db", "DB", "Database configuration");
    }

    private Configuration sampleConfiguration() {
        ObjectNode parsed = new ObjectMapper().createObjectNode()
                .set("service", new ObjectMapper().createObjectNode().put("replicas", 3));

        return new Configuration(
                "core-api.yaml",
                ConfigurationFormat.yaml,
                "service:\n  replicas: 3\n",
                parsed,
                ConfigurationKind.configuration,
                ConfigurationStatus.draft,
                null
        );
    }

    @Test
    void createStoresRegularConfigurationsWithConfigurationKind() {
        ConfigurationCreateRequest request = new ConfigurationCreateRequest(
                "core-api.yaml",
                ConfigurationFormat.yaml,
                "db:\n  timeout: 30s",
                ConfigurationStatus.active,
                null
        );
        when(configurationRepository.save(any(Configuration.class))).thenAnswer(invocation -> invocation.getArgument(0));

        Configuration saved = service().create(request);

        assertThat(saved.getKind()).isEqualTo(ConfigurationKind.configuration);
        verify(configurationRepository).save(any(Configuration.class));
    }

    @Test
    void createTemplateStoresDraftTemplateKind() {
        TemplateCreateRequest request = new TemplateCreateRequest(
                "db-base.yaml",
                ConfigurationFormat.yaml,
                "db:\n  timeout: 30s",
                TEMPLATE_TYPE_ID,
                null
        );
        when(templateTypeRepository.findById(TEMPLATE_TYPE_ID)).thenReturn(Optional.of(templateType()));
        when(configurationRepository.save(any(Configuration.class))).thenAnswer(invocation -> invocation.getArgument(0));

        Configuration saved = service().createTemplate(request);

        assertThat(saved.getKind()).isEqualTo(ConfigurationKind.template);
        assertThat(saved.getTemplateType().getCode()).isEqualTo("db");
        assertThat(saved.getStatus()).isEqualTo(ConfigurationStatus.draft);
        assertThat(saved.getParsedContent().get("db").get("timeout").asText()).isEqualTo("30s");
    }

    @Test
    void createTemplateRejectsPropertiesFormat() {
        TemplateCreateRequest request = new TemplateCreateRequest(
                "db-base.properties",
                ConfigurationFormat.properties,
                "db.timeout=30s",
                TEMPLATE_TYPE_ID,
                null
        );

        assertThatThrownBy(() -> service().createTemplate(request))
                .isInstanceOf(ResponseStatusException.class)
                .hasMessageContaining("Template format must be yaml or json");
    }

    @Test
    void findAllAndFindTemplatesUseKindFilters() {
        when(configurationRepository.findByKindOrderByUpdatedAtDesc(ConfigurationKind.configuration))
                .thenReturn(List.of());
        when(configurationRepository.findByKindOrderByUpdatedAtDesc(ConfigurationKind.template))
                .thenReturn(List.of());

        JpaConfigurationService configurationService = service();
        configurationService.findAll();
        configurationService.findTemplates();

        ArgumentCaptor<ConfigurationKind> kindCaptor = ArgumentCaptor.forClass(ConfigurationKind.class);
        verify(configurationRepository, times(2)).findByKindOrderByUpdatedAtDesc(kindCaptor.capture());
        assertThat(kindCaptor.getAllValues())
                .containsExactly(ConfigurationKind.configuration, ConfigurationKind.template);
    }

    @Test
    void findTemplateByIdUsesTemplateKind() {
        UUID id = UUID.randomUUID();
        when(configurationRepository.findByIdAndKind(id, ConfigurationKind.template))
                .thenReturn(java.util.Optional.empty());

        assertThatThrownBy(() -> service().findTemplateById(id))
                .isInstanceOf(ResponseStatusException.class)
                .hasMessageContaining("Template not found");

        verify(configurationRepository).findByIdAndKind(id, ConfigurationKind.template);
    }

    @Test
    void findByIdUsesConfigurationKind() {
        UUID id = UUID.randomUUID();
        Configuration configuration = sampleConfiguration();
        when(configurationRepository.findByIdAndKind(id, ConfigurationKind.configuration))
                .thenReturn(Optional.of(configuration));

        Configuration found = service().findById(id);

        assertThat(found).isSameAs(configuration);
        verify(configurationRepository).findByIdAndKind(id, ConfigurationKind.configuration);
    }

    @Test
    void findByIdRejectsMissingConfiguration() {
        UUID id = UUID.randomUUID();
        when(configurationRepository.findByIdAndKind(id, ConfigurationKind.configuration))
                .thenReturn(Optional.empty());

        assertThatThrownBy(() -> service().findById(id))
                .isInstanceOf(ResponseStatusException.class)
                .hasMessageContaining("Configuration not found");
    }

    @Test
    void updateReparsesContentAndMutatesConfiguration() {
        UUID id = UUID.randomUUID();
        Configuration configuration = sampleConfiguration();
        when(configurationRepository.findByIdAndKind(id, ConfigurationKind.configuration))
                .thenReturn(Optional.of(configuration));

        ConfigurationUpdateRequest request = new ConfigurationUpdateRequest(
                "core-api-prod.json",
                ConfigurationFormat.json,
                "{\"service\":{\"replicas\":5}}",
                ConfigurationStatus.active
        );

        Configuration updated = service().update(id, request);

        assertThat(updated).isSameAs(configuration);
        assertThat(updated.getName()).isEqualTo("core-api-prod.json");
        assertThat(updated.getFormat()).isEqualTo(ConfigurationFormat.json);
        assertThat(updated.getStatus()).isEqualTo(ConfigurationStatus.active);
        assertThat(updated.getParsedContent().path("service").path("replicas").asInt()).isEqualTo(5);
    }

    @Test
    void archiveMarksConfigurationAsArchived() {
        UUID id = UUID.randomUUID();
        Configuration configuration = sampleConfiguration();
        when(configurationRepository.findByIdAndKind(id, ConfigurationKind.configuration))
                .thenReturn(Optional.of(configuration));

        Configuration archived = service().archive(id);

        assertThat(archived).isSameAs(configuration);
        assertThat(archived.getStatus()).isEqualTo(ConfigurationStatus.archived);
    }

    @Test
    void updateTemplateReparsesContentAndTemplateType() {
        UUID id = UUID.randomUUID();
        Configuration template = new Configuration(
                "db-dev.yaml",
                ConfigurationFormat.yaml,
                "db:\n  timeout: 30s\n",
                new ObjectMapper().createObjectNode()
                        .set("db", new ObjectMapper().createObjectNode().put("timeout", "30s")),
                ConfigurationKind.template,
                templateType(),
                ConfigurationStatus.draft,
                null
        );
        TemplateType nextType = new TemplateType("login", "Login", "Login configuration");
        UUID nextTypeId = UUID.randomUUID();

        UUID actorId = UUID.randomUUID();

        when(configurationRepository.findByIdAndKind(id, ConfigurationKind.template))
                .thenReturn(Optional.of(template));
        when(templateTypeRepository.findById(nextTypeId)).thenReturn(Optional.of(nextType));
        when(versionHistoryService.createSession(any(), any(), any(), any(), any()))
                .thenReturn(new ChangeSession(ChangeSessionType.direct, actorId, null, "Template: login-prod.json", null));

        Configuration updated = service().updateTemplate(id, new TemplateUpdateRequest(
                "login-prod.json",
                ConfigurationFormat.json,
                "{\"login\":{\"timeout\":\"60s\"}}",
                nextTypeId,
                ConfigurationStatus.active
        ), actorId);

        assertThat(updated.getName()).isEqualTo("login-prod.json");
        assertThat(updated.getFormat()).isEqualTo(ConfigurationFormat.json);
        assertThat(updated.getTemplateType().getCode()).isEqualTo("login");
        assertThat(updated.getStatus()).isEqualTo(ConfigurationStatus.active);
        assertThat(updated.getParsedContent().path("login").path("timeout").asText()).isEqualTo("60s");
        assertThat(updated.getVersion()).isEqualTo(2);
        verify(versionHistoryService).recordTemplateSnapshot(any(), any(), any(), any(), any(), any());
    }

    @Test
    void deleteTemplateRejectsProjectLinkedTemplate() {
        UUID id = UUID.randomUUID();
        Configuration template = new Configuration(
                "db-dev.yaml",
                ConfigurationFormat.yaml,
                "db:\n  timeout: 30s\n",
                new ObjectMapper().createObjectNode(),
                ConfigurationKind.template,
                templateType(),
                ConfigurationStatus.draft,
                null
        );

        when(configurationRepository.findByIdAndKind(id, ConfigurationKind.template))
                .thenReturn(Optional.of(template));
        when(projectConfigurationSourceRepository.existsByTemplateConfigId(id)).thenReturn(true);

        assertThatThrownBy(() -> service().deleteTemplate(id))
                .isInstanceOf(ResponseStatusException.class)
                .hasMessageContaining("Template is used by one or more projects");
    }
}
