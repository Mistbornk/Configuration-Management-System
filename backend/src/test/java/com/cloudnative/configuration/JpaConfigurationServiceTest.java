package com.cloudnative.configuration;

import com.cloudnative.configuration.dto.ConfigurationCreateRequest;
import com.cloudnative.configuration.dto.TemplateCreateRequest;
import com.fasterxml.jackson.databind.ObjectMapper;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.extension.ExtendWith;
import org.mockito.ArgumentCaptor;
import org.mockito.Mock;
import org.mockito.junit.jupiter.MockitoExtension;
import org.springframework.web.server.ResponseStatusException;

import java.util.List;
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

    private final ConfigurationContentParser configurationContentParser =
            new ConfigurationContentParser(new ObjectMapper());

    private JpaConfigurationService service() {
        return new JpaConfigurationService(configurationRepository, configurationContentParser);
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
                null
        );
        when(configurationRepository.save(any(Configuration.class))).thenAnswer(invocation -> invocation.getArgument(0));

        Configuration saved = service().createTemplate(request);

        assertThat(saved.getKind()).isEqualTo(ConfigurationKind.template);
        assertThat(saved.getStatus()).isEqualTo(ConfigurationStatus.draft);
        assertThat(saved.getParsedContent().get("db").get("timeout").asText()).isEqualTo("30s");
    }

    @Test
    void createTemplateRejectsPropertiesFormat() {
        TemplateCreateRequest request = new TemplateCreateRequest(
                "db-base.properties",
                ConfigurationFormat.properties,
                "db.timeout=30s",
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
}
