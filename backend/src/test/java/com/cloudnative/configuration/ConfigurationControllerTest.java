package com.cloudnative.configuration;

import com.cloudnative.configuration.dto.ConfigurationCreateRequest;
import com.cloudnative.configuration.dto.ConfigurationUpdateRequest;
import com.cloudnative.configuration.dto.TemplateCreateRequest;
import com.cloudnative.configuration.dto.TemplateUpdateRequest;
import com.cloudnative.identity.security.AuthenticatedUser;
import com.cloudnative.project.ProjectCompositionService;
import com.fasterxml.jackson.databind.JsonNode;
import com.fasterxml.jackson.databind.ObjectMapper;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.springframework.security.authentication.UsernamePasswordAuthenticationToken;
import org.springframework.security.core.context.SecurityContextHolder;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.autoconfigure.web.servlet.AutoConfigureMockMvc;
import org.springframework.boot.test.autoconfigure.web.servlet.WebMvcTest;
import org.springframework.boot.test.context.TestConfiguration;
import org.springframework.context.annotation.Bean;
import org.springframework.context.annotation.Import;
import org.springframework.test.util.ReflectionTestUtils;
import org.springframework.test.web.servlet.MockMvc;
import org.springframework.web.server.ResponseStatusException;

import java.time.LocalDateTime;
import java.util.ArrayList;
import java.util.List;
import java.util.UUID;

import static org.springframework.http.HttpStatus.BAD_REQUEST;
import static org.springframework.http.HttpStatus.NOT_FOUND;
import static org.springframework.http.MediaType.APPLICATION_JSON;
import static org.mockito.Mockito.mock;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.delete;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.post;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.put;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

@WebMvcTest({ConfigurationController.class, TemplateController.class})
@Import(ConfigurationControllerTest.TestConfig.class)
@AutoConfigureMockMvc(addFilters = false)
class ConfigurationControllerTest {

    private static final UUID CONFIGURATION_ID = UUID.fromString("5b69bb26-b211-41fb-8f1a-b67d1312ce3a");
    private static final UUID TEMPLATE_TYPE_ID = UUID.fromString("772d56f8-e28b-4a5a-8c1c-35c6dfc5180a");

    @Autowired
    private MockMvc mockMvc;

    @Autowired
    private TestConfigurationService configurationService;

    @BeforeEach
    void setUp() {
        configurationService.reset();
    }

    @Test
    void createsConfiguration() throws Exception {
        mockMvc.perform(post("/api/configurations")
                        .contentType(APPLICATION_JSON)
                        .content("""
                                {
                                  "name": "payment-service-defaults",
                                  "format": "yaml",
                                  "rawContent": "service:\\n  replicas: 3\\n",
                                  "status": "draft"
                                }
                                """))
                .andExpect(status().isCreated())
                .andExpect(jsonPath("$.id").value(CONFIGURATION_ID.toString()))
                .andExpect(jsonPath("$.name").value("payment-service-defaults"))
                .andExpect(jsonPath("$.format").value("yaml"))
                .andExpect(jsonPath("$.kind").value("configuration"))
                .andExpect(jsonPath("$.version").value(1))
                .andExpect(jsonPath("$.status").value("draft"))
                .andExpect(jsonPath("$.parsedContent.service.replicas").value(3));
    }

    @Test
    void listsConfigurations() throws Exception {
        configurationService.configurations.add(configurationService.sampleConfiguration());

        mockMvc.perform(get("/api/configurations"))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$[0].id").value(CONFIGURATION_ID.toString()))
                .andExpect(jsonPath("$[0].name").value("payment-service-defaults"));
    }

    @Test
    void getsConfigurationById() throws Exception {
        configurationService.configurations.add(configurationService.sampleConfiguration());

        mockMvc.perform(get("/api/configurations/{id}", CONFIGURATION_ID))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.id").value(CONFIGURATION_ID.toString()))
                .andExpect(jsonPath("$.parsedContent.service.replicas").value(3));
    }

    @Test
    void returnsNotFoundForMissingConfiguration() throws Exception {
        mockMvc.perform(get("/api/configurations/{id}", CONFIGURATION_ID))
                .andExpect(status().isNotFound());
    }

    @Test
    void updatesConfiguration() throws Exception {
        configurationService.configurations.add(configurationService.sampleConfiguration());

        mockMvc.perform(put("/api/configurations/{id}", CONFIGURATION_ID)
                        .contentType(APPLICATION_JSON)
                        .content("""
                                {
                                  "name": "payment-service-production",
                                  "format": "json",
                                  "rawContent": "{\\"service\\":{\\"replicas\\":5}}",
                                  "status": "active"
                                }
                                """))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.id").value(CONFIGURATION_ID.toString()))
                .andExpect(jsonPath("$.name").value("payment-service-production"))
                .andExpect(jsonPath("$.format").value("json"))
                .andExpect(jsonPath("$.status").value("active"))
                .andExpect(jsonPath("$.parsedContent.service.replicas").value(5));
    }

    @Test
    void rejectsInvalidUpdateRequest() throws Exception {
        configurationService.configurations.add(configurationService.sampleConfiguration());

        mockMvc.perform(put("/api/configurations/{id}", CONFIGURATION_ID)
                        .contentType(APPLICATION_JSON)
                        .content("""
                                {
                                  "name": "",
                                  "format": "yaml",
                                  "rawContent": "",
                                  "status": "draft"
                                }
                                """))
                .andExpect(status().isBadRequest());
    }

    @Test
    void rejectsInvalidConfigurationRawContent() throws Exception {
        mockMvc.perform(post("/api/configurations")
                        .contentType(APPLICATION_JSON)
                        .content("""
                                {
                                  "name": "broken.json",
                                  "format": "json",
                                  "rawContent": "{",
                                  "status": "draft"
                                }
                                """))
                .andExpect(status().isBadRequest());
    }

    @Test
    void returnsNotFoundWhenUpdatingMissingConfiguration() throws Exception {
        mockMvc.perform(put("/api/configurations/{id}", CONFIGURATION_ID)
                        .contentType(APPLICATION_JSON)
                        .content("""
                                {
                                  "name": "payment-service-production",
                                  "format": "json",
                                  "rawContent": "{\\"service\\":{\\"replicas\\":5}}",
                                  "status": "active"
                                }
                                """))
                .andExpect(status().isNotFound());
    }

    @Test
    void archivesConfiguration() throws Exception {
        configurationService.configurations.add(configurationService.sampleConfiguration());

        mockMvc.perform(delete("/api/configurations/{id}", CONFIGURATION_ID))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.id").value(CONFIGURATION_ID.toString()))
                .andExpect(jsonPath("$.status").value("archived"));
    }

    @Test
    void returnsNotFoundWhenArchivingMissingConfiguration() throws Exception {
        mockMvc.perform(delete("/api/configurations/{id}", CONFIGURATION_ID))
                .andExpect(status().isNotFound());
    }

    @Test
    void rejectsInvalidCreateRequest() throws Exception {
        mockMvc.perform(post("/api/configurations")
                        .contentType(APPLICATION_JSON)
                        .content("""
                                {
                                  "name": "",
                                  "format": "yaml",
                                  "rawContent": "",
                                  "status": "draft"
                                }
                                """))
                .andExpect(status().isBadRequest());
    }

    @Test
    void createsTemplateFragment() throws Exception {
        mockMvc.perform(post("/api/templates")
                        .contentType(APPLICATION_JSON)
                        .content("""
                                {
                                  "name": "db-base.yaml",
                                  "format": "yaml",
                                  "rawContent": "db:\\n  timeout: 30s\\n",
                                  "templateTypeId": "%s"
                                }
                                """.formatted(TEMPLATE_TYPE_ID)))
                .andExpect(status().isCreated())
                .andExpect(jsonPath("$.id").value(CONFIGURATION_ID.toString()))
                .andExpect(jsonPath("$.name").value("db-base.yaml"))
                .andExpect(jsonPath("$.format").value("yaml"))
                .andExpect(jsonPath("$.kind").value("template"))
                .andExpect(jsonPath("$.templateType.name").value("DB"))
                .andExpect(jsonPath("$.keyPaths[0]").value("db.timeout"))
                .andExpect(jsonPath("$.keyConsistency.consistent").value(true))
                .andExpect(jsonPath("$.status").value("draft"))
                .andExpect(jsonPath("$.parsedContent.db.timeout").value("30s"));
    }

    @Test
    void rejectsTemplatePropertiesFormat() throws Exception {
        mockMvc.perform(post("/api/templates")
                        .contentType(APPLICATION_JSON)
                        .content("""
                                {
                                  "name": "db-base.properties",
                                  "format": "properties",
                                  "rawContent": "db.timeout=30s",
                                  "templateTypeId": "%s"
                                }
                                """.formatted(TEMPLATE_TYPE_ID)))
                .andExpect(status().isBadRequest());
    }

    @Test
    void listsTemplateFragments() throws Exception {
        configurationService.templates.add(configurationService.sampleTemplate());

        mockMvc.perform(get("/api/templates"))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$[0].id").value(CONFIGURATION_ID.toString()))
                .andExpect(jsonPath("$[0].kind").value("template"))
                .andExpect(jsonPath("$[0].templateType.name").value("DB"))
                .andExpect(jsonPath("$[0].name").value("db-base.yaml"));
    }

    @Test
    void getsTemplateFragmentById() throws Exception {
        configurationService.templates.add(configurationService.sampleTemplate());

        mockMvc.perform(get("/api/templates/{id}", CONFIGURATION_ID))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.id").value(CONFIGURATION_ID.toString()))
                .andExpect(jsonPath("$.kind").value("template"))
                .andExpect(jsonPath("$.templateType.name").value("DB"))
                .andExpect(jsonPath("$.parsedContent.db.timeout").value("30s"));
    }

    @Test
    void returnsNotFoundForMissingTemplateFragment() throws Exception {
        mockMvc.perform(get("/api/templates/{id}", CONFIGURATION_ID))
                .andExpect(status().isNotFound());
    }

    @Test
    void updatesTemplateFragment() throws Exception {
        configurationService.templates.add(configurationService.sampleTemplate());
        SecurityContextHolder.getContext().setAuthentication(new UsernamePasswordAuthenticationToken(
                new AuthenticatedUser(UUID.randomUUID(), "template-editor"),
                null
        ));

        try {
            mockMvc.perform(put("/api/templates/{id}", CONFIGURATION_ID)
                            .contentType(APPLICATION_JSON)
                            .content("""
                                    {
                                      "name": "db-prod.json",
                                      "format": "json",
                                      "rawContent": "{\\"db\\":{\\"timeout\\":\\"60s\\"}}",
                                      "templateTypeId": "%s",
                                      "status": "active"
                                    }
                                    """.formatted(TEMPLATE_TYPE_ID)))
                    .andExpect(status().isOk())
                    .andExpect(jsonPath("$.id").value(CONFIGURATION_ID.toString()))
                    .andExpect(jsonPath("$.name").value("db-prod.json"))
                    .andExpect(jsonPath("$.format").value("json"))
                    .andExpect(jsonPath("$.status").value("active"))
                    .andExpect(jsonPath("$.parsedContent.db.timeout").value("60s"));
        } finally {
            SecurityContextHolder.clearContext();
        }
    }

    @Test
    void deletesTemplateFragment() throws Exception {
        configurationService.templates.add(configurationService.sampleTemplate());

        mockMvc.perform(delete("/api/templates/{id}", CONFIGURATION_ID))
                .andExpect(status().isNoContent());
    }

    @TestConfiguration
    static class TestConfig {
        @Bean
        TestConfigurationService configurationService() {
            return new TestConfigurationService();
        }

        @Bean
        ConfigurationRepository configurationRepository() {
            return mock(ConfigurationRepository.class);
        }

        @Bean
        TemplateKeyPathExtractor templateKeyPathExtractor() {
            return new TemplateKeyPathExtractor();
        }

        @Bean
        TemplateMetadataService templateMetadataService(
                ConfigurationRepository configurationRepository,
                TemplateKeyPathExtractor templateKeyPathExtractor
        ) {
            return new TemplateMetadataService(configurationRepository, templateKeyPathExtractor);
        }

        @Bean
        ProjectCompositionService projectCompositionService() {
            return mock(ProjectCompositionService.class);
        }
    }

    static class TestConfigurationService implements ConfigurationService {
        private final ObjectMapper objectMapper = new ObjectMapper();
        private final List<Configuration> configurations = new ArrayList<>();
        private final List<Configuration> templates = new ArrayList<>();

        void reset() {
            configurations.clear();
            templates.clear();
        }

        @Override
        public Configuration create(ConfigurationCreateRequest request) {
            Configuration configuration = new Configuration(
                    request.name(),
                    request.format(),
                    request.rawContent(),
                    parse(request),
                    ConfigurationKind.configuration,
                    request.status(),
                    request.createdBy()
            );
            setGeneratedFields(configuration);
            configurations.add(configuration);
            return configuration;
        }

        @Override
        public List<Configuration> findAll() {
            return configurations;
        }

        @Override
        public Configuration findById(UUID id) {
            return configurations.stream()
                    .filter(configuration -> id.equals(configuration.getId()))
                    .findFirst()
                    .orElseThrow(() -> new ResponseStatusException(NOT_FOUND, "Configuration not found"));
        }

        @Override
        public Configuration createTemplate(TemplateCreateRequest request) {
            if (request.format() == ConfigurationFormat.properties) {
                throw new ResponseStatusException(BAD_REQUEST, "Template format must be yaml or json");
            }

            Configuration configuration = new Configuration(
                    request.name(),
                    request.format(),
                    request.rawContent(),
                    parse(request.format(), request.rawContent()),
                    ConfigurationKind.template,
                    sampleTemplateType(),
                    ConfigurationStatus.draft,
                    request.createdBy()
            );
            setGeneratedFields(configuration);
            templates.add(configuration);
            return configuration;
        }

        @Override
        public List<Configuration> findTemplates() {
            return templates;
        }

        @Override
        public Configuration findTemplateById(UUID id) {
            return templates.stream()
                    .filter(configuration -> id.equals(configuration.getId()))
                    .findFirst()
                    .orElseThrow(() -> new ResponseStatusException(NOT_FOUND, "Template not found"));
        }

        @Override
        public Configuration updateTemplate(UUID id, TemplateUpdateRequest request, UUID actorId) {
            Configuration template = findTemplateById(id);
            template.updateTemplate(
                    request.name(),
                    request.format(),
                    request.rawContent(),
                    parse(request.format(), request.rawContent()),
                    sampleTemplateType(),
                    request.status()
            );
            return template;
        }

        @Override
        public void deleteTemplate(UUID id) {
            Configuration template = findTemplateById(id);
            templates.remove(template);
        }

        @Override
        public Configuration update(UUID id, ConfigurationUpdateRequest request) {
            Configuration configuration = findById(id);
            configuration.update(
                    request.name(),
                    request.format(),
                    request.rawContent(),
                    parse(request),
                    request.status()
            );
            return configuration;
        }

        @Override
        public Configuration archive(UUID id) {
            Configuration configuration = findById(id);
            configuration.archive();
            return configuration;
        }

        Configuration sampleConfiguration() {
            Configuration configuration = new Configuration(
                    "payment-service-defaults",
                    ConfigurationFormat.yaml,
                    "service:\n  replicas: 3\n",
                    sampleParsedContent(),
                    ConfigurationKind.configuration,
                    ConfigurationStatus.draft,
                    null
            );
            setGeneratedFields(configuration);
            return configuration;
        }

        Configuration sampleTemplate() {
            Configuration configuration = new Configuration(
                    "db-base.yaml",
                    ConfigurationFormat.yaml,
                    "db:\n  timeout: 30s\n",
                    objectMapper.createObjectNode()
                            .set("db", objectMapper.createObjectNode().put("timeout", "30s")),
                    ConfigurationKind.template,
                    sampleTemplateType(),
                    ConfigurationStatus.draft,
                    null
            );
            setGeneratedFields(configuration);
            return configuration;
        }

        private TemplateType sampleTemplateType() {
            TemplateType templateType = new TemplateType("db", "DB", "Database configuration");
            ReflectionTestUtils.setField(templateType, "id", TEMPLATE_TYPE_ID);
            ReflectionTestUtils.setField(templateType, "createdAt", LocalDateTime.of(2026, 4, 28, 23, 30));
            return templateType;
        }

        private JsonNode sampleParsedContent() {
            return objectMapper.createObjectNode()
                    .set("service", objectMapper.createObjectNode().put("replicas", 3));
        }

        private JsonNode parse(ConfigurationCreateRequest request) {
            return parse(request.format(), request.rawContent());
        }

        private JsonNode parse(ConfigurationUpdateRequest request) {
            return parse(request.format(), request.rawContent());
        }

        private JsonNode parse(ConfigurationFormat format, String rawContent) {
            try {
                if (format == ConfigurationFormat.json) {
                    return objectMapper.readTree(rawContent);
                }

                return new ObjectMapper(new com.fasterxml.jackson.dataformat.yaml.YAMLFactory())
                        .readTree(rawContent);
            } catch (Exception exception) {
                throw new ResponseStatusException(org.springframework.http.HttpStatus.BAD_REQUEST);
            }
        }

        private void setGeneratedFields(Configuration configuration) {
            ReflectionTestUtils.setField(configuration, "id", CONFIGURATION_ID);
            ReflectionTestUtils.setField(configuration, "version", 1);
            ReflectionTestUtils.setField(configuration, "createdAt", LocalDateTime.of(2026, 4, 28, 23, 30));
            ReflectionTestUtils.setField(configuration, "updatedAt", LocalDateTime.of(2026, 4, 28, 23, 30));
        }
    }
}
