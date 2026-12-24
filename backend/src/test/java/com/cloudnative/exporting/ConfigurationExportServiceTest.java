package com.cloudnative.exporting;

import com.cloudnative.configuration.ConfigurationFormat;
import com.cloudnative.configuration.ConfigurationStatus;
import com.cloudnative.configuration.dto.TemplateTypeResponse;
import com.cloudnative.exporting.dto.ExportRequest;
import com.cloudnative.project.ProjectCompositionService;
import com.cloudnative.project.dto.OverrideResponse;
import com.cloudnative.project.dto.ProjectConfigSectionResponse;
import com.cloudnative.project.dto.ProjectScopeConfigResponse;
import com.cloudnative.project.dto.ProjectScopeResponse;
import com.fasterxml.jackson.databind.ObjectMapper;
import org.junit.jupiter.api.Test;

import java.time.LocalDateTime;
import java.util.List;
import java.util.UUID;

import static org.assertj.core.api.Assertions.assertThat;
import static org.mockito.Mockito.mock;
import static org.mockito.Mockito.when;

class ConfigurationExportServiceTest {
    private static final UUID PROJECT_ID = UUID.fromString("11111111-1111-1111-1111-111111111111");
    private static final UUID SCOPE_ID = UUID.fromString("22222222-2222-2222-2222-222222222222");
    private static final UUID TEMPLATE_ID = UUID.fromString("33333333-3333-3333-3333-333333333333");
    private static final UUID TEMPLATE_TYPE_ID = UUID.fromString("44444444-4444-4444-4444-444444444444");

    private final ObjectMapper objectMapper = new ObjectMapper();

    @Test
    void exportsScopeConfigurationWithOverridesAndMaskedSecrets() {
        ProjectCompositionService compositionService = mock(ProjectCompositionService.class);
        when(compositionService.findScopeConfig(PROJECT_ID, SCOPE_ID)).thenReturn(scopeConfig());

        ConfigurationExportService exportService = new ConfigurationExportService(compositionService, objectMapper);

        var preview = exportService.preview(new ExportRequest(PROJECT_ID, SCOPE_ID, ExportFormat.properties));

        assertThat(preview.filename()).isEqualTo("core-api-tpe-prod.properties");
        assertThat(preview.content()).contains("application.port=9090");
        assertThat(preview.content()).contains("application.password=********************");
        assertThat(preview.content()).doesNotContain("raw-secret", "override-secret");
        assertThat(preview.keyCount()).isEqualTo(3);
        assertThat(preview.overrideCount()).isEqualTo(2);
        assertThat(preview.secretsMasked()).isTrue();
    }

    @Test
    void exportsJsonFromBackendManagedEffectiveConfig() {
        ProjectCompositionService compositionService = mock(ProjectCompositionService.class);
        when(compositionService.findScopeConfig(PROJECT_ID, SCOPE_ID)).thenReturn(scopeConfig());

        ConfigurationExportService exportService = new ConfigurationExportService(compositionService, objectMapper);

        var preview = exportService.preview(new ExportRequest(PROJECT_ID, SCOPE_ID, ExportFormat.json));

        assertThat(preview.content()).contains("\"application\"");
        assertThat(preview.content()).contains("\"port\" : 9090");
        assertThat(preview.content()).contains("\"password\" : \"********************\"");
    }



    @Test
    void defaultsToYamlAndExportsNestedArraysNullsAndTemplateNameFallback() {
        ProjectCompositionService compositionService = mock(ProjectCompositionService.class);
        when(compositionService.findScopeConfig(PROJECT_ID, SCOPE_ID)).thenReturn(scopeConfigWithNestedValues());

        ConfigurationExportService exportService = new ConfigurationExportService(compositionService, objectMapper);

        var preview = exportService.preview(new ExportRequest(PROJECT_ID, SCOPE_ID, null));

        assertThat(preview.format()).isEqualTo(ExportFormat.yaml);
        assertThat(preview.filename()).isEqualTo("core-api-global-default.yaml");
        assertThat(preview.content()).contains("Multi-Project Configuration Export");
        assertThat(preview.content()).contains("legacy-template.yaml");
        assertThat(preview.content()).contains("********************");
        assertThat(preview.keyCount()).isEqualTo(4);
        assertThat(preview.overrideCount()).isEqualTo(2);
    }

    @Test
    void exportsEnvWithNormalizedKeysAndQuotedUnsafeValues() {
        ProjectCompositionService compositionService = mock(ProjectCompositionService.class);
        when(compositionService.findScopeConfig(PROJECT_ID, SCOPE_ID)).thenReturn(scopeConfigWithNestedValues());

        ConfigurationExportService exportService = new ConfigurationExportService(compositionService, objectMapper);

        var preview = exportService.preview(new ExportRequest(PROJECT_ID, SCOPE_ID, ExportFormat.env));

        assertThat(preview.filename()).isEqualTo("core-api-global-default.env");
        assertThat(preview.content()).contains("LEGACY_TEMPLATE_YAML_FEATURE_FLAGS_0=true");
        assertThat(preview.content()).contains("LEGACY_TEMPLATE_YAML_MESSAGE=\"hello world\"");
        assertThat(preview.content()).contains("LEGACY_TEMPLATE_YAML_NULLABLE=");
    }

    @Test
    void exportsTomlAndIniSections() {
        ProjectCompositionService compositionService = mock(ProjectCompositionService.class);
        when(compositionService.findScopeConfig(PROJECT_ID, SCOPE_ID)).thenReturn(scopeConfigWithNestedValues());

        ConfigurationExportService exportService = new ConfigurationExportService(compositionService, objectMapper);

        var toml = exportService.preview(new ExportRequest(PROJECT_ID, SCOPE_ID, ExportFormat.toml));
        var ini = exportService.preview(new ExportRequest(PROJECT_ID, SCOPE_ID, ExportFormat.ini));

        assertThat(toml.content()).contains("[\"legacy-template.yaml\"]");
        assertThat(toml.content()).contains("message = \"hello world\"");
        assertThat(toml.content()).contains("featureFlags = [true, false]");
        assertThat(ini.content()).contains("[legacy-template.yaml]");
        assertThat(ini.content()).contains("featureFlags[0]=true");
        assertThat(ini.content()).contains("nullable=");
    }

    @Test
    void escapesValuesThatWouldBreakTheFileFormat() throws Exception {
        var parsed = objectMapper.createObjectNode();
        parsed.put("banner", " first\nsecond=2");
        parsed.put("path", "C:\\temp");
        parsed.put("spring.profiles", "dev");
        String properties = export(parsed, List.of(), ExportFormat.properties);
        String ini = export(parsed, List.of(), ExportFormat.ini);
        String toml = export(parsed, List.of(), ExportFormat.toml);

        var reloaded = new java.util.Properties();
        reloaded.load(new java.io.StringReader(properties));
        assertThat(reloaded).containsOnly(
                java.util.Map.entry("app.banner", " first\nsecond=2"),
                java.util.Map.entry("app.path", "C:\\temp"),
                java.util.Map.entry("app.spring.profiles", "dev"));
        assertThat(ini).contains("banner=\" first\\nsecond=2\"", "path=C:\\temp");
        assertThat(toml).contains("\"spring.profiles\" = \"dev\"");
    }

    @Test
    void appliesOverridesToKeysThatContainDots() throws Exception {
        var parsed = objectMapper.createObjectNode();
        parsed.put("spring.profiles.active", "dev");
        parsed.putObject("nested").putArray("a.b").addObject().put("c.d", 1);

        var exported = objectMapper.readTree(export(parsed, List.of(
                override("spring.profiles.active", objectMapper.getNodeFactory().textNode("prod")),
                override("nested.a.b[0].c.d", objectMapper.getNodeFactory().numberNode(2))
        ), ExportFormat.json));

        assertThat(exported.get("app")).isEqualTo(objectMapper.readTree(
                "{\"spring.profiles.active\":\"prod\",\"nested\":{\"a.b\":[{\"c.d\":2}]}}"));
    }

    private String export(com.fasterxml.jackson.databind.JsonNode parsed, List<OverrideResponse> overrides, ExportFormat format) {
        ProjectCompositionService compositionService = mock(ProjectCompositionService.class);
        when(compositionService.findScopeConfig(PROJECT_ID, SCOPE_ID)).thenReturn(new ProjectScopeConfigResponse(
                PROJECT_ID, "core-api", "Core API",
                new ProjectScopeResponse(SCOPE_ID, null, null, "Global", null, null, "Default", 1),
                List.of(new ProjectConfigSectionResponse(TEMPLATE_ID, "app.json", 1,
                        new TemplateTypeResponse(TEMPLATE_TYPE_ID, "app", "App", null, null),
                        ConfigurationFormat.json, ConfigurationStatus.active, "", parsed, List.of(), 100, overrides))));
        return new ConfigurationExportService(compositionService, objectMapper)
                .preview(new ExportRequest(PROJECT_ID, SCOPE_ID, format)).content();
    }

    private OverrideResponse override(String key, com.fasterxml.jackson.databind.JsonNode value) {
        return new OverrideResponse(UUID.randomUUID(), PROJECT_ID, SCOPE_ID, TEMPLATE_ID, key, value, false, null, null);
    }

    private ProjectScopeConfigResponse scopeConfig() {
        var parsed = objectMapper.createObjectNode();
        parsed.put("serviceName", "order-service");
        parsed.put("port", 8080);
        parsed.put("password", "raw-secret");

        return new ProjectScopeConfigResponse(
                PROJECT_ID,
                "core-api",
                "Core API",
                new ProjectScopeResponse(
                        SCOPE_ID,
                        UUID.fromString("55555555-5555-5555-5555-555555555555"),
                        "tpe",
                        "Taipei Factory",
                        UUID.fromString("66666666-6666-6666-6666-666666666666"),
                        "prod",
                        "Production",
                        1
                ),
                List.of(new ProjectConfigSectionResponse(
                        TEMPLATE_ID,
                        "application-prod.yaml",
                        1,
                        new TemplateTypeResponse(TEMPLATE_TYPE_ID, "application", "Application Config", null, null),
                        ConfigurationFormat.yaml,
                        ConfigurationStatus.active,
                        "serviceName: order-service\nport: 8080\npassword: raw-secret\n",
                        parsed,
                        List.of("serviceName", "port", "password"),
                        100,
                        List.of(
                                new OverrideResponse(
                                        UUID.fromString("77777777-7777-7777-7777-777777777777"),
                                        PROJECT_ID,
                                        SCOPE_ID,
                                        TEMPLATE_ID,
                                        "port",
                                        objectMapper.getNodeFactory().numberNode(9090),
                                        false,
                                        null,
                                        LocalDateTime.of(2026, 5, 27, 10, 0)
                                ),
                                new OverrideResponse(
                                        UUID.fromString("88888888-8888-8888-8888-888888888888"),
                                        PROJECT_ID,
                                        SCOPE_ID,
                                        TEMPLATE_ID,
                                        "password",
                                        objectMapper.getNodeFactory().textNode("override-secret"),
                                        false,
                                        null,
                                        LocalDateTime.of(2026, 5, 27, 10, 5)
                                )
                        )
                ))
        );
    }

    private ProjectScopeConfigResponse scopeConfigWithNestedValues() {
        var parsed = objectMapper.createObjectNode();
        parsed.put("message", "hello world");
        parsed.putNull("nullable");
        var flags = parsed.putArray("featureFlags");
        flags.add(true);
        flags.add(false);
        var nested = parsed.putObject("nested");
        nested.put("apiToken", "raw-token");

        return new ProjectScopeConfigResponse(
                PROJECT_ID,
                "Core API",
                "Core API",
                new ProjectScopeResponse(
                        SCOPE_ID,
                        UUID.fromString("55555555-5555-5555-5555-555555555555"),
                        null,
                        "Global",
                        UUID.fromString("66666666-6666-6666-6666-666666666666"),
                        null,
                        "Default",
                        1
                ),
                List.of(new ProjectConfigSectionResponse(
                        TEMPLATE_ID,
                        "legacy-template.yaml",
                        1,
                        null,
                        ConfigurationFormat.yaml,
                        ConfigurationStatus.active,
                        "message: hello world\n",
                        parsed,
                        List.of("message", "nullable", "featureFlags[0]", "featureFlags[1]", "nested.apiToken"),
                        100,
                        List.of(
                                new OverrideResponse(
                                        UUID.fromString("99999999-9999-9999-9999-999999999999"),
                                        PROJECT_ID,
                                        SCOPE_ID,
                                        UUID.randomUUID(),
                                        "ignored.value",
                                        objectMapper.getNodeFactory().textNode("ignored"),
                                        false,
                                        null,
                                        LocalDateTime.of(2026, 5, 27, 10, 10)
                                ),
                                new OverrideResponse(
                                        UUID.fromString("aaaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaaaa"),
                                        PROJECT_ID,
                                        SCOPE_ID,
                                        TEMPLATE_ID,
                                        "nested.apiToken",
                                        objectMapper.getNodeFactory().textNode("override-token"),
                                        false,
                                        null,
                                        LocalDateTime.of(2026, 5, 27, 10, 15)
                                ),
                                new OverrideResponse(
                                        UUID.fromString("bbbbbbbb-bbbb-bbbb-bbbb-bbbbbbbbbbbb"),
                                        PROJECT_ID,
                                        SCOPE_ID,
                                        TEMPLATE_ID,
                                        "deleted.value",
                                        objectMapper.getNodeFactory().textNode("deleted"),
                                        true,
                                        null,
                                        LocalDateTime.of(2026, 5, 27, 10, 20)
                                )
                        )
                ))
        );
    }

}
