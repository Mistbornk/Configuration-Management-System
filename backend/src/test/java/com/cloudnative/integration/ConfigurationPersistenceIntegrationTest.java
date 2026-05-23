package com.cloudnative.integration;

import com.cloudnative.configuration.Configuration;
import com.cloudnative.configuration.ConfigurationFormat;
import com.cloudnative.configuration.ConfigurationKind;
import com.cloudnative.configuration.ConfigurationContentParser;
import com.cloudnative.configuration.JpaConfigurationService;
import com.cloudnative.configuration.ConfigurationRepository;
import com.cloudnative.configuration.ConfigurationService;
import com.cloudnative.configuration.ConfigurationStatus;
import com.cloudnative.configuration.TemplateTypeRepository;
import com.cloudnative.configuration.dto.ConfigurationCreateRequest;
import com.cloudnative.configuration.dto.ConfigurationUpdateRequest;
import com.cloudnative.configuration.dto.TemplateCreateRequest;
import com.cloudnative.versioning.VersionHistoryService;
import com.fasterxml.jackson.databind.ObjectMapper;
import jakarta.persistence.EntityManager;
import jakarta.persistence.PersistenceContext;
import org.junit.jupiter.api.Tag;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.autoconfigure.jdbc.AutoConfigureTestDatabase;
import org.springframework.boot.test.autoconfigure.orm.jpa.DataJpaTest;
import org.springframework.boot.test.context.TestConfiguration;
import org.springframework.boot.test.mock.mockito.MockBean;
import org.springframework.context.annotation.Bean;
import org.springframework.context.annotation.Import;
import org.springframework.test.context.DynamicPropertyRegistry;
import org.springframework.test.context.DynamicPropertySource;
import org.springframework.test.context.TestPropertySource;
import org.testcontainers.containers.PostgreSQLContainer;
import org.testcontainers.junit.jupiter.Container;
import org.testcontainers.junit.jupiter.Testcontainers;

import java.util.Optional;

import static org.assertj.core.api.Assertions.assertThat;

@DataJpaTest
@Tag("integration")
@Testcontainers
@AutoConfigureTestDatabase(replace = AutoConfigureTestDatabase.Replace.NONE)
@Import({
        ConfigurationPersistenceIntegrationTest.TestConfig.class,
        ConfigurationContentParser.class,
        JpaConfigurationService.class
})
@TestPropertySource(properties = {
        "spring.flyway.enabled=true",
        "spring.jpa.hibernate.ddl-auto=validate"
})
class ConfigurationPersistenceIntegrationTest {

    @Container
    static PostgreSQLContainer<?> postgres = new PostgreSQLContainer<>("postgres:15-alpine");

    @DynamicPropertySource
    static void configureDatasource(DynamicPropertyRegistry registry) {
        registry.add("spring.datasource.url", postgres::getJdbcUrl);
        registry.add("spring.datasource.username", postgres::getUsername);
        registry.add("spring.datasource.password", postgres::getPassword);
    }

    @Autowired
    private ConfigurationService configurationService;

    @Autowired
    private ConfigurationRepository configurationRepository;

    @Autowired
    private TemplateTypeRepository templateTypeRepository;

    @MockBean
    private VersionHistoryService versionHistoryService;

    @PersistenceContext
    private EntityManager entityManager;

    @TestConfiguration
    static class TestConfig {
        @Bean
        ObjectMapper objectMapper() {
            return new ObjectMapper();
        }
    }

    @Test
    void createsConfigurationAndPersistsParsedContentWithConfigurationKind() {
        Configuration created = configurationService.create(new ConfigurationCreateRequest(
                "core-api.properties",
                ConfigurationFormat.properties,
                "service.replicas=7\nfeature.enabled=true\n",
                ConfigurationStatus.draft,
                null
        ));

        Configuration reloaded = reload(created.getId(), ConfigurationKind.configuration).orElseThrow();

        assertThat(reloaded.getKind()).isEqualTo(ConfigurationKind.configuration);
        assertThat(reloaded.getParsedContent().path("service").path("replicas").asText()).isEqualTo("7");
        assertThat(reloaded.getParsedContent().path("feature").path("enabled").asText()).isEqualTo("true");
        assertThat(configurationRepository.findByIdAndKind(created.getId(), ConfigurationKind.template)).isEmpty();
        assertThat(configurationRepository.findByKindOrderByUpdatedAtDesc(ConfigurationKind.configuration))
                .extracting(Configuration::getId)
                .contains(created.getId());
    }

    @Test
    void createsTemplateAndKeepsItIsolatedFromConfigurationQueries() {
        Configuration created = configurationService.createTemplate(new TemplateCreateRequest(
                "db-base.yaml",
                ConfigurationFormat.yaml,
                "db:\n  timeout: 30s\n",
                templateTypeRepository.findByCode("db").orElseThrow().getId(),
                null
        ));

        Configuration reloaded = reload(created.getId(), ConfigurationKind.template).orElseThrow();

        assertThat(reloaded.getKind()).isEqualTo(ConfigurationKind.template);
        assertThat(reloaded.getTemplateType().getCode()).isEqualTo("db");
        assertThat(reloaded.getStatus()).isEqualTo(ConfigurationStatus.draft);
        assertThat(reloaded.getParsedContent().path("db").path("timeout").asText()).isEqualTo("30s");
        assertThat(configurationRepository.findByIdAndKind(created.getId(), ConfigurationKind.configuration)).isEmpty();
        assertThat(configurationRepository.findByKindOrderByUpdatedAtDesc(ConfigurationKind.template))
                .extracting(Configuration::getId)
                .contains(created.getId());
    }

    @Test
    void updateAndArchivePersistAcrossDatabaseRoundTrips() {
        Configuration created = configurationService.create(new ConfigurationCreateRequest(
                "core-api.yaml",
                ConfigurationFormat.yaml,
                "service:\n  replicas: 3\n",
                ConfigurationStatus.draft,
                null
        ));

        configurationService.update(created.getId(), new ConfigurationUpdateRequest(
                "core-api.json",
                ConfigurationFormat.json,
                "{\"service\":{\"replicas\":5}}",
                ConfigurationStatus.active
        ));

        Configuration updated = reload(created.getId(), ConfigurationKind.configuration).orElseThrow();
        assertThat(updated.getName()).isEqualTo("core-api.json");
        assertThat(updated.getFormat()).isEqualTo(ConfigurationFormat.json);
        assertThat(updated.getStatus()).isEqualTo(ConfigurationStatus.active);
        assertThat(updated.getParsedContent().path("service").path("replicas").asInt()).isEqualTo(5);

        configurationService.archive(created.getId());

        Configuration archived = reload(created.getId(), ConfigurationKind.configuration).orElseThrow();
        assertThat(archived.getStatus()).isEqualTo(ConfigurationStatus.archived);
    }

    private Optional<Configuration> reload(java.util.UUID id, ConfigurationKind kind) {
        entityManager.flush();
        entityManager.clear();
        return configurationRepository.findByIdAndKind(id, kind);
    }
}
